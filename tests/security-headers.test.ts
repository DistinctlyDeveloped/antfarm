import { describe, it, before, after } from "node:test";
import assert from "node:assert";
import http from "node:http";
import { startDashboard } from "../dist/server/dashboard.js";

describe("Security Headers", () => {
  let server: http.Server;
  let port: number;

  before(async () => {
    server = startDashboard(0); // Let OS assign a port
    port = (server.address() as any).port;
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  function makeRequest(path: string, method = "GET", headers?: Record<string, string>): Promise<http.IncomingMessage> {
    return new Promise((resolve, reject) => {
      const req = http.request({
        hostname: "localhost",
        port,
        path,
        method,
        headers: headers || {},
      }, (res) => {
        resolve(res);
      });
      req.on("error", reject);
      req.end();
    });
  }

  it("should include X-Frame-Options header set to DENY on all responses", async () => {
    const res = await makeRequest("/api/workflows");
    assert.strictEqual(res.headers["x-frame-options"], "DENY", "X-Frame-Options should be DENY");
  });

  it("should include X-Content-Type-Options header set to nosniff on all responses", async () => {
    const res = await makeRequest("/api/workflows");
    assert.strictEqual(res.headers["x-content-type-options"], "nosniff", "X-Content-Type-Options should be nosniff");
  });

  it("should include Content-Security-Policy header on all responses", async () => {
    const res = await makeRequest("/api/workflows");
    assert.ok(res.headers["content-security-policy"], "Content-Security-Policy header should be present");
    assert.ok(
      (res.headers["content-security-policy"] as string).includes("default-src 'self'"),
      "CSP should include default-src directive"
    );
  });

  it("should include Strict-Transport-Security header on all responses", async () => {
    const res = await makeRequest("/api/workflows");
    assert.ok(res.headers["strict-transport-security"], "Strict-Transport-Security header should be present");
    assert.ok(
      (res.headers["strict-transport-security"] as string).includes("max-age="),
      "HSTS should include max-age directive"
    );
  });

  it("should include X-XSS-Protection header on all responses", async () => {
    const res = await makeRequest("/api/workflows");
    assert.strictEqual(res.headers["x-xss-protection"], "1; mode=block", "X-XSS-Protection should be enabled");
  });

  it("should include Referrer-Policy header on all responses", async () => {
    const res = await makeRequest("/api/workflows");
    assert.strictEqual(
      res.headers["referrer-policy"],
      "strict-origin-when-cross-origin",
      "Referrer-Policy should be strict-origin-when-cross-origin"
    );
  });

  it("should include security headers on HTML responses", async () => {
    const res = await makeRequest("/");
    assert.strictEqual(res.headers["x-frame-options"], "DENY", "X-Frame-Options should be present on HTML");
    assert.strictEqual(res.headers["x-content-type-options"], "nosniff", "X-Content-Type-Options should be present on HTML");
    assert.ok(res.headers["content-security-policy"], "CSP should be present on HTML");
  });

  it("should include security headers on OPTIONS preflight responses", async () => {
    const res = await makeRequest("/api/workflows", "OPTIONS", { Origin: "http://localhost:3333" });
    assert.strictEqual(res.headers["x-frame-options"], "DENY", "X-Frame-Options should be present on OPTIONS");
    assert.strictEqual(res.headers["x-content-type-options"], "nosniff", "X-Content-Type-Options should be present on OPTIONS");
  });

  it("should prevent clickjacking via X-Frame-Options: DENY", async () => {
    // This test verifies the vulnerability is patched
    // Clickjacking attacks rely on the ability to embed a site in an iframe
    // X-Frame-Options: DENY prevents this entirely
    const res = await makeRequest("/api/workflows");
    const xFrameOptions = res.headers["x-frame-options"];
    
    assert.ok(
      xFrameOptions === "DENY" || xFrameOptions === "SAMEORIGIN",
      "X-Frame-Options must be DENY or SAMEORIGIN to prevent clickjacking"
    );
  });

  it("should prevent MIME-sniffing attacks via X-Content-Type-Options: nosniff", async () => {
    // This test verifies the vulnerability is patched
    // MIME-sniffing can lead to XSS if browsers interpret files as different content types
    // X-Content-Type-Options: nosniff forces browsers to respect the Content-Type header
    const res = await makeRequest("/api/workflows");
    assert.strictEqual(
      res.headers["x-content-type-options"],
      "nosniff",
      "X-Content-Type-Options must be nosniff to prevent MIME-sniffing attacks"
    );
  });
});
