// Atomic JSON state persistence under <magpie-config-dir>/plugin-data/agent-plugins/state.json.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const MAX_LOGS = 100;

export function defaultState({ checkIntervalHours = 6, defaultPolicy = "auto", autoUpdate = true } = {}) {
  return {
    schemaVersion: 1,
    lastCheckAt: null,
    settings: {
      autoUpdate,
      checkIntervalHours,
      defaultPolicy,
      showBuiltin: false,
    },
    plugins: {},
    logs: [],
  };
}

export class StateStore {
  constructor(dataDir, defaults = {}) {
    this.dataDir = path.resolve(dataDir);
    this.statePath = path.join(this.dataDir, "state.json");
    this.defaults = defaults;
    this.state = this.load();
  }

  load() {
    const base = defaultState(this.defaults);
    if (!fs.existsSync(this.statePath)) return base;
    try {
      const raw = JSON.parse(fs.readFileSync(this.statePath, "utf8"));
      if (!raw || typeof raw !== "object") return base;
      return {
        schemaVersion: 1,
        lastCheckAt: typeof raw.lastCheckAt === "string" ? raw.lastCheckAt : null,
        settings: {
          ...base.settings,
          ...(raw.settings && typeof raw.settings === "object" ? raw.settings : {}),
        },
        plugins: raw.plugins && typeof raw.plugins === "object" && !Array.isArray(raw.plugins)
          ? raw.plugins
          : {},
        logs: Array.isArray(raw.logs) ? raw.logs.slice(0, MAX_LOGS) : [],
      };
    } catch {
      return base;
    }
  }

  save() {
    fs.mkdirSync(this.dataDir, { recursive: true });
    const tmp = path.join(
      this.dataDir,
      `.state-${crypto.randomBytes(4).toString("hex")}.tmp`,
    );
    const payload = JSON.stringify(this.state, null, 2) + "\n";
    fs.writeFileSync(tmp, payload, { encoding: "utf8", mode: 0o600 });
    fs.renameSync(tmp, this.statePath);
    try {
      fs.chmodSync(this.statePath, 0o600);
    } catch {}
  }

  getSettings() {
    return { ...this.state.settings };
  }

  updateSettings(patch = {}) {
    const next = { ...this.state.settings };
    if (patch.checkIntervalHours !== undefined) {
      const n = Number(patch.checkIntervalHours);
      if (!Number.isFinite(n) || n < 0 || n > 168) {
        throw new Error("checkIntervalHours must be between 0 and 168");
      }
      next.checkIntervalHours = n;
    }
    if (patch.defaultPolicy !== undefined) {
      if (!["auto", "notify", "pinned"].includes(patch.defaultPolicy)) {
        throw new Error(`Invalid defaultPolicy: ${patch.defaultPolicy}`);
      }
      next.defaultPolicy = patch.defaultPolicy;
    }
    if (patch.autoUpdate !== undefined) {
      next.autoUpdate = Boolean(patch.autoUpdate);
    }
    if (patch.showBuiltin !== undefined) {
      next.showBuiltin = Boolean(patch.showBuiltin);
    }
    this.state.settings = next;
    this.save();
    return { ...next };
  }

  getLastCheckAt() {
    return this.state.lastCheckAt || null;
  }

  setLastCheckAt(iso = new Date().toISOString()) {
    this.state.lastCheckAt = iso;
    this.save();
    return this.state.lastCheckAt;
  }

  listTracked() {
    return { ...this.state.plugins };
  }

  getTracked(name) {
    return this.state.plugins[name] ? { ...this.state.plugins[name] } : null;
  }

  upsertTracked(name, record) {
    this.state.plugins[name] = {
      ...(this.state.plugins[name] || {}),
      ...record,
      name,
      updatedAt: new Date().toISOString(),
    };
    this.save();
    return { ...this.state.plugins[name] };
  }

  removeTracked(name) {
    const existed = Object.prototype.hasOwnProperty.call(this.state.plugins, name);
    delete this.state.plugins[name];
    if (existed) this.save();
    return existed;
  }

  appendLog(entry) {
    const record = {
      id: crypto.randomBytes(6).toString("hex"),
      time: new Date().toISOString(),
      level: entry.level || "info",
      plugin: entry.plugin || "",
      host: entry.host || "",
      action: entry.action || "",
      message: String(entry.message || ""),
    };
    this.state.logs.unshift(record);
    if (this.state.logs.length > MAX_LOGS) {
      this.state.logs.length = MAX_LOGS;
    }
    this.save();
    return record;
  }

  getLogs() {
    return [...this.state.logs];
  }
}
