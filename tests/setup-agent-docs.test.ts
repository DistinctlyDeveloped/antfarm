/**
 * Tests for setup agent AGENTS.md
 * 
 * Verifies that the setup agent documentation includes:
 * - Lockfile guardrail mention
 * - Instructions to run setup-hooks.js
 * - Lockfile verification as a setup step
 */

import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const projectRoot = join(__dirname, '..');
const agentsMdPath = join(projectRoot, 'workflows', 'feature-dev', 'agents', 'setup', 'AGENTS.md');

// Read the AGENTS.md content once
let content = '';
if (existsSync(agentsMdPath)) {
  content = readFileSync(agentsMdPath, 'utf-8');
}

test('setup AGENTS.md file exists', () => {
  assert.ok(existsSync(agentsMdPath), 'setup/AGENTS.md should exist');
});

test('AGENTS.md mentions lockfile guardrail', () => {
  const hasLockfileGuardrail = 
    content.toLowerCase().includes('lockfile guardrail') ||
    content.toLowerCase().includes('lockfile-guardrail');
  assert.ok(hasLockfileGuardrail, 'AGENTS.md should mention lockfile guardrail');
});

test('AGENTS.md mentions lockfile verification', () => {
  const hasLockfileVerification = 
    content.toLowerCase().includes('verify lockfile') ||
    content.toLowerCase().includes('lockfile verification') ||
    content.toLowerCase().includes('lockfile sync');
  assert.ok(hasLockfileVerification, 'AGENTS.md should mention lockfile verification');
});

test('AGENTS.md includes running setup-hooks.js', () => {
  const hasSetupHooks = content.includes('setup-hooks.js');
  assert.ok(hasSetupHooks, 'AGENTS.md should include instructions to run setup-hooks.js');
});

test('AGENTS.md mentions node scripts/verify-lockfile.js', () => {
  const hasVerifyScript = content.includes('node scripts/verify-lockfile.js');
  assert.ok(hasVerifyScript, 'AGENTS.md should mention "node scripts/verify-lockfile.js" command');
});

test('AGENTS.md mentions node scripts/setup-hooks.js', () => {
  const hasSetupScript = content.includes('node scripts/setup-hooks.js');
  assert.ok(hasSetupScript, 'AGENTS.md should mention "node scripts/setup-hooks.js" command');
});

test('AGENTS.md includes lockfile in setup checklist', () => {
  const hasChecklist = 
    content.toLowerCase().includes('setup checklist') ||
    content.toLowerCase().includes('## setup');
  assert.ok(hasChecklist, 'AGENTS.md should have a setup section or checklist');
});

test('AGENTS.md explains why lockfile sync matters', () => {
  const hasExplanation = 
    content.toLowerCase().includes('why this matters') ||
    content.toLowerCase().includes('deterministic builds') ||
    content.toLowerCase().includes('works on my machine');
  assert.ok(hasExplanation, 'AGENTS.md should explain why lockfile sync is important');
});

test('AGENTS.md mentions pre-push hook', () => {
  const hasPrePush = 
    content.toLowerCase().includes('pre-push') ||
    content.toLowerCase().includes('pre push');
  assert.ok(hasPrePush, 'AGENTS.md should mention pre-push hook');
});

test('AGENTS.md includes npm install step', () => {
  const hasNpmInstall = content.includes('npm install');
  assert.ok(hasNpmInstall, 'AGENTS.md should include npm install step');
});

test('AGENTS.md has lockfile guardrail system section', () => {
  const hasGuardrailSection = 
    content.toLowerCase().includes('## lockfile guardrail') ||
    content.toLowerCase().includes('### lockfile guardrail');
  assert.ok(hasGuardrailSection, 'AGENTS.md should have a lockfile guardrail system section');
});

test('AGENTS.md lists guardrail components', () => {
  const hasComponents = 
    content.includes('Verification Script') ||
    content.includes('Pre-push Hook') ||
    content.includes('Setup Script') ||
    content.includes('CI Workflow');
  assert.ok(hasComponents, 'AGENTS.md should list the guardrail components');
});

test('AGENTS.md includes environment validation checklist', () => {
  const hasValidation = 
    content.toLowerCase().includes('environment validation') ||
    content.toLowerCase().includes('## environment') ||
    content.includes('- [ ]');
  assert.ok(hasValidation, 'AGENTS.md should include environment validation with checkboxes');
});

test('AGENTS.md mentions .git/hooks/pre-push path', () => {
  const hasHookPath = content.includes('.git/hooks/pre-push');
  assert.ok(hasHookPath, 'AGENTS.md should mention the .git/hooks/pre-push path');
});

test('AGENTS.md mentions docs/lockfile-guardrails.md', () => {
  const hasDocsLink = content.includes('docs/lockfile-guardrails.md');
  assert.ok(hasDocsLink, 'AGENTS.md should reference docs/lockfile-guardrails.md for complete documentation');
});

test('AGENTS.md describes what to do when lockfile is out of sync', () => {
  const hasRemediation = 
    content.toLowerCase().includes('if verification fails') ||
    content.toLowerCase().includes('when issues occur') ||
    content.toLowerCase().includes('lockfile out of sync');
  assert.ok(hasRemediation, 'AGENTS.md should describe what to do when lockfile verification fails');
});
