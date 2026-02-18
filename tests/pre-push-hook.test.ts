/**
 * Tests for pre-push git hook
 */

import { test } from 'node:test';
import assert from 'node:assert';
import { execSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const projectRoot = join(__dirname, '..');
const hookPath = join(projectRoot, 'scripts', 'git-hooks', 'pre-push');
const tempDir = join(projectRoot, '.test-temp');

test('pre-push hook file exists at scripts/git-hooks/pre-push', () => {
  assert.ok(existsSync(hookPath), 'pre-push hook should exist');
});

test('pre-push hook is executable', () => {
  const stats = execSync(`stat -f "%Lp" "${hookPath}"`, { encoding: 'utf8' }).trim();
  // Check if executable bit is set (should be 755 or similar)
  assert.match(stats, /7[0-9][0-9]/, 'pre-push hook should have executable permissions');
});

test('pre-push hook has correct shebang', () => {
  const content = readFileSync(hookPath, 'utf8');
  assert.match(content, /^#!\/usr\/bin\/env node/, 'pre-push hook should have node shebang');
});

test('pre-push hook imports verify-lockfile.js', () => {
  const content = readFileSync(hookPath, 'utf8');
  assert.match(content, /verify-lockfile/, 'pre-push hook should reference verify-lockfile');
});

test('pre-push hook exports runLockfileCheck function', () => {
  const content = readFileSync(hookPath, 'utf8');
  assert.match(content, /export.*runLockfileCheck/, 'Should export runLockfileCheck function');
});

test('pre-push hook allows push when lockfile is in sync', () => {
  const result = spawnSync('node', [hookPath], {
    cwd: projectRoot,
    encoding: 'utf8',
    env: { ...process.env, CI: 'true' },
  });
  
  assert.strictEqual(result.status, 0, 
    `Hook should exit 0 when lockfile is in sync. Output: ${result.stdout}${result.stderr}`);
  assert.match(result.stdout, /passed|allowed/i, 'Should output success message');
});

test('pre-push hook blocks push when lockfile is out of sync', () => {
  // Create a temp directory with out-of-sync lockfile
  mkdirSync(tempDir, { recursive: true });
  
  // Write package.json with a dependency
  writeFileSync(join(tempDir, 'package.json'), JSON.stringify({
    name: 'test',
    version: '1.0.0',
    dependencies: {
      'some-package': '^1.0.0'
    }
  }, null, 2));
  
  // Write lockfile without that dependency (out of sync)
  writeFileSync(join(tempDir, 'package-lock.json'), JSON.stringify({
    name: 'test',
    version: '1.0.0',
    lockfileVersion: 3,
    packages: {
      '': {
        name: 'test',
        version: '1.0.0'
      }
    }
  }, null, 2));
  
  // Create a temp hook that runs in the temp directory
  const tempHookContent = readFileSync(hookPath, 'utf8')
    .replace('join(__dirname, \'..\', \'..\')', `"${tempDir}"`)
    .replace('join(projectRoot, \'scripts\', \'verify-lockfile.js\')', `"${join(projectRoot, 'scripts', 'verify-lockfile.js')}"`);
  
  const tempHookPath = join(tempDir, 'pre-push');
  writeFileSync(tempHookPath, tempHookContent);
  execSync(`chmod +x "${tempHookPath}"`);
  
  const result = spawnSync('node', [tempHookPath], {
    cwd: tempDir,
    encoding: 'utf8',
    env: { ...process.env, CI: 'true' },
  });
  
  // Clean up
  rmSync(tempDir, { recursive: true, force: true });
  
  assert.strictEqual(result.status, 1, 'Hook should exit with code 1 when lockfile is out of sync');
  assert.match(result.stdout + result.stderr, /blocked|out of sync/i, 'Should report push blocked');
});

test('pre-push hook shows appropriate message when blocking push', () => {
  // Create a temp directory with out-of-sync lockfile
  mkdirSync(tempDir, { recursive: true });
  
  writeFileSync(join(tempDir, 'package.json'), JSON.stringify({
    name: 'test',
    version: '1.0.0',
    dependencies: {
      'some-package': '^1.0.0'
    }
  }, null, 2));
  
  writeFileSync(join(tempDir, 'package-lock.json'), JSON.stringify({
    name: 'test',
    version: '1.0.0',
    lockfileVersion: 3,
    packages: {
      '': {
        name: 'test',
        version: '1.0.0'
      }
    }
  }, null, 2));
  
  // Create a temp hook that runs in the temp directory
  const tempHookContent = readFileSync(hookPath, 'utf8')
    .replace('join(__dirname, \'..\', \'..\')', `"${tempDir}"`)
    .replace('join(projectRoot, \'scripts\', \'verify-lockfile.js\')', `"${join(projectRoot, 'scripts', 'verify-lockfile.js')}"`);
  
  const tempHookPath = join(tempDir, 'pre-push');
  writeFileSync(tempHookPath, tempHookContent);
  execSync(`chmod +x "${tempHookPath}"`);
  
  const result = spawnSync('node', [tempHookPath], {
    cwd: tempDir,
    encoding: 'utf8',
    env: { ...process.env, CI: 'true' },
  });
  
  // Clean up
  rmSync(tempDir, { recursive: true, force: true });
  
  assert.match(result.stdout + result.stderr, /npm install/i, 'Should suggest running npm install');
});

test('pre-push hook has runLockfileCheck function', () => {
  const content = readFileSync(hookPath, 'utf8');
  assert.match(content, /function runLockfileCheck/, 'Should have runLockfileCheck function');
});

test('pre-push hook runs verify-lockfile.js using spawnSync', () => {
  const content = readFileSync(hookPath, 'utf8');
  assert.match(content, /spawnSync/, 'Should use spawnSync to run verify script');
});

test('runLockfileCheck function returns boolean', async () => {
  // Import the function dynamically
  const module = await import(hookPath);
  
  // The function should be exported
  assert.ok(typeof module.runLockfileCheck === 'function', 'runLockfileCheck should be a function');
  
  // Run it and check return type
  const result = module.runLockfileCheck();
  assert.strictEqual(typeof result, 'boolean', 'runLockfileCheck should return a boolean');
  assert.strictEqual(result, true, 'Should return true when lockfile is in sync');
});
