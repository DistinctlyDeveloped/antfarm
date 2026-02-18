import { describe, it } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const docsDir = path.join(__dirname, "..", "docs");
const architecturePath = path.join(docsDir, "ARCHITECTURE.md");
const srcDir = path.join(__dirname, "..", "src");

describe("ARCHITECTURE.md documentation", () => {
  it("should exist", () => {
    assert.ok(fs.existsSync(architecturePath), "ARCHITECTURE.md file should exist");
  });

  it("should have required sections", () => {
    const content = fs.readFileSync(architecturePath, "utf-8");
    
    const requiredSections = [
      "# Antfarm Architecture",
      "## Overview",
      "## Bidirectional Model Fallback Pattern",
      "### The Problem",
      "### The Solution",
      "### Two-Phase Architecture",
      "### Sequence Diagram",
      "## Key Components",
      "### Agent Cron",
      "### Step Operations",
      "## Configuration",
      "## Benefits"
    ];

    for (const section of requiredSections) {
      assert.ok(
        content.includes(section),
        `Should contain section: ${section}`
      );
    }
  });

  it("should explain the 'why' - cost optimization", () => {
    const content = fs.readFileSync(architecturePath, "utf-8");
    
    // Check for cost optimization concepts
    const costConcepts = [
      "cost",
      "token",
      "expensive",
      "cheap",
      "lightweight",
      "inexpensive"
    ];
    
    const foundConcepts = costConcepts.filter(concept => 
      content.toLowerCase().includes(concept)
    );
    
    assert.ok(
      foundConcepts.length >= 3,
      `Should explain cost optimization (found ${foundConcepts.length} relevant terms)`
    );
  });

  it("should explain the 'what' - two-phase polling architecture", () => {
    const content = fs.readFileSync(architecturePath, "utf-8");
    
    // Check for two-phase architecture concepts
    assert.ok(
      content.includes("Phase 1") || content.includes("phase 1"),
      "Should mention Phase 1"
    );
    assert.ok(
      content.includes("Phase 2") || content.includes("phase 2"),
      "Should mention Phase 2"
    );
    assert.ok(
      content.includes("peek") || content.includes("Peek"),
      "Should mention peek operation"
    );
    assert.ok(
      content.includes("polling"),
      "Should mention polling"
    );
  });

  it("should include sequence diagram or flow chart", () => {
    const content = fs.readFileSync(architecturePath, "utf-8");
    
    // Check for ASCII diagram or sequence diagram
    const hasDiagram = content.includes("```") && (
      content.includes("───") || // ASCII art lines
      content.includes("──►") || // ASCII arrows
      content.includes("◄──") ||
      content.includes("┌") ||   // Box drawing
      content.includes("└") ||
      content.includes("│")
    );
    
    assert.ok(
      hasDiagram,
      "Should include a sequence diagram or flow chart (ASCII art with code block)"
    );
  });

  it("should reference agent-cron.ts accurately", () => {
    const content = fs.readFileSync(architecturePath, "utf-8");
    const agentCronPath = path.join(srcDir, "installer", "agent-cron.ts");
    
    // Check that the file is referenced
    assert.ok(
      content.includes("agent-cron.ts"),
      "Should reference agent-cron.ts"
    );
    
    // Check that the file actually exists
    assert.ok(
      fs.existsSync(agentCronPath),
      "Referenced file src/installer/agent-cron.ts should exist"
    );
    
    // Check for key functions mentioned
    assert.ok(
      content.includes("buildPollingPrompt"),
      "Should mention buildPollingPrompt function"
    );
  });

  it("should reference step-ops.ts accurately", () => {
    const content = fs.readFileSync(architecturePath, "utf-8");
    const stepOpsPath = path.join(srcDir, "installer", "step-ops.ts");
    
    // Check that the file is referenced
    assert.ok(
      content.includes("step-ops.ts"),
      "Should reference step-ops.ts"
    );
    
    // Check that the file actually exists
    assert.ok(
      fs.existsSync(stepOpsPath),
      "Referenced file src/installer/step-ops.ts should exist"
    );
    
    // Check for key functions mentioned
    assert.ok(
      content.includes("peekStep"),
      "Should mention peekStep function"
    );
    assert.ok(
      content.includes("claimStep"),
      "Should mention claimStep function"
    );
  });

  it("should reference correct flow: peek → HAS_WORK? → spawn work session", () => {
    const content = fs.readFileSync(architecturePath, "utf-8");
    
    // Check for the core flow pattern
    assert.ok(
      content.includes("HAS_WORK") || content.includes("HAS WORK"),
      "Should mention HAS_WORK condition"
    );
    assert.ok(
      content.includes("NO_WORK") || content.includes("NO WORK"),
      "Should mention NO_WORK condition"
    );
    assert.ok(
      content.toLowerCase().includes("spawn") || 
      content.toLowerCase().includes("work session"),
      "Should mention spawning work session"
    );
  });

  it("should have clear structure with proper markdown hierarchy", () => {
    const content = fs.readFileSync(architecturePath, "utf-8");
    
    // Check markdown structure
    const hasH1 = content.match(/^#\s/m);
    const hasH2 = content.match(/^##\s/m);
    const hasH3 = content.match(/^###\s/m);
    const hasCodeBlocks = content.match(/```/g);
    
    assert.ok(hasH1, "Should have H1 heading");
    assert.ok(hasH2, "Should have H2 headings");
    assert.ok(hasH3, "Should have H3 headings");
    assert.ok(hasCodeBlocks && hasCodeBlocks.length >= 2, "Should have code blocks");
  });
});

describe("Polling Configuration Documentation", () => {
  it("should document workflow-level polling configuration", () => {
    const content = fs.readFileSync(architecturePath, "utf-8");
    
    assert.ok(
      content.includes("Workflow-Level Polling Configuration"),
      "Should have section on workflow-level polling configuration"
    );
    assert.ok(
      content.includes("polling.model"),
      "Should document polling.model option"
    );
    assert.ok(
      content.includes("polling.timeoutSeconds"),
      "Should document polling.timeoutSeconds option"
    );
  });

  it("should document per-agent polling overrides", () => {
    const content = fs.readFileSync(architecturePath, "utf-8");
    
    assert.ok(
      content.includes("Per-Agent Polling Overrides"),
      "Should have section on per-agent polling overrides"
    );
    assert.ok(
      content.includes("agent.pollingModel") || content.includes("pollingModel"),
      "Should document agent.pollingModel option"
    );
    assert.ok(
      content.includes("agent.model") || content.includes("pollingModel"),
      "Should mention agent model configuration"
    );
  });

  it("should document the fallback priority chain", () => {
    const content = fs.readFileSync(architecturePath, "utf-8");
    
    assert.ok(
      content.includes("Fallback Chain") || content.includes("fallback chain"),
      "Should document fallback chain"
    );
    assert.ok(
      content.includes("agent.pollingModel") && content.includes("workflow.polling.model"),
      "Should show the full fallback chain"
    );
    assert.ok(
      content.includes("→"),
      "Should show priority order with arrows"
    );
  });

  it("should include example YAML configuration", () => {
    const content = fs.readFileSync(architecturePath, "utf-8");
    
    assert.ok(
      content.includes("Complete Configuration Example") || content.includes("Example YAML"),
      "Should have a complete example section"
    );
    
    // Check for YAML code blocks with polling config
    const yamlBlocks = content.match(/```yaml[\s\S]*?```/g) || [];
    const hasPollingExample = yamlBlocks.some(block => 
      block.includes("polling:") && 
      (block.includes("model:") || block.includes("timeoutSeconds:"))
    );
    
    assert.ok(
      hasPollingExample,
      "Should include YAML example with polling configuration"
    );
  });

  it("should document default values", () => {
    const content = fs.readFileSync(architecturePath, "utf-8");
    
    assert.ok(
      content.includes("Default Values"),
      "Should have section on default values"
    );
    assert.ok(
      content.includes("120") && content.includes("seconds"),
      "Should mention default timeout of 120 seconds"
    );
    assert.ok(
      content.includes('"default"') || content.includes("'default'"),
      "Should mention default model as 'default'"
    );
  });

  it("should explain cost optimization guidelines", () => {
    const content = fs.readFileSync(architecturePath, "utf-8");

    assert.ok(
      content.includes("Cost Optimization Guidelines"),
      "Should have cost optimization guidelines section"
    );
  });
});

describe("Cooldown-Triggered Retry Mechanism Documentation", () => {
  it("should document cooldown-triggered retry mechanism", () => {
    const content = fs.readFileSync(architecturePath, "utf-8");

    assert.ok(
      content.includes("Cooldown-Triggered Retry Mechanism"),
      "Should have cooldown-triggered retry mechanism section"
    );
  });

  it("should document abandoned step detection logic", () => {
    const content = fs.readFileSync(architecturePath, "utf-8");

    assert.ok(
      content.includes("Abandoned Step Detection"),
      "Should have abandoned step detection section"
    );
    assert.ok(
      content.includes("ABANDONED_THRESHOLD_MS"),
      "Should mention ABANDONED_THRESHOLD_MS"
    );
    assert.ok(
      content.includes("max_role_timeout_seconds") || content.includes("max role timeout"),
      "Should mention max role timeout"
    );
    assert.ok(
      content.includes("5 minute") || content.includes("5-minute"),
      "Should mention 5 minute buffer"
    );
  });

  it("should document cleanup throttling mechanism", () => {
    const content = fs.readFileSync(architecturePath, "utf-8");

    assert.ok(
      content.includes("Cleanup Throttling"),
      "Should have cleanup throttling section"
    );
    assert.ok(
      content.includes("CLEANUP_THROTTLE_MS") || content.includes("5 minutes"),
      "Should mention 5 minute throttle"
    );
    assert.ok(
      content.includes("claimStep"),
      "Should mention claimStep in throttling context"
    );
  });

  it("should explain difference between retry_count and abandoned_count", () => {
    const content = fs.readFileSync(architecturePath, "utf-8");

    assert.ok(
      content.includes("retry_count vs abandoned_count") ||
      content.includes("retry_count") && content.includes("abandoned_count"),
      "Should explain retry_count vs abandoned_count"
    );
    assert.ok(
      content.includes("MAX_ABANDON_RESETS") || content.includes("MAX_ABANDON"),
      "Should mention MAX_ABANDON_RESETS"
    );
    assert.ok(
      content.includes("failStep") || content.includes("explicit"),
      "Should mention explicit failure mechanism"
    );
  });

  it("should document loop step story retry behavior", () => {
    const content = fs.readFileSync(architecturePath, "utf-8");
    const contentLower = content.toLowerCase();

    assert.ok(
      content.includes("Loop Step Story Retries") || contentLower.includes("loop step"),
      "Should have loop step story retries section"
    );
    assert.ok(
      contentLower.includes("per-story") || contentLower.includes("per story"),
      "Should mention per-story retries"
    );
    assert.ok(
      content.includes("current_story_id"),
      "Should mention current_story_id"
    );
  });

  it("should reference cleanupAbandonedSteps function", () => {
    const content = fs.readFileSync(architecturePath, "utf-8");

    assert.ok(
      content.includes("cleanupAbandonedSteps"),
      "Should reference cleanupAbandonedSteps function"
    );
  });

  it("should reference step-ops.ts for retry mechanism", () => {
    const content = fs.readFileSync(architecturePath, "utf-8");

    assert.ok(
      content.includes("step-ops.ts"),
      "Should reference step-ops.ts"
    );
  });
});

describe("PIPELINE_CHECKLIST.md documentation", () => {
  const checklistPath = path.join(docsDir, "PIPELINE_CHECKLIST.md");

  it("should exist", () => {
    assert.ok(fs.existsSync(checklistPath), "PIPELINE_CHECKLIST.md file should exist");
  });

  it("should have required structure with Table of Contents", () => {
    const content = fs.readFileSync(checklistPath, "utf-8");

    assert.ok(
      content.includes("# Workflow Agent Pipeline Checklist"),
      "Should have main title"
    );
    assert.ok(
      content.includes("## Table of Contents"),
      "Should have Table of Contents"
    );
    assert.ok(
      content.includes("## Pre-Deployment Checklist"),
      "Should have Pre-Deployment Checklist section"
    );
  });

  it("should include polling model configuration verification", () => {
    const content = fs.readFileSync(checklistPath, "utf-8");

    assert.ok(
      content.includes("Polling Model Configuration"),
      "Should have polling model configuration section"
    );
    assert.ok(
      content.includes("workflow.polling.model") || content.includes("polling.model"),
      "Should reference workflow polling model"
    );
    assert.ok(
      content.includes("agent.pollingModel") || content.includes("pollingModel"),
      "Should reference agent polling model"
    );
  });

  it("should include timeout configuration checks", () => {
    const content = fs.readFileSync(checklistPath, "utf-8");

    assert.ok(
      content.includes("Timeout Configuration"),
      "Should have timeout configuration section"
    );
    assert.ok(
      content.includes("polling.timeoutSeconds") || content.includes("timeoutSeconds"),
      "Should mention polling timeout"
    );
  });

  it("should include agent role assignment verification", () => {
    const content = fs.readFileSync(checklistPath, "utf-8");

    assert.ok(
      content.includes("Agent Role Assignment"),
      "Should have agent role assignment section"
    );
    assert.ok(
      content.includes("role:") || content.includes("role"),
      "Should mention agent role"
    );
  });

  it("should include retry policy verification", () => {
    const content = fs.readFileSync(checklistPath, "utf-8");

    assert.ok(
      content.includes("Retry Policy Verification"),
      "Should have retry policy verification section"
    );
    assert.ok(
      content.includes("max_retries"),
      "Should mention max_retries"
    );
    assert.ok(
      content.includes("abandoned") || content.includes("ABANDON"),
      "Should mention abandonment handling"
    );
  });

  it("should reference bidirectional model fallback pattern doc", () => {
    const content = fs.readFileSync(checklistPath, "utf-8");

    assert.ok(
      content.includes("## References"),
      "Should have References section"
    );
    assert.ok(
      content.includes("ARCHITECTURE.md"),
      "Should reference ARCHITECTURE.md"
    );
    assert.ok(
      content.includes("Bidirectional Model Fallback Pattern") ||
      content.includes("bidirectional model fallback"),
      "Should reference bidirectional model fallback pattern"
    );
  });

  it("should include checklist items with checkboxes", () => {
    const content = fs.readFileSync(checklistPath, "utf-8");

    const checkboxCount = (content.match(/- \[ \]/g) || []).length;
    assert.ok(
      checkboxCount >= 8,
      `Should have at least 8 checklist items (found ${checkboxCount})`
    );
  });
});

describe("Source Code Documentation - JSDoc Comments", () => {
  const agentCronPath = path.join(srcDir, "installer", "agent-cron.ts");
  const stepOpsPath = path.join(srcDir, "installer", "step-ops.ts");

  it("should have JSDoc comment on buildPollingPrompt() in agent-cron.ts", () => {
    assert.ok(fs.existsSync(agentCronPath), "agent-cron.ts file should exist");
    const content = fs.readFileSync(agentCronPath, "utf-8");

    // Check for JSDoc comment before buildPollingPrompt function
    const hasJSDoc = /\/\*\*[\s\S]*?\*\/\s*export function buildPollingPrompt/.test(content);
    assert.ok(hasJSDoc, "buildPollingPrompt() should have a JSDoc comment");
  });

  it("should reference 'bidirectional model fallback' in buildPollingPrompt() JSDoc", () => {
    const content = fs.readFileSync(agentCronPath, "utf-8");

    // Extract JSDoc comment for buildPollingPrompt
    const jsdocMatch = content.match(/\/\*\*([\s\S]*?)\*\/\s*export function buildPollingPrompt/);
    assert.ok(jsdocMatch, "Should find JSDoc for buildPollingPrompt");

    const jsdocContent = jsdocMatch![1];
    assert.ok(
      jsdocContent.toLowerCase().includes("bidirectional model fallback"),
      "buildPollingPrompt JSDoc should reference 'bidirectional model fallback'"
    );
  });

  it("should explain two-phase approach in buildPollingPrompt() JSDoc", () => {
    const content = fs.readFileSync(agentCronPath, "utf-8");

    const jsdocMatch = content.match(/\/\*\*([\s\S]*?)\*\/\s*export function buildPollingPrompt/);
    assert.ok(jsdocMatch, "Should find JSDoc for buildPollingPrompt");

    const jsdocContent = jsdocMatch![1].toLowerCase();
    assert.ok(
      jsdocContent.includes("phase 1") || jsdocContent.includes("phase one"),
      "Should explain Phase 1 in buildPollingPrompt JSDoc"
    );
    assert.ok(
      jsdocContent.includes("phase 2") || jsdocContent.includes("phase two"),
      "Should explain Phase 2 in buildPollingPrompt JSDoc"
    );
  });

  it("should have JSDoc comment on peekStep() in step-ops.ts", () => {
    assert.ok(fs.existsSync(stepOpsPath), "step-ops.ts file should exist");
    const content = fs.readFileSync(stepOpsPath, "utf-8");

    const hasJSDoc = /\/\*\*[\s\S]*?\*\/\s*export function peekStep/.test(content);
    assert.ok(hasJSDoc, "peekStep() should have a JSDoc comment");
  });

  it("should reference 'bidirectional model fallback' in peekStep() JSDoc", () => {
    const content = fs.readFileSync(stepOpsPath, "utf-8");

    // Match the JSDoc immediately before peekStep using unique opening text
    const jsdocMatch = content.match(/\/\*\*\s*\n\s*\* Lightweight check: does this agent have any pending[\s\S]*?\*\/\s*export function peekStep/);
    assert.ok(jsdocMatch, "Should find JSDoc for peekStep");

    // Normalize whitespace and JSDoc markers to handle multi-line phrase
    const normalizedContent = jsdocMatch![0].toLowerCase().replace(/\s*\*\s*/g, ' ').replace(/\s+/g, ' ');
    assert.ok(
      normalizedContent.includes("bidirectional model fallback"),
      "peekStep JSDoc should reference 'bidirectional model fallback'"
    );
  });

  it("should explain lightweight check purpose in peekStep() JSDoc", () => {
    const content = fs.readFileSync(stepOpsPath, "utf-8");

    const jsdocMatch = content.match(/\/\*\*\s*\n\s*\* Lightweight check: does this agent have any pending[\s\S]*?\*\/\s*export function peekStep/);
    assert.ok(jsdocMatch, "Should find JSDoc for peekStep");

    const jsdocContent = jsdocMatch![0].toLowerCase();
    assert.ok(
      jsdocContent.includes("lightweight") || jsdocContent.includes("cheap"),
      "peekStep JSDoc should explain it's a lightweight check"
    );
    assert.ok(
      jsdocContent.includes("phase 1") || jsdocContent.includes("phase one"),
      "peekStep JSDoc should reference Phase 1 of the pattern"
    );
  });

  it("should have JSDoc comment on claimStep() in step-ops.ts", () => {
    const content = fs.readFileSync(stepOpsPath, "utf-8");

    const hasJSDoc = /\/\*\*[\s\S]*?\*\/\s*export function claimStep/.test(content);
    assert.ok(hasJSDoc, "claimStep() should have a JSDoc comment");
  });

  it("should reference 'bidirectional model fallback' in claimStep() JSDoc", () => {
    const content = fs.readFileSync(stepOpsPath, "utf-8");

    // Match the JSDoc immediately before claimStep using unique opening text
    const jsdocMatch = content.match(/\/\*\*\s*\n\s*\* Find and claim a pending step for an agent[\s\S]*?\*\/\s*export function claimStep/);
    assert.ok(jsdocMatch, "Should find JSDoc for claimStep");

    // Normalize whitespace and JSDoc markers to handle multi-line phrase
    const normalizedContent = jsdocMatch![0].toLowerCase().replace(/\s*\*\s*/g, ' ').replace(/\s+/g, ' ');
    assert.ok(
      normalizedContent.includes("bidirectional model fallback"),
      "claimStep JSDoc should reference 'bidirectional model fallback'"
    );
  });

  it("should explain work acquisition in claimStep() JSDoc", () => {
    const content = fs.readFileSync(stepOpsPath, "utf-8");

    const jsdocMatch = content.match(/\/\*\*\s*\n\s*\* Find and claim a pending step for an agent[\s\S]*?\*\/\s*export function claimStep/);
    assert.ok(jsdocMatch, "Should find JSDoc for claimStep");

    const jsdocContent = jsdocMatch![0].toLowerCase();
    assert.ok(
      jsdocContent.includes("work") && jsdocContent.includes("acquisition"),
      "claimStep JSDoc should explain work acquisition"
    );
  });

  it("should have JSDoc comment on cleanupAbandonedSteps() in step-ops.ts", () => {
    const content = fs.readFileSync(stepOpsPath, "utf-8");

    const hasJSDoc = /\/\*\*[\s\S]*?\*\/\s*export function cleanupAbandonedSteps/.test(content);
    assert.ok(hasJSDoc, "cleanupAbandonedSteps() should have a JSDoc comment");
  });

  it("should reference 'bidirectional model fallback' in cleanupAbandonedSteps() JSDoc", () => {
    const content = fs.readFileSync(stepOpsPath, "utf-8");

    // Match the JSDoc immediately before cleanupAbandonedSteps - use [^/]* to avoid matching other /** blocks
    const jsdocMatch = content.match(/\/\*\*\s*\n\s*\* Find steps that have been "running"[\s\S]*?\*\/\s*export function cleanupAbandonedSteps/);
    assert.ok(jsdocMatch, "Should find JSDoc for cleanupAbandonedSteps");

    // Normalize whitespace and JSDoc markers to handle multi-line phrase
    const normalizedContent = jsdocMatch![0].toLowerCase().replace(/\s*\*\s*/g, ' ').replace(/\s+/g, ' ');
    assert.ok(
      normalizedContent.includes("bidirectional model fallback"),
      "cleanupAbandonedSteps JSDoc should reference 'bidirectional model fallback'"
    );
  });

  it("should explain cooldown mechanism in cleanupAbandonedSteps() JSDoc", () => {
    const content = fs.readFileSync(stepOpsPath, "utf-8");

    const jsdocMatch = content.match(/\/\*\*\s*\n\s*\* Find steps that have been "running"[\s\S]*?\*\/\s*export function cleanupAbandonedSteps/);
    assert.ok(jsdocMatch, "Should find JSDoc for cleanupAbandonedSteps");

    const jsdocContent = jsdocMatch![0].toLowerCase();
    assert.ok(
      jsdocContent.includes("cooldown") || jsdocContent.includes("abandoned"),
      "cleanupAbandonedSteps JSDoc should explain cooldown-triggered retry mechanism"
    );
    assert.ok(
      jsdocContent.includes("threshold") || jsdocContent.includes("max_abandon"),
      "cleanupAbandonedSteps JSDoc should mention abandonment threshold"
    );
  });
});

describe("README Architecture Section", () => {
  const readmePath = path.join(__dirname, "..", "README.md");

  it("should exist", () => {
    assert.ok(fs.existsSync(readmePath), "README.md file should exist");
  });

  it("should have 'Architecture' or 'How It Works' section", () => {
    const content = fs.readFileSync(readmePath, "utf-8");
    
    const hasArchitectureSection = content.includes("## Architecture") || 
                                   content.includes("## How It Works");
    assert.ok(
      hasArchitectureSection,
      "README should have 'Architecture' or 'How It Works' section"
    );
  });

  it("should link to docs/ARCHITECTURE.md", () => {
    const content = fs.readFileSync(readmePath, "utf-8");
    
    assert.ok(
      content.includes("docs/ARCHITECTURE.md"),
      "README should link to docs/ARCHITECTURE.md"
    );
  });

  it("should link to docs/PIPELINE_CHECKLIST.md", () => {
    const content = fs.readFileSync(readmePath, "utf-8");
    
    assert.ok(
      content.includes("docs/PIPELINE_CHECKLIST.md"),
      "README should link to docs/PIPELINE_CHECKLIST.md"
    );
  });

  it("should use relative paths for documentation links", () => {
    const content = fs.readFileSync(readmePath, "utf-8");
    
    // Check that links use relative paths (start with docs/ not http)
    const architectureLinkMatch = content.match(/\[.*?\]\((.*ARCHITECTURE\.md.*?)\)/);
    const checklistLinkMatch = content.match(/\[.*?\]\((.*PIPELINE_CHECKLIST\.md.*?)\)/);
    
    assert.ok(architectureLinkMatch, "Should have a markdown link to ARCHITECTURE.md");
    assert.ok(checklistLinkMatch, "Should have a markdown link to PIPELINE_CHECKLIST.md");
    
    const architectureLink = architectureLinkMatch[1];
    const checklistLink = checklistLinkMatch[1];
    
    // Links should use relative paths (not absolute URLs)
    assert.ok(
      !architectureLink.startsWith("http"),
      "ARCHITECTURE.md link should use relative path, not URL"
    );
    assert.ok(
      !checklistLink.startsWith("http"),
      "PIPELINE_CHECKLIST.md link should use relative path, not URL"
    );
    
    // Links should start with docs/
    assert.ok(
      architectureLink.startsWith("docs/"),
      "ARCHITECTURE.md link should start with 'docs/'"
    );
    assert.ok(
      checklistLink.startsWith("docs/"),
      "PIPELINE_CHECKLIST.md link should start with 'docs/'"
    );
  });

  it("should have working relative links (files exist)", () => {
    const readmeContent = fs.readFileSync(readmePath, "utf-8");
    const repoRoot = path.join(__dirname, "..");
    
    // Extract all markdown links to .md files
    const mdLinks = readmeContent.match(/\[.*?\]\(([^)]+\.md[^)]*)\)/g) || [];
    
    for (const link of mdLinks) {
      const match = link.match(/\[.*?\]\(([^)]+\.md[^)]*)\)/);
      if (!match) continue;
      
      const linkPath = match[1].split("#")[0]; // Remove anchor
      const fullPath = path.join(repoRoot, linkPath);
      
      assert.ok(
        fs.existsSync(fullPath),
        `Linked file should exist: ${linkPath}`
      );
    }
  });

  it("should briefly explain the bidirectional model fallback pattern", () => {
    const content = fs.readFileSync(readmePath, "utf-8");
    
    // Should mention the two-phase pattern
    assert.ok(
      content.toLowerCase().includes("phase 1") || content.toLowerCase().includes("phase one"),
      "README should mention Phase 1"
    );
    assert.ok(
      content.toLowerCase().includes("phase 2") || content.toLowerCase().includes("phase two"),
      "README should mention Phase 2"
    );
    assert.ok(
      content.toLowerCase().includes("peek") || content.toLowerCase().includes("poll"),
      "README should mention peek or polling"
    );
  });

  it("should mention cost optimization benefits", () => {
    const content = fs.readFileSync(readmePath, "utf-8");
    
    const hasCostContent = 
      content.toLowerCase().includes("cost") ||
      content.toLowerCase().includes("token") ||
      content.toLowerCase().includes("inexpensive") ||
      content.toLowerCase().includes("lightweight");
    
    assert.ok(
      hasCostContent,
      "README should mention cost optimization benefits"
    );
  });
});
