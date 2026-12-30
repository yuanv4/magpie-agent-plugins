// Self-contained bilingual Web UI styled to inherit Magpie's theme tokens.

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
export function renderAppHeader({ lang, theme = "dark", tokens = {} }) {
  const normalizedLang = language(lang);
  const title = normalizedLang === "zh" ? "Agent 插件" : "Agent Plugins";
  const normalizedTheme = theme === "light" ? "light" : "dark";
  const tokenCss = Object.entries(tokens)
    .filter(([k, v]) => /^[a-z0-9-]+$/i.test(k) && /^[^;{}<>]+$/.test(v))
    .map(([k, v]) => `--magpie-${k}: ${v};`)
    .join(" ");

  return `<!doctype html>
<html lang="${escapeHtml(normalizedLang)}" data-theme="${escapeHtml(normalizedTheme)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>
  :root {
    color-scheme: ${normalizedTheme};
    ${tokenCss}
    --bg: var(--magpie-bg, ${normalizedTheme === "dark" ? "#111318" : "#f5f6f9"});
    --panel: var(--magpie-surface, ${normalizedTheme === "dark" ? "#181b22" : "#ffffff"});
    --panel-2: var(--magpie-surface-2, ${normalizedTheme === "dark" ? "#20242e" : "#f0f2f6"});
    --fg: var(--magpie-fg, ${normalizedTheme === "dark" ? "#edf0f7" : "#1a1d24"});
    --muted: var(--magpie-muted, ${normalizedTheme === "dark" ? "#8b92a4" : "#646b7a"});
    --border: var(--magpie-border, ${normalizedTheme === "dark" ? "#2a2f3b" : "#dfe3ec"});
    --accent: var(--magpie-accent, #4f7cff);
    --ok: #2ea86e;
    --warn: #d89626;
    --danger: #e25555;
    --radius: 10px;
  }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; min-height: 100%; background: var(--bg); color: var(--fg); }
  body { font: 13px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif; padding: 20px 24px 40px; max-width: 1080px; margin: 0 auto; }
  h1 { font-size: 19px; font-weight: 600; margin: 0; letter-spacing: -0.01em; }
  .header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 18px; }
  .subtitle { color: var(--muted); font-size: 12px; margin-top: 2px; }
  .actions { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
  button, select, input {
    font: inherit; color: var(--fg); background: var(--panel); border: 1px solid var(--border);
    border-radius: 7px; padding: 6px 11px; outline: none;
  }
  button { cursor: pointer; font-weight: 500; transition: opacity .15s, border-color .15s; }
  button:hover:not(:disabled) { border-color: var(--accent); }
  button:disabled { opacity: .5; cursor: not-allowed; }
  button.primary { background: var(--accent); border-color: var(--accent); color: #fff; }
  button.danger { color: var(--danger); }
  button.sm { padding: 4px 9px; font-size: 12px; }
  .strip { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 18px; }
  .chip {
    display: inline-flex; align-items: center; gap: 8px; background: var(--panel);
    border: 1px solid var(--border); border-radius: 8px; padding: 7px 12px; font-size: 12px;
  }
  .dot { width: 8px; height: 8px; border-radius: 50%; background: var(--muted); }
  .dot.ok { background: var(--ok); }
  .dot.warn { background: var(--warn); }
  .dot.danger { background: var(--danger); }
  .card {
    background: var(--panel); border: 1px solid var(--border); border-radius: var(--radius);
    padding: 15px 16px; margin-bottom: 12px;
  }
  .card.drift { border-color: rgba(226, 85, 85, 0.55); }
  .card.outdated { border-color: rgba(216, 150, 38, 0.55); }
  .card-top { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-start; gap: 10px; }
  .plugin-name { font-size: 15px; font-weight: 600; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .badge {
    font-size: 11px; font-weight: 600; padding: 2px 7px; border-radius: 999px;
    background: var(--panel-2); color: var(--muted); border: 1px solid var(--border);
  }
  .badge.ok { color: var(--ok); border-color: rgba(46,168,110,.35); }
  .badge.warn { color: var(--warn); border-color: rgba(216,150,38,.4); }
  .badge.danger { color: var(--danger); border-color: rgba(226,85,85,.45); }
  .badge.accent { color: var(--accent); border-color: rgba(79,124,255,.4); }
  .meta { color: var(--muted); font-size: 12px; margin-top: 4px; word-break: break-all; }
  .host-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 10px; margin-top: 12px; }
  .host-box {
    background: var(--panel-2); border: 1px solid var(--border); border-radius: 8px;
    padding: 10px 12px; display: flex; justify-content: space-between; align-items: center; gap: 8px;
  }
  .host-info b { font-size: 12.5px; display: block; }
  .host-info span { font-size: 11.5px; color: var(--muted); display: block; }
  .modal-backdrop {
    position: fixed; inset: 0; background: rgba(0,0,0,.55); display: none;
    place-items: center; z-index: 50; padding: 16px;
  }
  .modal-backdrop.open { display: grid; }
  .modal {
    background: var(--panel); border: 1px solid var(--border); border-radius: 12px;
    width: min(560px, 100%); padding: 18px 20px; max-height: 90vh; overflow-y: auto;
  }
  .field { margin-bottom: 12px; }
  .field label { display: block; font-size: 12px; color: var(--muted); margin-bottom: 4px; }
  .field input[type="text"], .field select { width: 100%; }
  .row { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
  .preview-box {
    background: var(--panel-2); border: 1px solid var(--border); border-radius: 8px;
    padding: 10px 12px; font-size: 12px; margin-bottom: 12px;
  }
  .toast {
    position: fixed; right: 20px; bottom: 20px; background: var(--panel); border: 1px solid var(--border);
    padding: 10px 14px; border-radius: 8px; font-size: 12.5px; box-shadow: 0 8px 24px rgba(0,0,0,.25);
    display: none; z-index: 60; max-width: 420px;
  }
  .toast.show { display: block; }
  .toast.err { border-color: var(--danger); color: var(--danger); }
  .toast.ok { border-color: var(--ok); }
  details { margin-top: 20px; }
  summary { cursor: pointer; color: var(--muted); font-size: 12.5px; font-weight: 600; user-select: none; }
  .log-list { margin-top: 8px; background: var(--panel); border: 1px solid var(--border); border-radius: var(--radius); overflow: hidden; }
  .log-row { padding: 7px 12px; border-bottom: 1px solid var(--border); font-size: 11.5px; display: flex; gap: 10px; }
  .log-row:last-child { border-bottom: none; }
  .log-time { color: var(--muted); white-space: nowrap; font-family: ui-monospace, monospace; }
  .log-err { color: var(--danger); }
  .log-ok { color: var(--ok); }
  .empty { text-align: center; padding: 36px 20px; color: var(--muted); background: var(--panel); border: 1px dashed var(--border); border-radius: var(--radius); }
  .err-inline { color: var(--danger); font-size: 12px; margin-top: 6px; }
</style>
</head>
<body>
  <div class="header">
    <div>
      <h1 id="pageTitle">${title}</h1>
      <div class="subtitle" id="pageSub" role="status">${normalizedLang === "zh" ? "正在检测已安装的插件…" : "Looking for installed plugins…"}</div>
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
      outdatedHosts: p.outdatedHosts,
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
  return `
    <div class="actions">
      <label class="row" style="font-size:12px;color:var(--muted)">
        <span id="intervalLabel"></span>
        <select id="intervalSelect">
          <option value="0">Off</option>
          <option value="1">1h</option>
          <option value="6">6h</option>
          <option value="12">12h</option>
          <option value="24">24h</option>
        </select>
      </label>
      <label class="row" style="font-size:12px;color:var(--muted);cursor:pointer">
        <input type="checkbox" id="showBuiltin">
        <span id="builtinLabel"></span>
      </label>
      <button id="checkAllBtn"></button>
      <button class="primary" id="addBtn"></button>
    </div>
  </div>

  <div class="strip" id="hostStrip"></div>
  <div id="loadError" class="empty" role="alert" hidden>
    <div id="loadMessage" class="err-inline"></div>
    <button id="retryLoadBtn" style="margin-top:10px"></button>
  </div>
  <div id="pluginList"></div>

  <details id="logDetails">
    <summary id="logTitle"></summary>
    <div class="log-list" id="logList"></div>
  </details>

  <div class="modal-backdrop" id="addModal">
    <div class="modal">
      <div class="card-top" style="margin-bottom:12px">
        <b id="modalTitle" style="font-size:15px"></b>
        <button class="sm" id="closeModalBtn">×</button>
      </div>
      <div class="field">
        <label id="srcLabel"></label>
        <div class="row">
          <input type="text" id="srcInput" style="flex:1" placeholder="https://github.com/yuanv4/altair-mode/tree/release/plugins/altair-mode">
          <button id="inspectBtn"></button>
        </div>
      </div>
      <div class="preview-box" id="previewBox" hidden></div>
      <div class="field">
        <label id="hostsLabel"></label>
        <div class="row" id="hostCheckboxes"></div>
      </div>
      <div class="field">
        <label id="policyLabel"></label>
        <select id="policySelect"></select>
      </div>
      <div class="field">
        <label class="row" style="cursor:pointer;color:var(--fg)">
          <input type="checkbox" id="installNowCheck" checked>
          <span id="installNowLabel"></span>
        </label>
      </div>
      <div class="row" style="justify-content:flex-end">
        <button id="cancelModalBtn"></button>
        <button class="primary" id="savePluginBtn"></button>
      </div>
    </div>
  </div>

  <div class="toast" id="toast"></div>

<script>
(() => {
  const CONFIG = ${safeJsonForScript({ pageToken, lang: language(lang) })};
  const I18N = {
    zh: {
      title: "Agent 插件",
      sub: "Agent Plugins 1.0.0 统一管理 · 跨宿主版本漂移检测 · 校验后原子升级（Skill 与 MCP 同版本进退）",
      interval: "巡检间隔",
      builtin: "显示内置插件",
      checkAll: "检查更新",
      checking: "检查中…",
      checkTimeout: "等待检查结果超时，服务可能仍在运行。请重新加载查看进度。",
      retry: "重新加载",
      expired: "此页面已过期。请重新加载后再试。",
      add: "+ 添加插件源",
      available: "已就绪",
      missing: "未安装 CLI",
      drift: "版本漂移",
      updateAvail: "有新版本",
      upToDate: "已同步",
      unmanaged: "未纳管",
      builtinTag: "内置",
      policyAuto: "自动更新",
      policyNotify: "仅提醒",
      policyPinned: "锁定版本",
      syncAll: "同步更新",
      install: "安装",
      reinstall: "更新",
      uninstall: "卸载",
      enable: "启用",
      disable: "禁用",
      track: "一键纳管",
      untrack: "取消纳管",
      notInstalled: "未安装",
      disabled: "已禁用",
      latest: "上游最新",
      logs: "活动日志",
      noLogs: "暂无记录",
      empty: "尚未检测到第三方 Agent 插件。点击右上角「+ 添加插件源」登记 GitHub / Marketplace 或本地目录。",
      modalTitle: "添加 Agent Plugin 源",
      srcLabel: "GitHub URL（含分支/子目录）、owner/repo 或本地目录路径",
      inspect: "识别校验",
      hostsLabel: "目标宿主",
      policyLabel: "更新策略",
      installNow: "登记后立即安装到所选宿主",
      cancel: "取消",
      save: "添加并保存",
      confirmUntrack: (n) => "确定取消纳管 " + n + " ？（不会删除宿主中已装文件）",
      confirmUninstall: (n, h) => "确定从 " + h + " 卸载 " + n + " ？",
      upgradedHint: "已完成更新，新会话或重连 MCP 后生效。",
    },
    en: {
      title: "Agent Plugins",
      sub: "Unified Agent Plugins 1.0.0 manager · Cross-host drift detection · Validated atomic upgrades (skills + MCP stay in sync)",
      interval: "Auto-check",
      builtin: "Show built-in",
      checkAll: "Check updates",
      checking: "Checking…",
      checkTimeout: "The check timed out and may still be running. Reload to see its progress.",
      retry: "Reload",
      expired: "This page has expired. Reload it and try again.",
      add: "+ Add plugin source",
      available: "Ready",
      missing: "CLI not found",
      drift: "Version drift",
      updateAvail: "Update available",
      upToDate: "In sync",
      unmanaged: "Unmanaged",
      builtinTag: "Built-in",
      policyAuto: "Auto-update",
      policyNotify: "Notify only",
      policyPinned: "Pinned",
      syncAll: "Sync & upgrade",
      install: "Install",
      reinstall: "Upgrade",
      uninstall: "Uninstall",
      enable: "Enable",
      disable: "Disable",
      track: "Track source",
      untrack: "Untrack",
      notInstalled: "Not installed",
      disabled: "Disabled",
      latest: "Upstream",
      logs: "Activity log",
      noLogs: "No activity yet.",
      empty: "No third-party Agent Plugins found. Click '+ Add plugin source' to register a GitHub, marketplace, or local plugin.",
      modalTitle: "Add Agent Plugin source",
      srcLabel: "GitHub URL (repo or /tree/branch/path), owner/repo, or local directory",
      inspect: "Inspect",
      hostsLabel: "Target hosts",
      policyLabel: "Update policy",
      installNow: "Install to selected hosts immediately",
      cancel: "Cancel",
      save: "Add plugin",
      confirmUntrack: (n) => "Stop tracking " + n + "? (Installed files on hosts are kept.)",
      confirmUninstall: (n, h) => "Uninstall " + n + " from " + h + "?",
      upgradedHint: "Updated. Start a new session or reconnect MCP to activate.",
    },
  };
  const T = I18N[CONFIG.lang] || I18N.en;

  let currentState = null;
  let pendingWrites = 0;
  let activeRead = null;
  let checkTimer = null;
  let frameVisible = true;
  let expired = false;
  // Storage is unavailable in opaque frames. Carry a non-secret, one-shot
  // guard across navigation until an authenticated request succeeds.
  const pageUrl = new URL(location.href);
  let canRecover = !pageUrl.searchParams.has("_mp_retry");

  const $ = (id) => document.getElementById(id);
  $("pageTitle").textContent = T.title;
  $("pageSub").textContent = T.sub;
  $("intervalLabel").textContent = T.interval;
  $("builtinLabel").textContent = T.builtin;
  $("checkAllBtn").textContent = T.checkAll;
  $("retryLoadBtn").textContent = T.retry;
  $("retryLoadBtn").addEventListener("click", () => location.reload());
  $("addBtn").textContent = T.add;
  $("logTitle").textContent = T.logs;
  $("modalTitle").textContent = T.modalTitle;
  $("srcLabel").textContent = T.srcLabel;
  $("inspectBtn").textContent = T.inspect;
  $("hostsLabel").textContent = T.hostsLabel;
  $("policyLabel").textContent = T.policyLabel;
  $("installNowLabel").textContent = T.installNow;
  $("cancelModalBtn").textContent = T.cancel;
  $("savePluginBtn").textContent = T.save;

  $("policySelect").innerHTML = [
    ["auto", T.policyAuto],
    ["notify", T.policyNotify],
    ["pinned", T.policyPinned],
  ].map(([v, l]) => '<option value="' + v + '">' + l + '</option>').join("");

  let toastTimer = null;
  function showToast(msg, kind = "ok") {
    const el = $("toast");
    el.textContent = msg;
    el.className = "toast show " + (kind === "err" ? "err" : "ok");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.className = "toast"; }, 4200);
  }

  function canRefresh() {
    return !pendingWrites && !$("addModal").classList.contains("open");
  }

  function recoverIfExpired() {
    if (!expired || !canRecover || !canRefresh()) return;
    canRecover = false;
    // Replacing an identical URL with a fragment is a same-document navigation.
    if (pageUrl.searchParams.has("_mp_retry")) return location.reload();
    pageUrl.searchParams.set("_mp_retry", "1");
    location.replace(pageUrl.href);
  }

  async function api(path, { method = "GET", body, signal } = {}) {
    if (expired) throw new Error(T.expired);
    let rel = String(path || "");
    while (rel.startsWith("/")) rel = rel.slice(1);
    const targetUrl = new URL(rel, location.href).href;
    const headers = { "X-Plugin-Token": CONFIG.pageToken };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    const writing = method !== "GET";
    if (writing) {
      pendingWrites++;
      activeRead = null; // An older host scan must not overwrite the edit.
    }
    try {
      const res = await fetch(targetUrl, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: writing ? signal : AbortSignal.timeout(30000),
      });
      if (res.status === 401) {
        expired = true;
        showLoadError(T.expired);
        throw new Error(T.expired);
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || ("HTTP " + res.status));
      if (!expired) canRecover = true;
      return data;
    } finally {
      if (writing) pendingWrites--;
      recoverIfExpired();
    }
  }

  function esc(s) {
    return String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  }

  function showLoadError(message) {
    $("loadMessage").textContent = message;
    $("loadError").hidden = false;
  }

  function setChecking(checking) {
    $("checkAllBtn").disabled = Boolean(checking);
    $("checkAllBtn").textContent = checking ? T.checking : T.checkAll;
  }

  async function refresh(initialState) {
    const read = initialState ? null : api("api/state");
    activeRead = read;
    try {
      const next = initialState ?? await read;
      if (activeRead !== read || expired) return;
      render(next);
      currentState = next;
      $("loadError").hidden = true;
    } catch (err) {
      if (activeRead !== read) return;
      showLoadError(err.message);
      setChecking(currentState?.checkingAll);
    } finally {
      if (activeRead === read) activeRead = null;
    }
  }

  function render({ hosts, plugins, settings, logs, checkingAll }) {
    $("intervalSelect").value = String(settings.checkIntervalHours ?? 6);
    $("showBuiltin").checked = Boolean(settings.showBuiltin);
    setChecking(checkingAll);
    // A snapshot taken mid-check needs a read to release the button later.
    clearTimeout(checkTimer);
    if (checkingAll) checkTimer = setTimeout(onReturn, 5000);

    // Host summary strip
    const driftCount = plugins.filter((p) => p.drift).length;
    const stripHtml = hosts.map((h) => {
      const dot = h.available ? (h.error ? "warn" : "ok") : "";
      const txt = h.available ? (T.available + " · " + h.installedCount) : T.missing;
      return '<div class="chip"><span class="dot ' + dot + '"></span><b>' + esc(h.label) + '</b><span style="color:var(--muted)">' + esc(txt) + '</span></div>';
    }).join("") + (driftCount > 0
      ? '<div class="chip" style="border-color:rgba(226,85,85,.5)"><span class="dot danger"></span><b>' + esc(T.drift) + ': ' + driftCount + '</b></div>'
      : "");
    $("hostStrip").innerHTML = stripHtml;

    // Plugins list
    if (!plugins.length) {
      $("pluginList").innerHTML = '<div class="empty">' + esc(T.empty) + '</div>';
    } else {
      $("pluginList").innerHTML = plugins.map((p) => renderPluginCard(p, hosts)).join("");
      bindCardEvents();
    }

    // Logs
    if (!logs.length) {
      $("logList").innerHTML = '<div class="log-row"><span style="color:var(--muted)">' + esc(T.noLogs) + '</span></div>';
    } else {
      $("logList").innerHTML = logs.slice(0, 40).map((l) => {
        const cls = l.level === "error" ? "log-err" : l.level === "success" ? "log-ok" : "";
        const tag = [l.plugin, l.host, l.action].filter(Boolean).join(" / ");
        const t = String(l.time || "").replace("T", " ").slice(0, 19);
        return '<div class="log-row"><span class="log-time">' + esc(t) + '</span><span class="' + cls + '"><b>' + esc(tag) + '</b> ' + esc(l.message) + '</span></div>';
      }).join("");
    }
  }

  function renderPluginCard(p, hosts) {
    const badges = [];
    if (p.latestSpec) badges.push('<span class="badge">' + esc(p.latestSpec) + '</span>');
    if (p.builtin) badges.push('<span class="badge">' + esc(T.builtinTag) + '</span>');
    if (!p.tracked && !p.builtin) badges.push('<span class="badge">' + esc(T.unmanaged) + '</span>');
    if (p.drift) badges.push('<span class="badge danger">' + esc(T.drift) + ' (' + esc(p.uniqueVersions.join(" vs ")) + ')</span>');
    else if (p.updateAvailable) badges.push('<span class="badge warn">' + esc(T.updateAvail) + ' · ' + esc(p.latestVersion) + '</span>');
    else if (p.tracked && p.latestVersion) badges.push('<span class="badge ok">' + esc(T.upToDate) + ' · ' + esc(p.latestVersion) + '</span>');

    const cls = p.drift ? "card drift" : p.updateAvailable ? "card outdated" : "card";

    const controls = p.tracked
      ? '<div class="row">'
          + '<select class="sm policy-sel" data-name="' + esc(p.name) + '">'
          + '<option value="auto"' + (p.policy === "auto" ? " selected" : "") + '>' + esc(T.policyAuto) + '</option>'
          + '<option value="notify"' + (p.policy === "notify" ? " selected" : "") + '>' + esc(T.policyNotify) + '</option>'
          + '<option value="pinned"' + (p.policy === "pinned" ? " selected" : "") + '>' + esc(T.policyPinned) + '</option>'
          + '</select>'
          + '<button class="sm primary sync-btn" data-name="' + esc(p.name) + '"' + (p.busy ? " disabled" : "") + '>' + esc(T.syncAll) + '</button>'
          + '<button class="sm danger untrack-btn" data-name="' + esc(p.name) + '"' + (p.busy ? " disabled" : "") + '>' + esc(T.untrack) + '</button>'
          + '</div>'
      : (!p.builtin
          ? '<button class="sm track-btn" data-name="' + esc(p.name) + '" data-src="' + esc(p.suggestedSource || "") + '">' + esc(T.track) + '</button>'
          : '');

    const hostBoxes = hosts.filter((h) => h.available).map((h) => {
      const entry = p.hosts[h.id];
      const installed = Boolean(entry?.installed);
      const outdated = installed && p.latestVersion && p.outdatedHosts.includes(h.id);
      const statusText = !installed
        ? T.notInstalled
        : "v" + (entry.version || "?")
          + (entry.enabled ? "" : " · " + T.disabled)
          + " · " + entry.skillsCount + " skills · " + entry.mcpCount + " MCP";

      const btns = [];
      if (p.tracked && (!installed || outdated || p.drift)) {
        btns.push('<button class="sm host-sync-btn" data-name="' + esc(p.name) + '" data-host="' + esc(h.id) + '">' + esc(installed ? T.reinstall : T.install) + '</button>');
      }
      if (installed && h.id === "antigravity" && !p.builtin) {
        btns.push('<button class="sm host-toggle-btn" data-name="' + esc(p.name) + '" data-host="' + esc(h.id) + '" data-enabled="' + (!entry.enabled) + '">' + esc(entry.enabled ? T.disable : T.enable) + '</button>');
      }
      if (installed && !p.builtin) {
        btns.push('<button class="sm danger host-rm-btn" data-name="' + esc(p.name) + '" data-host="' + esc(h.id) + '">' + esc(T.uninstall) + '</button>');
      }

      return '<div class="host-box">'
        + '<div class="host-info"><b>' + esc(h.label) + '</b><span style="' + (outdated ? "color:var(--warn)" : "") + '">' + esc(statusText) + '</span></div>'
        + '<div class="row">' + btns.join("") + '</div>'
        + '</div>';
    }).join("");

    const metaParts = [];
    if (p.source) metaParts.push(p.source);
    else if (p.suggestedSource) metaParts.push(p.suggestedSource);
    if (p.latestVersion) metaParts.push(T.latest + ": v" + p.latestVersion);

    return '<div class="' + cls + '">'
      + '<div class="card-top">'
      + '<div><div class="plugin-name">' + esc(p.name) + badges.join("") + '</div>'
      + (p.description ? '<div class="meta">' + esc(p.description) + '</div>' : '')
      + (metaParts.length ? '<div class="meta">' + esc(metaParts.join(" · ")) + '</div>' : '')
      + '</div>'
      + controls
      + '</div>'
      + (p.lastError ? '<div class="err-inline">' + esc(p.lastError) + '</div>' : '')
      + '<div class="host-grid">' + hostBoxes + '</div>'
      + '</div>';
  }

  function bindCardEvents() {
    document.querySelectorAll(".policy-sel").forEach((el) => {
      el.addEventListener("change", async () => {
        try {
          await api("/api/plugins/" + encodeURIComponent(el.dataset.name), {
            method: "PATCH",
            body: { policy: el.value },
          });
          showToast(el.dataset.name + " -> " + el.value);
          await refresh();
        } catch (err) {
          showToast(err.message, "err");
        }
      });
    });

    document.querySelectorAll(".sync-btn").forEach((el) => {
      el.addEventListener("click", async () => {
        el.disabled = true;
        try {
          const r = await api("/api/plugins/" + encodeURIComponent(el.dataset.name) + "/upgrade", {
            method: "POST",
            body: {},
          });
          showToast(r.ok ? T.upgradedHint : "Completed with errors", r.ok ? "ok" : "err");
          await refresh();
        } catch (err) {
          showToast(err.message, "err");
          await refresh();
        }
      });
    });

    document.querySelectorAll(".host-sync-btn").forEach((el) => {
      el.addEventListener("click", async () => {
        el.disabled = true;
        try {
          const r = await api("/api/plugins/" + encodeURIComponent(el.dataset.name) + "/upgrade", {
            method: "POST",
            body: { hosts: [el.dataset.host] },
          });
          showToast(r.ok ? T.upgradedHint : "Failed", r.ok ? "ok" : "err");
          await refresh();
        } catch (err) {
          showToast(err.message, "err");
          await refresh();
        }
      });
    });

    document.querySelectorAll(".host-toggle-btn").forEach((el) => {
      el.addEventListener("click", async () => {
        el.disabled = true;
        try {
          await api("/api/plugins/" + encodeURIComponent(el.dataset.name) + "/toggle", {
            method: "POST",
            body: { host: el.dataset.host, enabled: el.dataset.enabled === "true" },
          });
          await refresh();
        } catch (err) {
          showToast(err.message, "err");
        }
      });
    });

    document.querySelectorAll(".host-rm-btn").forEach((el) => {
      el.addEventListener("click", async () => {
        if (!confirm(T.confirmUninstall(el.dataset.name, el.dataset.host))) return;
        el.disabled = true;
        try {
          await api("/api/plugins/" + encodeURIComponent(el.dataset.name) + "/uninstall", {
            method: "POST",
            body: { host: el.dataset.host },
          });
          showToast("Uninstalled " + el.dataset.name);
          await refresh();
        } catch (err) {
          showToast(err.message, "err");
        }
      });
    });

    document.querySelectorAll(".untrack-btn").forEach((el) => {
      el.addEventListener("click", async () => {
        if (!confirm(T.confirmUntrack(el.dataset.name))) return;
        try {
          await api("/api/plugins/" + encodeURIComponent(el.dataset.name), { method: "DELETE" });
          await refresh();
        } catch (err) {
          showToast(err.message, "err");
        }
      });
    });

    document.querySelectorAll(".track-btn").forEach((el) => {
      el.addEventListener("click", () => {
        openAddModal(el.dataset.src || "", false);
      });
    });
  }

  function openAddModal(prefillSource = "", installNowDefault = true) {
    $("srcInput").value = prefillSource;
    $("previewBox").hidden = true;
    $("previewBox").textContent = "";
    $("installNowCheck").checked = installNowDefault;
    $("policySelect").value = currentState?.settings?.defaultPolicy || "auto";

    const hosts = currentState?.hosts || [];
    $("hostCheckboxes").innerHTML = hosts.map((h) =>
      '<label class="row" style="font-size:12px;cursor:pointer">'
      + '<input type="checkbox" class="host-chk" value="' + esc(h.id) + '"' + (h.available ? " checked" : " disabled") + '>'
      + esc(h.label) + (h.available ? "" : " (" + esc(T.missing) + ")")
      + '</label>'
    ).join("");
    $("addModal").classList.add("open");
    $("srcInput").focus();
  }

  function closeModal() {
    $("addModal").classList.remove("open");
    recoverIfExpired();
  }

  $("addBtn").addEventListener("click", () => openAddModal("", true));
  $("closeModalBtn").addEventListener("click", closeModal);
  $("cancelModalBtn").addEventListener("click", closeModal);

  $("inspectBtn").addEventListener("click", async () => {
    const src = $("srcInput").value.trim();
    if (!src) return;
    $("inspectBtn").disabled = true;
    try {
      const info = await api("/api/plugins/inspect", { method: "POST", body: { source: src } });
      $("previewBox").hidden = false;
      $("previewBox").innerHTML = "<b>" + esc(info.name) + "</b> v" + esc(info.version || "?")
        + " · " + esc(info.spec || "agent-plugins")
        + (info.marketplace ? " · marketplace: " + esc(info.marketplace.name) : "")
        + (info.description ? "<div style='color:var(--muted);margin-top:4px'>" + esc(info.description) + "</div>" : "");
    } catch (err) {
      $("previewBox").hidden = false;
      $("previewBox").innerHTML = "<span style='color:var(--danger)'>" + esc(err.message) + "</span>";
    } finally {
      $("inspectBtn").disabled = false;
    }
  });

  $("savePluginBtn").addEventListener("click", async () => {
    const source = $("srcInput").value.trim();
    if (!source) return;
    const hosts = [...document.querySelectorAll(".host-chk:checked")].map((c) => c.value);
    const policy = $("policySelect").value;
    const installNow = $("installNowCheck").checked;
    $("savePluginBtn").disabled = true;
    try {
      await api("/api/plugins", {
        method: "POST",
        body: { source, hosts, policy, installNow },
      });
      closeModal();
      showToast(installNow ? T.upgradedHint : "Tracked " + source);
      await refresh();
    } catch (err) {
      showToast(err.message, "err");
    } finally {
      $("savePluginBtn").disabled = false;
    }
  });

  $("checkAllBtn").addEventListener("click", async () => {
    setChecking(true);
    try {
      await api("/api/check", {
        method: "POST", body: { applyAuto: true }, signal: AbortSignal.timeout(120000),
      });
      showToast("Check complete");
    } catch (err) {
      setChecking(false);
      if (err.name === "TimeoutError") {
        showLoadError(T.checkTimeout);
        return;
      }
      showToast(err.message, "err");
      if (expired) return;
    }
    await refresh();
  });

  $("intervalSelect").addEventListener("change", async () => {
    try {
      await api("/api/settings", {
        method: "PATCH",
        body: { checkIntervalHours: Number($("intervalSelect").value) },
      });
      showToast("Saved");
    } catch (err) {
      showToast(err.message, "err");
    }
  });

  $("showBuiltin").addEventListener("change", async () => {
    try {
      await api("/api/settings", {
        method: "PATCH",
        body: { showBuiltin: $("showBuiltin").checked },
      });
      await refresh();
    } catch (err) {
      showToast(err.message, "err");
    }
  });

  // Magpie keeps hidden frames alive. Its parent still sends visibility
  // messages after the bridge navigates here. A return only reads state.
  function onReturn() {
    if (frameVisible && !document.hidden && !activeRead && !expired && canRefresh()) refresh();
  }
  window.addEventListener("focus", onReturn);
  document.addEventListener("visibilitychange", onReturn);
  window.addEventListener("message", ({ source, data }) => {
    if (source !== window.parent || source === window || data?.magpie !== 1) return;
    if (data.event !== "visibility" || typeof data.data?.visible !== "boolean") return;
    frameVisible = data.data.visible;
    if (frameVisible) onReturn();
  });

  // An opaque Magpie frame can navigate to this document even when its
  // separate loopback fetch is blocked. Don't gate first paint on that fetch.
  refresh(${safeJsonForScript(initialState ? pageState(initialState) : null)});
})();
</script>
</body>
</html>`;
}
