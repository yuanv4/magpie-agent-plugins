import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { StateStore } from "../src/store.mjs";
import { PluginManager } from "../src/manager.mjs";
import { startService } from "../src/server.mjs";

function makeTempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "magpie-ap-srv-"));
}

function rawRequest({ port, method = "GET", path: reqPath = "/", headers = {}, body = "" }) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      { host: "127.0.0.1", port, method, path: reqPath, headers },
      (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => {
          resolve({
            status: res.statusCode,
            headers: res.headers,
            body: Buffer.concat(chunks).toString("utf8"),
          });
        });
      },
    );
    req.on("error", reject);
    if (body) req.write(body);
    req.end();
  });
}

describe("HTTP service & security guards", () => {
  test("enforces Host validation, page token, JSON content-type, and API workflow", async () => {
    const dataDir = makeTempDir();
    const store = new StateStore(dataDir);
    const mockHost = {
      id: "antigravity",
      label: "Antigravity (agy)",
      async detect() { return { id: "antigravity", label: "Antigravity (agy)", available: true }; },
      async list() { return []; },
      async installOrUpgrade({ pluginName, expectedVersion }) {
        return { hostId: "antigravity", name: pluginName, version: expectedVersion, enabled: true };
      },
      async uninstall() { return { ok: true }; },
    };
    const inspectSource = async (src) => ({
      source: { kind: "local", raw: src, localPath: dataDir, subpath: "" },
      manifest: { name: "demo-plugin", version: "1.0.0", spec: "agent-plugins-1.0", description: "Demo" },
      marketplace: null,
    });
    const stageSource = async () => ({ dir: dataDir, manifest: { name: "demo-plugin", version: "1.0.0" }, cleanup: () => {} });
    const manager = new PluginManager({ store, hosts: [mockHost], inspectSource, stageSource });

    const service = await startService({ port: 0, dataDir, manager, enableScheduler: false });
    try {
      // 1. Health endpoint works and carries service identity header.
      const health = await rawRequest({ port: service.port, path: "/api/health" });
      expect(health.status).toBe(200);
      expect(health.headers["x-magpie-agent-plugins"]).toBe("1");

      // 2. Evil Host header is blocked (DNS rebinding protection).
      const badHost = await rawRequest({
        port: service.port,
        path: "/api/health",
        headers: { Host: "evil.example:3495" },
      });
      expect(badHost.status).toBe(403);

      // 2b. Sandboxed iframe (Origin: null) preflight and API fetch succeed with CORS headers; evil Origin is blocked.
      const preflight = await rawRequest({
        port: service.port,
        method: "OPTIONS",
        path: "/api/state",
        headers: {
          Origin: "null",
          "Access-Control-Request-Method": "GET",
          "Access-Control-Request-Headers": "x-plugin-token",
        },
      });
      expect(preflight.status).toBe(204);
      expect(preflight.headers["access-control-allow-origin"]).toBe("null");
      expect(preflight.headers["access-control-allow-headers"]).toContain("x-plugin-token");

      const evilOrigin = await rawRequest({
        port: service.port,
        path: "/api/state",
        headers: { Origin: "https://evil.example", "X-Plugin-Token": service.pageToken },
      });
      expect(evilOrigin.status).toBe(403);

      const sandboxState = await rawRequest({
        port: service.port,
        path: "/api/state",
        headers: { Origin: "null", "X-Plugin-Token": service.pageToken },
      });
      expect(sandboxState.status).toBe(200);
      expect(sandboxState.headers["access-control-allow-origin"]).toBe("null");

      // 3. Missing or wrong page token is rejected with 401.
      const noToken = await rawRequest({ port: service.port, path: "/api/state" });
      expect(noToken.status).toBe(401);
      const expired = await rawRequest({
        port: service.port, path: "/api/state", headers: { Origin: "null", "X-Plugin-Token": "stale" },
      });
      expect(expired.status).toBe(401);
      expect(expired.headers["access-control-allow-origin"]).toBe("null");
      expect(JSON.parse(expired.body)).toEqual({ error: "Unauthorized: missing or invalid page token" });

      // 4. Non-JSON POST is rejected with 415.
      const badCt = await rawRequest({
        port: service.port,
        method: "POST",
        path: "/api/check",
        headers: {
          "X-Plugin-Token": service.pageToken,
          "Content-Type": "text/plain",
        },
        body: "{}",
      });
      expect(badCt.status).toBe(415);

      // 5. HTML page serves with strict CSP, valid JS syntax, and embeds pageToken.
      const page = await rawRequest({ port: service.port, path: "/?lang=zh&theme=dark" });
      expect(page.status).toBe(200);
      expect(page.headers["content-security-policy"]).toContain("default-src 'none'");
      expect(page.headers["content-security-policy"]).toContain(`connect-src 'self' http://127.0.0.1:${service.port} http://localhost:${service.port}`);
      expect(page.headers["cache-control"]).toBe("no-store");
      expect(page.headers["access-control-allow-origin"]).toBeUndefined();
      expect(page.body).toContain(service.pageToken);
      const scriptMatch = /<script>([\s\S]*?)<\/script>/.exec(page.body);
      expect(scriptMatch).toBeTruthy();
      expect(() => new Function(scriptMatch[1])).not.toThrow();

      // Opaque frames may navigate to this page. Never grant them CORS read
      // access to either the embedded state or the token, even on preflight.
      for (const path of ["/", "/index.html"]) {
        for (const origin of ["null", `http://127.0.0.1:${service.port}`, "https://other.invalid"]) {
          for (const method of ["GET", "OPTIONS"]) {
            const res = await rawRequest({ port: service.port, path, method, headers: { Origin: origin } });
            expect(res.headers["access-control-allow-origin"]).toBeUndefined();
            expect(res.status).toBe(origin === "https://other.invalid" ? 403 : method === "OPTIONS" ? 204 : 200);
          }
        }
      }

      // 6. Full authenticated API flow: add -> state -> patch -> delete.
      const add = await rawRequest({
        port: service.port,
        method: "POST",
        path: "/api/plugins",
        headers: {
          "X-Plugin-Token": service.pageToken,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ source: dataDir, hosts: ["antigravity"], policy: "auto", installNow: true }),
      });
      expect(add.status).toBe(201);

      const state = await rawRequest({
        port: service.port,
        path: "/api/state",
        headers: { "X-Plugin-Token": service.pageToken },
      });
      expect(state.status).toBe(200);
      const parsed = JSON.parse(state.body);
      expect(parsed.plugins.some((p) => p.name === "demo-plugin")).toBe(true);

      const patch = await rawRequest({
        port: service.port,
        method: "PATCH",
        path: "/api/plugins/demo-plugin",
        headers: {
          "X-Plugin-Token": service.pageToken,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ policy: "pinned" }),
      });
      expect(patch.status).toBe(200);
      expect(JSON.parse(patch.body).plugin.policy).toBe("pinned");

      const detail = await rawRequest({
        port: service.port,
        path: "/api/plugins/demo-plugin",
        headers: { "X-Plugin-Token": service.pageToken },
      });
      expect(detail.status).toBe(200);
      expect(JSON.parse(detail.body).plugin.name).toBe("demo-plugin");

      const batchUpdate = await rawRequest({
        port: service.port,
        method: "POST",
        path: "/api/plugins/update-all",
        headers: {
          "X-Plugin-Token": service.pageToken,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ names: ["demo-plugin"] }),
      });
      expect(batchUpdate.status).toBe(200);
      expect(JSON.parse(batchUpdate.body).updated).toEqual(["demo-plugin"]);

      const del = await rawRequest({
        port: service.port,
        method: "DELETE",
        path: "/api/plugins/demo-plugin",
        headers: { "X-Plugin-Token": service.pageToken },
      });
      expect(del.status).toBe(200);
    } finally {
      await service.close();
      fs.rmSync(dataDir, { recursive: true, force: true });
    }
  });
});
