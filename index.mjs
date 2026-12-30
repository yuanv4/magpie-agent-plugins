// Magpie page+service plugin entrypoint.
// Zero side effects on import: only starts the loopback service when server() is called.
import path from "node:path";
import os from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";

export const DEFAULT_PORT = 3495;
const SERVICE_HEADER = "x-magpie-agent-plugins";
const started = new Map();
const waiting = new Set();

function resolveConfigDir(input) {
  if (typeof input?.directory === "string" && input.directory.trim()) {
    return path.join(input.directory.trim(), "plugin-data", "agent-plugins");
  }
  const envDir = process.env.MAGPIE_AGENT_PLUGINS_DIR?.trim();
  if (envDir) return envDir;
  const xdg = process.env.XDG_CONFIG_HOME?.trim() || path.join(os.homedir(), ".config");
  return path.join(xdg, "magpie", "plugin-data", "agent-plugins");
}

function parsePort(raw) {
  if (raw === undefined || raw === null || raw === "") return DEFAULT_PORT;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 0 && n < 65536 ? n : DEFAULT_PORT;
}

function parseIntervalHours(raw) {
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return 6;
  return Math.min(168, n);
}

function parseDefaultPolicy(raw) {
  return raw === "notify" || raw === "pinned" || raw === "auto" ? raw : "auto";
}

async function isOurServiceRunning(port) {
  if (!port) return false;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 800);
    const res = await fetch(`http://127.0.0.1:${port}/api/health`, {
      signal: controller.signal,
    }).finally(() => clearTimeout(timer));
    return res.headers.get(SERVICE_HEADER) === "1";
  } catch {
    return false;
  }
}

function isAddrInUse(err) {
  const code = err?.code || "";
  const msg = String(err?.message || "");
  return code === "EADDRINUSE" || /EADDRINUSE|address already in use|Failed to start server/i.test(msg);
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

const here = path.dirname(fileURLToPath(import.meta.url));

async function bootService(opts) {
  const mod = await import(pathToFileURL(path.join(here, "src", "server.mjs")).href);
  return mod.startService(opts);
}

function retryWhenFree(key, opts) {
  if (waiting.has(key)) return;
  waiting.add(key);
  (async () => {
    try {
      for (let i = 0; i < 600; i++) {
        await sleep(1000);
        if (started.has(key)) return;
        try {
          const service = await bootService(opts);
          started.set(key, {
            promise: Promise.resolve(service),
            service,
            closed: false,
            closePromise: null,
          });
          return;
        } catch (err) {
          if (!isAddrInUse(err)) {
            console.error("[magpie-agent-plugins] delayed start failed:", err?.message || err);
            return;
          }
        }
      }
    } finally {
      waiting.delete(key);
    }
  })();
}

const plugin = {
  id: "magpie-agent-plugins",
  server: async (input, options) => {
    const port = parsePort(options?.port);
    const checkIntervalHours = parseIntervalHours(options?.checkIntervalHours);
    const defaultPolicy = parseDefaultPolicy(options?.defaultPolicy);
    const dataDir = resolveConfigDir(input);
    const key = port === 0 ? Symbol("ephemeral") : port;

    let entry = started.get(key);
    if (!entry || entry.closed) {
      const opts = { port, dataDir, checkIntervalHours, defaultPolicy };
      if (port > 0 && (await isOurServiceRunning(port))) {
        retryWhenFree(key, opts);
        return { ok: true, port };
      }

      const created = { promise: null, service: null, closed: false, closePromise: null };
      created.promise = bootService(opts)
        .then((service) => {
          created.service = service;
          return service;
        })
        .catch((err) => {
          if (started.get(key) === created) started.delete(key);
          if (isAddrInUse(err) && port > 0) {
            retryWhenFree(key, opts);
            throw Object.assign(
              new Error(
                `127.0.0.1:${port} is already in use. Change the "port" option in plugin settings or stop the conflicting process.`,
              ),
              { code: "EADDRINUSE", plain: true },
            );
          }
          throw err;
        });

      entry = created;
      started.set(key, entry);
    }

    const service = await entry.promise;
    return {
      ok: true,
      port: service.port,
      close: () => {
        if (!entry.closePromise) {
          entry.closed = true;
          if (started.get(key) === entry) started.delete(key);
          entry.closePromise = service.close();
        }
        return entry.closePromise;
      },
    };
  },
};

export default plugin;

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = parsePort(process.env.PORT || DEFAULT_PORT);
  plugin
    .server({}, { port })
    .then((handle) => {
      console.log(`[magpie-agent-plugins] listening on http://127.0.0.1:${handle.port}/`);
    })
    .catch((err) => {
      console.error(`[magpie-agent-plugins] failed to start: ${err?.message || err}`);
      process.exit(1);
    });
}
