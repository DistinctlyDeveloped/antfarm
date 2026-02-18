# Antfarm Architecture

This document describes the architecture of Antfarm, with a focus on the bidirectional model fallback pattern that optimizes cost and performance.

## Table of Contents

- [Overview](#overview)
- [Bidirectional Model Fallback Pattern](#bidirectional-model-fallback-pattern)
  - [The Problem](#the-problem)
  - [The Solution](#the-solution)
  - [Two-Phase Architecture](#two-phase-architecture)
  - [Sequence Diagram](#sequence-diagram)
- [Key Components](#key-components)
  - [Agent Cron (`src/installer/agent-cron.ts`)](#agent-cron-srcinstalleragent-cronts)
  - [Step Operations (`src/installer/step-ops.ts`)](#step-operations-srcinstallerstep-opsts)
- [Configuration](#configuration)
  - [Workflow-Level Polling Configuration](#workflow-level-polling-configuration)
  - [Per-Agent Polling Overrides](#per-agent-polling-overrides)
  - [Fallback Chain](#fallback-chain-priority-order)
  - [Complete Configuration Example](#complete-configuration-example)
  - [Default Values](#default-values)
  - [Cost Optimization Guidelines](#cost-optimization-guidelines)
  - [Timeouts Explained](#timeouts-explained)
- [Benefits](#benefits)
- [Cooldown-Triggered Retry Mechanism](#cooldown-triggered-retry-mechanism)
  - [Abandoned Step Detection](#abandoned-step-detection)
  - [Cleanup Throttling](#cleanup-throttling)
  - [retry_count vs abandoned_count](#retry_count-vs-abandoned_count)
  - [Loop Step Story Retries](#loop-step-story-retries)
- [Example Cost Comparison](#example-cost-comparison)

## Overview

Antfarm is a workflow orchestration system that uses AI agents to execute tasks. To optimize costs while maintaining performance, Antfarm employs a bidirectional model fallback pattern that differentiates between lightweight polling operations and full work execution.

## Bidirectional Model Fallback Pattern

### The Problem

In traditional workflow systems, agents run expensive AI models continuously to check for pending work. This approach has significant drawbacks:

- **Token Waste**: Expensive models consume tokens even when there's no work to do
- **High Costs**: Each polling cycle incurs the full cost of the capable model
- **Inefficiency**: Most polling cycles return "no work available"

### The Solution

Antfarm implements a two-phase approach that separates the "check for work" operation from the "do work" operation:

1. **Phase 1 (Peek)**: Use a lightweight, inexpensive model to check if work exists
2. **Phase 2 (Work)**: Only spawn the expensive, capable model when there's actual work

This pattern significantly reduces costs by ensuring expensive models are only used when necessary.

### Two-Phase Architecture

#### Phase 1: Polling (Lightweight)

The polling phase uses a minimal prompt and inexpensive model to check for pending work:

```
┌─────────────────────────────────────────────────────────────┐
│  Cron Trigger                                               │
│       │                                                     │
│       ▼                                                     │
│  ┌─────────────┐    peekStep(agentId)    ┌──────────────┐  │
│  │  Polling    │ ───────────────────────►│  Database    │  │
│  │  Agent      │  (cheap model)          │  Query:      │  │
│  │  (cheap)    │ ◄───────────────────────│  COUNT steps │  │
│  └─────────────┘    "HAS_WORK"/"NO_WORK" └──────────────┘  │
│       │                                                     │
│       │ NO_WORK                                             │
│       ▼                                                     │
│   [END - minimal cost]                                      │
│                                                             │
│       │ HAS_WORK                                            │
│       ▼                                                     │
│  claimStep(agentId)                                         │
│  spawn Work Session                                         │
└─────────────────────────────────────────────────────────────┘
```

#### Phase 2: Work Execution (Full Capability)

Only executed when Phase 1 detects work:

```
┌─────────────────────────────────────────────────────────────┐
│  Work Agent (full model)                                    │
│       │                                                     │
│       ▼                                                     │
│  Execute Task                                               │
│       │                                                     │
│       ▼                                                     │
│  step complete "<stepId>"                                   │
│       │                                                     │
│       ▼                                                     │
│   [END - work done]                                         │
└─────────────────────────────────────────────────────────────┘
```

### Sequence Diagram

```
┌─────────┐     ┌──────────────┐     ┌─────────────┐     ┌──────────────┐     ┌──────────┐
│  Cron   │     │ Polling Agent│     │   peekStep  │     │  Work Agent  │     │ claimStep│
└────┬────┘     └──────┬───────┘     └──────┬──────┘     └──────┬───────┘     └────┬─────┘
     │                 │                    │                    │                  │
     │ Trigger         │                    │                    │                  │
     │────────────────►│                    │                    │                  │
     │                 │                    │                    │                  │
     │                 │ peekStep(agentId)  │                    │                  │
     │                 │───────────────────►│                    │                  │
     │                 │                    │                    │                  │
     │                 │                    │ SELECT COUNT(*)    │                  │
     │                 │                    │ FROM steps         │                  │
     │                 │                    │ WHERE status       │                  │
     │                 │                    │ IN ('pending',    │                  │
     │                 │                    │   'waiting')      │                  │
     │                 │                    │                    │                  │
     │                 │  "HAS_WORK" or     │                    │                  │
     │                 │  "NO_WORK"         │                    │                  │
     │                 │◄───────────────────│                    │                  │
     │                 │                    │                    │                  │
     │                 │                    │                    │                  │
     │     ┌───────────┘                    │                    │                  │
     │     │ NO_WORK                        │                    │                  │
     │     ▼                                │                    │                  │
     │  [END - Cost: ~1% of full model]     │                    │                  │
     │                                      │                    │                  │
     │     └───────────────────────────────┐│                    │                  │
     │     │ HAS_WORK                      ││                    │                  │
     │     ▼                               ││                    │                  │
     │  claimStep(agentId)                 ││                    │                  │
     │─────────────────────────────────────│┘                    │                  │
     │                                      │                    │                  │
     │                 ┌───────────────────►│                    │                  │
     │                 │ Spawn Work Session │                    │                  │
     │                 │ (expensive model)  │                    │                  │
     │                 │────────────────────┼───────────────────►│                  │
     │                 │                    │                    │                  │
     │                 │                    │                    │ claimStep        │
     │                 │                    │                    │ (get step JSON)  │
     │                 │                    │                    │─────────────────►│
     │                 │                    │                    │                  │
     │                 │                    │                    │◄─────────────────│
     │                 │                    │                    │  {"stepId": ...} │
     │                 │                    │                    │                  │
     │                 │                    │                    │ Execute work     │
     │                 │                    │                    │────┐             │
     │                 │                    │                    │    │             │
     │                 │                    │                    │◄───┘             │
     │                 │                    │                    │                  │
     │                 │                    │                    │ step complete    │
     │                 │                    │                    │─────────────────►│
     │                 │                    │                    │                  │
     │                 │ Summary of spawn   │                    │                  │
     │                 │◄───────────────────│                    │                  │
     │                 │                    │                    │                  │
     │  HEARTBEAT_OK   │                    │                    │                  │
     │◄────────────────┘                    │                    │                  │
     │                                      │                    │                  │
```

## Key Components

### Agent Cron (`src/installer/agent-cron.ts`)

This module handles the setup and management of agent cron jobs. Key functions:

#### `buildPollingPrompt(workflowId, agentId, workModel?)`

Builds the lightweight polling prompt that instructs the polling agent to:
1. Run `step peek` to check for work (cheap operation)
2. If `NO_WORK`, stop immediately
3. If `HAS_WORK`, run `step claim` and spawn a work session with the full model

The polling prompt is designed to be minimal and inexpensive to execute.

#### `buildWorkPrompt(workflowId, agentId)`

Builds the full work prompt that is passed to the expensive model when actual work is detected. This prompt contains detailed instructions for executing tasks and reporting completion.

#### `setupAgentCrons(workflow)`

Sets up cron jobs for all agents in a workflow. For each agent:
- Creates a cron job with staggered start times (1 minute apart)
- Uses the polling model for Phase 1 (configurable per-agent or workflow-wide)
- Passes the work model name to the polling prompt for Phase 2 spawning

### Step Operations (`src/installer/step-ops.ts`)

This module handles step lifecycle operations. Key functions for the fallback pattern:

#### `peekStep(agentId): PeekResult`

Lightweight check that returns `"HAS_WORK"` or `"NO_WORK"` based on a simple COUNT query. This is the core of Phase 1 polling.

**Key characteristics:**
- Single cheap database query
- No cleanup operations
- No context resolution
- Minimal resource usage

```typescript
export function peekStep(agentId: string): PeekResult {
  const db = getDb();
  const row = db.prepare(
    `SELECT COUNT(*) as cnt FROM steps s
     JOIN runs r ON r.id = s.run_id
     WHERE s.agent_id = ? AND s.status IN ('pending', 'waiting')
       AND r.status = 'running'`
  ).get(agentId) as { cnt: number };
  return row.cnt > 0 ? "HAS_WORK" : "NO_WORK";
}
```

#### `claimStep(agentId): ClaimResult`

Full work claiming operation that:
1. Runs cleanup for abandoned steps (throttled to once per 5 minutes)
2. Finds and claims a pending step
3. Resolves template variables
4. Returns the full step context for execution

This is called by the polling agent only when `peekStep` returns `"HAS_WORK"`.

## Configuration

The model fallback pattern can be configured at multiple levels:

### Workflow-Level Polling Configuration

The top-level `polling` section in `workflow.yml` defines defaults for all agents in the workflow:

```yaml
id: feature-dev
name: Feature Development Workflow
version: 5

polling:
  model: gpt-4o-mini        # Model used for polling (Phase 1)
  timeoutSeconds: 120       # Timeout for polling sessions

agents:
  - id: developer
    model: claude-3-5-sonnet  # Model used for work (Phase 2)
    # Inherits polling.model = gpt-4o-mini
    # Inherits polling.timeoutSeconds = 120
```

#### Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `polling.model` | string | `"default"` | The AI model used for polling sessions. Should be a lightweight, inexpensive model. |
| `polling.timeoutSeconds` | number | `120` | Maximum duration (in seconds) for a polling session before it's terminated. |

### Per-Agent Polling Overrides

Individual agents can override the workflow-level polling settings:

```yaml
agents:
  - id: developer
    name: Developer
    model: claude-3-5-sonnet      # Full work model
    pollingModel: gpt-4o-mini     # Override: use this for polling
    # Inherits polling.timeoutSeconds from workflow

  - id: verifier
    name: Verifier
    model: gpt-4o                 # Full work model
    pollingModel: gpt-4o-mini     # Override polling model
    # Can also override timeout via workflow-level config
```

#### Agent-Level Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `agent.model` | string | required | The AI model used when this agent executes actual work (Phase 2). |
| `agent.pollingModel` | string | (inherited) | Overrides `polling.model` for this specific agent. |

### Fallback Chain (Priority Order)

When determining which model to use for polling, Antfarm follows this fallback chain:

```
agent.pollingModel → workflow.polling.model → "default"
```

1. **First**: `agent.pollingModel` — if specified on the agent, use it
2. **Second**: `workflow.polling.model` — if specified at workflow level, use it
3. **Third**: `"default"` — use the system default model

This allows flexible configuration:
- Set a workflow-wide default for consistency
- Override specific agents that need different polling behavior
- Rely on system defaults for simple workflows

### Complete Configuration Example

```yaml
id: my-workflow
name: My Workflow
version: 1

# Workflow-level defaults
polling:
  model: gpt-4o-mini        # Cheap model for polling
  timeoutSeconds: 120       # 2 minute timeout

agents:
  # Developer uses workflow defaults
  - id: developer
    name: Developer
    model: claude-3-5-sonnet
    role: coding
    workspace:
      baseDir: agents/developer
      files:
        AGENTS.md: agents/developer/AGENTS.md

  # Verifier uses same polling model but shorter timeout
  - id: verifier
    name: Verifier
    model: gpt-4o
    pollingModel: gpt-4o-mini   # Explicit (same as default)
    role: verification
    workspace:
      baseDir: agents/verifier
      files:
        AGENTS.md: agents/verifier/AGENTS.md

  # Planner uses a different, cheaper polling model
  - id: planner
    name: Planner
    model: claude-3-5-sonnet
    pollingModel: gpt-3.5-turbo  # Override: even cheaper for simple checks
    role: analysis
    workspace:
      baseDir: agents/planner
      files:
        AGENTS.md: agents/planner/AGENTS.md

steps:
  - id: plan
    agent: planner
    input: "Plan the work..."
    expects: "STATUS: done"
```

### Default Values

- **Polling Model**: `default` (typically mapped to a lightweight model)
- **Work Model**: Configured per-agent or workflow default
- **Polling Timeout**: 120 seconds
- **Work Timeout**: 30 minutes (configurable)
- **Cron Interval**: 5 minutes (configurable via `cron.interval_ms`)

### Cost Optimization Guidelines

When configuring polling models:

1. **Choose lightweight models** — Models like `gpt-4o-mini` or `gpt-3.5-turbo` are ideal for polling
2. **Keep timeouts short** — Polling should complete quickly (30-120 seconds); work sessions need longer
3. **Use per-agent overrides sparingly** — Only override when an agent has special polling requirements
4. **Consider workload patterns** — High-frequency polling benefits more from cheaper models

### Timeouts Explained

- **Polling timeout** (`polling.timeoutSeconds`): How long the lightweight polling agent runs
  - Default: 120 seconds (2 minutes)
  - Recommended: 60-180 seconds
  - Polling is simple work-checking; should complete quickly

- **Work timeout** (internal, 30 minutes): How long the full work session can run
  - Set via `timeoutSeconds` on agent (different from polling)
  - Work sessions execute actual tasks and need more time

## Benefits

The bidirectional model fallback pattern provides:

1. **Cost Optimization**: Polling with cheap models reduces token costs by ~90-99%
2. **Performance**: Work sessions start immediately when work is detected
3. **Scalability**: More agents can be deployed cost-effectively
4. **Flexibility**: Different model combinations for different agent roles
5. **Reliability**: Automatic fallback ensures work is always picked up

## Example Cost Comparison

Assuming:
- Polling model cost: $0.15 per 1M tokens (GPT-4o-mini)
- Work model cost: $3.00 per 1M tokens (Claude 3.5 Sonnet)
- 100 polling cycles per hour
- Work detected 10% of the time

| Approach | Avg Cost per Hour |
|----------|-------------------|
| Always use work model | $30.00 |
| Two-phase fallback | $0.75 (95% savings) |

The savings increase with the capability gap between polling and work models.

## Cooldown-Triggered Retry Mechanism

Antfarm includes a robust retry mechanism that handles both explicit failures and "abandoned" steps—cases where an agent claimed work but never completed it (e.g., due to crashes, network issues, or timeouts). This is implemented via the `cleanupAbandonedSteps()` function in `src/installer/step-ops.ts`.

### Abandoned Step Detection

A step is considered "abandoned" when it has been in the `running` status for too long without updates. The detection threshold is calculated as:

```
ABANDONED_THRESHOLD_MS = (max_role_timeout_seconds + 5 minutes) × 1000
```

Where `max_role_timeout_seconds` is the maximum timeout configured for any agent role in the workflow. The 5-minute buffer provides grace time for network latency and cleanup operations.

The detection query identifies steps where:
- `status = 'running'`
- Time since last `updated_at` exceeds the threshold

This check runs automatically during `claimStep()` and can also be invoked independently by medic/health-check crons.

### Cleanup Throttling

To prevent database overload, cleanup is throttled to run **at most once every 5 minutes** across all agents:

```typescript
const CLEANUP_THROTTLE_MS = 5 * 60 * 1000; // 5 minutes
let lastCleanupTime = 0;

function claimStep(agentId: string): ClaimResult {
  const now = Date.now();
  if (now - lastCleanupTime >= CLEANUP_THROTTLE_MS) {
    cleanupAbandonedSteps();
    lastCleanupTime = now;
  }
  // ... continue with claiming
}
```

This throttle is shared globally across all `claimStep()` calls, ensuring that even with many agents, cleanup runs at most once per 5-minute window.

### retry_count vs abandoned_count

Antfarm distinguishes between two types of retries:

| Counter | Incremented When | Max Value | Purpose |
|---------|------------------|-----------|---------|
| `retry_count` | Agent explicitly calls `failStep()` (work failed) | `max_retries` (configurable per step) | Tracks intentional work failures |
| `abandoned_count` | Step detected as abandoned (agent disappeared) | `MAX_ABANDON_RESETS = 5` | Tracks transient/agent failures |

**Why separate counters?**
- **retry_count**: Increments when work is attempted but fails (e.g., tests fail, build errors). This indicates a problem with the work itself.
- **abandoned_count**: Increments when an agent vanishes without completing. This indicates infrastructure/transient issues, not work quality issues.

Abandoned steps get more chances (`MAX_ABANDON_RESETS = 5`) than explicit failures because abandonment usually indicates temporary issues (network blip, agent restart) rather than fundamental problems with the work.

When a step exceeds `MAX_ABANDON_RESETS`, it is marked as `failed` and the run fails:

```typescript
if (newAbandonCount >= MAX_ABANDON_RESETS) {
  // Fail the step and run
  UPDATE steps SET status = 'failed', ...
  UPDATE runs SET status = 'failed', ...
}
```

### Loop Step Story Retries

Loop steps have special retry behavior because they process multiple stories. The retry logic differs based on context:

#### Per-Story Retries (Inside Loop)

When a loop step is processing a specific story and gets abandoned:
- The **story's** `retry_count` is incremented (not the step's)
- The story is reset to `pending` status
- The step's `current_story_id` is cleared
- The step itself returns to `pending` for the next story attempt

```typescript
if (step.type === 'loop' && step.current_story_id) {
  const newRetry = story.retry_count + 1;
  if (newRetry > story.max_retries) {
    // Fail the story, step, and run
  } else {
    // Reset story to pending for retry
    UPDATE stories SET status = 'pending', retry_count = ?
    UPDATE steps SET status = 'pending', current_story_id = NULL
  }
}
```

#### Per-Step Retries (No Active Story)

When a loop step is abandoned without an active story (e.g., during initialization or between stories):
- The **step's** `abandoned_count` is incremented
- Follows standard abandonment logic

This distinction ensures that:
1. Each story gets its own retry budget independent of other stories
2. A flaky story doesn't consume the step's abandonment tolerance
3. Infrastructure issues (step abandonment) are tracked separately from work quality issues (story retries)

### Stuck Pipeline Recovery

The cleanup mechanism also recovers "stuck" pipelines where:
- A loop step completed (`status = 'done'`)
- No subsequent steps are `pending` or `running`
- But later steps exist in `waiting` status

In this case, `advancePipeline()` is automatically invoked to continue execution.

### Abandoned Story Cleanup

Stories can also be abandoned if an agent crashes while processing them. The cleanup:
- Resets abandoned `running` stories back to `pending`
- Does **not** increment `retry_count` (abandonment ≠ failure)
- Allows the story to be picked up by the next available agent

This ensures that transient agent failures don't waste story retry budgets.

## Benefits
