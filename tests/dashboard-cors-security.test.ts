/**
 * Test: CORS security fix for dashboard API
 *
 * Verifies that:
 * 1. Wildcard '*' is no longer used for Access-Control-Allow-Origin
 * 2. Only explicitly configured origins can access the dashboard API
 * 3. Preflight requests from allowed origins succeed
 * 4. Requests from non-allowed origins are rejected
 */

import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { startDashboard } from "../dist/server/dashboard.js";

describe("dashboard CORS security", () => {
  let server: http.Server;
  let port: number;

  before(async () => {
    server = startDashboard(0);
    const address = server.address();
    if (address && typeof address === "object") {
      port = address.port;
    }
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  function makeRequest(
    path: string,
    options: { method?: string; headers?: Record<string, string> } = {}
  ): Promise<{ status: number; headers: http.IncomingHttpHeaders; body: string }> {
    return new Promise((resolve, reject) => {
      const req = http.request(
        {
          hostname: "localhost",
          port,
          path,
          method: options.method || "GET",
          headers: options.headers || {},
        },
        (res) => {
          let body = "";
          res.on("data", (chunk) => (body += chunk));
          res.on("end", () => {
            resolve({ status: res.statusCode || 0, headers: res.headers, body });
          });
        }
      );
      req.on("error", reject);
      req.end();
    });
  }

  it("should NOT return wildcard '*' in Access-Control-Allow-Origin", async () => {
    const res = await makeRequest("/api/workflows", {
      headers: { Origin: "http://localhost:3333" },
    });
    assert.notEqual(res.headers["access-control-allow-origin"], "*");
  });

  it("should allow requests from configured localhost origins", async () => {
    const res = await makeRequest("/api/workflows", {
      headers: { Origin: "http://localhost:3333" },
    });
    assert.equal(res.status, 200);
    assert.equal(res.headers["access-control-allow-origin"], "http://localhost:3333");
  });

  it("should NOT set CORS headers for non-allowed origins", async () => {
    const res = await makeRequest("/api/workflows", {
      headers: { Origin: "https://evil.com" },
    });
    assert.equal(res.status, 200);
    assert.strictEqual(res.headers["access-control-allow-origin"], undefined);
  });

  it("should handle preflight OPTIONS from allowed origins", async () => {
    const res = await makeRequest("/api/workflows", {
      method: "OPTIONS",
      headers: { Origin: "http://localhost:3333" },
    });
    assert.equal(res.status, 204);
    assert.equal(res.headers["access-control-allow-origin"], "http://localhost:3333");
  });

  it("should reject preflight OPTIONS from non-allowed origins", async () => {
    const res = await makeRequest("/api/workflows", {
      method: "OPTIONS",
      headers: { Origin: "https://attacker.com" },
    });
    assert.equal(res.status, 403);
  });
});
