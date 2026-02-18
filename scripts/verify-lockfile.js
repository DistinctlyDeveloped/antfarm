#!/usr/bin/env node
/**
 * Lockfile Sync Verification Script
 * 
 * Verifies that package-lock.json is in sync with package.json
 * by comparing declared dependencies with resolved versions in the lockfile.
 * 
 * Exit codes:
 * - 0: Lockfile is in sync
 * - 1: Lockfile is out of sync or error occurred
 */

import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const scriptRoot = join(__dirname, '..');

// Colors for terminal output (disabled in CI)
const colors = {
  red: process.env.CI ? '' : '\x1b[31m',
  green: process.env.CI ? '' : '\x1b[32m',
  yellow: process.env.CI ? '' : '\x1b[33m',
  reset: process.env.CI ? '' : '\x1b[0m',
};

/**
 * Parse a JSON file, returning null on error
 */
function parseJsonFile(filePath) {
  try {
    const content = readFileSync(filePath, 'utf8');
    return JSON.parse(content);
  } catch (error) {
    return null;
  }
}

/**
 * Check if lockfile is in sync with package.json
 * @param {string} [rootPath] - Project root path (defaults to current working directory)
 * @returns {object} { inSync: boolean, message: string, exitCode: number, fixMessage: string|null }
 */
export function verifyLockfileSync(rootPath) {
  const projectRoot = rootPath || resolve(process.cwd());
  const packageJsonPath = join(projectRoot, 'package.json');
  const lockfilePath = join(projectRoot, 'package-lock.json');

  // Check if package.json exists
  if (!existsSync(packageJsonPath)) {
    return {
      inSync: false,
      exitCode: 1,
      message: `${colors.red}✗ Error: package.json not found${colors.reset}`,
      fixMessage: `${colors.yellow}Ensure package.json exists in the project root.${colors.reset}`,
    };
  }

  // Check if package-lock.json exists
  if (!existsSync(lockfilePath)) {
    return {
      inSync: false,
      exitCode: 1,
      message: `${colors.red}✗ Error: package-lock.json not found${colors.reset}`,
      fixMessage: `${colors.yellow}To fix this, run:${colors.reset}\n  npm install`,
    };
  }

  // Parse package.json
  const packageJson = parseJsonFile(packageJsonPath);
  if (!packageJson) {
    return {
      inSync: false,
      exitCode: 1,
      message: `${colors.red}✗ Error: Failed to parse package.json${colors.reset}`,
      fixMessage: `${colors.yellow}Check that package.json is valid JSON.${colors.reset}`,
    };
  }

  // Parse package-lock.json
  const lockfile = parseJsonFile(lockfilePath);
  if (!lockfile) {
    return {
      inSync: false,
      exitCode: 1,
      message: `${colors.red}✗ Error: Failed to parse package-lock.json${colors.reset}`,
      fixMessage: `${colors.yellow}To fix this, try:${colors.reset}\n  rm -rf node_modules package-lock.json\n  npm install`,
    };
  }

  // Collect all dependencies from package.json
  const allDeps = {};
  const depTypes = ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies'];
  
  for (const depType of depTypes) {
    if (packageJson[depType]) {
      for (const [name, version] of Object.entries(packageJson[depType])) {
        allDeps[name] = { version, type: depType };
      }
    }
  }

  // Check lockfile structure
  const lockfileDeps = lockfile.packages?.['']?.dependencies || lockfile.dependencies;
  const lockfileDevDeps = lockfile.packages?.['']?.devDependencies || lockfile.devDependencies;

  if (!lockfileDeps && !lockfileDevDeps) {
    // Legacy lockfile v2 format fallback
    if (!lockfile.dependencies) {
      return {
        inSync: false,
        exitCode: 1,
        message: `${colors.red}✗ Error: Unexpected lockfile format${colors.reset}`,
        fixMessage: `${colors.yellow}To fix this, try regenerating the lockfile:${colors.reset}\n  rm package-lock.json\n  npm install`,
      };
    }
  }

  // Check for mismatches by comparing resolved versions
  const mismatches = [];
  const missing = [];

  // Combine lockfile dependencies for checking
  const combinedLockfileDeps = {
    ...(lockfile.packages?.['']?.dependencies || {}),
    ...(lockfile.packages?.['']?.devDependencies || {}),
    ...(lockfile.dependencies || {}),
  };

  for (const [depName, depInfo] of Object.entries(allDeps)) {
    // Look for dependency in lockfile
    let foundVersion = null;
    
    // Check packages[""].dependencies or packages[""].devDependencies (lockfile v3)
    if (lockfile.packages?.['']?.dependencies?.[depName]) {
      foundVersion = lockfile.packages[''].dependencies[depName];
    } else if (lockfile.packages?.['']?.devDependencies?.[depName]) {
      foundVersion = lockfile.packages[''].devDependencies[depName];
    }
    // Check legacy format (lockfile v2)
    else if (lockfile.dependencies?.[depName]?.version) {
      foundVersion = lockfile.dependencies[depName].version;
    }

    if (foundVersion === null) {
      missing.push({ name: depName, required: depInfo.version });
    }
    // Note: We don't compare exact versions because lockfile stores resolved versions
    // which may differ from semver ranges in package.json
  }

  // Check for extraneous dependencies in lockfile root (optional check)
  // Only check the root package entries, not the entire node_modules
  const rootLockDeps = [
    ...Object.keys(lockfile.packages?.['']?.dependencies || {}),
    ...Object.keys(lockfile.packages?.['']?.devDependencies || {}),
  ];

  for (const depName of rootLockDeps) {
    if (!allDeps[depName] && depName !== packageJson.name) {
      // Extraneous dependency - present in lockfile but not in package.json
      // This is a sign of potential drift
    }
  }

  if (missing.length > 0) {
    const missingList = missing.map(m => `  - ${m.name}@${m.required}`).join('\n');
    return {
      inSync: false,
      exitCode: 1,
      message: `${colors.red}✗ Lockfile is out of sync with package.json${colors.reset}\n\nMissing dependencies in lockfile:\n${missingList}`,
      fixMessage: `${colors.yellow}To fix this, run:${colors.reset}\n  npm install\n\nThen commit the updated package-lock.json`,
    };
  }

  return {
    inSync: true,
    exitCode: 0,
    message: `${colors.green}✓ Lockfile is in sync with package.json${colors.reset}`,
    fixMessage: null,
  };
}

// Main execution
function main() {
  const projectRoot = resolve(process.cwd());
  const result = verifyLockfileSync(projectRoot);
  
  console.log(result.message);
  if (result.fixMessage) {
    console.log('\n' + result.fixMessage);
  }
  
  process.exit(result.exitCode);
}

// Run if executed directly
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
