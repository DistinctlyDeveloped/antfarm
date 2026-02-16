import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const sourceScriptPath = resolve(__dirname, '..', 'check-lockfile-sync.js');
const sourceScript = await readFile(sourceScriptPath, 'utf8');

const basePackageJson = {
  name: 'lockfile-sync-fixture',
  version: '1.0.0',
};

const baseLockfile = {
  name: 'lockfile-sync-fixture',
  version: '1.0.0',
  lockfileVersion: 3,
  requires: true,
  packages: {
    '': {
      name: 'lockfile-sync-fixture',
      version: '1.0.0',
    },
  },
};

async function createFixture({ withLockfile = true, npmInstallOutput = '', npmLsOutput = '' } = {}) {
  const tempDir = await mkdtemp(join(tmpdir(), 'lockfile-sync-'));
  const scriptsDir = join(tempDir, 'scripts');
  const binDir = join(tempDir, 'bin');

  await mkdir(scriptsDir, { recursive: true });
  await mkdir(binDir, { recursive: true });

  const fixtureScriptPath = join(scriptsDir, 'check-lockfile-sync.js');
  await writeFile(fixtureScriptPath, sourceScript, 'utf8');

  await writeFile(join(tempDir, 'package.json'), JSON.stringify(basePackageJson, null, 2));

  if (withLockfile) {
    await writeFile(join(tempDir, 'package-lock.json'), JSON.stringify(baseLockfile, null, 2));
  }

  const npmScript = `#!/usr/bin/env bash\n\nif [[ \"$1\" == \"install\" ]]; then\n  printf '%s\\n' \"${npmInstallOutput.replace(/"/g, '\\"')}\"\n  exit 0\nelif [[ \"$1\" == \"ls\" ]]; then\n  printf '%s\\n' \"${npmLsOutput.replace(/"/g, '\\"')}\"\n  exit 0\nelse\n  echo 'Unexpected npm command' >&2\n  exit 1\nfi\n`;

  const npmPath = join(binDir, 'npm');
  await writeFile(npmPath, npmScript, 'utf8');
  await chmod(npmPath, 0o755);

  return {
    tempDir,
    fixtureScriptPath,
    env: {
      ...process.env,
      PATH: `${binDir}:${process.env.PATH}`,
      CI: '1',
    },
  };
}

async function runScript({ fixtureScriptPath, env }) {
  return spawnSync('node', [fixtureScriptPath], {
    env,
    encoding: 'utf8',
  });
}

test('in-sync lockfiles return exit code 0', async () => {
  const fixture = await createFixture({
    npmInstallOutput: 'up to date',
  });

  try {
    const result = await runScript(fixture);
    assert.equal(result.status, 0);
    assert.match(result.stdout, /Lockfile is in sync/);
  } finally {
    await rm(fixture.tempDir, { recursive: true, force: true });
  }
});

test('out-of-sync lockfiles return exit code 1', async () => {
  const fixture = await createFixture({
    npmInstallOutput: 'added 1 package',
  });

  try {
    const result = await runScript(fixture);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Lockfile is out of sync/);
  } finally {
    await rm(fixture.tempDir, { recursive: true, force: true });
  }
});

test('error message is clear and actionable for out-of-sync lockfiles', async () => {
  const fixture = await createFixture({
    npmInstallOutput: 'added 1 package',
  });

  try {
    const result = await runScript(fixture);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /To fix this, run:/);
    assert.match(result.stderr, /npm install/);
  } finally {
    await rm(fixture.tempDir, { recursive: true, force: true });
  }
});

test('handles missing package-lock.json gracefully', async () => {
  const fixture = await createFixture({
    withLockfile: false,
  });

  try {
    const result = await runScript(fixture);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /package-lock\.json not found/);
    assert.match(result.stderr, /npm install/);
  } finally {
    await rm(fixture.tempDir, { recursive: true, force: true });
  }
});
