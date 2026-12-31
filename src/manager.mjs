// Core Agent Plugin orchestrator: cross-host aggregation, version drift detection,
// validated atomic installs/upgrades, policy enforcement, and scheduled checks.
import { createDefaultHosts } from "./hosts/index.mjs";
import { isValidPluginName } from "./manifest.mjs";
import { isNewerVersion } from "./semver.mjs";
import { inspectSource as defaultInspectSource, stageSource as defaultStageSource } from "./source.mjs";

const VALID_POLICIES = new Set(["auto", "notify", "pinned"]);

export class PluginManager {
  constructor({
    store,
    hosts = createDefaultHosts(),
    inspectSource = defaultInspectSource,
    stageSource = defaultStageSource,
  }) {
    this.store = store;
    this.hosts = hosts;
    this.hostMap = new Map(hosts.map((h) => [h.id, h]));
    this.inspectSource = inspectSource;
    this.stageSource = stageSource;
    this.inFlight = new Set();
    this.schedulerTimer = null;
    this.startupTimer = null;
  }

  async detectHosts() {
    const results = await Promise.all(
      this.hosts.map(async (host) => {
        try {
          return await host.detect();
        } catch {
          return { id: host.id, label: host.label, available: false };
        }
      }),
    );
    return results;
  }

  async scanAllHosts() {
    const hostStatuses = await this.detectHosts();
    const byHost = new Map();

    await Promise.all(
      hostStatuses.map(async (status) => {
        if (!status.available) {
          byHost.set(status.id, { ...status, plugins: [], error: "" });
          return;
        }
        const adapter = this.hostMap.get(status.id);
        try {
          const plugins = await adapter.list();
          byHost.set(status.id, { ...status, plugins, error: "" });
        } catch (err) {
          byHost.set(status.id, {
            ...status,
            plugins: [],
            error: err?.message || String(err),
          });
        }
      }),
    );

    return hostStatuses.map((s) => byHost.get(s.id));
  }

  async getSnapshot() {
    const hostSnapshots = await this.scanAllHosts();
    const trackedMap = this.store.listTracked();
    const settings = this.store.getSettings();
    const pluginBuckets = new Map();

    const ensureBucket = (name) => {
      if (!pluginBuckets.has(name)) {
        const tracked = trackedMap[name] || null;
        pluginBuckets.set(name, {
          name,
          tracked: Boolean(tracked),
          source: tracked?.source || "",
          ref: tracked?.ref || "",
          subpath: tracked?.subpath || "",
          policy: tracked?.policy || settings.defaultPolicy,
          targetHosts: tracked?.hosts || [],
          marketplaceName: tracked?.marketplaceName || "",
          latestVersion: tracked?.latestVersion || null,
          latestSpec: tracked?.latestSpec || "",
          description: tracked?.latestDescription || "",
          lastCheckedAt: tracked?.lastCheckedAt || null,
          lastError: tracked?.lastError || "",
          suggestedSource: "",
          builtin: false,
          hosts: {},
        });
      }
      return pluginBuckets.get(name);
    };

    for (const name of Object.keys(trackedMap)) {
      ensureBucket(name);
    }

    for (const hs of hostSnapshots) {
      for (const item of hs.plugins) {
        if (item.builtin && !settings.showBuiltin && !trackedMap[item.name]) {
          continue;
        }
        const bucket = ensureBucket(item.name);
        if (item.builtin && !bucket.tracked) {
          bucket.builtin = true;
        }
        bucket.hosts[hs.id] = {
          installed: true,
          version: item.version || null,
          enabled: item.enabled,
          pluginId: item.pluginId || item.name,
          marketplaceName: item.marketplaceName || "",
          installPath: item.installPath || "",
          skillsCount: item.skills?.length || 0,
          mcpCount: item.mcpServers?.length || 0,
          skills: item.skills || [],
          mcpServers: item.mcpServers || [],
          builtin: Boolean(item.builtin),
        };
        if (!bucket.description && item.description) {
          bucket.description = item.description;
        }
        if (!bucket.latestSpec && item.spec) {
          bucket.latestSpec = item.spec;
        }
        if (!bucket.suggestedSource && item.repository) {
          bucket.suggestedSource = item.repository;
        }
      }
    }

    const plugins = [...pluginBuckets.values()]
      .map((bucket) => {
        const installedVersions = [];
        for (const hs of hostSnapshots) {
          const entry = bucket.hosts[hs.id];
          if (entry?.installed && entry.version) {
            installedVersions.push(entry.version);
          }
        }
        const uniqueVersions = [...new Set(installedVersions)];
        const drift = uniqueVersions.length > 1;
        const targetHostIds = bucket.targetHosts.length
          ? bucket.targetHosts
          : Object.keys(bucket.hosts);

        let updateAvailable = false;
        const outdatedHosts = [];
        if (bucket.latestVersion) {
          for (const hostId of targetHostIds) {
            const hostEntry = bucket.hosts[hostId];
            if (hostEntry?.installed && isNewerVersion(bucket.latestVersion, hostEntry.version)) {
              updateAvailable = true;
              outdatedHosts.push(hostId);
            }
          }
        }

        let check = null;
        if (bucket.tracked) {
          if (bucket.lastError) {
            check = { status: "unknown", error: bucket.lastError, checkedAt: bucket.lastCheckedAt };
          } else if (updateAvailable) {
            check = { status: "update", version: bucket.latestVersion, checkedAt: bucket.lastCheckedAt };
          } else if (bucket.lastCheckedAt) {
            check = { status: "current", checkedAt: bucket.lastCheckedAt };
          }
        }

        return {
          ...bucket,
          check,
          drift,
          uniqueVersions,
          updateAvailable,
          outdatedHosts,
          busy: this.inFlight.has(bucket.name),
        };
      })
      .sort((a, b) => {
        if (a.tracked !== b.tracked) return a.tracked ? -1 : 1;
        if (a.builtin !== b.builtin) return a.builtin ? 1 : -1;
        if (a.drift !== b.drift) return a.drift ? -1 : 1;
        if (a.updateAvailable !== b.updateAvailable) return a.updateAvailable ? -1 : 1;
        return a.name.localeCompare(b.name);
      });

    const lastCheckAt = typeof this.store.getLastCheckAt === "function" ? this.store.getLastCheckAt() : null;
    const trackedCount = Object.keys(trackedMap).length;
    const intervalHours = Number(settings.checkIntervalHours ?? 6);
    let checkDue = false;
    if (trackedCount > 0 && intervalHours > 0) {
      if (!lastCheckAt) {
        checkDue = true;
      } else {
        const elapsed = Date.now() - Date.parse(lastCheckAt);
        checkDue = !Number.isFinite(elapsed) || elapsed >= intervalHours * 3600 * 1000;
      }
    }

    return {
      hosts: hostSnapshots.map((h) => ({
        id: h.id,
        label: h.label,
        available: h.available,
        error: h.error,
        installedCount: h.plugins.filter((p) => !p.builtin).length,
        totalCount: h.plugins.length,
      })),
      plugins,
      settings,
      logs: this.store.getLogs(),
      lastCheckAt,
      checkDue,
      checkingAll: this.inFlight.has("__check_all__"),
    };
  }

  async getPluginDetail(name) {
    const snapshot = await this.getSnapshot();
    const plugin = snapshot.plugins.find((p) => p.name === name);
    if (!plugin) {
      const err = new Error(`Plugin "${name}" not found`);
      err.status = 404;
      throw err;
    }
    return { plugin, hosts: snapshot.hosts };
  }

  async previewSource({ source, ref, subpath, pluginName }) {
    const info = await this.inspectSource(source, { ref, subpath, pluginName });
    return {
      name: info.manifest.name,
      version: info.manifest.version,
      description: info.manifest.description,
      spec: info.manifest.spec,
      schema: info.manifest.schema,
      repository: info.manifest.repository,
      source: info.source,
      marketplace: info.marketplace,
    };
  }

  async addPlugin({ source, ref, subpath, pluginName, hosts, policy, installNow = true }) {
    const info = await this.inspectSource(source, { ref, subpath, pluginName });
    const name = info.manifest.name;
    if (!isValidPluginName(name)) {
      throw new Error(`Invalid plugin name: ${name}`);
    }

    const chosenPolicy = policy && VALID_POLICIES.has(policy)
      ? policy
      : this.store.getSettings().defaultPolicy;

    const availableHosts = (await this.detectHosts())
      .filter((h) => h.available)
      .map((h) => h.id);

    const targetHosts = Array.isArray(hosts) && hosts.length > 0
      ? hosts.filter((h) => this.hostMap.has(h))
      : availableHosts;

    const record = this.store.upsertTracked(name, {
      source: source.trim(),
      ref: info.source.ref || ref || "",
      subpath: info.source.subpath || subpath || "",
      policy: chosenPolicy,
      hosts: targetHosts,
      marketplaceName: info.marketplace?.name || "",
      latestVersion: info.manifest.version,
      latestSpec: info.manifest.spec,
      latestDescription: info.manifest.description,
      lastCheckedAt: new Date().toISOString(),
      lastError: "",
    });

    this.store.appendLog({
      level: "info",
      plugin: name,
      action: "track",
      message: `Tracked ${name} (${info.manifest.version || "unversioned"}) from ${source.trim()}`,
    });

    let results = null;
    if (installNow && targetHosts.length > 0) {
      results = await this.syncPlugin(name, { targetHosts, reason: "install" });
    }

    return { plugin: record, results };
  }

  updateTracked(name, patch = {}) {
    const existing = this.store.getTracked(name);
    if (!existing) {
      throw new Error(`Plugin "${name}" is not tracked`);
    }
    const next = {};
    if (patch.policy !== undefined) {
      if (!VALID_POLICIES.has(patch.policy)) {
        throw new Error(`Invalid policy: ${patch.policy}`);
      }
      next.policy = patch.policy;
    }
    if (Array.isArray(patch.hosts)) {
      next.hosts = patch.hosts.filter((h) => this.hostMap.has(h));
    }
    if (typeof patch.source === "string" && patch.source.trim()) {
      next.source = patch.source.trim();
    }
    if (typeof patch.ref === "string") {
      next.ref = patch.ref.trim();
    }
    if (typeof patch.subpath === "string") {
      next.subpath = patch.subpath.trim();
    }
    const saved = this.store.upsertTracked(name, next);
    this.store.appendLog({
      level: "info",
      plugin: name,
      action: "config",
      message: `Updated settings for ${name} (policy=${saved.policy}, hosts=${saved.hosts.join(",") || "none"})`,
    });
    return saved;
  }

  async removeTracked(name, { uninstallHosts = false } = {}) {
    const results = {};
    if (uninstallHosts) {
      const hostSnapshots = await this.scanAllHosts();
      for (const hs of hostSnapshots) {
        if (!hs.available) continue;
        const found = hs.plugins.find((p) => p.name === name && !p.builtin);
        if (!found) continue;
        try {
          await this.hostMap.get(hs.id).uninstall({ pluginName: name, pluginId: found.pluginId });
          results[hs.id] = { ok: true };
          this.store.appendLog({
            level: "info",
            plugin: name,
            host: hs.id,
            action: "uninstall",
            message: `Uninstalled ${name} from ${hs.id}`,
          });
        } catch (err) {
          results[hs.id] = { ok: false, error: err?.message || String(err) };
        }
      }
    }
    const removed = this.store.removeTracked(name);
    if (removed) {
      this.store.appendLog({
        level: "info",
        plugin: name,
        action: "untrack",
        message: `Removed ${name} from tracked sources`,
      });
    }
    return { removed, results };
  }

  async uninstallFromHost(name, hostId) {
    const adapter = this.hostMap.get(hostId);
    if (!adapter) throw new Error(`Unknown host: ${hostId}`);
    return this.withLock(name, async () => {
      const list = await adapter.list();
      const found = list.find((p) => p.name === name && !p.builtin);
      await adapter.uninstall({ pluginName: name, pluginId: found?.pluginId || name });
      this.store.appendLog({
        level: "info",
        plugin: name,
        host: hostId,
        action: "uninstall",
        message: `Uninstalled ${name} from ${hostId}`,
      });
      return { ok: true };
    });
  }

  async toggleHostPlugin(name, hostId, enabled) {
    const adapter = this.hostMap.get(hostId);
    if (!adapter || typeof adapter.setEnabled !== "function") {
      throw new Error(`Host "${hostId}" does not support enable/disable toggling`);
    }
    return this.withLock(name, async () => {
      await adapter.setEnabled({ pluginName: name, enabled: Boolean(enabled) });
      this.store.appendLog({
        level: "info",
        plugin: name,
        host: hostId,
        action: enabled ? "enable" : "disable",
        message: `${enabled ? "Enabled" : "Disabled"} ${name} on ${hostId}`,
      });
      return { ok: true };
    });
  }

  async syncPlugin(name, { targetHosts, reason = "upgrade", force = true } = {}) {
    const tracked = this.store.getTracked(name);
    if (!tracked) {
      throw new Error(`Plugin "${name}" is not tracked. Add its source first.`);
    }
    if (!force && tracked.policy === "pinned") {
      return { skipped: true, reason: "pinned" };
    }

    return this.withLock(name, async () => {
      const info = await this.inspectSource(tracked.source, {
        ref: tracked.ref,
        subpath: tracked.subpath,
        pluginName: name,
      });

      this.store.upsertTracked(name, {
        ref: info.source.ref || tracked.ref || "",
        subpath: info.source.subpath || tracked.subpath || "",
        marketplaceName: info.marketplace?.name || tracked.marketplaceName || "",
        latestVersion: info.manifest.version,
        latestSpec: info.manifest.spec,
        latestDescription: info.manifest.description,
        lastCheckedAt: new Date().toISOString(),
        lastError: "",
      });

      const availableHosts = new Set(
        (await this.detectHosts()).filter((h) => h.available).map((h) => h.id),
      );
      const hostsToUpdate = (
        Array.isArray(targetHosts) && targetHosts.length > 0
          ? targetHosts
          : tracked.hosts || []
      ).filter((h) => this.hostMap.has(h) && availableHosts.has(h));

      if (hostsToUpdate.length === 0) {
        throw new Error("No available target hosts selected for this plugin");
      }

      const results = {};
      const beforeByHost = new Map();
      for (const hostId of hostsToUpdate) {
        const adapter = this.hostMap.get(hostId);
        const beforeList = await adapter.list().catch(() => []);
        beforeByHost.set(hostId, beforeList.find((p) => p.name === name && !p.builtin) || null);
      }

      const hostsNeedingWork = hostsToUpdate.filter((hostId) => {
        if (reason !== "install") return true;
        const before = beforeByHost.get(hostId);
        if (!before) return true;
        if (info.manifest.version && isNewerVersion(info.manifest.version, before.version)) return true;
        results[hostId] = {
          ok: true,
          skipped: true,
          previousVersion: before.version || null,
          version: before.version || info.manifest.version || null,
        };
        this.store.appendLog({
          level: "info",
          plugin: name,
          host: hostId,
          action: reason,
          message: `Already at ${before.version || info.manifest.version || "latest"} (skipped reinstall)`,
        });
        return false;
      });

      let staged = null;

      try {
        if (hostsNeedingWork.includes("antigravity")) {
          staged = await this.stageSource(info.source);
        }

        for (const hostId of hostsNeedingWork) {
          const adapter = this.hostMap.get(hostId);
          try {
            const before = beforeByHost.get(hostId);
            const installed = await adapter.installOrUpgrade({
              stagedDir: staged?.dir || "",
              sourceSpec: info.source,
              marketplace: info.marketplace,
              pluginName: name,
              expectedVersion: info.manifest.version,
            });
            results[hostId] = {
              ok: true,
              previousVersion: before?.version || null,
              version: installed.version || info.manifest.version || null,
            };
            this.store.appendLog({
              level: "success",
              plugin: name,
              host: hostId,
              action: reason,
              message: `${before?.version ? `${before.version} -> ` : ""}${installed.version || info.manifest.version || "installed"} (start a new session or reconnect MCP to activate)`,
            });
          } catch (err) {
            const msg = err?.message || String(err);
            results[hostId] = { ok: false, error: msg };
            this.store.appendLog({
              level: "error",
              plugin: name,
              host: hostId,
              action: reason,
              message: msg,
            });
          }
        }
      } finally {
        if (staged) staged.cleanup();
      }

      const errors = Object.entries(results)
        .filter(([, r]) => !r.ok)
        .map(([h, r]) => `${h}: ${r.error}`);
      this.store.upsertTracked(name, {
        lastError: errors.join(" | "),
      });

      return {
        name,
        version: info.manifest.version,
        results,
        ok: errors.length === 0,
      };
    });
  }

  async checkUpdates({ pluginName = "", applyAuto = true } = {}) {
    if (pluginName) {
      return this.checkOne(pluginName, { applyAuto });
    }
    if (this.inFlight.has("__check_all__")) {
      return { skipped: true, reason: "already_checking" };
    }
    this.inFlight.add("__check_all__");
    try {
      const tracked = this.store.listTracked();
      const names = Object.keys(tracked);
      const summary = [];
      for (const name of names) {
        summary.push(await this.checkOne(name, { applyAuto }));
      }
      if (typeof this.store.setLastCheckAt === "function") {
        this.store.setLastCheckAt(new Date().toISOString());
      }
      return { checked: summary.length, results: summary };
    } finally {
      this.inFlight.delete("__check_all__");
    }
  }

  async updateAllPlugins({ names } = {}) {
    const tracked = this.store.listTracked();
    const targets = Array.isArray(names) && names.length > 0
      ? names.filter((n) => typeof n === "string" && tracked[n])
      : Object.keys(tracked);

    const updated = [];
    const failed = [];
    for (const name of targets) {
      try {
        const res = await this.syncPlugin(name, { reason: "upgrade", force: true });
        if (res.ok) {
          updated.push(name);
        } else {
          const errMsg = Object.entries(res.results || {})
            .filter(([, r]) => !r.ok)
            .map(([h, r]) => `${h}: ${r.error}`)
            .join(" | ");
          failed.push({ name, error: errMsg || "Update failed" });
        }
      } catch (err) {
        failed.push({ name, error: err?.message || String(err) });
      }
    }
    return {
      ok: failed.length === 0,
      updated,
      failed,
    };
  }

  async checkOne(name, { applyAuto = true } = {}) {
    const tracked = this.store.getTracked(name);
    if (!tracked) {
      throw new Error(`Plugin "${name}" is not tracked`);
    }

    try {
      const info = await this.inspectSource(tracked.source, {
        ref: tracked.ref,
        subpath: tracked.subpath,
        pluginName: name,
      });

      const latestVersion = info.manifest.version;
      this.store.upsertTracked(name, {
        ref: info.source.ref || tracked.ref || "",
        subpath: info.source.subpath || tracked.subpath || "",
        marketplaceName: info.marketplace?.name || tracked.marketplaceName || "",
        latestVersion,
        latestSpec: info.manifest.spec,
        latestDescription: info.manifest.description,
        lastCheckedAt: new Date().toISOString(),
        lastError: "",
      });

      const hostSnapshots = await this.scanAllHosts();
      const outdatedHosts = [];
      const targetHosts = tracked.hosts || [];

      for (const hs of hostSnapshots) {
        if (!hs.available || !targetHosts.includes(hs.id)) continue;
        const found = hs.plugins.find((p) => p.name === name && !p.builtin);
        if (found && latestVersion && isNewerVersion(latestVersion, found.version)) {
          outdatedHosts.push(hs.id);
        }
      }

      let autoUpgraded = null;
      const autoEnabled = this.store.getSettings().autoUpdate !== false;
      if (outdatedHosts.length > 0) {
        if (applyAuto && autoEnabled && tracked.policy === "auto") {
          autoUpgraded = await this.syncPlugin(name, {
            targetHosts: outdatedHosts,
            reason: "auto-update",
            force: false,
          });
        } else {
          this.store.appendLog({
            level: "info",
            plugin: name,
            action: "update-available",
            message: `New version ${latestVersion} available for ${outdatedHosts.join(", ")} (policy=${tracked.policy})`,
          });
        }
      }

      return {
        name,
        ok: true,
        latestVersion,
        outdatedHosts,
        policy: tracked.policy,
        autoUpgraded,
      };
    } catch (err) {
      const msg = err?.message || String(err);
      this.store.upsertTracked(name, {
        lastCheckedAt: new Date().toISOString(),
        lastError: msg,
      });
      this.store.appendLog({
        level: "error",
        plugin: name,
        action: "check",
        message: `Check failed: ${msg}`,
      });
      return { name, ok: false, error: msg };
    }
  }

  async withLock(key, fn) {
    if (this.inFlight.has(key)) {
      throw new Error(`An operation for "${key}" is already in progress`);
    }
    this.inFlight.add(key);
    try {
      return await fn();
    } finally {
      this.inFlight.delete(key);
    }
  }

  reschedule() {
    this.stopScheduler();
    const { checkIntervalHours, autoUpdate } = this.store.getSettings();
    if (!checkIntervalHours || checkIntervalHours <= 0) return;

    const intervalMs = Math.max(5 * 60 * 1000, Math.round(checkIntervalHours * 3600 * 1000));
    const applyAuto = autoUpdate !== false;
    this.startupTimer = setTimeout(() => {
      this.checkUpdates({ applyAuto }).catch(() => {});
    }, 60_000);
    this.startupTimer.unref?.();

    this.schedulerTimer = setInterval(() => {
      this.checkUpdates({ applyAuto }).catch(() => {});
    }, intervalMs);
    this.schedulerTimer.unref?.();
  }

  stopScheduler() {
    if (this.startupTimer) {
      clearTimeout(this.startupTimer);
      this.startupTimer = null;
    }
    if (this.schedulerTimer) {
      clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
  }
}
