#!/usr/bin/env node
/**
 * Lockfile Sync Check
 * 
 * Verifies that package-lock.json is in sync with package.json.
 * This script is designed to run locally before commits and in CI pipelines.
 * 
 * Exit codes:
 * - 0: Lockfiles are in sync
 * - 1: Lockfiles are out of sync or error occurred
 */

import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const projectRoot = join(__dirname, '..');

// Colors for terminal output (disabled in CI)
const colors = {
  red: process.env.CI ? '' : '\x1b[31m',
  green: process.env.CI ? '' : '\x1b[32m',
  yellow: process.env.CI ? '' : '\x1b[33m',
  reset: process.env.CI ? '' : '\x1b[0m',
};

function checkLockfileSync() {
  const packageJsonPath = join(projectRoot, 'package.json');
  const lockfilePath = join(projectRoot, 'package-lock.json');

  // Check if required files exist
  if (!existsSync(packageJsonPath)) {
    console.error(`${colors.red}✗ Error: package.json not found${colors.reset}`);
    return false;
  }

  if (!existsSync(lockfilePath)) {
    console.error(`${colors.red}✗ Error: package-lock.json not found${colors.reset}`);
    console.error(`\n${colors.yellow}To fix this, run:${colors.reset}`);
    console.error(`  npm install`);
    return false;
  }

  try {
    // Run npm install with --package-lock-only and --dry-run
    // This checks if the lockfile would be modified without actually changing anything
    // We capture stdout/stderr to check if npm would make changes
    const result = execSync('npm install --package-lock-only --dry-run', {
      cwd: projectRoot,
      encoding: 'utf8',
      stdio: 'pipe',
    });

    // Check if npm reported any changes
    // When lockfile is out of sync, npm outputs package update information
    const output = result.toString();
    
    // npm dry-run with --package-lock-only will output package changes if lockfile needs updating
    // Look for indicators that changes would be made
    // Note: "looking for funding" appears even when in sync, so we exclude it
    const hasChanges = output.includes('added') || 
                      output.includes('removed') || 
                      (output.includes('changed') && !output.includes('unchanged')) ||
                      output.includes('updated');

    // If npm says "up to date", lockfile is in sync
    const isUpToDate = output.includes('up to date');

    if (hasChanges && !isUpToDate) {
      console.error(`${colors.red}✗ Lockfile is out of sync with package.json${colors.reset}`);
      console.error(`\nThe package-lock.json file does not match package.json.`);
      console.error(`This can happen when:`);
      console.error(`  - package.json was manually edited`);
      console.error(`  - Dependencies were added/removed without updating the lockfile`);
      console.error(`  - A merge conflict was resolved incorrectly`);
      console.error(`\n${colors.yellow}To fix this, run:${colors.reset}`);
      console.error(`  npm install`);
      console.error(`\nThen commit the updated package-lock.json`);
      return false;
    }

    // Additional check: verify lockfile can be read by npm
    execSync('npm ls --package-lock-only --depth=0', {
      cwd: projectRoot,
      stdio: 'pipe',
    });

    console.log(`${colors.green}✓ Lockfile is in sync with package.json${colors.reset}`);
    return true;

  } catch (error) {
    // Check if it's a lockfile sync issue or some other error
    const errorOutput = error.stderr?.toString() || error.message;
    
    if (errorOutput.includes('npm ERR!')) {
      console.error(`${colors.red}✗ Error checking lockfile sync${colors.reset}`);
      console.error(`\n${errorOutput}`);
      console.error(`\n${colors.yellow}To fix this, try:${colors.reset}`);
      console.error(`  rm -rf node_modules package-lock.json`);
      console.error(`  npm install`);
    } else {
      console.error(`${colors.red}✗ Unexpected error:${colors.reset}`, error.message);
    }
    
    return false;
  }
}

// Run the check
const isInSync = checkLockfileSync();
process.exit(isInSync ? 0 : 1);
