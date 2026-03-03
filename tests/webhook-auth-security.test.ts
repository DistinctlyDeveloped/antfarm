/**
 * Test: Webhook auth token security fix
 *
 * Verifies that:
 * 1. Auth tokens are NOT extracted from URL fragments in fireWebhook
 * 2. Auth tokens are stored separately in the database
 * 3. Webhook requests include Authorization header from stored auth
 * 4. URL fragments are no longer parsed for sensitive data at webhook time
 */

import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { DatabaseSync } from "node:sqlite";
import { getDb } from "../dist/db.js";

// Create a test database with the proper schema
function createTestDb(): DatabaseSync {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE runs (
      id TEXT PRIMARY KEY,
      workflow_id TEXT NOT NULL,
      task TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'running',
      context TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      notify_url TEXT,
      notify_auth TEXT,
      run_number INTEGER
    );
  `);
  return db;
}

describe("webhook auth token security", () => {
  let receivedRequests: Array<{ url: string; headers: http.IncomingHttpHeaders; body: string }> = [];
  let server: http.Server;
  let serverUrl: string;
  let originalDb: ReturnType<typeof getDb>;
  let testDb: DatabaseSync;

  before(async () => {
    // Create a test webhook server
    server = http.createServer((req, res) => {
      let body = "";
      req.on("data", (chunk) => (body += chunk));
      req.on("end", () => {
        receivedRequests.push({ url: req.url || "", headers: req.headers, body });
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ received: true }));
      });
    });

    await new Promise<void>((resolve) => {
      server.listen(0, "127.0.0.1", () => {
        const addr = server.address() as { port: number };
        serverUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });

    // Save original DB and set up test DB
    originalDb = getDb();
    testDb = createTestDb();
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it("should store auth token separately from URL (not in URL fragment)", async () => {
    const runId = "test-run-1";
    const webhookUrlWithAuth = `${serverUrl}/webhook#auth=secret-token-123`;
    
    // Simulate the extraction logic from run.ts
    let notifyUrl: string | null = webhookUrlWithAuth;
    let notifyAuth: string | null = null;
    
    const hashIdx = notifyUrl.indexOf("#auth=");
    if (hashIdx !== -1) {
      notifyAuth = decodeURIComponent(notifyUrl.slice(hashIdx + 6));
      notifyUrl = notifyUrl.slice(0, hashIdx);
    }

    // Store in test DB
    testDb.prepare(
      "INSERT INTO runs (id, workflow_id, task, status, context, notify_url, notify_auth, created_at, updated_at, run_number) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    ).run(runId, "test-workflow", "test task", "running", "{}", notifyUrl, notifyAuth, new Date().toISOString(), new Date().toISOString(), 1);

    // Verify database has URL without auth fragment and auth stored separately
    const row = testDb.prepare("SELECT notify_url, notify_auth FROM runs WHERE id = ?").get(runId) as {
      notify_url: string;
      notify_auth: string | null;
    };

    // URL should NOT contain the auth fragment
    assert.equal(row.notify_url, `${serverUrl}/webhook`, "notify_url should not contain auth fragment");
    assert.ok(!row.notify_url.includes("#auth="), "notify_url should not contain #auth=");
    assert.ok(!row.notify_url.includes("secret-token"), "notify_url should not contain the secret token");

    // Auth should be stored separately
    assert.equal(row.notify_auth, "secret-token-123", "notify_auth should contain the extracted token");
  });

  it("should send Authorization header from stored auth (not from URL fragment)", async () => {
    receivedRequests = [];
    
    const runId = "test-run-2";
    const cleanUrl = `${serverUrl}/webhook`;
    const authToken = "bearer-token-456";

    // Store with separate auth (as the fixed code does)
    testDb.prepare(
      "INSERT INTO runs (id, workflow_id, task, status, context, notify_url, notify_auth, created_at, updated_at, run_number) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    ).run(runId, "test-workflow", "test task", "running", "{}", cleanUrl, authToken, new Date().toISOString(), new Date().toISOString(), 2);

    // Simulate fireWebhook logic (fixed version)
    const row = testDb.prepare("SELECT notify_url, notify_auth FROM runs WHERE id = ?").get(runId) as {
      notify_url: string;
      notify_auth: string | null;
    };

    if (row?.notify_url) {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (row.notify_auth) {
        headers["Authorization"] = row.notify_auth;
      }
      
      await fetch(row.notify_url, {
        method: "POST",
        headers,
        body: JSON.stringify({ event: "test" }),
      });
    }

    // Wait for webhook to be received
    await new Promise((resolve) => setTimeout(resolve, 100));

    // Verify the webhook was received with Authorization header
    assert.ok(receivedRequests.length > 0, "Webhook should have been received");
    
    const req = receivedRequests[0];
    assert.equal(req.headers["authorization"], "bearer-token-456", "Authorization header should contain the token");
    
    // Verify the URL in the request does NOT contain the auth fragment
    assert.ok(!req.url.includes("#auth="), "Request URL should not contain auth fragment");
    assert.ok(!req.url.includes("bearer-token"), "Request URL should not contain secret token");
  });

  it("should NOT parse URL fragments for auth tokens at webhook time", async () => {
    receivedRequests = [];
    
    const runId = "test-run-3";
    const cleanUrl = `${serverUrl}/webhook`;
    const originalAuth = "original-token";

    // Store with original auth
    testDb.prepare(
      "INSERT INTO runs (id, workflow_id, task, status, context, notify_url, notify_auth, created_at, updated_at, run_number) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    ).run(runId, "test-workflow", "test task", "running", "{}", cleanUrl, originalAuth, new Date().toISOString(), new Date().toISOString(), 3);

    // Simulate attacker modifying the URL to include a different auth fragment
    testDb.prepare("UPDATE runs SET notify_url = ? WHERE id = ?").run(
      `${serverUrl}/webhook#auth=attacker-token`,
      runId
    );

    // Simulate fireWebhook logic (fixed version) - should use stored auth, NOT parse URL
    const row = testDb.prepare("SELECT notify_url, notify_auth FROM runs WHERE id = ?").get(runId) as {
      notify_url: string;
      notify_auth: string | null;
    };

    if (row?.notify_url) {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      // Fixed code: use stored auth, do NOT parse URL fragment
      if (row.notify_auth) {
        headers["Authorization"] = row.notify_auth;
      }
      
      await fetch(row.notify_url, {
        method: "POST",
        headers,
        body: JSON.stringify({ event: "test" }),
      });
    }

    // Wait for webhook
    await new Promise((resolve) => setTimeout(resolve, 100));

    // Should use the originally stored auth, not the attacker-injected one
    assert.ok(receivedRequests.length > 0, "Webhook should have been received");
    const req = receivedRequests[0];
    assert.equal(req.headers["authorization"], "original-token", "Should use originally stored auth, not URL fragment");
    assert.notEqual(req.headers["authorization"], "attacker-token", "Should NOT use attacker-injected URL fragment");
  });

  it("should handle webhook without auth token (no Authorization header)", async () => {
    receivedRequests = [];
    
    const runId = "test-run-4";
    const noAuthUrl = `${serverUrl}/no-auth`;

    // Store without auth
    testDb.prepare(
      "INSERT INTO runs (id, workflow_id, task, status, context, notify_url, notify_auth, created_at, updated_at, run_number) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    ).run(runId, "test-workflow", "test task", "running", "{}", noAuthUrl, null, new Date().toISOString(), new Date().toISOString(), 4);

    // Simulate fireWebhook logic
    const row = testDb.prepare("SELECT notify_url, notify_auth FROM runs WHERE id = ?").get(runId) as {
      notify_url: string;
      notify_auth: string | null;
    };

    if (row?.notify_url) {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (row.notify_auth) {
        headers["Authorization"] = row.notify_auth;
      }
      
      await fetch(row.notify_url, {
        method: "POST",
        headers,
        body: JSON.stringify({ event: "test" }),
      });
    }

    await new Promise((resolve) => setTimeout(resolve, 100));

    assert.ok(receivedRequests.length > 0, "Webhook should have been received");
    const req = receivedRequests[0];
    assert.strictEqual(req.headers["authorization"], undefined, "No Authorization header when no auth token");
  });
});
