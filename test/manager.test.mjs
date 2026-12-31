import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { StateStore } from "../src/store.mjs";
import { PluginManager } from "../src/manager.mjs";
import { createAntigravityHost } from "../src/hosts/antigravity.mjs";
import { createCodexHost } from "../src/hosts/codex.mjs";

function makeTempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "magpie-ap-mgr-"));
}

function createFakeHost(id, label, initialPlugins = []) {
  const plugins = new Map(initialPlugins.map((p) => [p.name, { ...p }]));
  const calls = [];
  return {
    id,
    label,
    calls,
    async detect() {
      return { id, label, available: true };
    },
    async list() {
      return [...plugins.values()].map((p) => ({
        hostId: id,
        builtin: false,
        enabled: true,
        skills: ["altair-mode"],
        mcpServers: ["ue427"],
        ...p,
      }));
    },
    async installOrUpgrade({ pluginName, expectedVersion }) {
      calls.push({ op: "installOrUpgrade", pluginName, expectedVersion });
      const next = {
        hostId: id,
        name: pluginName,
        pluginId: pluginName,
        version: expectedVersion,
        enabled: true,
        builtin: false,
        skills: ["altair-mode"],
        mcpServers: ["ue427"],
      };
      plugins.set(pluginName, next);
      return next;
    },
    async uninstall({ pluginName }) {
      calls.push({ op: "uninstall", pluginName });
      plugins.delete(pluginName);
      return { ok: true };
    },
    async setEnabled({ pluginName, enabled }) {
      calls.push({ op: "setEnabled", pluginName, enabled });
      const existing = plugins.get(pluginName);
      if (existing) existing.enabled = enabled;
      return { ok: true };
    },
  };
}

describe("PluginManager", () => {
  test("detects cross-host version drift and runs auto-update on lagging hosts only", async () => {
    const dataDir = makeTempDir();
    try {
      const store = new StateStore(dataDir);
      const agy = createFakeHost("antigravity", "Antigravity (agy)", [
        { name: "altair-mode", version: "1.0.2", repository: "https://github.com/yuanv4/altair-mode" },
      ]);
      const codex = createFakeHost("codex", "Codex CLI", [
        { name: "altair-mode", version: "2.4.1", repository: "https://github.com/yuanv4/altair-mode" },
      ]);

      let upstreamVersion = "2.4.1";
      const inspectSource = async (src) => ({
        source: { kind: "github", raw: src, owner: "yuanv4", repo: "altair-mode", ref: "release", subpath: "plugins/altair-mode" },
        manifest: { name: "altair-mode", version: upstreamVersion, spec: "agent-plugins-1.0", description: "Altair Mode" },
        marketplace: { name: "altair-mode", pluginPath: "plugins/altair-mode", plugins: [] },
      });
      const stageSource = async () => ({
        dir: dataDir,
        manifest: { name: "altair-mode", version: upstreamVersion },
        cleanup: () => {},
      });

      const mgr = new PluginManager({ store, hosts: [agy, codex], inspectSource, stageSource });

      // 1. Before tracking, drift is already detected across installed hosts.
      const initial = await mgr.getSnapshot();
      expect(initial.plugins).toHaveLength(1);
      expect(initial.plugins[0].drift).toBe(true);
      expect(initial.plugins[0].uniqueVersions).toEqual(["1.0.2", "2.4.1"]);
      expect(initial.plugins[0].suggestedSource).toBe("https://github.com/yuanv4/altair-mode");

      // 2. Track without immediate install, then run checkUpdates(applyAuto=true).
      await mgr.addPlugin({
        source: "https://github.com/yuanv4/altair-mode/tree/release/plugins/altair-mode",
        hosts: ["antigravity", "codex"],
        policy: "auto",
        installNow: false,
      });

      const check1 = await mgr.checkUpdates({ applyAuto: true });
      expect(check1.checked).toBe(1);
      expect(check1.results[0].outdatedHosts).toEqual(["antigravity"]);
      expect(agy.calls).toHaveLength(1);
      expect(codex.calls).toHaveLength(0);

      const synced = await mgr.getSnapshot();
      expect(synced.plugins[0].drift).toBe(false);
      expect(synced.plugins[0].hosts.antigravity.version).toBe("2.4.1");

      // 3. Switch policy to notify, bump upstream -> must NOT auto-upgrade.
      mgr.updateTracked("altair-mode", { policy: "notify" });
      upstreamVersion = "2.5.0";
      const check2 = await mgr.checkUpdates({ applyAuto: true });
      expect(check2.results[0].outdatedHosts).toEqual(["antigravity", "codex"]);
      expect(check2.results[0].autoUpgraded).toBeNull();
      expect(agy.calls).toHaveLength(1);
      expect(codex.calls).toHaveLength(0);

      // 4. Manual upgrade updates both hosts to 2.5.0.
      const manual = await mgr.syncPlugin("altair-mode");
      expect(manual.ok).toBe(true);
      const afterManual = await mgr.getSnapshot();
      expect(afterManual.plugins[0].hosts.antigravity.version).toBe("2.5.0");
      expect(afterManual.plugins[0].hosts.codex.version).toBe("2.5.0");

      // 5. Check-only mode (Magpie 1:1 flow) reports update without mutating, then batch updateAllPlugins applies it.
      mgr.updateTracked("altair-mode", { policy: "auto" });
      upstreamVersion = "2.6.0";
      const checkOnly = await mgr.checkUpdates({ applyAuto: false });
      expect(checkOnly.results[0].outdatedHosts).toEqual(["antigravity", "codex"]);
      expect(checkOnly.results[0].autoUpgraded).toBeNull();

      const pendingSnap = await mgr.getSnapshot();
      expect(pendingSnap.lastCheckAt).toBeTruthy();
      expect(pendingSnap.checkDue).toBe(false);
      expect(pendingSnap.plugins[0].check?.status).toBe("update");
      expect(pendingSnap.plugins[0].check?.version).toBe("2.6.0");

      // Respect global autoUpdate=false even when plugin policy is auto.
      store.updateSettings({ autoUpdate: false });
      const checkMuted = await mgr.checkUpdates({ applyAuto: true });
      expect(checkMuted.results[0].autoUpgraded).toBeNull();

      const batch = await mgr.updateAllPlugins({ names: ["altair-mode"] });
      expect(batch.ok).toBe(true);
      expect(batch.updated).toEqual(["altair-mode"]);

      const detail = await mgr.getPluginDetail("altair-mode");
      expect(detail.plugin.hosts.antigravity.version).toBe("2.6.0");
      expect(detail.plugin.hosts.antigravity.skills).toEqual(["altair-mode"]);
      expect(detail.plugin.hosts.antigravity.mcpServers).toEqual(["ue427"]);
    } finally {
      fs.rmSync(dataDir, { recursive: true, force: true });
    }
  });

  test("addPlugin with installNow skips redundant reinstall on hosts already at latest version", async () => {
    const dataDir = makeTempDir();
    try {
      const store = new StateStore(dataDir);
      const agy = createFakeHost("antigravity", "Antigravity (agy)", [
        { name: "altair-mode", version: "2.4.1" },
      ]);
      const codex = createFakeHost("codex", "Codex CLI", [
        { name: "altair-mode", version: "2.4.1" },
      ]);
      let stagedCalls = 0;
      const inspectSource = async (src) => ({
        source: { kind: "github", raw: src, owner: "yuanv4", repo: "altair-mode", ref: "release", subpath: "plugins/altair-mode" },
        manifest: { name: "altair-mode", version: "2.4.1", spec: "agent-plugins-1.0", description: "Altair Mode" },
        marketplace: { name: "altair-mode", pluginPath: "plugins/altair-mode", plugins: [] },
      });
      const stageSource = async () => {
        stagedCalls++;
        return { dir: dataDir, manifest: { name: "altair-mode", version: "2.4.1" }, cleanup: () => {} };
      };
      const mgr = new PluginManager({ store, hosts: [agy, codex], inspectSource, stageSource });

      const out = await mgr.addPlugin({
        source: "yuanv4/altair-mode",
        hosts: ["antigravity", "codex"],
        policy: "auto",
        installNow: true,
      });
      expect(out.results.ok).toBe(true);
      expect(out.results.results.antigravity.skipped).toBe(true);
      expect(out.results.results.codex.skipped).toBe(true);
      expect(stagedCalls).toBe(0);
      expect(agy.calls).toHaveLength(0);
      expect(codex.calls).toHaveLength(0);
    } finally {
      fs.rmSync(dataDir, { recursive: true, force: true });
    }
  });
});

describe("host adapters", () => {
  test("antigravity adapter validates first and rolls back backup if install fails", async () => {
    const tmp = makeTempDir();
    try {
      const existingDir = path.join(tmp, "installed");
      const stagedDir = path.join(tmp, "staged");
      fs.mkdirSync(existingDir, { recursive: true });
      fs.mkdirSync(stagedDir, { recursive: true });
      fs.writeFileSync(path.join(existingDir, "plugin.json"), JSON.stringify({ name: "demo", version: "1.0.0" }));
      fs.writeFileSync(path.join(stagedDir, "plugin.json"), JSON.stringify({ name: "demo", version: "2.0.0" }));

      const invoked = [];
      let installAttempts = 0;
      const execImpl = async (_bin, args) => {
        invoked.push(args);
        if (args[1] === "validate") {
          return { ok: true, code: 0, stdout: '{"ok":true}', stderr: "" };
        }
        if (args[1] === "list") {
          return {
            ok: true,
            code: 0,
            stdout: JSON.stringify([{ name: "demo", version: "1.0.0", enabled: true, path: existingDir }]),
            stderr: "",
          };
        }
        if (args[1] === "uninstall") {
          return { ok: true, code: 0, stdout: "Uninstalled", stderr: "" };
        }
        if (args[1] === "install") {
          installAttempts += 1;
          if (installAttempts === 1) {
            return { ok: false, code: 1, stdout: "", stderr: "disk full" };
          }
          // Rollback install call using backup directory
          return { ok: true, code: 0, stdout: "Restored", stderr: "" };
        }
        return { ok: true, code: 0, stdout: "", stderr: "" };
      };

      const agy = createAntigravityHost({ execImpl });
      await expect(agy.installOrUpgrade({ stagedDir, pluginName: "demo" })).rejects.toThrow(/disk full/);

      // Must have called validate -> list -> uninstall -> install (staged, failed) -> install (backup rollback)
      expect(invoked.map((a) => a[1])).toEqual(["validate", "list", "uninstall", "install", "install"]);
      expect(invoked[4][2]).toContain("magpie-ap-agy-bak-");
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  test("codex adapter separates built-in marketplaces and upgrades git marketplace cleanly", async () => {
    let version = "2.4.0";
    const calls = [];
    const execImpl = async (_bin, args) => {
      calls.push(args);
      if (args[1] === "list") {
        return {
          ok: true,
          code: 0,
          stdout: JSON.stringify({
            installed: [
              {
                pluginId: "browser@openai-bundled",
                name: "browser",
                marketplaceName: "openai-bundled",
                version: "26.1218.51550",
                enabled: true,
              },
              {
                pluginId: "altair-mode@altair-mode",
                name: "altair-mode",
                marketplaceName: "altair-mode",
                version,
                enabled: true,
                marketplaceSource: { sourceType: "git", source: "https://github.com/yuanv4/altair-mode.git" },
              },
            ],
          }),
          stderr: "",
        };
      }
      if (args[1] === "marketplace" && args[2] === "upgrade") {
        return { ok: true, code: 0, stdout: "{}", stderr: "" };
      }
      if (args[1] === "remove") {
        return { ok: true, code: 0, stdout: "{}", stderr: "" };
      }
      if (args[1] === "add") {
        version = "2.4.1";
        return { ok: true, code: 0, stdout: "{}", stderr: "" };
      }
      return { ok: true, code: 0, stdout: "{}", stderr: "" };
    };

    const codex = createCodexHost({ execImpl });
    const list = await codex.list();
    expect(list.find((p) => p.name === "browser").builtin).toBe(true);
    expect(list.find((p) => p.name === "altair-mode").builtin).toBe(false);

    const upgraded = await codex.installOrUpgrade({
      pluginName: "altair-mode",
      expectedVersion: "2.4.1",
    });
    expect(upgraded.version).toBe("2.4.1");
    expect(calls.some((a) => a[1] === "marketplace" && a[2] === "upgrade")).toBe(true);
    expect(calls.some((a) => a[1] === "remove")).toBe(true);
    expect(calls.some((a) => a[1] === "add")).toBe(true);
  });

  test("codex adapter retries marketplace upgrade with openssl on Windows schannel handshake failure", async () => {
    let upgradeAttempts = 0;
    const seenEnvs = [];
    const execImpl = async (_bin, args, opts = {}) => {
      if (args[1] === "list") {
        return {
          ok: true,
          code: 0,
          stdout: JSON.stringify({
            installed: [{
              pluginId: "altair-mode@altair-mode",
              name: "altair-mode",
              marketplaceName: "altair-mode",
              version: "2.4.1",
              enabled: true,
              marketplaceSource: { sourceType: "git", source: "https://github.com/yuanv4/altair-mode.git" },
            }],
          }),
          stderr: "",
        };
      }
      if (args[1] === "marketplace" && args[2] === "upgrade") {
        upgradeAttempts++;
        seenEnvs.push(opts.env || {});
        if (upgradeAttempts === 1) {
          return {
            ok: false,
            code: 1,
            stdout: "",
            stderr: "Failed to upgrade marketplace `altair-mode`: git ls-remote marketplace source failed with status exit code: 128: fatal: unable to access 'https://github.com/yuanv4/altair-mode.git/': schannel: failed to receive handshake, SSL/TLS connection failed",
          };
        }
        return { ok: true, code: 0, stdout: "{}", stderr: "" };
      }
      return { ok: true, code: 0, stdout: "{}", stderr: "" };
    };

    const codex = createCodexHost({ execImpl });
    const res = await codex.installOrUpgrade({ pluginName: "altair-mode", expectedVersion: "2.4.1" });
    expect(res.version).toBe("2.4.1");
    expect(upgradeAttempts).toBe(2);
    expect(seenEnvs[0].GIT_SSL_BACKEND).toBeUndefined();
    expect(seenEnvs[1].GIT_SSL_BACKEND).toBe("openssl");
    expect(seenEnvs[1].GIT_HTTP_VERSION).toBe("HTTP/1.1");
  });
});
