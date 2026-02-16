/**
 * Tests for lockfile guardrails documentation.
 * Verifies that documentation exists and contains required content.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const DOCS_PATH = path.resolve(import.meta.dirname, "..", "docs", "lockfile-guardrails.md");

describe("Lockfile Guardrails Documentation", () => {
  it("file exists at docs/lockfile-guardrails.md", () => {
    assert.ok(fs.existsSync(DOCS_PATH), "lockfile-guardrails.md should exist");
  });

  let content: string;
  
  it("is readable and contains content", () => {
    content = fs.readFileSync(DOCS_PATH, "utf-8");
    assert.ok(content.length > 100, "documentation should have substantial content");
  });

  it("explains what a lockfile guardrail is", () => {
    content = fs.readFileSync(DOCS_PATH, "utf-8");
    assert.ok(
      content.includes("What is a Lockfile Guardrail") || content.includes("what a lockfile guardrail"),
      "should explain what a lockfile guardrail is"
    );
    assert.ok(
      content.includes("automated check") || content.includes("ensures"),
      "should describe it as a check/validation"
    );
    assert.ok(
      content.includes("package-lock.json") && content.includes("package.json"),
      "should mention both package.json and package-lock.json"
    );
  });

  it("explains why lockfile sync matters", () => {
    content = fs.readFileSync(DOCS_PATH, "utf-8");
    assert.ok(
      content.includes("Why") && (content.includes("Sync Matters") || content.includes("sync")),
      "should have section explaining why sync matters"
    );
    assert.ok(
      content.includes("deterministic") || content.includes("reproducib"),
      "should mention deterministic/reproducible builds"
    );
    assert.ok(
      content.toLowerCase().includes("security") || content.toLowerCase().includes("vulnerabilit"),
      "should mention security risks"
    );
  });

  it("documents risks of out-of-sync lockfiles", () => {
    content = fs.readFileSync(DOCS_PATH, "utf-8");
    const lowerContent = content.toLowerCase();
    assert.ok(
      lowerContent.includes("non-deterministic") || lowerContent.includes("unpredictable"),
      "should mention non-deterministic behavior"
    );
    assert.ok(
      lowerContent.includes("security") || lowerContent.includes("vulnerabilit"),
      "should mention security vulnerabilities"
    );
  });

  it("includes examples of what causes desync", () => {
    content = fs.readFileSync(DOCS_PATH, "utf-8");
    const lowerContent = content.toLowerCase();
    assert.ok(
      lowerContent.includes("manual") && lowerContent.includes("edit"),
      "should mention manual edits"
    );
    assert.ok(
      lowerContent.includes("npm install") && lowerContent.includes("npm ci"),
      "should mention difference between npm install and npm ci"
    );
    assert.ok(
      content.includes("What Causes") || content.includes("causes"),
      "should have section about causes of desync"
    );
  });

  it("provides clear remediation steps", () => {
    content = fs.readFileSync(DOCS_PATH, "utf-8");
    const lowerContent = content.toLowerCase();
    assert.ok(
      lowerContent.includes("remediation") || lowerContent.includes("how to") || lowerContent.includes("fix"),
      "should have remediation section"
    );
    assert.ok(
      lowerContent.includes("npm install"),
      "should recommend npm install"
    );
    assert.ok(
      lowerContent.includes("never manually edit") || lowerContent.includes("always use npm install"),
      "should warn against manual edits or recommend npm install"
    );
  });

  it("includes instructions for checking desync locally", () => {
    content = fs.readFileSync(DOCS_PATH, "utf-8");
    const lowerContent = content.toLowerCase();
    assert.ok(
      lowerContent.includes("check") && lowerContent.includes("local"),
      "should have section about local checking"
    );
    assert.ok(
      lowerContent.includes("git diff"),
      "should mention git diff for checking changes"
    );
    assert.ok(
      content.includes("```bash") || content.includes("```"),
      "should include code examples"
    );
  });

  it("documents CI/CD pipeline requirement", () => {
    content = fs.readFileSync(DOCS_PATH, "utf-8");
    const lowerContent = content.toLowerCase();
    assert.ok(
      lowerContent.includes("ci") || lowerContent.includes("pipeline"),
      "should mention CI/CD pipelines"
    );
    assert.ok(
      lowerContent.includes("required"),
      "should state that this is required"
    );
    assert.ok(
      lowerContent.includes("github actions") || lowerContent.includes("example"),
      "should include pipeline examples"
    );
  });

  it("has well-structured sections with headers", () => {
    content = fs.readFileSync(DOCS_PATH, "utf-8");
    const headers = content.match(/^#{1,3}\s+.+$/gm) || [];
    assert.ok(headers.length >= 5, `should have at least 5 headers, found ${headers.length}`);
  });

  it("includes code examples", () => {
    content = fs.readFileSync(DOCS_PATH, "utf-8");
    const codeBlocks = content.match(/```/g) || [];
    assert.ok(
      codeBlocks.length >= 4,
      `should have at least 2 code blocks (4 backtick markers), found ${codeBlocks.length}`
    );
  });

  it("mentions best practices", () => {
    content = fs.readFileSync(DOCS_PATH, "utf-8");
    const lowerContent = content.toLowerCase();
    assert.ok(
      lowerContent.includes("best practice") || lowerContent.includes("prevent"),
      "should include best practices section"
    );
  });
});
