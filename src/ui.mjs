// Inline both assets so the first paint still needs only one HTTP request.
import { readFileSync } from "node:fs";

const styles = readFileSync(new URL("./ui.css", import.meta.url), "utf8");
const sidebar = readFileSync(new URL("./sidebar.js", import.meta.url), "utf8");

export const THEME_KEYS = [
  "bg", "card", "pane", "fg", "fg-2", "muted", "faint", "line", "accent", "accent-soft",
  "accent-fg", "green", "red", "amber", "font", "code",
];

// The query is untrusted. Only allow colour or font values in the initial
// style attribute, never URLs, comments, escapes or additional declarations.
function themeStyle(tokens) {
  return THEME_KEYS.flatMap((key) => {
    const value = tokens[key];
    if (typeof value !== "string" || value.length > 1024) return [];
    const font = key === "font" || key === "code";
    const valid = font
      ? /^[\p{L}\p{N}\p{M} _.,'"-]+$/u.test(value)
      : /^(?:#[a-f\d]{3,8}|[a-z]+|(?:rgba?|hsla?|hwb|oklch|oklab|lch|lab|color|color-mix)\([a-z\d .,#+%/()-]+\))$/i.test(value);
    if (!valid || /url\s*\(/i.test(value)) return [];
    return ["--magpie-" + key + ": " + value + ";"];
  }).join(" ");
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function safeJsonForScript(obj) {
  return JSON.stringify(obj).replace(/[<>&\u2028\u2029]/g, (c) =>
    "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));
}

function language(lang) {
  return String(lang).toLowerCase().startsWith("zh") ? "zh" : "en";
}

export function renderAppHtml(options) {
  return renderAppHeader(options) + renderAppBody(options);
}

// Stream the heading before running either CLI. Magpie's bridge otherwise
// mistakes a slow host scan for a service that isn't listening.
export function renderAppHeader({ lang, theme = "dark", wall = false, tokens = {} }) {
  const normalizedLang = language(lang);
  const title = normalizedLang === "zh" ? "Agent 插件" : "Agent Plugins";
  const normalizedTheme = theme === "light" ? "light" : "dark";

  return `<!doctype html>
<html lang="${normalizedLang}" data-theme="${normalizedTheme}"${wall ? " data-magpie-wall" : ""} style="${escapeHtml(themeStyle(tokens))}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>${styles}</style>
</head>
<body>
<main>
  <header class="header">
    <div class="heading">
      <h1 id="pageTitle">${title}</h1>
      <p id="pageSub" role="status">${normalizedLang === "zh" ? "正在检测已安装的插件…" : "Looking for installed plugins…"}</p>
    </div>
`;
}

// The document needs the card fields, not the CLI's installation paths,
// individual skill/MCP names, or the full activity history.
function pageState({ hosts, plugins, settings, logs, checkingAll }) {
  return {
    hosts: hosts.map(({ id, label, available, installedCount, error }) => ({
      id, label, available, installedCount, error: Boolean(error),
    })),
    plugins: plugins.map((p) => ({
      name: p.name, description: p.description, source: p.source, suggestedSource: p.suggestedSource,
      builtin: p.builtin, tracked: p.tracked, policy: p.policy, busy: p.busy,
      latestSpec: p.latestSpec, latestVersion: p.latestVersion, lastError: p.lastError,
      drift: p.drift, uniqueVersions: p.uniqueVersions, updateAvailable: p.updateAvailable,
      targetHosts: p.targetHosts, outdatedHosts: p.outdatedHosts,
      hosts: Object.fromEntries(Object.entries(p.hosts).map(([id, entry]) => {
        const { installed, enabled, version, skillsCount, mcpCount } = entry;
        return [id, { installed, enabled, version, skillsCount, mcpCount }];
      })),
    })),
    settings,
    logs: logs.slice(0, 40),
    checkingAll,
  };
}

export function renderAppBody({ pageToken, lang, initialState }) {
  const config = { pageToken, lang: language(lang), themeKeys: THEME_KEYS };
  return `
    <div class="toolbar">
      <div class="preferences">
        <label class="inline"><span id="intervalLabel"></span>
          <select id="intervalSelect">
            <option id="intervalOff" value="0">Off</option>
            <option value="1">1h</option>
            <option value="6">6h</option>
            <option value="12">12h</option>
            <option value="24">24h</option>
          </select>
        </label>
        <label class="inline">
          <span id="builtinLabel"></span>
          <input type="checkbox" role="switch" id="showBuiltin">
        </label>
      </div>
      <div class="buttons">
        <button class="action" id="checkAllBtn"></button>
        <button class="primary" id="addBtn"></button>
      </div>
    </div>
  </header>

  <div class="strip" id="hostStrip"></div>
  <div id="loadError" class="alert" role="alert" hidden>
    <span id="loadMessage"></span>
    <button class="action" id="retryLoadBtn"></button>
  </div>
  <div id="pluginList"></div>

  <details id="logDetails">
    <summary><span id="logTitle"></span><span id="logCount"></span></summary>
    <div class="list log-list" id="logList"></div>
  </details>
</main>

<dialog id="addModal" aria-labelledby="modalTitle">
  <div class="modal">
    <header>
      <h2 id="modalTitle"></h2>
      <button class="close" id="closeModalBtn">×</button>
    </header>
    <fieldset class="editor" id="sourceEditor">
      <label for="srcInput" id="srcLabel"></label>
      <div class="source-field">
        <div class="inline">
          <input type="text" id="srcInput" placeholder="owner/repo" autocomplete="off" spellcheck="false" aria-describedby="sourceHint">
          <button class="action" id="inspectBtn"></button>
        </div>
        <p class="hint" id="sourceHint"></p>
        <div class="preview" id="previewBox" role="status" hidden></div>
      </div>
      <span id="hostsLabel"></span>
      <div class="inline" id="hostCheckboxes" role="group" aria-labelledby="hostsLabel"></div>
      <label for="policySelect" id="policyLabel"></label>
      <select id="policySelect"></select>
      <label class="inline install-now">
        <input type="checkbox" id="installNowCheck" checked>
        <span id="installNowLabel"></span>
      </label>
      <div class="alert" role="alert" id="modalError" hidden></div>
    </fieldset>
    <footer>
      <button class="action" id="cancelModalBtn"></button>
      <button class="primary" id="savePluginBtn"></button>
    </footer>
  </div>
</dialog>

<dialog id="confirmModal" aria-labelledby="confirmTitle" aria-describedby="confirmText">
  <div class="modal">
    <header><h2 id="confirmTitle"></h2></header>
    <p id="confirmText"></p>
    <footer>
      <button class="action" id="cancelConfirmBtn"></button>
      <button class="destructive" id="confirmBtn"></button>
    </footer>
  </div>
</dialog>
<div id="toast" role="status"></div>

<script>
(() => {
  const CONFIG = ${safeJsonForScript(config)};
${sidebar}
  mountSidebar(CONFIG, ${safeJsonForScript(initialState ? pageState(initialState) : null)});
})();
</script>
</body>
</html>`;
}
