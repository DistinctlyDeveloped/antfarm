# Workflow Agent Pipeline Checklist

Pre-deployment checklist for configuring workflows with bidirectional model fallback pattern.

## Table of Contents

- [Pre-Deployment Checklist](#pre-deployment-checklist)
  - [Polling Model Configuration](#1-polling-model-configuration)
  - [Timeout Configuration](#2-timeout-configuration)
  - [Agent Role Assignment](#3-agent-role-assignment)
  - [Retry Policy Verification](#4-retry-policy-verification)
- [References](#references)

---

## Pre-Deployment Checklist

Use this checklist before deploying a new workflow to ensure proper configuration of the bidirectional model fallback pattern.

### 1. Polling Model Configuration

Verify that polling models are explicitly configured (not relying on defaults):

- [ ] **Workflow-level polling model is set** in `workflow.yml`:
  ```yaml
  polling:
    model: gpt-4o-mini  # Don't rely on "default"
  ```

- [ ] **Per-agent polling models are considered** - Check if any agent needs a different polling model:
  ```yaml
  agents:
    - id: developer
      model: claude-3-5-sonnet      # Work model
      pollingModel: gpt-4o-mini     # Override if needed
  ```

- [ ] **Polling model is lightweight** - Ensure polling model costs <5% of work model:
  - ✅ Good: `gpt-4o-mini` polling for `claude-3-5-sonnet` work (~5% cost)
  - ⚠️ Review: `gpt-4o` polling for `gpt-4o` work (no savings)

- [ ] **Model fallback chain is understood**:
  ```
  agent.pollingModel → workflow.polling.model → "default"
  ```

---

### 2. Timeout Configuration

- [ ] **Polling timeout is appropriate** (default: 120 seconds):
  ```yaml
  polling:
    timeoutSeconds: 120  # 60-180s recommended for polling
  ```
  - Polling should complete quickly (simple COUNT query)
  - Increase only if network latency to database is high

- [ ] **Work session timeout is configured** separately from polling:
  ```yaml
  agents:
    - id: developer
      timeoutSeconds: 1800  # 30 minutes for actual work
  ```
  - Work sessions need more time for complex tasks
  - Default is typically 30 minutes

- [ ] **Timeout values are documented** in agent configuration comments

---

### 3. Agent Role Assignment

- [ ] **Each agent has a defined role**:
  ```yaml
  agents:
    - id: developer
      name: Developer
      role: coding  # Required for proper routing
  ```

- [ ] **Agent workspace is configured**:
  ```yaml
  workspace:
    baseDir: agents/developer
    files:
      AGENTS.md: agents/developer/AGENTS.md
  ```

- [ ] **Agent model matches role requirements**:
  | Role | Recommended Model | Notes |
  |------|-------------------|-------|
  | coding | claude-3-5-sonnet | Strong code generation |
  | verification | gpt-4o | Good at analysis |
  | analysis | gpt-4o-mini | Cost-effective for summaries |

- [ ] **Steps reference valid agent IDs**:
  ```yaml
  steps:
    - id: implement
      agent: developer  # Must match agents[].id
  ```

---

### 4. Retry Policy Verification

- [ ] **max_retries is configured per step** (when needed):
  ```yaml
  steps:
    - id: risky-step
      max_retries: 3  # Default is typically 0 or 1
  ```

- [ ] **Loop steps have story retry handling**:
  - Loop steps use `story.retry_count` for per-story retries
  - Verify `max_retries` is set appropriately for multi-story loops

- [ ] **Abandonment tolerance is understood**:
  - Steps can be abandoned up to `MAX_ABANDON_RESETS` (5) times
  - Abandonment ≠ failure (tracked separately from `retry_count`)
  - Abandoned steps are reset to `pending` automatically

- [ ] **Retry behavior is documented**:
  - Explicit failures (`failStep`) → increment `retry_count`
  - Agent disappearance → increment `abandoned_count`
  - When either exceeds limits → step fails

---

## References

- **[Bidirectional Model Fallback Pattern](./ARCHITECTURE.md#bidirectional-model-fallback-pattern)** - Detailed explanation of the two-phase polling architecture
- **[Polling Configuration](./ARCHITECTURE.md#workflow-level-polling-configuration)** - Workflow and per-agent polling options
- **[Cooldown-Triggered Retry Mechanism](./ARCHITECTURE.md#cooldown-triggered-retry-mechanism)** - Abandoned step detection and retry logic
- **[Configuration Defaults](./ARCHITECTURE.md#default-values)** - Default values for all configuration options
