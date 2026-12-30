// Agent Plugins 1.0.0 (agent-plugins.org) & marketplace.json manifest parser/validator.
import fs from "node:fs";
import path from "node:path";

export const PLUGIN_NAME_RE = /^[a-z0-9][a-z0-9._-]{0,127}$/;

export function isValidPluginName(name) {
  return typeof name === "string" && PLUGIN_NAME_RE.test(name) && !name.includes("..");
}

export function parseRepositoryUrl(repo) {
  if (!repo) return "";
  if (typeof repo === "string") return repo.trim();
  if (typeof repo === "object" && typeof repo.url === "string") {
    return repo.url.replace(/^git\+/, "").trim();
  }
  return "";
}

export function normalizePluginManifest(raw, { spec = "agent-plugins" } = {}) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Plugin manifest must be a JSON object");
  }
  const name = typeof raw.name === "string" ? raw.name.trim() : "";
  if (!isValidPluginName(name)) {
    throw new Error(`Invalid plugin name in manifest: ${JSON.stringify(raw.name)}`);
  }
  const schema = typeof raw.$schema === "string" ? raw.$schema.trim() : "";
  const detectedSpec = schema.includes("agent-plugins.org")
    ? "agent-plugins-1.0"
    : spec;

  return {
    name,
    version: typeof raw.version === "string" ? raw.version.trim() : null,
    description: typeof raw.description === "string" ? raw.description.trim() : "",
    schema,
    spec: detectedSpec,
    repository: parseRepositoryUrl(raw.repository),
    homepage: typeof raw.homepage === "string" ? raw.homepage.trim() : "",
    license: typeof raw.license === "string" ? raw.license.trim() : "",
  };
}

export function normalizeMarketplaceManifest(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("marketplace.json must be a JSON object");
  }
  const name = typeof raw.name === "string" ? raw.name.trim() : "";
  if (!name || !isValidPluginName(name)) {
    throw new Error(`Invalid marketplace name: ${JSON.stringify(raw.name)}`);
  }
  const entries = Array.isArray(raw.plugins) ? raw.plugins : [];
  const plugins = [];
  for (const item of entries) {
    if (!item || typeof item !== "object") continue;
    const pName = typeof item.name === "string" ? item.name.trim() : "";
    if (!isValidPluginName(pName)) continue;
    let relPath = "";
    if (typeof item.source === "string") {
      relPath = item.source.trim();
    } else if (item.source && typeof item.source === "object" && typeof item.source.path === "string") {
      relPath = item.source.path.trim();
    }
    relPath = relPath.replace(/^\.\//, "").replace(/^\/+/, "").replace(/\/+$/, "");
    if (relPath.includes("..")) continue;
    plugins.push({
      name: pName,
      path: relPath || `plugins/${pName}`,
      description: typeof item.description === "string" ? item.description.trim() : "",
      version: typeof item.version === "string" ? item.version.trim() : null,
    });
  }
  return { name, plugins };
}

function listSkillNames(pluginDir) {
  const skillsDir = path.join(pluginDir, "skills");
  if (!fs.existsSync(skillsDir)) return [];
  try {
    const entries = fs.readdirSync(skillsDir, { withFileTypes: true });
    return entries
      .filter((e) => e.isDirectory() && fs.existsSync(path.join(skillsDir, e.name, "SKILL.md")))
      .map((e) => e.name)
      .sort();
  } catch {
    return [];
  }
}

function listMcpServerNames(pluginDir) {
  for (const file of ["mcp.json", "mcp_config.json", ".mcp.json"]) {
    const full = path.join(pluginDir, file);
    if (!fs.existsSync(full)) continue;
    try {
      const parsed = JSON.parse(fs.readFileSync(full, "utf8"));
      const map = parsed?.mcpServers || parsed?.servers || parsed;
      if (map && typeof map === "object" && !Array.isArray(map)) {
        return Object.keys(map).filter((k) => !k.startsWith("$")).sort();
      }
    } catch {}
  }
  return [];
}

export function readPluginDirectory(pluginDir) {
  const resolved = path.resolve(pluginDir);
  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isDirectory()) {
    throw new Error(`Plugin directory does not exist: ${resolved}`);
  }

  const candidates = [
    { rel: "plugin.json", spec: "agent-plugins" },
    { rel: path.join(".claude-plugin", "plugin.json"), spec: "claude-plugin" },
    { rel: path.join(".codex-plugin", "plugin.json"), spec: "codex-plugin" },
  ];

  for (const c of candidates) {
    const manifestPath = path.join(resolved, c.rel);
    if (!fs.existsSync(manifestPath)) continue;
    const raw = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    const meta = normalizePluginManifest(raw, { spec: c.spec });
    return {
      ...meta,
      dir: resolved,
      manifestPath,
      skills: listSkillNames(resolved),
      mcpServers: listMcpServerNames(resolved),
    };
  }

  throw new Error(`No plugin.json found in ${resolved}`);
}

export function readMarketplaceDirectory(rootDir) {
  const resolved = path.resolve(rootDir);
  const candidates = [
    path.join(resolved, ".agents", "plugins", "marketplace.json"),
    path.join(resolved, ".claude-plugin", "marketplace.json"),
    path.join(resolved, "marketplace.json"),
  ];
  for (const file of candidates) {
    if (!fs.existsSync(file)) continue;
    const raw = JSON.parse(fs.readFileSync(file, "utf8"));
    const parsed = normalizeMarketplaceManifest(raw);
    return { ...parsed, rootDir: resolved, marketplacePath: file };
  }
  return null;
}
