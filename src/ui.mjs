// Inline both assets so the first paint still needs only one HTTP request.
import { readFileSync } from "node:fs";

const styles = readFileSync(new URL("./ui.css", import.meta.url), "utf8");
const sidebar = readFileSync(new URL("./sidebar.js", import.meta.url), "utf8");

function loadSvgDataUri(relPath) {
  const raw = readFileSync(new URL(relPath, import.meta.url));
  return "data:image/svg+xml;base64," + raw.toString("base64");
}

const HOST_ICONS = {
  antigravity: loadSvgDataUri("./icons/antigravity-color.svg"),
  codex: loadSvgDataUri("./icons/codex-color.svg"),
};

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
<main id="view-library">
  <header class="lib-head">
    <div class="lib-head-left">
      <h1 id="pageTitle">${title}</h1>
      <div class="segs lib-parts" id="partTabs" role="tablist" aria-label="${title}">
        <button class="opt on" id="tabBtnLibrary" role="tab" aria-selected="true" data-part="library"></button>
        <button class="opt" id="tabBtnFound" role="tab" aria-selected="false" data-part="found"></button>
        <button class="opt" id="tabBtnSettings" role="tab" aria-selected="false" data-part="settings"></button>
      </div>
    </div>
    <div class="lib-headacts" id="headHosts"></div>
  </header>
`;
}

// The document needs the list fields, not the CLI's installation paths,
// individual skill/MCP names, or the full activity history.
function pageState({ hosts, plugins, settings, logs, lastCheckAt, checkDue, checkingAll }) {
  return {
    hosts: hosts.map(({ id, label, available, installedCount, error }) => ({
      id, label, available, installedCount, error: Boolean(error),
    })),
    plugins: plugins.map((p) => ({
      name: p.name, description: p.description, source: p.source, suggestedSource: p.suggestedSource,
      builtin: p.builtin, tracked: p.tracked, policy: p.policy, busy: p.busy,
      latestSpec: p.latestSpec, latestVersion: p.latestVersion, lastError: p.lastError,
      lastCheckedAt: p.lastCheckedAt || null, check: p.check || null,
      drift: p.drift, uniqueVersions: p.uniqueVersions, updateAvailable: p.updateAvailable,
      targetHosts: p.targetHosts, outdatedHosts: p.outdatedHosts,
      hosts: Object.fromEntries(Object.entries(p.hosts).map(([id, entry]) => {
        const { installed, enabled, version, skillsCount, mcpCount } = entry;
        return [id, { installed, enabled, version, skillsCount, mcpCount }];
      })),
    })),
    settings,
    logs: logs.slice(0, 40),
    lastCheckAt: lastCheckAt || null,
    checkDue: Boolean(checkDue),
    checkingAll: Boolean(checkingAll),
  };
}

export function renderAppBody({ pageToken, lang, initialState }) {
  const config = { pageToken, lang: language(lang), themeKeys: THEME_KEYS, hostIcons: HOST_ICONS };
  return `
  <div id="loadError" class="lib-problems" role="alert" hidden>
    <div class="lib-problems-head">
      <span class="lib-problems-dot" aria-hidden="true"></span>
      <b id="loadMessage"></b>
      <button class="action" id="retryLoadBtn"></button>
    </div>
  </div>

  <section id="tabLibrary" class="lib-body" role="tabpanel" aria-labelledby="tabBtnLibrary">
    <p id="pageIntro" class="lib-intro"></p>
    <div id="newFoundBanner" hidden></div>
    <div class="list lib-card lib-install lib-plfind" id="sourceFinder">
      <div class="lib-find">
        <span class="lib-mini" aria-hidden="true"><svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="7" cy="7" r="4.8"/><path d="m10.8 10.8 3 3"/></svg></span>
        <input type="text" id="srcInput" autocomplete="off" spellcheck="false">
        <button class="action" id="inspectBtn"></button>
      </div>
      <div class="lib-err" id="finderError" role="alert" hidden></div>
      <div class="lib-probe" id="probeBox" hidden>
        <div class="lib-picks" id="probePick"></div>
        <div class="lib-probefoot">
          <span class="note" id="probeForLabel"></span>
          <div class="lib-agents" id="probeHostChips" role="group"></div>
          <select class="lib-policy-pick" id="probePolicySelect"></select>
          <label class="lib-inline-chk"><input type="checkbox" id="probeInstallNow" checked><span id="probeInstallLabel"></span></label>
          <span class="grow"></span>
          <button id="cancelProbeBtn"></button>
          <button class="primary" id="savePluginBtn"></button>
        </div>
      </div>
    </div>

    <div class="row-head lib-skillshead" id="libraryHead">
      <span class="label" id="libraryHeadLabel"></span>
      <input type="search" class="lib-skillq" id="pluginSearch" hidden>
      <span class="grow"></span>
      <button class="action lib-updall" id="updateStaleBtn" hidden></button>
      <button class="lib-updall lib-check" id="checkAllBtn"></button>
      <button class="action lib-updall" id="updateAllBtn" hidden></button>
    </div>
    <div id="pluginList"></div>
    <div id="inlineFoundWrap" hidden>
      <div class="row-head lib-foundhead">
        <span class="label" id="inlineFoundLabel"></span>
        <span class="note" id="inlineFoundNote"></span>
      </div>
      <div id="inlineFoundList"></div>
    </div>
  </section>

  <section id="tabFound" class="lib-body" role="tabpanel" aria-labelledby="tabBtnFound" hidden>
    <div class="row-head lib-foundhead">
      <span class="note" id="foundNote"></span>
      <span class="grow"></span>
      <label class="lib-toggle-inline"><span id="builtinLabel"></span><input type="checkbox" role="switch" class="lib-switch-in" id="showBuiltin"></label>
    </div>
    <div id="foundList"></div>
    <div id="builtinSection" hidden>
      <div class="row-head lib-foundhead">
        <span class="label" id="builtinHeadLabel"></span>
        <span class="note" id="builtinHeadNote"></span>
      </div>
      <div id="builtinList"></div>
    </div>
  </section>

  <section id="tabSettings" class="lib-body" role="tabpanel" aria-labelledby="tabBtnSettings" hidden>
    <div class="row-head"><span class="label" id="settingsHeadLabel"></span></div>
    <div class="list lib-list" id="settingsList">
      <div class="row lib-row lib-pref">
        <span class="lib-glyph" aria-hidden="true"><svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2.5v8.5m0 0-3-3m3 3 3-3M3 13.5h10"/></svg></span>
        <div class="who">
          <div class="name" id="autoUpdateName"></div>
          <div class="sub wraps" id="autoUpdateSub"></div>
        </div>
        <input type="checkbox" role="switch" class="lib-switch-in" id="autoUpdateToggle">
      </div>
      <div class="row lib-row lib-pref">
        <span class="lib-glyph" aria-hidden="true"><svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="8" r="5.5"/><path d="M8 4.8V8l2.2 1.5"/></svg></span>
        <div class="who">
          <div class="name" id="intervalName"></div>
          <div class="sub wraps" id="intervalSub"></div>
        </div>
        <div class="segs" id="intervalSegs" role="radiogroup"></div>
      </div>
      <div class="row lib-row lib-pref">
        <span class="lib-glyph" aria-hidden="true"><svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2.2 13 4.5v3.3c0 3.2-2.1 5.4-5 6.2-2.9-.8-5-3-5-6.2V4.5l5-2.3Z"/></svg></span>
        <div class="who">
          <div class="name" id="defaultPolicyName"></div>
          <div class="sub wraps" id="defaultPolicySub"></div>
        </div>
        <div class="segs" id="defaultPolicySegs" role="radiogroup"></div>
      </div>
      <div class="row lib-row lib-pref">
        <span class="lib-glyph" aria-hidden="true"><svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="3" width="11" height="10" rx="2"/><path d="M5.5 6.5h5M5.5 9.5h3.5"/></svg></span>
        <div class="who">
          <div class="name" id="settingsBuiltinName"></div>
          <div class="sub wraps" id="settingsBuiltinSub"></div>
        </div>
        <input type="checkbox" role="switch" class="lib-switch-in" id="settingsBuiltinToggle">
      </div>
    </div>

    <div class="row-head"><span class="label" id="hostsHeadLabel"></span></div>
    <div class="list lib-list" id="hostsList"></div>

    <div class="row-head">
      <span class="label" id="logTitle"></span>
      <span class="note" id="logMeta"></span>
      <span class="grow"></span>
      <span class="note" id="logCount"></span>
    </div>
    <div class="list log-list" id="logList"></div>
  </section>
</main>

<dialog id="detailModal" aria-labelledby="detailTitle">
  <div class="modal">
    <header class="ehead">
      <span class="lib-glyph" aria-hidden="true"><svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 5.2 8 2.3l5.5 2.9v5.6L8 13.7l-5.5-2.9V5.2Z"/><path d="M2.5 5.2 8 8.1l5.5-2.9M8 8.1v5.6"/></svg></span>
      <b id="detailTitle"></b>
      <span id="detailBadges" class="detail-badges"></span>
      <button class="close" id="closeDetailBtn">×</button>
    </header>
    <div class="ebody" id="detailBody"></div>
    <footer class="bar" id="detailFooter"></footer>
  </div>
</dialog>

<dialog id="confirmModal" aria-labelledby="confirmTitle" aria-describedby="confirmText">
  <div class="modal">
    <header class="ehead"><b id="confirmTitle"></b></header>
    <p id="confirmText" class="lib-confirm"></p>
    <footer class="bar">
      <span class="grow"></span>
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
