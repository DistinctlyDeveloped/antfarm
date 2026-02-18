/**
 * Tests for verify-lockfile.js script
 */

import { test } from 'node:test';
import assert from 'node:assert';
import { execSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const projectRoot = join(__dirname, '..');
const scriptPath = join(projectRoot, 'scripts', 'verify-lockfile.js');

// Generate unique temp dir for each test to avoid race conditions
function getTempDir() {
  return join(projectRoot, `.test-temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
}

test('Script file exists at scripts/verify-lockfile.js', () => {
  assert.ok(existsSync(scriptPath), 'verify-lockfile.js should exist');
});

test('Script is executable', () => {
  const stats = execSync(`stat -f "%Lp" "${scriptPath}"`, { encoding: 'utf8' }).trim();
  // Check if executable bit is set (should be 755 or similar)
  assert.match(stats, /7[0-9][0-9]/, 'Script should have executable permissions');
});

test('Script has correct shebang', () => {
  const content = readFileSync(scriptPath, 'utf8');
  assert.match(content, /^#!\/usr\/bin\/env node/, 'Script should have node shebang');
});

test('Script exports verifyLockfileSync function', () => {
  const content = readFileSync(scriptPath, 'utf8');
  assert.match(content, /export function verifyLockfileSync/, 'Should export verifyLockfileSync function');
});

test('Script imports required Node.js modules', () => {
  const content = readFileSync(scriptPath, 'utf8');
  assert.match(content, /from ['"]node:fs['"]/, 'Should import fs module');
  assert.match(content, /from ['"]node:path['"]/, 'Should import path module');
  assert.match(content, /from ['"]node:url['"]/, 'Should import url module');
});

test('Script exits with code 0 when lockfile is in sync', () => {
  const result = spawnSync('node', [scriptPath], {
    cwd: projectRoot,
    encoding: 'utf8',
  });
  
  assert.strictEqual(result.status, 0, 
    `Script should exit 0 when lockfile is in sync. Output: ${result.stdout}${result.stderr}`);
  assert.match(result.stdout, /in sync/i, 'Should output success message');
});

test('Script outputs success message when in sync', () => {
  const result = spawnSync('node', [scriptPath], {
    cwd: projectRoot,
    encoding: 'utf8',
  });
  
  assert.match(result.stdout, /✓|✔/i, 'Should output success indicator');
});

test('Script works in CI environment (no color codes)', () => {
  const result = spawnSync('node', [scriptPath], {
    cwd: projectRoot,
    encoding: 'utf8',
    env: { ...process.env, CI: 'true' },
  });
  
  assert.strictEqual(result.status, 0, 'Should work in CI environment');
  assert.doesNotMatch(result.stdout, /\x1b\[\d+m/, 'Should not output color codes in CI mode');
});

test('Script has error handling for missing lockfile', async () => {
  const tempDir = getTempDir();
  try {
    // Create a temp directory without lockfile
    mkdirSync(tempDir, { recursive: true });
    writeFileSync(join(tempDir, 'package.json'), JSON.stringify({ name: 'test', version: '1.0.0' }));
    
    const result = spawnSync('node', [scriptPath], {
      cwd: tempDir,
      encoding: 'utf8',
    });
    
    assert.strictEqual(result.status, 1, 'Should exit with code 1 when lockfile missing');
    assert.match(result.stderr + result.stdout, /package-lock\.json not found/i, 'Should report missing lockfile');
    assert.match(result.stderr + result.stdout, /npm install/i, 'Should suggest npm install');
  } finally {
    rmSync(tempDir, { recursive: true, force: true });
  }
});

test('Script handles malformed package.json gracefully', async () => {
  const tempDir = getTempDir();
  try {
    mkdirSync(tempDir, { recursive: true });
    writeFileSync(join(tempDir, 'package.json'), 'not valid json {');
    writeFileSync(join(tempDir, 'package-lock.json'), JSON.stringify({ name: 'test', version: '1.0.0' }));
    
    const result = spawnSync('node', [scriptPath], {
      cwd: tempDir,
      encoding: 'utf8',
    });
    
    assert.strictEqual(result.status, 1, 'Should exit with code 1 when package.json is malformed');
    assert.match(result.stderr + result.stdout, /parse|error/i, 'Should report parse error');
  } finally {
    rmSync(tempDir, { recursive: true, force: true });
  }
});

test('Script handles malformed package-lock.json gracefully', async () => {
  const tempDir = getTempDir();
  try {
    mkdirSync(tempDir, { recursive: true });
    writeFileSync(join(tempDir, 'package.json'), JSON.stringify({ name: 'test', version: '1.0.0' }));
    writeFileSync(join(tempDir, 'package-lock.json'), 'not valid json {');
    
    const result = spawnSync('node', [scriptPath], {
      cwd: tempDir,
      encoding: 'utf8',
    });
    
    assert.strictEqual(result.status, 1, 'Should exit with code 1 when lockfile is malformed');
    assert.match(result.stderr + result.stdout, /parse|error/i, 'Should report parse error');
  } finally {
    rmSync(tempDir, { recursive: true, force: true });
  }
});

test('Script checks for dependencies, devDependencies, optionalDependencies, and peerDependencies', () => {
  const content = readFileSync(scriptPath, 'utf8');
  assert.match(content, /dependencies/, 'Should check dependencies');
  assert.match(content, /devDependencies/, 'Should check devDependencies');
  assert.match(content, /optionalDependencies/, 'Should check optionalDependencies');
  assert.match(content, /peerDependencies/, 'Should check peerDependencies');
});

test('Script provides clear error messages with fix instructions', () => {
  const content = readFileSync(scriptPath, 'utf8');
  assert.match(content, /To fix this/i, 'Should provide fix instructions');
  assert.match(content, /npm install/, 'Should suggest npm install as fix');
});

test('Script execution is reasonably fast', () => {
  const start = Date.now();
  const result = spawnSync('node', [scriptPath], {
    cwd: projectRoot,
    encoding: 'utf8',
  });
  const duration = Date.now() - start;
  
  assert.ok(result.status !== undefined, 'Script should complete');
  assert.ok(duration < 2000, `Script should complete in under 2 seconds (took ${duration}ms)`);
});

test('Script handles missing package.json', async () => {
  const tempDir = getTempDir();
  try {
    mkdirSync(tempDir, { recursive: true });
    writeFileSync(join(tempDir, 'package-lock.json'), JSON.stringify({ name: 'test', version: '1.0.0' }));
    
    const result = spawnSync('node', [scriptPath], {
      cwd: tempDir,
      encoding: 'utf8',
    });
    
    assert.strictEqual(result.status, 1, 'Should exit with code 1 when package.json missing');
    assert.match(result.stderr + result.stdout, /package\.json not found/i, 'Should report missing package.json');
  } finally {
    rmSync(tempDir, { recursive: true, force: true });
  }
});

test('verifyLockfileSync function returns correct structure when in sync', async () => {
  // Import the function dynamically
  const module = await import(scriptPath);
  const result = module.verifyLockfileSync();
  
  assert.ok(typeof result === 'object', 'Should return an object');
  assert.ok('inSync' in result, 'Should have inSync property');
  assert.ok('exitCode' in result, 'Should have exitCode property');
  assert.ok('message' in result, 'Should have message property');
  assert.strictEqual(result.inSync, true, 'Should report in sync for current project');
  assert.strictEqual(result.exitCode, 0, 'Should have exit code 0');
});
