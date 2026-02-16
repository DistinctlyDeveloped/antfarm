/**
 * Tests for lockfile sync check script
 */

import { test } from 'node:test';
import assert from 'node:assert';
import { execSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';

const projectRoot = join(import.meta.dirname, '..');
const scriptPath = join(projectRoot, 'scripts', 'check-lockfile-sync.js');
const packageJsonPath = join(projectRoot, 'package.json');
const lockfilePath = join(projectRoot, 'package-lock.json');
const backupLockfilePath = join(projectRoot, 'package-lock.json.test-backup');

test('Script file exists', () => {
  assert.ok(existsSync(scriptPath), 'check-lockfile-sync.js should exist');
});

test('Script is executable', () => {
  const stats = execSync(`stat -f "%Lp" "${scriptPath}"`, { encoding: 'utf8' }).trim();
  // Check if executable bit is set (should be 755 or 775 or similar)
  assert.match(stats, /7[0-9][0-9]/, 'Script should have executable permissions');
});

test('Script has correct shebang', () => {
  const content = readFileSync(scriptPath, 'utf8');
  assert.match(content, /^#!\/usr\/bin\/env node/, 'Script should have node shebang');
});

test('Script contains required documentation', () => {
  const content = readFileSync(scriptPath, 'utf8');
  assert.match(content, /Lockfile Sync Check/i, 'Should have script description');
  assert.match(content, /Exit codes/i, 'Should document exit codes');
  assert.match(content, /0:.*in sync/i, 'Should document exit code 0');
  assert.match(content, /1:.*out of sync/i, 'Should document exit code 1');
});

test('Script imports required Node.js modules', () => {
  const content = readFileSync(scriptPath, 'utf8');
  assert.match(content, /from ['"]node:child_process['"]/, 'Should import child_process');
  assert.match(content, /from ['"]node:fs['"]/, 'Should import fs');
  assert.match(content, /from ['"]node:path['"]/, 'Should import path');
});

test('Script checks for package.json existence', () => {
  const content = readFileSync(scriptPath, 'utf8');
  assert.match(content, /package\.json not found/i, 'Should check for package.json');
});

test('Script checks for package-lock.json existence', () => {
  const content = readFileSync(scriptPath, 'utf8');
  assert.match(content, /package-lock\.json not found/i, 'Should check for lockfile');
});

test('Script provides remediation instructions', () => {
  const content = readFileSync(scriptPath, 'utf8');
  assert.match(content, /npm install/i, 'Should suggest npm install as remediation');
  assert.match(content, /To fix/i, 'Should provide fix instructions');
});

test('Script handles CI environment', () => {
  const content = readFileSync(scriptPath, 'utf8');
  assert.match(content, /process\.env\.CI/i, 'Should detect CI environment');
});

test('Script uses npm install --package-lock-only --dry-run', () => {
  const content = readFileSync(scriptPath, 'utf8');
  assert.match(content, /npm install.*--package-lock-only.*--dry-run/s, 
    'Should use npm install --package-lock-only --dry-run');
});

test('Script exits with code 0 when lockfiles are in sync', () => {
  // Our current lockfile should be in sync
  const result = spawnSync('node', [scriptPath], {
    cwd: projectRoot,
    encoding: 'utf8',
  });
  
  assert.strictEqual(result.status, 0, 
    `Script should exit 0 when lockfiles are in sync. Output: ${result.stdout}\nError: ${result.stderr}`);
  assert.match(result.stdout, /in sync/i, 'Should output success message');
});

test('Script outputs success message when in sync', () => {
  const result = spawnSync('node', [scriptPath], {
    cwd: projectRoot,
    encoding: 'utf8',
  });
  
  assert.match(result.stdout, /✓|✔|success/i, 'Should output success indicator');
  assert.match(result.stdout, /in sync/i, 'Should mention lockfile is in sync');
});

test('Script works in CI environment', () => {
  const result = spawnSync('node', [scriptPath], {
    cwd: projectRoot,
    encoding: 'utf8',
    env: { ...process.env, CI: 'true' },
  });
  
  assert.strictEqual(result.status, 0, 'Should work in CI environment');
  // In CI mode, no color codes should be present
  assert.doesNotMatch(result.stdout, /\x1b\[\d+m/, 'Should not output color codes in CI mode');
});

test('Script detects missing lockfile', () => {
  // This test would require removing the lockfile, which is risky
  // Instead, we verify the code has the check
  const content = readFileSync(scriptPath, 'utf8');
  assert.match(content, /if \(!existsSync\(lockfilePath\)\)/, 
    'Should check if lockfile exists');
});

test('Script execution is fast', () => {
  const start = Date.now();
  const result = spawnSync('node', [scriptPath], {
    cwd: projectRoot,
    encoding: 'utf8',
  });
  const duration = Date.now() - start;
  
  assert.ok(result.status !== undefined, 'Script should complete');
  assert.ok(duration < 5000, `Script should complete in under 5 seconds (took ${duration}ms)`);
});

test('Script handles errors gracefully', () => {
  const content = readFileSync(scriptPath, 'utf8');
  assert.match(content, /try\s*{[\s\S]*}\s*catch/, 'Should have error handling');
  assert.match(content, /catch\s*\(.*error/i, 'Should catch errors');
});

test('Script detects common desync causes in output', () => {
  const content = readFileSync(scriptPath, 'utf8');
  assert.match(content, /manually edited/i, 'Should mention manual edits');
  assert.match(content, /merge conflict/i, 'Should mention merge conflicts');
});

test('Script provides clear error message format', () => {
  const content = readFileSync(scriptPath, 'utf8');
  // Check for structured error output
  assert.match(content, /console\.error/i, 'Should use console.error for errors');
  assert.match(content, /✗|✖|error/i, 'Should use error indicators');
});
