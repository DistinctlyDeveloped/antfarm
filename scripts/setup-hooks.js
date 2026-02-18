#!/usr/bin/env node
/**
 * Git Hooks Setup Script
 * 
 * Installs git hooks from scripts/git-hooks/ to .git/hooks/
 * This script is idempotent - safe to run multiple times.
 * 
 * Usage:
 *   node scripts/setup-hooks.js
 *   npm run setup:hooks (if configured in package.json)
 */

import { existsSync, copyFileSync, chmodSync, mkdirSync, statSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = fileURLToPath(new URL('.', import.meta.url));

// Colors for terminal output (disabled in CI)
const colors = {
  red: process.env.CI ? '' : '\x1b[31m',
  green: process.env.CI ? '' : '\x1b[32m',
  yellow: process.env.CI ? '' : '\x1b[33m',
  reset: process.env.CI ? '' : '\x1b[0m',
};

/**
 * Check if a file is executable
 * @param {string} filePath - Path to the file
 * @returns {boolean} true if executable
 */
function isExecutable(filePath) {
  try {
    const stats = statSync(filePath);
    // Check if any execute bit is set (owner, group, or others)
    return (stats.mode & 0o111) !== 0;
  } catch {
    return false;
  }
}

/**
 * Make a file executable
 * @param {string} filePath - Path to the file
 */
function makeExecutable(filePath) {
  try {
    const stats = statSync(filePath);
    // Add execute permissions for owner, group, and others
    chmodSync(filePath, stats.mode | 0o111);
    return true;
  } catch (error) {
    return false;
  }
}

/**
 * Install git hooks from source directory to .git/hooks/
 * @param {string} [rootPath] - Project root path (defaults to current working directory)
 * @returns {object} { success: boolean, installed: string[], message: string }
 */
export function setupHooksSync(rootPath) {
  const projectRoot = rootPath || resolve(process.cwd());
  const hooksSourceDir = join(projectRoot, 'scripts', 'git-hooks');
  const gitHooksDir = join(projectRoot, '.git', 'hooks');

  // Check if .git directory exists
  if (!existsSync(join(projectRoot, '.git'))) {
    return {
      success: false,
      installed: [],
      message: `${colors.red}✗ Error: Not a git repository${colors.reset}`,
    };
  }

  // Check if hooks source directory exists
  if (!existsSync(hooksSourceDir)) {
    return {
      success: false,
      installed: [],
      message: `${colors.red}✗ Error: Hooks source directory not found: ${hooksSourceDir}${colors.reset}`,
    };
  }

  // Ensure .git/hooks directory exists
  try {
    mkdirSync(gitHooksDir, { recursive: true });
  } catch (error) {
    return {
      success: false,
      installed: [],
      message: `${colors.red}✗ Error: Failed to create .git/hooks directory${colors.reset}`,
    };
  }

  let hookFiles;
  try {
    hookFiles = readdirSync(hooksSourceDir).filter(f => !f.startsWith('.'));
  } catch (error) {
    return {
      success: false,
      installed: [],
      message: `${colors.red}✗ Error: Failed to read hooks source directory${colors.reset}`,
    };
  }

  if (hookFiles.length === 0) {
    return {
      success: true,
      installed: [],
      message: `${colors.yellow}⚠ No hooks found in ${hooksSourceDir}${colors.reset}`,
    };
  }

  const installed = [];
  const errors = [];

  for (const hookFile of hookFiles) {
    const sourcePath = join(hooksSourceDir, hookFile);
    const targetPath = join(gitHooksDir, hookFile);

    try {
      // Check if source is a file (not directory)
      const sourceStats = statSync(sourcePath);
      if (!sourceStats.isFile()) {
        continue;
      }

      // Copy the hook file (idempotent - overwrites existing)
      copyFileSync(sourcePath, targetPath);

      // Verify and ensure hook is executable
      if (!isExecutable(targetPath)) {
        if (!makeExecutable(targetPath)) {
          errors.push(`Failed to make ${hookFile} executable`);
          continue;
        }
      }

      // Verify the hook is executable after installation
      if (!isExecutable(targetPath)) {
        errors.push(`${hookFile} is not executable after installation`);
        continue;
      }

      installed.push(hookFile);
    } catch (error) {
      errors.push(`Failed to install ${hookFile}: ${error.message}`);
    }
  }

  if (errors.length > 0) {
    return {
      success: false,
      installed,
      message: `${colors.red}✗ Errors occurred while installing hooks:${colors.reset}\n  ${errors.join('\n  ')}`,
    };
  }

  if (installed.length === 0) {
    return {
      success: true,
      installed: [],
      message: `${colors.yellow}⚠ No hooks were installed${colors.reset}`,
    };
  }

  const hookList = installed.map(h => `  • ${h}`).join('\n');
  return {
    success: true,
    installed,
    message: `${colors.green}✓ Git hooks installed successfully${colors.reset}\n${hookList}`,
  };
}

// Main execution
function main() {
  const projectRoot = resolve(process.cwd());
  const result = setupHooksSync(projectRoot);
  
  console.log(result.message);
  process.exit(result.success ? 0 : 1);
}

// Run if executed directly
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
