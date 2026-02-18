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
- [Benefits](#benefits)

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

### Workflow Level (in `workflow.yml`)

```yaml
polling:
  model: "gpt-4o-mini"      # Default polling model (cheap)
  timeoutSeconds: 120       # Polling session timeout

agents:
  - id: developer
    model: "claude-3-5-sonnet"  # Full work model (capable)
    # Inherits workflow polling settings
```

### Agent Level

```yaml
agents:
  - id: developer
    model: "claude-3-5-sonnet"      # Full work model
    pollingModel: "gpt-4o-mini"     # Override polling model
```

### Default Values

- **Polling Model**: `default` (typically mapped to a lightweight model)
- **Work Model**: Configured per-agent or workflow default
- **Polling Timeout**: 120 seconds
- **Work Timeout**: 30 minutes (configurable)
- **Cron Interval**: 5 minutes (configurable via `cron.interval_ms`)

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
