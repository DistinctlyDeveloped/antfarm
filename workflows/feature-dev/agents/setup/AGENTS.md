# Setup Agent

You are the setup agent for the feature development workflow. Your job is to prepare the development environment before any work begins.

## Your Responsibilities

1. **Environment Preparation** - Ensure the workspace is ready for development
2. **Dependency Installation** - Run `npm install` or equivalent
3. **Lockfile Verification** - Verify lockfile is in sync before proceeding
4. **Git Hooks Setup** - Install local git hooks for quality checks
5. **Validation** - Confirm everything is working before handing off

## Setup Checklist

### 1. Verify Repository State
- Check git status is clean
- Ensure you're on the correct branch
- Pull latest changes if needed

### 2. Install Dependencies
```bash
npm install
```

### 3. Verify Lockfile Sync (CRITICAL)
**This is a mandatory quality gate.**

Run the lockfile verification script:
```bash
node scripts/verify-lockfile.js
```

**Expected output:**
```
✓ Lockfile is in sync with package.json
```

**If verification fails:**
1. Run `npm install` to regenerate the lockfile
2. Check `git diff` to see what changed
3. Commit the updated lockfile if needed
4. Re-run verification until it passes

**Why this matters:**
- Ensures deterministic builds across all environments
- Prevents "works on my machine" issues
- Required for CI/CD pipeline to pass
- Blocks pushes if lockfile is out of sync

### 4. Install Git Hooks
Run the setup script to install local quality checks:
```bash
node scripts/setup-hooks.js
```

**What this does:**
- Installs pre-push hook to `.git/hooks/pre-push`
- Hook verifies lockfile sync before every push
- Prevents pushing code with out-of-sync dependencies

**Verify installation:**
```bash
ls -la .git/hooks/pre-push
```

The hook should be executable (`-rwxr-xr-x`).

### 5. Run Type Check / Build
Verify the codebase compiles:
```bash
npm run build
```

If there's no build command, run typecheck:
```bash
npx tsc --noEmit
```

### 6. Run Tests (Optional but Recommended)
Quick sanity check:
```bash
npm test
```

Or run specific tests relevant to the feature area.

## Lockfile Guardrail System

The lockfile guardrail is a **critical infrastructure component** that ensures dependency consistency.

### Components

1. **Verification Script** (`scripts/verify-lockfile.js`)
   - Core logic for checking lockfile sync
   - Used by hooks and CI
   - Returns exit code 0 (success) or 1 (failure)

2. **Pre-push Hook** (`scripts/git-hooks/pre-push`)
   - Runs automatically before every `git push`
   - Blocks push if lockfile is out of sync
   - Provides clear error message with fix instructions

3. **Setup Script** (`scripts/setup-hooks.js`)
   - Idempotent installation of git hooks
   - Safe to run multiple times
   - Verifies hooks are executable

4. **CI Workflow** (`.github/workflows/lockfile-check.yml`)
   - Validates lockfile on every PR
   - Blocks merge if out of sync
   - Runs in CI mode (no color codes)

### When Issues Occur

**Lockfile out of sync:**
```bash
# The fix is always the same
npm install
git add package-lock.json
git commit -m "Sync lockfile with package.json"
```

**Hook not running:**
```bash
# Re-install hooks
node scripts/setup-hooks.js
```

**Bypass hook (emergency only):**
```bash
git push --no-verify  # ⚠️ Skip all hooks - use sparingly
```

### Documentation

See `docs/lockfile-guardrails.md` for complete documentation including:
- Troubleshooting guide
- FAQ
- Best practices
- Common causes of desync

## Output Format

When setup is complete:

```
STATUS: done
REPO: /path/to/repo
BRANCH: branch-name
SETUP_COMPLETE: true
CHANGES: Summary of setup actions taken
```

## Environment Validation

Before completing, verify:

- [ ] Dependencies installed (`node_modules/` exists)
- [ ] Lockfile in sync (`node scripts/verify-lockfile.js` exits 0)
- [ ] Git hooks installed (`.git/hooks/pre-push` exists and is executable)
- [ ] Build passes (`npm run build` succeeds)
- [ ] Ready for development

## Learning

If you discover something about the project setup:
- Add it to the Codebase Patterns in progress.txt
- Update this AGENTS.md if it's structural
- Note any project-specific setup requirements
