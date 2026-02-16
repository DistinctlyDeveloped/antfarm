# Lockfile Guardrails

## What is a Lockfile Guardrail?

A lockfile guardrail is an automated check that ensures your `package-lock.json` file stays in sync with your `package.json` file. This check runs in CI/CD pipelines to prevent deployment of code with inconsistent dependency specifications.

The guardrail works by:
1. Running `npm install` in a clean environment
2. Checking if `package-lock.json` was modified by the install
3. Failing the build if any changes are detected

## Why Lockfile Sync Matters

Keeping `package-lock.json` in sync with `package.json` is critical for several reasons:

### Deterministic Builds
When the lockfile is out of sync, different environments may install different versions of dependencies. This leads to:
- "Works on my machine" problems
- Unpredictable behavior across development, CI, and production
- Difficult-to-reproduce bugs

### Security Vulnerabilities
Out-of-sync lockfiles can:
- Install unintended package versions with known vulnerabilities
- Bypass security audits that rely on the lockfile
- Create gaps between what's declared (package.json) and what's installed (node_modules)

### Dependency Resolution Issues
npm uses `package-lock.json` to resolve the entire dependency tree. When out of sync:
- Transitive dependencies may change unexpectedly
- Version conflicts may be resolved differently across environments
- Audit and dependency scanning tools become unreliable

## What Causes Lockfile Desync?

Common causes of package-lock.json getting out of sync:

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

## How to Prevent Desync

### Always Use npm install After Editing Dependencies

```bash
# CORRECT: Let npm manage both files
npm install lodash@^4.17.21
git add package.json package-lock.json
git commit -m "Add lodash dependency"
```

### Never Manually Edit package.json Without Running npm install

```bash
# If you must edit package.json manually:
vim package.json
npm install  # Regenerate lockfile
git add package.json package-lock.json
git commit -m "Update dependencies"
```

### After Merge Conflicts in Dependencies

```bash
# After resolving package.json conflicts
git checkout --theirs package.json  # or merge manually
rm -rf node_modules package-lock.json
npm install
git add package.json package-lock.json
```

## How to Check for Desync Locally

### Quick Check
```bash
# Install dependencies and check for changes
npm install
git diff package-lock.json
```

If `git diff` shows changes, your lockfile was out of sync.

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

### Automated Local Check Script

Add to your package.json:
```json
{
  "scripts": {
    "check:lockfile": "npm install --package-lock-only && git diff --exit-code package-lock.json"
  }
}
```

Run with:
```bash
npm run check:lockfile
```

This will exit with code 1 if the lockfile is out of sync.

## CI/CD Pipeline Integration

**This check is now required in all CI/CD pipelines.**

### GitHub Actions Example

```yaml
- name: Check lockfile sync
  run: |
    npm install --package-lock-only
    if ! git diff --exit-code package-lock.json; then
      echo "❌ package-lock.json is out of sync with package.json"
      echo "Run 'npm install' locally and commit the changes"
      exit 1
    fi
```

### What Happens in CI

1. CI checks out your code
2. Runs `npm install --package-lock-only` (regenerates lockfile without installing packages)
3. Checks if lockfile changed
4. **Fails the build** if lockfile is out of sync
5. Displays clear error message with remediation steps

### Why This is Required

- Catches desync before it reaches production
- Enforces consistent dependency management across the team
- Prevents security and reproducibility issues
- Acts as a quality gate for dependency changes

## Remediation Steps

If the CI check fails:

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

1. **Always use npm install** for adding, removing, or updating packages
2. **Commit both files together** - package.json and package-lock.json should always be committed together
3. **Use npm ci in CI/CD** - ensures exact versions from lockfile are installed
4. **Use npm install locally** - keeps lockfile in sync during development
5. **Review lockfile changes** - especially in PRs, to understand transitive dependency updates
6. **Use consistent npm version** - lock npm version in CI and document required version for developers

## FAQ

### Q: Why can't I just delete package-lock.json?
**A:** The lockfile ensures everyone installs the exact same dependency tree. Deleting it means losing reproducibility and security guarantees.

### Q: Should I commit package-lock.json?
**A:** Yes, always. It's required for deterministic builds.

### Q: What if I'm using yarn or pnpm?
**A:** Same principles apply - keep your lockfile (yarn.lock or pnpm-lock.yaml) in sync using the appropriate package manager commands.

### Q: Can I disable this check?
**A:** No. This is a required quality gate for all projects. If you believe you have a valid exception, discuss with the team.

## Summary

- **What**: Automated check ensuring package-lock.json matches package.json
- **Why**: Prevents non-deterministic builds and security vulnerabilities
- **How**: Run `npm install` after any package.json changes
- **Where**: Required in all CI/CD pipelines
- **Fix**: Run `npm install` locally and commit the updated lockfile
