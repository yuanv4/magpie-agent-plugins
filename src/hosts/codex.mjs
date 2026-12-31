// Codex CLI host adapter.
// Uses native `codex plugin list/marketplace/add/remove` commands.
import fs from "node:fs";
import { execCommand, execWithGitTlsRetry, extractJson, isBinaryAvailable } from "../exec.mjs";
import { isValidPluginName, readPluginDirectory } from "../manifest.mjs";
import { isNewerVersion } from "../semver.mjs";

const BUILTIN_MARKETPLACES = new Set([
  "openai-primary-runtime",
  "openai-bundled",
  "openai-api-curated",
  "openai-curated-remote",
]);

function normalizeSourceUrl(url) {
  if (typeof url !== "string") return "";
  return url.trim().replace(/\.git$/i, "");
}

export function createCodexHost({ execImpl = execCommand, bin = "codex" } = {}) {
  return {
    id: "codex",
    label: "Codex CLI",
    shortLabel: "Codex",

    async detect() {
      const available = await isBinaryAvailable(bin, ["--version"]);
      return { id: "codex", label: "Codex CLI", available };
    },

    async list() {
      const res = await execImpl(bin, ["plugin", "list", "--json"], { timeoutMs: 15_000 });
      if (!res.ok) {
        throw new Error(`codex plugin list failed: ${(res.stderr || res.stdout).trim()}`);
      }
      const parsed = extractJson(res.stdout);
      const installed = Array.isArray(parsed?.installed) ? parsed.installed : [];

      return installed.map((item) => {
        const mktName = item.marketplaceName || "";
        const builtin = BUILTIN_MARKETPLACES.has(mktName);
        const installPath = item.source?.path || "";
        let manifest = null;
        if (installPath && fs.existsSync(installPath)) {
          try {
            manifest = readPluginDirectory(installPath);
          } catch {}
        }
        const mktUrl =
          item.marketplaceSource?.sourceType === "git"
            ? normalizeSourceUrl(item.marketplaceSource.source)
            : "";

        return {
          hostId: "codex",
          name: item.name,
          pluginId: item.pluginId || `${item.name}@${mktName}`,
          marketplaceName: mktName,
          marketplaceSource: item.marketplaceSource || null,
          version: item.version || manifest?.version || null,
          enabled: Boolean(item.enabled),
          builtin,
          sourceType: item.marketplaceSource?.sourceType || "marketplace",
          installPath,
          repository: mktUrl || manifest?.repository || "",
          description: manifest?.description || "",
          spec: manifest?.spec || "agent-plugins",
          skills: manifest?.skills || [],
          mcpServers: manifest?.mcpServers || [],
        };
      });
    },

    async installOrUpgrade({ sourceSpec, marketplace, pluginName, expectedVersion }) {
      if (!isValidPluginName(pluginName)) {
        throw new Error(`Invalid plugin name: ${pluginName}`);
      }

      const currentList = await this.list();
      const existing = currentList.find((p) => p.name === pluginName && !p.builtin);

      let targetMarketplace = existing?.marketplaceName || marketplace?.name || "";

      if (existing && targetMarketplace) {
        // 1. Refresh configured marketplace snapshot when backed by Git.
        if (existing.marketplaceSource?.sourceType === "git") {
          const up = await execWithGitTlsRetry(
            execImpl,
            bin,
            ["plugin", "marketplace", "upgrade", targetMarketplace, "--json"],
            { timeoutMs: 120_000 },
          );
          if (!up.ok) {
            throw new Error(`codex plugin marketplace upgrade failed: ${(up.stderr || up.stdout).trim()}`);
          }
        }

        // 2. Check if Codex cache already reflects latest version; if not, reinstall cleanly.
        const afterUpgrade = (await this.list()).find((p) => p.name === pluginName && !p.builtin);
        if (afterUpgrade && (!expectedVersion || !isNewerVersion(expectedVersion, afterUpgrade.version))) {
          return afterUpgrade;
        }

        const selector = `${pluginName}@${targetMarketplace}`;
        const rm = await execImpl(bin, ["plugin", "remove", selector, "--json"], { timeoutMs: 30_000 });
        if (!rm.ok) {
          throw new Error(`codex plugin remove failed: ${(rm.stderr || rm.stdout).trim()}`);
        }
        const add = await execImpl(bin, ["plugin", "add", selector, "--json"], { timeoutMs: 60_000 });
        if (!add.ok) {
          throw new Error(`codex plugin add failed: ${(add.stderr || add.stdout).trim()}`);
        }
        const finalItem = (await this.list()).find((p) => p.name === pluginName && !p.builtin);
        if (!finalItem) {
          throw new Error(`Codex plugin ${selector} was not found after reinstall`);
        }
        return finalItem;
      }

      // Fresh install into Codex requires a marketplace (.agents/plugins/marketplace.json).
      if (!marketplace?.name) {
        throw new Error(
          `Codex requires a marketplace manifest (.agents/plugins/marketplace.json). Source for "${pluginName}" is a standalone plugin folder.`,
        );
      }

      targetMarketplace = marketplace.name;
      const addMktArgs = ["plugin", "marketplace", "add"];
      if (sourceSpec.kind === "github") {
        addMktArgs.push(`${sourceSpec.owner}/${sourceSpec.repo}`);
        if (sourceSpec.ref) {
          addMktArgs.push("--ref", sourceSpec.ref);
        }
      } else if (sourceSpec.kind === "local") {
        addMktArgs.push(sourceSpec.localPath);
      } else {
        throw new Error(`Unsupported Codex marketplace source kind: ${sourceSpec.kind}`);
      }
      addMktArgs.push("--json");

      // Marketplace may already exist; ignore already-exists error and upgrade it.
      const mktAdd = await execWithGitTlsRetry(execImpl, bin, addMktArgs, { timeoutMs: 120_000 });
      if (!mktAdd.ok) {
        const msg = `${mktAdd.stderr}\n${mktAdd.stdout}`;
        if (/already|exists/i.test(msg)) {
          const mktUp = await execWithGitTlsRetry(
            execImpl,
            bin,
            ["plugin", "marketplace", "upgrade", targetMarketplace, "--json"],
            { timeoutMs: 120_000 },
          );
          if (!mktUp.ok) {
            throw new Error(`codex plugin marketplace upgrade failed: ${(mktUp.stderr || mktUp.stdout).trim()}`);
          }
        } else {
          throw new Error(`codex plugin marketplace add failed: ${msg.trim()}`);
        }
      }

      const selector = `${pluginName}@${targetMarketplace}`;
      const addRes = await execImpl(bin, ["plugin", "add", selector, "--json"], { timeoutMs: 60_000 });
      if (!addRes.ok) {
        throw new Error(`codex plugin add failed: ${(addRes.stderr || addRes.stdout).trim()}`);
      }

      const installed = (await this.list()).find((p) => p.name === pluginName && !p.builtin);
      if (!installed) {
        throw new Error(`Codex plugin ${selector} was not found after install`);
      }
      return installed;
    },

    async uninstall({ pluginName, pluginId }) {
      const target = pluginId || pluginName;
      if (!target || target.startsWith("-")) {
        throw new Error(`Invalid Codex plugin selector: ${target}`);
      }
      const res = await execImpl(bin, ["plugin", "remove", target, "--json"], { timeoutMs: 30_000 });
      if (!res.ok) {
        throw new Error(`codex plugin remove failed: ${(res.stderr || res.stdout).trim()}`);
      }
      return { ok: true };
    },
  };
}
