// Source parsing, remote upstream inspection (Agent Plugins 1.0.0 & marketplaces),
// and isolated temporary staging for validated installs.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { execCommand, execWithGitTlsRetry } from "./exec.mjs";
import {
  isValidPluginName,
  normalizeMarketplaceManifest,
  normalizePluginManifest,
  readMarketplaceDirectory,
  readPluginDirectory,
} from "./manifest.mjs";

const OWNER_REPO_RE = /^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)(?:@([A-Za-z0-9._/-]+))?$/;
const SAFE_REF_RE = /^[A-Za-z0-9._/-]{1,120}$/;

function assertSafeSubpath(subpath) {
  if (!subpath) return "";
  const cleaned = subpath.replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
  if (cleaned.split("/").some((seg) => seg === ".." || seg === ".")) {
    throw new Error(`Unsafe subpath: ${subpath}`);
  }
  return cleaned;
}

export function parseSourceSpec(raw, overrides = {}) {
  if (typeof raw !== "string" || !raw.trim()) {
    throw new Error("Plugin source is required");
  }
  const input = raw.trim();

  // GitHub HTTPS URL: repo root or /tree/<ref>/<subpath>
  if (/^https?:\/\//i.test(input)) {
    if (/(?:^|[\\/])\.\.(?:[\\/]|$)|%2e%2e/i.test(input)) {
      throw new Error(`Unsafe subpath in URL: ${input}`);
    }
    let url;
    try {
      url = new URL(input);
    } catch {
      throw new Error(`Invalid URL: ${input}`);
    }
    if (url.protocol !== "https:") {
      throw new Error("Only https:// remote plugin sources are allowed");
    }
    const host = url.hostname.toLowerCase();
    if (host === "github.com" || host === "www.github.com") {
      const parts = url.pathname.replace(/^\/+|\/+$/g, "").split("/").filter(Boolean);
      if (parts.length < 2) {
        throw new Error(`Incomplete GitHub URL: ${input}`);
      }
      const owner = parts[0];
      const repo = parts[1].replace(/\.git$/i, "");
      let ref = overrides.ref || "";
      let subpath = overrides.subpath || "";
      if (parts[2] === "tree" && parts.length >= 4) {
        ref = ref || parts[3];
        subpath = subpath || parts.slice(4).join("/");
      }
      if (ref && (!SAFE_REF_RE.test(ref) || ref.startsWith("-"))) {
        throw new Error(`Invalid git ref: ${ref}`);
      }
      return {
        kind: "github",
        raw: input,
        owner,
        repo,
        ref,
        subpath: assertSafeSubpath(subpath),
        cloneUrl: `https://github.com/${owner}/${repo}.git`,
      };
    }
    throw new Error(`Unsupported remote host: ${url.hostname} (currently GitHub https:// URLs and local folders are supported)`);
  }

  // Shorthand: owner/repo[@ref]
  if (!input.includes("\\") && !input.startsWith(".") && !/^[A-Za-z]:/.test(input) && OWNER_REPO_RE.test(input)) {
    const [, owner, rawRepo, refFromSpec] = OWNER_REPO_RE.exec(input);
    const repo = rawRepo.replace(/\.git$/i, "");
    const ref = overrides.ref || refFromSpec || "";
    if (ref && (!SAFE_REF_RE.test(ref) || ref.startsWith("-"))) {
      throw new Error(`Invalid git ref: ${ref}`);
    }
    return {
      kind: "github",
      raw: input,
      owner,
      repo,
      ref,
      subpath: assertSafeSubpath(overrides.subpath || ""),
      cloneUrl: `https://github.com/${owner}/${repo}.git`,
    };
  }

  // Local directory
  const resolved = path.resolve(input);
  return {
    kind: "local",
    raw: input,
    localPath: resolved,
    subpath: assertSafeSubpath(overrides.subpath || ""),
  };
}

async function fetchJson(url, { fetchImpl = fetch, timeoutMs = 15_000 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, {
      headers: {
        Accept: "application/json",
        "User-Agent": "magpie-agent-plugins/0.1",
      },
      signal: controller.signal,
    });
    if (res.status === 404) return null;
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} fetching ${url}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function rawGithubUrl(owner, repo, ref, filePath) {
  const clean = filePath.replace(/^\/+/, "");
  return `https://raw.githubusercontent.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/${encodeURIComponent(ref)}/${clean}`;
}

async function resolveGithubRef(parsed, fetchImpl) {
  if (parsed.ref) return [parsed.ref];
  const candidates = [];
  // Prefer release branch if it carries a plugin/marketplace, then repo default branch.
  try {
    const repoMeta = await fetchJson(
      `https://api.github.com/repos/${encodeURIComponent(parsed.owner)}/${encodeURIComponent(parsed.repo)}`,
      { fetchImpl, timeoutMs: 8_000 },
    );
    if (repoMeta?.default_branch && typeof repoMeta.default_branch === "string") {
      candidates.push("release", repoMeta.default_branch);
    }
  } catch {}
  for (const fallback of ["release", "main", "master"]) {
    if (!candidates.includes(fallback)) candidates.push(fallback);
  }
  return candidates;
}

export async function inspectSource(rawSource, options = {}) {
  const {
    pluginName = "",
    ref: overrideRef = "",
    subpath: overrideSubpath = "",
    fetchImpl = fetch,
  } = options;

  const parsed = parseSourceSpec(rawSource, { ref: overrideRef, subpath: overrideSubpath });

  if (parsed.kind === "local") {
    const targetDir = parsed.subpath
      ? path.join(parsed.localPath, parsed.subpath)
      : parsed.localPath;

    const marketplace = readMarketplaceDirectory(parsed.localPath);
    if (marketplace && !fs.existsSync(path.join(targetDir, "plugin.json"))) {
      const picked = pluginName
        ? marketplace.plugins.find((p) => p.name === pluginName)
        : marketplace.plugins[0];
      if (!picked) {
        throw new Error(`Marketplace ${marketplace.name} does not contain plugin ${pluginName || "(any)"}`);
      }
      const pluginDir = path.join(parsed.localPath, picked.path);
      const meta = readPluginDirectory(pluginDir);
      return {
        source: { ...parsed, subpath: picked.path },
        manifest: meta,
        marketplace: {
          name: marketplace.name,
          pluginPath: picked.path,
          plugins: marketplace.plugins,
        },
      };
    }

    const meta = readPluginDirectory(targetDir);
    return {
      source: parsed,
      manifest: meta,
      marketplace: marketplace
        ? {
            name: marketplace.name,
            pluginPath: path.relative(parsed.localPath, targetDir).replace(/\\/g, "/"),
            plugins: marketplace.plugins,
          }
        : null,
    };
  }

  // GitHub remote inspection without cloning
  const refsToTry = await resolveGithubRef(parsed, fetchImpl);
  let lastErr = null;

  for (const ref of refsToTry) {
    try {
      // 1. Direct subpath plugin.json
      if (parsed.subpath) {
        const directJson = await fetchJson(
          rawGithubUrl(parsed.owner, parsed.repo, ref, `${parsed.subpath}/plugin.json`),
          { fetchImpl },
        );
        if (directJson) {
          const manifest = normalizePluginManifest(directJson);
          const mktRaw = await fetchJson(
            rawGithubUrl(parsed.owner, parsed.repo, ref, ".agents/plugins/marketplace.json"),
            { fetchImpl },
          );
          const marketplace = mktRaw ? normalizeMarketplaceManifest(mktRaw) : null;
          return {
            source: { ...parsed, ref },
            manifest,
            marketplace: marketplace
              ? { name: marketplace.name, pluginPath: parsed.subpath, plugins: marketplace.plugins }
              : null,
          };
        }
      }

      // 2. Marketplace manifest (.agents/plugins/marketplace.json)
      const mktRaw = await fetchJson(
        rawGithubUrl(parsed.owner, parsed.repo, ref, ".agents/plugins/marketplace.json"),
        { fetchImpl },
      );
      if (mktRaw) {
        const marketplace = normalizeMarketplaceManifest(mktRaw);
        const picked = pluginName
          ? marketplace.plugins.find((p) => p.name === pluginName)
          : marketplace.plugins[0];
        if (picked) {
          const pJson = await fetchJson(
            rawGithubUrl(parsed.owner, parsed.repo, ref, `${picked.path}/plugin.json`),
            { fetchImpl },
          );
          if (pJson) {
            const manifest = normalizePluginManifest(pJson);
            return {
              source: { ...parsed, ref, subpath: picked.path },
              manifest,
              marketplace: {
                name: marketplace.name,
                pluginPath: picked.path,
                plugins: marketplace.plugins,
              },
            };
          }
        }
      }

      // 3. Root plugin.json (or .claude-plugin/plugin.json)
      for (const [rel, spec] of [
        ["plugin.json", "agent-plugins"],
        [".claude-plugin/plugin.json", "claude-plugin"],
      ]) {
        const rootJson = await fetchJson(rawGithubUrl(parsed.owner, parsed.repo, ref, rel), { fetchImpl });
        if (rootJson) {
          const manifest = normalizePluginManifest(rootJson, { spec });
          return {
            source: { ...parsed, ref, subpath: "" },
            manifest,
            marketplace: null,
          };
        }
      }
    } catch (err) {
      lastErr = err;
    }
  }

  throw lastErr || new Error(`No valid plugin.json or marketplace.json found at ${parsed.raw}`);
}

export async function stageSource(sourceSpec, options = {}) {
  const { execImpl = execCommand } = options;
  const stageRoot = path.join(
    os.tmpdir(),
    `magpie-ap-stage-${crypto.randomBytes(6).toString("hex")}`,
  );
  fs.mkdirSync(stageRoot, { recursive: true });

  const cleanup = () => {
    try {
      fs.rmSync(stageRoot, { recursive: true, force: true });
    } catch {}
  };

  try {
    if (sourceSpec.kind === "local") {
      const target = sourceSpec.subpath
        ? path.join(sourceSpec.localPath, sourceSpec.subpath)
        : sourceSpec.localPath;
      const dest = path.join(stageRoot, "plugin");
      fs.cpSync(target, dest, {
        recursive: true,
        filter: (src) => path.basename(src) !== ".git",
      });
      const manifest = readPluginDirectory(dest);
      return { dir: dest, rootDir: stageRoot, manifest, cleanup };
    }

    if (sourceSpec.kind === "github") {
      const repoDir = path.join(stageRoot, "repo");
      const cloneArgs = ["clone", "--depth", "1", "--single-branch"];
      if (sourceSpec.ref) {
        cloneArgs.push("--branch", sourceSpec.ref);
      }
      cloneArgs.push(sourceSpec.cloneUrl, repoDir);
      const res = await execWithGitTlsRetry(execImpl, "git", cloneArgs, { timeoutMs: 120_000 });
      if (!res.ok) {
        throw new Error(`git clone failed: ${(res.stderr || res.stdout).trim()}`);
      }
      const pluginDir = sourceSpec.subpath
        ? path.join(repoDir, sourceSpec.subpath)
        : repoDir;
      const manifest = readPluginDirectory(pluginDir);
      if (!isValidPluginName(manifest.name)) {
        throw new Error(`Invalid staged plugin name: ${manifest.name}`);
      }
      return { dir: pluginDir, rootDir: stageRoot, repoDir, manifest, cleanup };
    }

    throw new Error(`Unsupported source kind: ${sourceSpec.kind}`);
  } catch (err) {
    cleanup();
    throw err;
  }
}
