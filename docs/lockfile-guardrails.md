# Lockfile Guardrail System

The lockfile guardrail system ensures that `package-lock.json` stays in sync with `package.json` by providing both local development checks and CI/CD validation.

## Overview

The guardrail system consists of:

1. **Verification Script** (`scripts/verify-lockfile.js`) - Core logic for checking lockfile sync
2. **Pre-push Hook** (`scripts/git-hooks/pre-push`) - Local check before pushing code
3. **Setup Script** (`scripts/setup-hooks.js`) - Installs git hooks for local development
4. **CI Workflow** (`.github/workflows/lockfile-check.yml`) - Validates lockfile in pull requests

## What the Guardrail Does

The guardrail verifies that every dependency declared in `package.json` has a corresponding entry in `package-lock.json`. It:

- Parses `package.json` and extracts all dependencies (production, dev, optional, peer)
- Checks `package-lock.json` for matching entries
- Handles both lockfile v2 and v3 formats
- Provides clear error messages with remediation steps

## Why Lockfile Sync Matters

### Deterministic Builds
Without synchronized lockfiles, different environments may resolve dependencies differently:
- "Works on my machine" problems
- Unpredictable behavior across development, CI, and production
- Difficult-to-reproduce bugs

### Security
Out-of-sync lockfiles can:
- Install unintended package versions with known vulnerabilities
- Bypass security audits that rely on the lockfile
- Create gaps between declared and installed dependencies

### Team Consistency
Automated checks ensure all team members follow the same dependency management practices.

## What Causes Lockfile Desync

### Manual package.json Edits
```bash
# BAD: Editing package.json directly
vim package.json  # Add "lodash": "^4.17.21"
git add package.json package-lock.json
git commit -m "Add lodash"
# package-lock.json is now out of sync!
```

### Using `npm install` vs `npm ci`
- `npm install`: Updates lockfile if needed (use during development)
- `npm ci`: Installs from lockfile without modifying it (use in CI)
- Editing package.json then running `npm ci` in CI will cause desync

### Merge Conflicts
- Resolving package.json conflicts without regenerating lockfile
- Accepting one side of a lockfile conflict without verifying it matches package.json

### Different npm Versions
- Different npm versions may generate different lockfile formats
- Always use a consistent npm version across environments

## Local Setup

### Quick Setup

Run the setup script to install git hooks:

```bash
node scripts/setup-hooks.js
```

Or if you have it configured in package.json:

```bash
npm run setup:hooks
```

### What the Setup Script Does

The setup script (`scripts/setup-hooks.js`):

1. Copies hooks from `scripts/git-hooks/` to `.git/hooks/`
2. Makes them executable
3. Verifies installation success

The script is **idempotent** - safe to run multiple times. It will overwrite existing hooks with the latest versions.

### Manual Setup

If you prefer to install hooks manually:

```bash
cp scripts/git-hooks/pre-push .git/hooks/pre-push
chmod +x .git/hooks/pre-push
```

## How the Pre-push Hook Works

Once installed, the pre-push hook automatically runs before every `git push`:

```bash
$ git push origin main
Running pre-push hook...

✓ Lockfile is in sync with package.json

✓ Lockfile check passed
✓ Push allowed

Enumerating objects: 5, done.
...
```

If the lockfile is out of sync:

```bash
$ git push origin main
Running pre-push hook...

✗ Lockfile is out of sync with package.json

Missing dependencies in lockfile:
  - lodash@^4.17.21

To fix this, run:
  npm install

Then commit the updated package-lock.json

✗ Push blocked: Lockfile is out of sync
Please run 'npm install' and commit the updated package-lock.json
error: failed to push some refs to 'origin'
```

## How to Check for Desync Locally

### Quick Check
```bash
# Run the verification script
node scripts/verify-lockfile.js
```

### Clean Room Check (More Reliable)
```bash
# Remove lockfile and node_modules
rm -rf node_modules package-lock.json

# Regenerate from package.json
npm install

# Check if anything changed
git diff package-lock.json
```

If there are differences, commit them:
```bash
git add package-lock.json
git commit -m "Sync lockfile with package.json"
```

## CI/CD Pipeline Integration

The lockfile check runs automatically on all pull requests targeting `main` or `master`.

### GitHub Actions Workflow

The workflow (`.github/workflows/lockfile-check.yml`) runs on every PR:

```yaml
name: Lockfile Sync Check

on:
  pull_request:
    branches:
      - main
      - master

jobs:
  lockfile-sync:
    name: Verify lockfile is in sync
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - run: node scripts/verify-lockfile.js
```

### CI Behavior

- **Pass**: Lockfile is in sync → PR can proceed
- **Fail**: Lockfile is out of sync → PR is blocked until fixed

The CI runs in non-interactive mode (no color codes) for cleaner log output.

## Using the Verification Script Directly

### Command Line

```bash
# Check current directory
node scripts/verify-lockfile.js

# Check specific project
node scripts/verify-lockfile.js
# (run from project root)
```

### Programmatic Usage

```javascript
import { verifyLockfileSync } from './scripts/verify-lockfile.js';

const result = verifyLockfileSync('/path/to/project');

if (result.inSync) {
  console.log('Lockfile is valid');
} else {
  console.error('Lockfile issue:', result.message);
  console.log('Fix:', result.fixMessage);
}
```

The function returns:
- `inSync` (boolean): Whether lockfile matches package.json
- `exitCode` (number): 0 for success, 1 for failure
- `message` (string): Human-readable status message
- `fixMessage` (string|null): Instructions to fix any issues

## Remediation Steps

If the CI check or pre-push hook fails:

1. **Pull the latest changes** from your branch
2. **Run npm install** locally:
   ```bash
   npm install
   ```
3. **Check what changed**:
   ```bash
   git diff package-lock.json
   ```
4. **Commit the updated lockfile**:
   ```bash
   git add package-lock.json
   git commit -m "Sync lockfile with package.json"
   git push
   ```
5. **Re-run CI** - it should now pass

## Best Practices

### Always Commit Both Files

When updating dependencies, commit both files together:

```bash
npm install lodash
# Don't do this:
git add package.json
# Do this:
git add package.json package-lock.json
git commit -m "Add lodash dependency"
```

### Use npm install, Not npm ci, for Updates

- `npm install`: Updates lockfile when package.json changes (use during development)
- `npm ci`: Installs from lockfile without modifying it (use in CI/CD)

### After Merge Conflicts

If you encounter merge conflicts in package-lock.json:

```bash
# Accept the package.json resolution
git checkout --ours package.json  # or --theirs
git add package.json

# Regenerate lockfile
rm package-lock.json
npm install
git add package-lock.json
git commit -m "Resolve dependency conflicts"
```

### Consistent npm Version

Different npm versions may generate different lockfile formats. Document the required npm version:

```json
{
  "engines": {
    "npm": ">=10.0.0"
  }
}
```

## Troubleshooting

### "Lockfile is out of sync" Error

**Symptoms**: Pre-push hook or CI fails with "Lockfile is out of sync"

**Cause**: Dependencies in package.json don't have matching entries in package-lock.json

**Fix**:
```bash
npm install
git add package-lock.json
git commit -m "Sync lockfile with package.json"
git push
```

### "package.json not found" Error

**Symptoms**: Script fails with "package.json not found"

**Cause**: Running the script from wrong directory or project missing package.json

**Fix**: Ensure you're in the project root directory when running the script.

### "package-lock.json not found" Error

**Symptoms**: Script fails with "package-lock.json not found"

**Cause**: Lockfile was deleted or never generated

**Fix**:
```bash
npm install
```

### "Failed to parse" Error

**Symptoms**: Script fails with JSON parsing errors

**Cause**: Malformed package.json or package-lock.json

**Fix**:
```bash
# Validate JSON syntax
node -e "JSON.parse(require('fs').readFileSync('package.json'))"

# Regenerate lockfile if corrupted
rm package-lock.json
npm install
```

### Hook Not Running

**Symptoms**: Push succeeds without running lockfile check

**Cause**: Hook not installed or not executable

**Fix**:
```bash
# Re-run setup
node scripts/setup-hooks.js

# Check hook exists and is executable
ls -la .git/hooks/pre-push

# Make executable if needed
chmod +x .git/hooks/pre-push
```

### Bypassing the Hook (Emergency Only)

If you absolutely need to push without the hook:

```bash
git push --no-verify origin main
```

⚠️ **Warning**: This skips all pre-push hooks. Only use in emergencies and fix the lockfile immediately after.

## FAQ

### Q: Why can't I just delete package-lock.json?
**A:** The lockfile ensures everyone installs the exact same dependency tree. Deleting it means losing reproducibility and security guarantees.

### Q: Should I commit package-lock.json?
**A:** Yes, always. It's required for deterministic builds.

### Q: What if I'm using yarn or pnpm?
**A:** Same principles apply - keep your lockfile (yarn.lock or pnpm-lock.yaml) in sync using the appropriate package manager commands.

### Q: Can I disable this check?
**A:** No. This is a required quality gate for all projects. If you believe you have a valid exception, discuss with the team.

## File Structure

```
scripts/
├── verify-lockfile.js      # Core verification logic
├── setup-hooks.js          # Hook installation script
└── git-hooks/
    └── pre-push            # Pre-push hook template

.github/workflows/
└── lockfile-check.yml      # CI workflow
```

## Summary

| Component | Purpose | When It Runs |
|-----------|---------|--------------|
| `verify-lockfile.js` | Core verification logic | Direct execution, imported by hooks |
| `pre-push` hook | Block pushes with out-of-sync lockfile | Every `git push` |
| `setup-hooks.js` | Install hooks for local development | One-time setup, re-run to update |
| CI workflow | Validate lockfile in PRs | Every pull request |

The guardrail system ensures dependency consistency across your entire development workflow.
