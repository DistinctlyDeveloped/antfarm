import { describe, it } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { readFileSync } from "node:fs";
import { parse } from "yaml";

const WORKFLOW_PATH = path.resolve(
  import.meta.dirname,
  "..",
  ".github",
  "workflows",
  "lockfile-check.yml"
);

const workflowContent = readFileSync(WORKFLOW_PATH, "utf-8");
const workflow = parse(workflowContent) as Record<string, any>;

const getBranches = (onConfig: any): string[] => {
  if (!onConfig?.pull_request) return [];
  const branches = onConfig.pull_request.branches;
  if (Array.isArray(branches)) return branches.map(String);
  if (typeof branches === "string") return [branches];
  return [];
};

describe("lockfile-check GitHub Actions workflow", () => {
  it("exists and is valid YAML", () => {
    assert.ok(workflowContent.length > 0, "workflow file should not be empty");
    assert.ok(workflow, "workflow should parse as YAML");
  });

  it("triggers on pull_request events targeting main/master", () => {
    const branches = getBranches(workflow.on);
    assert.ok(branches.includes("main"), "should include main branch");
    assert.ok(branches.includes("master"), "should include master branch");
  });

  it("uses Node.js 22 and runs lockfile sync script", () => {
    const job = workflow.jobs?.["lockfile-sync"];
    assert.ok(job, "lockfile-sync job should exist");
    const steps = job.steps ?? [];
    const setupNode = steps.find((step: any) =>
      String(step?.uses ?? "").includes("actions/setup-node@v4")
    );
    assert.ok(setupNode, "setup-node step should exist");
    const nodeVersion = setupNode.with?.["node-version"];
    assert.equal(String(nodeVersion), "22", "node version should be 22");

    const runStep = steps.find(
      (step: any) => step?.run === "node scripts/verify-lockfile.js"
    );
    assert.ok(runStep, "lockfile sync check step should run verify-lockfile.js script");
  });

  it("uses actions/checkout@v4", () => {
    const job = workflow.jobs?.["lockfile-sync"];
    const steps = job?.steps ?? [];
    const checkout = steps.find((step: any) =>
      String(step?.uses ?? "").includes("actions/checkout@v4")
    );
    assert.ok(checkout, "checkout step should exist");
  });

  it("is well-commented and includes status check guidance", () => {
    const commentLines = workflowContent
      .split("\n")
      .filter((line) => line.trim().startsWith("#"));
    assert.ok(commentLines.length >= 3, "should include several comments");
    assert.match(
      workflowContent,
      /status check/i,
      "should mention status check guidance"
    );
  });
});
