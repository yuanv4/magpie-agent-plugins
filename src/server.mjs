// Loopback-only HTTP server with Host validation, per-start random page token,
// JSON-only mutations, and clean shutdown.
import http from "node:http";
import crypto from "node:crypto";
import { StateStore } from "./store.mjs";
import { PluginManager } from "./manager.mjs";
import { renderAppHeader, renderAppBody, THEME_KEYS } from "./ui.mjs";

const SERVICE_HEADER = "x-magpie-agent-plugins";
const MAX_BODY_BYTES = 64 * 1024;

function isAllowedHost(hostHeader, boundPort) {
  if (typeof hostHeader !== "string" || !hostHeader.trim()) return false;
  const normalized = hostHeader.trim().toLowerCase();
  return normalized === `127.0.0.1:${boundPort}` || normalized === `localhost:${boundPort}`;
}

function getOwnOrigins(boundPort) {
  return [`http://127.0.0.1:${boundPort}`, `http://localhost:${boundPort}`];
}

function isAllowedOrigin(origin, boundPort) {
  if (!origin) return true;
  if (origin === "null") return true;
  return getOwnOrigins(boundPort).includes(origin);
}

function buildCorsHeaders(origin, boundPort) {
  const allow = origin && getOwnOrigins(boundPort).includes(origin) ? origin : "null";
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Headers": "content-type, x-plugin-token",
    "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
    "Vary": "Origin",
  };
}

function timingSafeEquals(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const ct = String(req.headers["content-type"] || "").toLowerCase();
    if (!ct.includes("application/json")) {
      const err = new Error("Content-Type must be application/json");
      err.status = 415;
      reject(err);
      return;
    }
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        const err = new Error("Request body too large");
        err.status = 413;
        req.destroy();
        reject(err);
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8").trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          const err = new Error("JSON body must be an object");
          err.status = 400;
          reject(err);
          return;
        }
        resolve(parsed);
      } catch {
        const err = new Error("Invalid JSON body");
        err.status = 400;
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

function sendJson(res, status, data, extraHeaders = {}) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    [SERVICE_HEADER]: "1",
    ...extraHeaders,
  });
  res.end(body);
}

async function sendHtml(res, boundPort, options, loadSnapshot) {
  const own = `http://127.0.0.1:${boundPort} http://localhost:${boundPort}`;
  res.writeHead(200, {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy":
      `default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self' ${own}; img-src data:; base-uri 'none'; form-action 'none'`,
    [SERVICE_HEADER]: "1",
  });
  res.write(renderAppHeader(options));
  let body;
  try {
    const initialState = await loadSnapshot();
    body = renderAppBody({ ...options, initialState });
  } catch {
    // The document has already started. Keep the authenticated state request
    // and its in-page retry UI available if a host scan fails.
    body = renderAppBody(options);
  }
  res.end(body);
}

export async function startService({
  port = 3495,
  dataDir,
  checkIntervalHours = 6,
  defaultPolicy = "auto",
  manager: injectedManager,
  enableScheduler = true,
} = {}) {
  const pageToken = crypto.randomBytes(32).toString("hex");
  const store = injectedManager ? injectedManager.store : new StateStore(dataDir, { checkIntervalHours, defaultPolicy });
  const manager = injectedManager || new PluginManager({ store });

  // Concurrent page loads share one CLI scan. A later navigation always
  // gets a fresh snapshot, including changes made outside Magpie.
  let pendingPageScan;
  function loadPageSnapshot() {
    pendingPageScan ??= manager.getSnapshot().finally(() => { pendingPageScan = null; });
    return pendingPageScan;
  }

  let boundPort = port;
  const server = http.createServer(async (req, res) => {
    const origin = typeof req.headers.origin === "string" ? req.headers.origin : "";
    let cors = {};
    try {
      if (!isAllowedHost(req.headers.host, boundPort)) {
        sendJson(res, 403, { error: "Forbidden host header" });
        return;
      }

      if (!isAllowedOrigin(origin, boundPort)) {
        sendJson(res, 403, { error: "Forbidden origin" });
        return;
      }

      const url = new URL(req.url || "/", "http://127.0.0.1");
      const method = (req.method || "GET").toUpperCase();
      const pathname = url.pathname;

      // A sandbox may navigate to the document, but must never be allowed
      // to read its token or snapshot with a cross-origin fetch.
      if (pathname.startsWith("/api/")) cors = buildCorsHeaders(origin, boundPort);

      if (method === "OPTIONS") {
        res.writeHead(204, { [SERVICE_HEADER]: "1", ...cors });
        res.end();
        return;
      }

      if (method === "GET" && pathname === "/api/health") {
        sendJson(res, 200, { ok: true, service: "magpie-agent-plugins" }, cors);
        return;
      }

      if (method === "GET" && (pathname === "/" || pathname === "/index.html")) {
        const lang = url.searchParams.get("lang") || "en";
        const theme = url.searchParams.get("theme") || "dark";
        const wall = url.searchParams.get("wall") === "1";
        const tokens = Object.fromEntries(THEME_KEYS.map((key) => [key, url.searchParams.get("t_" + key)]));
        await sendHtml(res, boundPort, { pageToken, lang, theme, wall, tokens }, loadPageSnapshot);
        return;
      }

      if (!pathname.startsWith("/api/")) {
        sendJson(res, 404, { error: "Not found" }, cors);
        return;
      }

      // All API calls require the per-start page token.
      const providedToken = String(req.headers["x-plugin-token"] || "");
      if (!timingSafeEquals(providedToken, pageToken)) {
        sendJson(res, 401, { error: "Unauthorized: missing or invalid page token" }, cors);
        return;
      }

      if (method === "GET" && pathname === "/api/state") {
        const snapshot = await manager.getSnapshot();
        sendJson(res, 200, snapshot, cors);
        return;
      }

      if (method === "POST" && pathname === "/api/plugins/inspect") {
        const body = await readJsonBody(req);
        const info = await manager.previewSource(body);
        sendJson(res, 200, info, cors);
        return;
      }

      if (method === "POST" && pathname === "/api/plugins/update-all") {
        const body = await readJsonBody(req);
        const out = await manager.updateAllPlugins({
          names: Array.isArray(body.names) ? body.names : undefined,
        });
        sendJson(res, 200, out, cors);
        return;
      }

      if (method === "POST" && pathname === "/api/plugins") {
        const body = await readJsonBody(req);
        const out = await manager.addPlugin(body);
        sendJson(res, 201, out, cors);
        return;
      }

      if (method === "POST" && pathname === "/api/check") {
        const body = await readJsonBody(req);
        const out = await manager.checkUpdates({
          pluginName: typeof body.pluginName === "string" ? body.pluginName : "",
          applyAuto: body.applyAuto !== false,
        });
        sendJson(res, 200, out, cors);
        return;
      }

      if (method === "PATCH" && pathname === "/api/settings") {
        const body = await readJsonBody(req);
        const settings = manager.store.updateSettings(body);
        if (enableScheduler) manager.reschedule();
        sendJson(res, 200, { settings }, cors);
        return;
      }

      const pluginMatch = /^\/api\/plugins\/([^/]+)(?:\/(upgrade|install|uninstall|toggle))?$/.exec(pathname);
      if (pluginMatch) {
        const name = decodeURIComponent(pluginMatch[1]);
        const action = pluginMatch[2] || "";

        if (!action && method === "GET") {
          const out = await manager.getPluginDetail(name);
          sendJson(res, 200, out, cors);
          return;
        }

        if (!action && method === "PATCH") {
          const body = await readJsonBody(req);
          const plugin = manager.updateTracked(name, body);
          sendJson(res, 200, { plugin }, cors);
          return;
        }

        if (!action && method === "DELETE") {
          const uninstallHosts = url.searchParams.get("uninstallHosts") === "1";
          const out = await manager.removeTracked(name, { uninstallHosts });
          sendJson(res, 200, out, cors);
          return;
        }

        if ((action === "upgrade" || action === "install") && method === "POST") {
          const body = await readJsonBody(req);
          const out = await manager.syncPlugin(name, {
            targetHosts: Array.isArray(body.hosts) ? body.hosts : undefined,
            reason: action,
            force: true,
          });
          sendJson(res, 200, out, cors);
          return;
        }

        if (action === "uninstall" && method === "POST") {
          const body = await readJsonBody(req);
          const out = await manager.uninstallFromHost(name, body.host);
          sendJson(res, 200, out, cors);
          return;
        }

        if (action === "toggle" && method === "POST") {
          const body = await readJsonBody(req);
          const out = await manager.toggleHostPlugin(name, body.host, body.enabled);
          sendJson(res, 200, out, cors);
          return;
        }
      }

      sendJson(res, 404, { error: "Unknown endpoint" }, cors);
    } catch (err) {
      const status = Number.isInteger(err?.status) ? err.status : 500;
      sendJson(res, status, { error: err?.message || String(err) }, cors);
    }
  });

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => {
      server.off("error", reject);
      resolve();
    });
  });

  const addr = server.address();
  boundPort = typeof addr === "object" && addr ? addr.port : port;
  if (enableScheduler) {
    manager.reschedule();
  }

  return {
    port: boundPort,
    pageToken,
    manager,
    close: () =>
      new Promise((resolve) => {
        manager.stopScheduler();
        server.close(() => resolve());
      }),
  };
}
