// Antigravity (agy) host adapter.
// Supports listing, validation, atomic install/upgrade with backup rollback, uninstall, enable/disable.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { execCommand, extractJson, isBinaryAvailable } from "../exec.mjs";
import { isValidPluginName, readPluginDirectory } from "../manifest.mjs";

export function createAntigravityHost({ execImpl = execCommand, bin = "agy" } = {}) {
  return {
    id: "antigravity",
    label: "Antigravity (agy)",
    shortLabel: "Antigravity",

    async detect() {
      const available = await isBinaryAvailable(bin, ["--help"]);
      return { id: "antigravity", label: "Antigravity (agy)", available };
    },

    async list() {
      const res = await execImpl(bin, ["plugin", "list", "--json"], { timeoutMs: 15_000 });
      if (!res.ok) {
        throw new Error(`agy plugin list failed: ${(res.stderr || res.stdout).trim()}`);
      }
      const parsed = extractJson(res.stdout);
      const list = Array.isArray(parsed) ? parsed : [];
      return list.map((item) => {
        let manifest = null;
        if (item.path && fs.existsSync(item.path)) {
          try {
            manifest = readPluginDirectory(item.path);
          } catch {}
        }
        return {
          hostId: "antigravity",
          name: item.name,
          pluginId: item.name,
          version: item.version || manifest?.version || null,
          enabled: Boolean(item.enabled),
          builtin: false,
          sourceType: item.source || "antigravity",
          installPath: item.path || "",
          repository: manifest?.repository || "",
          description: manifest?.description || "",
          spec: manifest?.spec || "agent-plugins",
          skills: Array.isArray(item.skills) ? item.skills : manifest?.skills || [],
          mcpServers: Array.isArray(item.mcpServers) ? item.mcpServers : manifest?.mcpServers || [],
        };
      });
    },

    async validate(stagedDir) {
      const res = await execImpl(bin, ["plugin", "validate", stagedDir, "--json"], { timeoutMs: 20_000 });
      const parsed = extractJson(res.stdout);
      if (!res.ok) {
        const msg = parsed?.errors?.join?.("; ") || (res.stderr || res.stdout).trim() || "Validation failed";
        throw new Error(`agy plugin validate rejected ${stagedDir}: ${msg}`);
      }
      return parsed || { ok: true };
    },

    async installOrUpgrade({ stagedDir, pluginName }) {
      if (!isValidPluginName(pluginName)) {
        throw new Error(`Invalid plugin name: ${pluginName}`);
      }
      if (!stagedDir || !fs.existsSync(stagedDir)) {
        throw new Error("Staged plugin directory is required for Antigravity install");
      }

      // 1. Validate before touching the existing install.
      await this.validate(stagedDir);

      // 2. Back up existing installation if present.
      const existingList = await this.list();
      const existing = existingList.find((p) => p.name === pluginName);
      let backupDir = "";

      if (existing && existing.installPath && fs.existsSync(existing.installPath)) {
        backupDir = path.join(
          os.tmpdir(),
          `magpie-ap-agy-bak-${crypto.randomBytes(5).toString("hex")}`,
        );
        fs.cpSync(existing.installPath, backupDir, { recursive: true });
      }

      try {
        if (existing) {
          const un = await execImpl(bin, ["plugin", "uninstall", pluginName], { timeoutMs: 30_000 });
          if (!un.ok) {
            throw new Error(`agy plugin uninstall failed: ${(un.stderr || un.stdout).trim()}`);
          }
        }

        const ins = await execImpl(bin, ["plugin", "install", stagedDir], { timeoutMs: 60_000 });
        if (!ins.ok) {
          throw new Error(`agy plugin install failed: ${(ins.stderr || ins.stdout).trim()}`);
        }

        // Preserve disabled preference if it had been explicitly disabled.
        if (existing && !existing.enabled) {
          await execImpl(bin, ["plugin", "disable", pluginName], { timeoutMs: 15_000 });
        }

        const after = (await this.list()).find((p) => p.name === pluginName);
        if (!after) {
          throw new Error(`Antigravity install succeeded but ${pluginName} was not found in agy plugin list`);
        }
        return after;
      } catch (err) {
        if (backupDir && fs.existsSync(backupDir)) {
          try {
            await execImpl(bin, ["plugin", "install", backupDir], { timeoutMs: 60_000 });
          } catch {}
        }
        throw err;
      } finally {
        if (backupDir) {
          try {
            fs.rmSync(backupDir, { recursive: true, force: true });
          } catch {}
        }
      }
    },

    async uninstall({ pluginName }) {
      if (!isValidPluginName(pluginName)) {
        throw new Error(`Invalid plugin name: ${pluginName}`);
      }
      const res = await execImpl(bin, ["plugin", "uninstall", pluginName], { timeoutMs: 30_000 });
      if (!res.ok) {
        throw new Error(`agy plugin uninstall failed: ${(res.stderr || res.stdout).trim()}`);
      }
      return { ok: true };
    },

    async setEnabled({ pluginName, enabled }) {
      if (!isValidPluginName(pluginName)) {
        throw new Error(`Invalid plugin name: ${pluginName}`);
      }
      const sub = enabled ? "enable" : "disable";
      const res = await execImpl(bin, ["plugin", sub, pluginName], { timeoutMs: 15_000 });
      if (!res.ok) {
        throw new Error(`agy plugin ${sub} failed: ${(res.stderr || res.stdout).trim()}`);
      }
      return { ok: true };
    },
  };
}
