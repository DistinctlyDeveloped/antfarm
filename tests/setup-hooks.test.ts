/**
 * Tests for setup-hooks.js script
 */

import { test } from 'node:test';
import assert from 'node:assert';
import { execSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync, mkdirSync, rmSync, chmodSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const projectRoot = join(__dirname, '..');
const scriptPath = join(projectRoot, 'scripts', 'setup-hooks.js');
const hooksSourceDir = join(projectRoot, 'scripts', 'git-hooks');
const tempDir = join(projectRoot, '.test-temp');

test('setup-hooks.js file exists at scripts/setup-hooks.js', () => {
  assert.ok(existsSync(scriptPath), 'setup-hooks.js should exist');
});

test('setup-hooks.js is executable', () => {
  const stats = execSync(`stat -f "%Lp" "${scriptPath}"`, { encoding: 'utf8' }).trim();
  // Check if executable bit is set (should be 755 or similar)
  assert.match(stats, /7[0-9][0-9]/, 'Script should have executable permissions');
});

test('setup-hooks.js has correct shebang', () => {
  const content = readFileSync(scriptPath, 'utf8');
  assert.match(content, /^#!\/usr\/bin\/env node/, 'Script should have node shebang');
});

test('setup-hooks.js exports setupHooksSync function', () => {
  const content = readFileSync(scriptPath, 'utf8');
  assert.match(content, /export function setupHooksSync/, 'Should export setupHooksSync function');
});

test('setup-hooks.js imports required Node.js modules', () => {
  const content = readFileSync(scriptPath, 'utf8');
  assert.match(content, /from ['"]node:fs['"]/, 'Should import fs module');
  assert.match(content, /from ['"]node:path['"]/, 'Should import path module');
  assert.match(content, /from ['"]node:url['"]/, 'Should import url module');
});

test('setup-hooks.js installs hooks to .git/hooks/', async () => {
  // Create a temp git repo structure
  mkdirSync(join(tempDir, '.git', 'hooks'), { recursive: true });
  mkdirSync(join(tempDir, 'scripts', 'git-hooks'), { recursive: true });
  
  // Create a test hook
  const testHookContent = '#!/bin/sh\necho "test hook"';
  writeFileSync(join(tempDir, 'scripts', 'git-hooks', 'pre-push'), testHookContent);
  chmodSync(join(tempDir, 'scripts', 'git-hooks', 'pre-push'), 0o755);
  
  // Run setup-hooks
  const result = spawnSync('node', [scriptPath], {
    cwd: tempDir,
    encoding: 'utf8',
  });
  
  // Check hook was installed
  const installedHookPath = join(tempDir, '.git', 'hooks', 'pre-push');
  const hookExists = existsSync(installedHookPath);
  
  // Clean up
  rmSync(tempDir, { recursive: true, force: true });
  
  assert.ok(hookExists, 'Hook should be installed in .git/hooks/');
  assert.strictEqual(result.status, 0, `Script should exit 0. Output: ${result.stdout}${result.stderr}`);
});

test('setup-hooks.js verifies hooks are executable', async () => {
  mkdirSync(join(tempDir, '.git', 'hooks'), { recursive: true });
  mkdirSync(join(tempDir, 'scripts', 'git-hooks'), { recursive: true });
  
  // Create a test hook with executable permissions
  writeFileSync(join(tempDir, 'scripts', 'git-hooks', 'pre-push'), '#!/bin/sh\necho test');
  chmodSync(join(tempDir, 'scripts', 'git-hooks', 'pre-push'), 0o755);
  
  spawnSync('node', [scriptPath], {
    cwd: tempDir,
    encoding: 'utf8',
  });
  
  // Check installed hook is executable
  const installedHookPath = join(tempDir, '.git', 'hooks', 'pre-push');
  const stats = execSync(`stat -f "%Lp" "${installedHookPath}"`, { encoding: 'utf8' }).trim();
  
  // Clean up
  rmSync(tempDir, { recursive: true, force: true });
  
  assert.match(stats, /[0-9]*[13579][0-9]*[13579][0-9]*[13579]/, 'Installed hook should be executable');
});

test('setup-hooks.js is idempotent', async () => {
  mkdirSync(join(tempDir, '.git', 'hooks'), { recursive: true });
  mkdirSync(join(tempDir, 'scripts', 'git-hooks'), { recursive: true });
  
  // Create a test hook
  writeFileSync(join(tempDir, 'scripts', 'git-hooks', 'pre-push'), '#!/bin/sh\necho test');
  chmodSync(join(tempDir, 'scripts', 'git-hooks', 'pre-push'), 0o755);
  
  // Run setup-hooks twice
  const result1 = spawnSync('node', [scriptPath], {
    cwd: tempDir,
    encoding: 'utf8',
  });
  
  const result2 = spawnSync('node', [scriptPath], {
    cwd: tempDir,
    encoding: 'utf8',
  });
  
  // Clean up
  rmSync(tempDir, { recursive: true, force: true });
  
  // Both runs should succeed
  assert.strictEqual(result1.status, 0, 'First run should exit 0');
  assert.strictEqual(result2.status, 0, 'Second run should exit 0 (idempotent)');
});

test('setup-hooks.js outputs success message when hooks are installed', async () => {
  mkdirSync(join(tempDir, '.git', 'hooks'), { recursive: true });
  mkdirSync(join(tempDir, 'scripts', 'git-hooks'), { recursive: true });
  
  writeFileSync(join(tempDir, 'scripts', 'git-hooks', 'pre-push'), '#!/bin/sh\necho test');
  chmodSync(join(tempDir, 'scripts', 'git-hooks', 'pre-push'), 0o755);
  
  const result = spawnSync('node', [scriptPath], {
    cwd: tempDir,
    encoding: 'utf8',
    env: { ...process.env, CI: 'true' },
  });
  
  // Clean up
  rmSync(tempDir, { recursive: true, force: true });
  
  assert.match(result.stdout, /success|installed/i, 'Should output success message');
});

test('setup-hooks.js handles missing .git directory', async () => {
  mkdirSync(join(tempDir, 'scripts', 'git-hooks'), { recursive: true });
  
  writeFileSync(join(tempDir, 'scripts', 'git-hooks', 'pre-push'), '#!/bin/sh\necho test');
  
  const result = spawnSync('node', [scriptPath], {
    cwd: tempDir,
    encoding: 'utf8',
    env: { ...process.env, CI: 'true' },
  });
  
  // Clean up
  rmSync(tempDir, { recursive: true, force: true });
  
  assert.strictEqual(result.status, 1, 'Should exit with code 1 when not a git repo');
  assert.match(result.stderr + result.stdout, /git repository|not a git/i, 'Should report not a git repository');
});

test('setup-hooks.js handles missing hooks source directory', async () => {
  mkdirSync(join(tempDir, '.git', 'hooks'), { recursive: true });
  
  const result = spawnSync('node', [scriptPath], {
    cwd: tempDir,
    encoding: 'utf8',
    env: { ...process.env, CI: 'true' },
  });
  
  // Clean up
  rmSync(tempDir, { recursive: true, force: true });
  
  assert.strictEqual(result.status, 1, 'Should exit with code 1 when hooks source dir missing');
  assert.match(result.stderr + result.stdout, /not found|source directory/i, 'Should report missing source directory');
});

test('setupHooksSync function returns correct structure', async () => {
  mkdirSync(join(tempDir, '.git', 'hooks'), { recursive: true });
  mkdirSync(join(tempDir, 'scripts', 'git-hooks'), { recursive: true });
  
  writeFileSync(join(tempDir, 'scripts', 'git-hooks', 'test-hook'), '#!/bin/sh\necho test');
  chmodSync(join(tempDir, 'scripts', 'git-hooks', 'test-hook'), 0o755);
  
  // Import the function dynamically
  const module = await import(scriptPath);
  const result = module.setupHooksSync(tempDir);
  
  // Clean up
  rmSync(tempDir, { recursive: true, force: true });
  
  assert.ok(typeof result === 'object', 'Should return an object');
  assert.ok('success' in result, 'Should have success property');
  assert.ok('installed' in result, 'Should have installed property');
  assert.ok('message' in result, 'Should have message property');
  assert.strictEqual(result.success, true, 'Should report success');
  assert.ok(Array.isArray(result.installed), 'installed should be an array');
});

test('setup-hooks.js installs pre-push hook specifically', async () => {
  mkdirSync(join(tempDir, '.git', 'hooks'), { recursive: true });
  mkdirSync(join(tempDir, 'scripts', 'git-hooks'), { recursive: true });
  
  // Copy actual pre-push hook from project
  const prePushContent = readFileSync(join(hooksSourceDir, 'pre-push'), 'utf8');
  writeFileSync(join(tempDir, 'scripts', 'git-hooks', 'pre-push'), prePushContent);
  chmodSync(join(tempDir, 'scripts', 'git-hooks', 'pre-push'), 0o755);
  
  spawnSync('node', [scriptPath], {
    cwd: tempDir,
    encoding: 'utf8',
  });
  
  const installedPrePush = existsSync(join(tempDir, '.git', 'hooks', 'pre-push'));
  const installedContent = readFileSync(join(tempDir, '.git', 'hooks', 'pre-push'), 'utf8');
  
  // Clean up
  rmSync(tempDir, { recursive: true, force: true });
  
  assert.ok(installedPrePush, 'pre-push hook should be installed');
  assert.ok(installedContent.includes('verify-lockfile'), 'Installed pre-push should reference verify-lockfile');
});

test('setup-hooks.js works in CI environment (no color codes)', async () => {
  mkdirSync(join(tempDir, '.git', 'hooks'), { recursive: true });
  mkdirSync(join(tempDir, 'scripts', 'git-hooks'), { recursive: true });
  
  writeFileSync(join(tempDir, 'scripts', 'git-hooks', 'pre-push'), '#!/bin/sh\necho test');
  chmodSync(join(tempDir, 'scripts', 'git-hooks', 'pre-push'), 0o755);
  
  const result = spawnSync('node', [scriptPath], {
    cwd: tempDir,
    encoding: 'utf8',
    env: { ...process.env, CI: 'true' },
  });
  
  // Clean up
  rmSync(tempDir, { recursive: true, force: true });
  
  assert.strictEqual(result.status, 0, 'Should work in CI environment');
  assert.doesNotMatch(result.stdout, /\x1b\[\d+m/, 'Should not output color codes in CI mode');
});

test('setup-hooks.js handles empty hooks directory', async () => {
  mkdirSync(join(tempDir, '.git', 'hooks'), { recursive: true });
  mkdirSync(join(tempDir, 'scripts', 'git-hooks'), { recursive: true });
  
  const result = spawnSync('node', [scriptPath], {
    cwd: tempDir,
    encoding: 'utf8',
    env: { ...process.env, CI: 'true' },
  });
  
  // Clean up
  rmSync(tempDir, { recursive: true, force: true });
  
  // Should succeed but warn about no hooks
  assert.strictEqual(result.status, 0, 'Should exit 0 even with no hooks');
});
