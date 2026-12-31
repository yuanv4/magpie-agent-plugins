// Inlined by ui.mjs, including inside Magpie's opaque sandbox iframe.
function mountSidebar(CONFIG, initialState) {
  const I18N = {
    zh: {
      title: "Agent 插件",
      tabLibrary: "已纳管",
      tabFound: "宿主中发现",
      tabSettings: "设置与日志",
      intro: "在多宿主间统一管理 Agent Plugins 1.0.0：添加来源一次，按宿主开关分发，自动检查并安全升级。",
      findPlaceholder: "owner/repo、GitHub 地址或本地目录",
      findBtn: "查找插件",
      finding: "查找中…",
      probeFor: "分发到",
      installNow: "立即安装",
      installBtn: "安装 1 个插件",
      trackSaveBtn: "纳管插件",
      alreadyTracked: "已在库中",
      cancel: "取消",
      close: "关闭",
      inLibrary: "已纳管",
      searchPlaceholder: "筛选插件…",
      checkUpdates: "检查更新",
      checking: "检查中…",
      updateN: (n) => "更新 " + n + " 项",
      updateAll: "全部更新",
      updating: "更新中…",
      allUpToDate: "所有插件均已是最新版本",
      updatesFound: (n) => n + " 个插件有更新",
      checkUnknown: (n) => n + " 个无法检查",
      checkTimeout: "等待检查结果超时，服务可能仍在运行。请重新加载查看进度。",
      retry: "重新加载",
      expired: "此页面已过期。请重新加载后再试。",
      available: "已就绪",
      missing: "未安装 CLI",
      scanFailed: "读取失败",
      updateAvail: (v) => v ? "有更新 v" + v : "有更新",
      drift: "版本不一致",
      upToDate: "已同步",
      notChecked: "检查失败",
      pinnedTag: "已锁定",
      unmanaged: "未纳管",
      builtinTag: "内置",
      busy: "处理中…",
      skills: (n) => n + " 项技能",
      mcp: (n) => n + " 个 MCP",
      policyLabel: "更新策略",
      policyAuto: "自动更新",
      policyNotify: "仅提醒",
      policyPinned: "锁定版本",
      updateOne: "立即更新",
      install: "安装",
      upgrade: "升级",
      uninstall: "卸载",
      track: "纳管",
      untrack: "取消纳管",
      notInstalled: "未安装",
      disabled: "已禁用",
      enabled: "已启用",
      latest: "上游",
      emptyTitle: "尚未纳管任何 Agent 插件",
      emptySub: "在上方输入 GitHub 仓库或本地目录，即可查找并分发到各宿主。",
      emptyFoundTitle: "宿主中暂无未纳管的第三方插件",
      emptyFoundSub: "所有检测到的第三方插件均已纳管，或尚未安装。",
      newFoundTitle: (n) => "宿主中发现 " + n + " 个未纳管的插件",
      viewFound: "查看并纳管",
      foundNote: "未在库中 — 纳管后可在多宿主间统一同步与自动更新",
      inlineFoundLabel: "宿主中发现",
      inlineFoundNote: "已在本地宿主安装，点击纳管即可绑定上游源并开启跨宿主同步",
      showBuiltin: "显示内置插件",
      builtinHead: "内置插件",
      builtinNote: "宿主自带插件（只读，由宿主自行维护）",
      settingsHead: "更新与同步",
      autoUpdateName: "自动更新",
      autoUpdateSub: "定时检查发现上游新版本时，自动升级策略为「自动更新」的插件。",
      intervalName: "检查间隔",
      intervalSub: "后台自动检查插件上游版本的频率。",
      off: "关闭",
      defaultPolicyName: "默认更新策略",
      defaultPolicySub: "新纳管插件默认使用的更新策略。",
      settingsBuiltinName: "显示内置插件",
      settingsBuiltinSub: "在「宿主中发现」中展示宿主自带的内置插件。",
      hostsHead: "已检测宿主",
      logs: "活动日志",
      noLogs: "暂无记录",
      lastCheck: (t) => "上次检查 " + t,
      info: "信息",
      success: "成功",
      error: "错误",
      warn: "警告",
      needSource: "请填写插件源（GitHub 地址、owner/repo 或本地目录）。",
      needHost: "请至少选择一个可用宿主。",
      saved: "已保存",
      removed: "已卸载插件",
      untracked: "已取消纳管",
      partial: "部分宿主操作失败，请查看活动日志。",
      upgradedHint: "已完成。新建会话或重新连接 MCP 后生效。",
      confirmUntrack: (name) => "确定取消纳管 " + name + "？已安装在宿主中的插件文件会保留。",
      confirmUninstall: (name, host) => "确定从 " + host + " 卸载 " + name + "？",
      detailHosts: "宿主状态",
      detailSkills: "包含技能",
      detailMcp: "MCP 服务",
      detailLoading: "正在读取技能与 MCP 清单…",
      allLabel: "全部",
      allTipAdd: (n) => "安装或同步到全部 " + n + " 个可用宿主",
      allTipRemove: (n) => "全部 " + n + " 个可用宿主均已安装 — 点击从全部宿主卸载",
      confirmUninstallAll: (name, n) => "确定从全部 " + n + " 个宿主卸载 " + name + "？插件会保留在库中。",
      hostTipInstall: (h) => "分发给 " + h + " — 点击安装",
      hostTipUpgrade: (h, v, lv) => h + " · v" + v + (lv ? " → v" + lv : "") + " — 点击升级",
      hostTipActive: (h, v, s, m) => h + " · v" + v + " (" + s + ", " + m + ") — 点击卸载",
      hostTipDisabled: (h, v) => h + " · v" + v + " (已禁用) — 点击卸载",
      hostTipFound: (h, v, s, m) => h + " · v" + v + " (" + s + ", " + m + ")",
      hostTipMissing: (h) => h + " CLI 未安装",
    },
    en: {
      title: "Agent Plugins",
      tabLibrary: "In the library",
      tabFound: "In your agents",
      tabSettings: "Settings & log",
      intro: "Manage Agent Plugins 1.0.0 in one place: add a source once, toggle per host, and keep versions in sync.",
      findPlaceholder: "owner/repo, a git URL, or a local folder",
      findBtn: "Find plugin",
      finding: "Looking…",
      probeFor: "for",
      installNow: "Install now",
      installBtn: "Install 1 plugin",
      trackSaveBtn: "Track plugin",
      alreadyTracked: "in the library",
      cancel: "Cancel",
      close: "Close",
      inLibrary: "In the library",
      searchPlaceholder: "Filter plugins…",
      checkUpdates: "Check for updates",
      checking: "Checking…",
      updateN: (n) => "Update " + n,
      updateAll: "Update all",
      updating: "Updating…",
      allUpToDate: "Every plugin is up to date",
      updatesFound: (n) => n === 1 ? "1 plugin has an update" : n + " plugins have updates",
      checkUnknown: (n) => n + " couldn't be checked",
      checkTimeout: "The check timed out and may still be running. Reload to see its progress.",
      retry: "Reload",
      expired: "This page has expired. Reload it and try again.",
      available: "Ready",
      missing: "CLI not found",
      scanFailed: "Scan failed",
      updateAvail: (v) => v ? "Update v" + v : "Update available",
      drift: "Version drift",
      upToDate: "In sync",
      notChecked: "Check failed",
      pinnedTag: "Pinned",
      unmanaged: "Unmanaged",
      builtinTag: "Built-in",
      busy: "Working…",
      skills: (n) => n + (n === 1 ? " skill" : " skills"),
      mcp: (n) => n + " MCP",
      policyLabel: "Update policy",
      policyAuto: "Auto-update",
      policyNotify: "Notify only",
      policyPinned: "Pinned",
      updateOne: "Update",
      install: "Install",
      upgrade: "Upgrade",
      uninstall: "Uninstall",
      track: "Bring in",
      untrack: "Remove from library",
      notInstalled: "Not installed",
      disabled: "Disabled",
      enabled: "Enabled",
      latest: "Upstream",
      emptyTitle: "No plugins in the library yet",
      emptySub: "Enter a GitHub repository or local folder above to inspect and install across hosts.",
      emptyFoundTitle: "No unmanaged plugins found in your agents",
      emptyFoundSub: "Every discovered third-party plugin is already in the library.",
      newFoundTitle: (n) => n === 1 ? "1 unmanaged plugin in your agents" : n + " unmanaged plugins in your agents",
      viewFound: "Review & bring in",
      foundNote: "not in the library — bring one in to sync and auto-update across hosts",
      inlineFoundLabel: "In your agents",
      inlineFoundNote: "installed locally — bring in to link its source and sync across hosts",
      showBuiltin: "Show built-in",
      builtinHead: "Built-in plugins",
      builtinNote: "Bundled by each host (read-only)",
      settingsHead: "Updates & sync",
      autoUpdateName: "Update by themselves",
      autoUpdateSub: "Automatically upgrade plugins with Auto-update policy when scheduled checks find a newer version.",
      intervalName: "Check interval",
      intervalSub: "How often background checks look for upstream updates.",
      off: "Off",
      defaultPolicyName: "Default policy",
      defaultPolicySub: "Update policy used when adding a new plugin source.",
      settingsBuiltinName: "Show built-in plugins",
      settingsBuiltinSub: "Include host-bundled plugins under In your agents.",
      hostsHead: "Detected hosts",
      logs: "Activity log",
      noLogs: "No activity yet.",
      lastCheck: (t) => "Last checked " + t,
      info: "Info",
      success: "Success",
      error: "Error",
      warn: "Warning",
      needSource: "Enter a plugin source (GitHub URL, owner/repo, or local folder).",
      needHost: "Select at least one available host.",
      saved: "Saved",
      removed: "Plugin uninstalled",
      untracked: "Removed from library",
      partial: "Some host actions failed. See the activity log.",
      upgradedHint: "Done. Start a new session or reconnect MCP to activate.",
      confirmUntrack: (name) => "Remove " + name + " from the library? Installed copies stay on your hosts.",
      confirmUninstall: (name, host) => "Uninstall " + name + " from " + host + "?",
      detailHosts: "Hosts",
      detailSkills: "Skills",
      detailMcp: "MCP servers",
      detailLoading: "Loading skills and MCP servers…",
      allLabel: "All",
      allTipAdd: (n) => "Give it to all " + n + " available hosts",
      allTipRemove: (n) => "Every available host has it — click to uninstall from all " + n,
      confirmUninstallAll: (name, n) => "Uninstall " + name + " from all " + n + " hosts? It stays tracked in the library.",
      hostTipInstall: (h) => "Give it to " + h,
      hostTipUpgrade: (h, v, lv) => h + " · v" + v + (lv ? " → v" + lv : "") + " — click to upgrade",
      hostTipActive: (h, v, s, m) => h + " · v" + v + " (" + s + ", " + m + ") — click to uninstall",
      hostTipDisabled: (h, v) => h + " · v" + v + " (disabled) — click to uninstall",
      hostTipFound: (h, v, s, m) => h + " · v" + v + " (" + s + ", " + m + ")",
      hostTipMissing: (h) => h + " CLI not installed",
    },
  };
  const T = I18N[CONFIG.lang] || I18N.en;

  const ICONS = {
    pkg: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 5.2 8 2.3l5.5 2.9v5.6L8 13.7l-5.5-2.9V5.2Z"/><path d="M2.5 5.2 8 8.1l5.5-2.9M8 8.1v5.6"/></svg>',
    up: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M13 8a5 5 0 1 1-1.4-3.5M13 2.8v2.7h-2.7"/></svg>',
    library: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 5.2 8 2.3l5.5 2.9v5.6L8 13.7l-5.5-2.9V5.2Z"/></svg>',
    found: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="3" width="11" height="10" rx="2"/><path d="M6 7.5h4M8 5.5v4"/></svg>',
    settings: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="8" r="2.2"/><path d="M8 2.2v1.6M8 12.2v1.6M2.2 8h1.6M12.2 8h1.6M3.9 3.9l1.1 1.1M11 11l1.1 1.1M12.1 3.9 11 5M5 11l-1.1 1.1"/></svg>',
    antigravity: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2.5 13 13H3L8 2.5Z"/><path d="M5.7 9.6h4.6"/></svg>',
    codex: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5.5 5 2.5 8l3 3M10.5 5l3 3-3 3M8.8 3.8 7.2 12.2"/></svg>',
    host: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="8" r="5.5"/></svg>',
  };

  let currentState = null;
  let activePart = "library";
  let searchQuery = "";
  let probeState = null;
  let inspection = null;
  let savingProbe = false;
  let updatingBatch = false;
  let activeDetailName = null;
  let detailCache = new Map();
  let pendingWrites = 0;
  let activeRead = null;
  let refreshPending = false;
  let checkTimer = null;
  let frameVisible = true;
  let expired = false;

  const pageUrl = new URL(location.href);
  let canRecover = !pageUrl.searchParams.has("_mp_retry");

  const $ = (id) => document.getElementById(id);

  $("pageTitle").textContent = T.title;
  $("pageIntro").textContent = T.intro;
  $("srcInput").placeholder = T.findPlaceholder;
  $("inspectBtn").textContent = T.findBtn;
  $("probeForLabel").textContent = T.probeFor;
  $("probeInstallLabel").textContent = T.installNow;
  $("cancelProbeBtn").textContent = T.cancel;
  $("savePluginBtn").textContent = T.installBtn;
  $("libraryHeadLabel").textContent = T.inLibrary;
  $("pluginSearch").placeholder = T.searchPlaceholder;
  $("checkAllBtn").textContent = T.checkUpdates;
  $("updateAllBtn").textContent = T.updateAll;
  $("inlineFoundLabel").textContent = T.inlineFoundLabel;
  $("inlineFoundNote").textContent = T.inlineFoundNote;
  $("foundNote").textContent = T.foundNote;
  $("builtinLabel").textContent = T.showBuiltin;
  $("builtinHeadLabel").textContent = T.builtinHead;
  $("builtinHeadNote").textContent = T.builtinNote;
  $("settingsHeadLabel").textContent = T.settingsHead;
  $("autoUpdateName").textContent = T.autoUpdateName;
  $("autoUpdateSub").textContent = T.autoUpdateSub;
  $("intervalName").textContent = T.intervalName;
  $("intervalSub").textContent = T.intervalSub;
  $("defaultPolicyName").textContent = T.defaultPolicyName;
  $("defaultPolicySub").textContent = T.defaultPolicySub;
  $("settingsBuiltinName").textContent = T.settingsBuiltinName;
  $("settingsBuiltinSub").textContent = T.settingsBuiltinSub;
  $("hostsHeadLabel").textContent = T.hostsHead;
  $("logTitle").textContent = T.logs;
  $("retryLoadBtn").textContent = T.retry;
  $("retryLoadBtn").addEventListener("click", () => location.reload());
  $("closeDetailBtn").ariaLabel = T.close;
  $("cancelConfirmBtn").textContent = T.cancel;

  function policyOptions(selected) {
    return [["auto", T.policyAuto], ["notify", T.policyNotify], ["pinned", T.policyPinned]]
      .map(([v, label]) => '<option value="' + v + '"' + (v === selected ? " selected" : "") + '>' + esc(label) + '</option>')
      .join("");
  }
  $("probePolicySelect").innerHTML = policyOptions("auto");

  function esc(s) {
    return String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  }

  function shortHostName(h) {
    if (h.id === "antigravity") return "Antigravity";
    if (h.id === "codex") return "Codex";
    return h.label || h.id;
  }

  function hostIcon(id) {
    const uri = CONFIG.hostIcons?.[id];
    if (uri) return '<span class="ic"><img src="' + uri + '" alt="" draggable="false"></span>';
    return '<span class="ic">' + (ICONS[id] || ICONS.host) + "</span>";
  }

  function formatTime(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? String(iso) : d.toLocaleString("sv-SE");
  }

  let toastTimer = null;
  function showToast(msg, kind = "ok") {
    const el = $("toast");
    el.textContent = msg;
    el.className = "show " + (kind === "err" ? "err" : "ok");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.className = ""; }, 4200);
  }

  function showLoadError(message) {
    $("loadMessage").textContent = message;
    $("loadError").hidden = false;
  }

  function hasDraft() {
    return Boolean(
      savingProbe
      || probeState
      || ($("srcInput").value || "").trim()
      || $("detailModal").open
      || $("confirmModal").open
    );
  }

  function canRefresh() {
    return !pendingWrites && !hasDraft();
  }

  function resumeSidebar() {
    if (!canRefresh()) return;
    if (!expired) {
      if (refreshPending) onReturn();
      return;
    }
    if (!canRecover) return;
    canRecover = false;
    if (pageUrl.searchParams.has("_mp_retry")) return location.reload();
    pageUrl.searchParams.set("_mp_retry", "1");
    location.replace(pageUrl.href);
  }

  async function api(path, { method = "GET", body, signal } = {}) {
    if (expired) throw new Error(T.expired);
    const targetUrl = new URL(path, location.href).href;
    const headers = { "X-Plugin-Token": CONFIG.pageToken };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    const writing = method !== "GET";
    if (writing) {
      pendingWrites++;
      activeRead = null;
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
      resumeSidebar();
    }
  }

  function setChecking(checking) {
    $("checkAllBtn").disabled = Boolean(checking);
    $("checkAllBtn").textContent = checking ? T.checking : T.checkUpdates;
  }

  function switchPart(part) {
    activePart = part;
    for (const [id, key] of [["tabBtnLibrary", "library"], ["tabBtnFound", "found"], ["tabBtnSettings", "settings"]]) {
      const btn = $(id);
      const on = key === part;
      btn.className = "opt" + (on ? " on" : "");
      btn.setAttribute("aria-selected", on ? "true" : "false");
    }
    $("tabLibrary").hidden = part !== "library";
    $("tabFound").hidden = part !== "found";
    $("tabSettings").hidden = part !== "settings";
  }

  $("partTabs").addEventListener("click", (event) => {
    const btn = event.target?.closest?.("button[data-part]");
    if (!btn) return;
    switchPart(btn.dataset.part);
  });

  async function refresh(initial) {
    if (expired || activeRead) return;
    if (!initial && !canRefresh()) {
      refreshPending = true;
      return;
    }
    refreshPending = false;
    const read = initial ? null : api("api/state");
    activeRead = read;
    try {
      const next = initial ?? await read;
      if (activeRead !== read || expired) return;
      if (currentState && !canRefresh()) {
        refreshPending = true;
        return;
      }
      currentState = next;
      detailCache.clear();
      render(next);
      $("loadError").hidden = true;
    } catch (err) {
      if (activeRead !== read) return;
      showLoadError(err.message);
      setChecking(false);
    } finally {
      if (activeRead === read) activeRead = null;
    }
  }

  function tag(text, cls = "", attrs = "") {
    const el = attrs ? "button" : "span";
    return "<" + el + ' class="lib-tag ' + cls + '"' + attrs + ">" + esc(text) + "</" + el + ">";
  }

  function isInSync(p) {
    return Boolean(
      p.tracked && p.latestVersion && !p.drift && !p.updateAvailable
      && (p.uniqueVersions || []).includes(p.latestVersion)
      && (p.targetHosts || []).every((id) => p.hosts[id]?.version === p.latestVersion)
    );
  }

  function summaryParts(p) {
    const entries = Object.values(p.hosts || {}).filter((e) => e?.installed);
    const first = entries[0];
    const bits = [];
    if (first?.skillsCount) bits.push(T.skills(first.skillsCount));
    if (first?.mcpCount) bits.push(T.mcp(first.mcpCount));
    const src = p.source || p.suggestedSource;
    if (src) bits.push(src.replace(/^https?:\/\/github\.com\//i, ""));
    return bits.join(" · ");
  }

  function primaryVersion(p) {
    const vers = p.uniqueVersions || [];
    if (vers.length === 1) return "v" + vers[0];
    if (vers.length > 1) return vers.map((v) => "v" + v).join(" / ");
    return p.latestVersion ? "v" + p.latestVersion : "";
  }

  function renderHostChips(p, hosts, interactive) {
    if (!interactive) {
      const installedHosts = hosts.filter((h) => p.hosts?.[h.id]?.installed);
      if (!installedHosts.length) return "";
      return '<div class="lib-have">' + installedHosts.map((h) => {
        const entry = p.hosts[h.id];
        const label = shortHostName(h);
        const outdated = (p.outdatedHosts || []).includes(h.id) || (p.drift && entry.version !== p.uniqueVersions?.[p.uniqueVersions.length - 1]);
        const tip = T.hostTipFound(label, entry.version || "?", T.skills(entry.skillsCount || 0), T.mcp(entry.mcpCount || 0));
        return '<span class="lib-have-item' + (outdated ? " warn" : "") + '" title="' + esc(tip) + '">'
          + hostIcon(h.id) + "</span>";
      }).join("") + "</div>";
    }

    const availableHosts = hosts.filter((h) => h.available);
    const allInstalled = availableHosts.length > 0 && availableHosts.every((h) => p.hosts?.[h.id]?.installed);
    const anyOutdated = availableHosts.some((h) => {
      const entry = p.hosts?.[h.id];
      return entry?.installed && ((p.outdatedHosts || []).includes(h.id) || (p.drift && !p.latestVersion));
    });
    const allOn = allInstalled && !anyOutdated;
    const allChipHtml = availableHosts.length >= 2 && p.tracked
      ? '<button type="button" class="lib-ag all host-all-btn' + (allOn ? " on" : "") + '"'
        + ' title="' + esc(allOn ? T.allTipRemove(availableHosts.length) : T.allTipAdd(availableHosts.length)) + '"'
        + ' aria-pressed="' + (allOn ? "true" : "false") + '"'
        + (p.busy ? " disabled" : "") + ">" + esc(T.allLabel) + "</button>"
      : "";

    const chips = hosts.map((h, i) => {
      const entry = p.hosts?.[h.id];
      const installed = Boolean(entry?.installed);
      const outdated = installed && ((p.outdatedHosts || []).includes(h.id) || (p.drift && !p.latestVersion));
      const disabledOnHost = installed && entry.enabled === false;
      const cls = [
        "lib-ag",
        installed ? "on" : "",
        outdated ? "warn" : "",
        disabledOnHost ? "via" : "",
        !h.available ? "blocked" : "",
        "host-chip-btn",
      ].filter(Boolean).join(" ");
      const label = shortHostName(h);
      const tip = !h.available
        ? T.hostTipMissing(label)
        : !installed
          ? T.hostTipInstall(label)
          : outdated
            ? T.hostTipUpgrade(label, entry.version || "?", p.latestVersion || "")
            : disabledOnHost
              ? T.hostTipDisabled(label, entry.version || "?")
              : T.hostTipActive(label, entry.version || "?", T.skills(entry.skillsCount || 0), T.mcp(entry.mcpCount || 0));
      const disabled = (!h.available || p.busy || (!p.tracked && !installed)) ? " disabled" : "";
      const k = hosts.length - 1 - i;
      return '<button type="button" class="' + cls + '" data-host="' + esc(h.id) + '" style="--k:' + k + '"'
        + ' title="' + esc(tip) + '" aria-label="' + esc(tip) + '"'
        + ' aria-pressed="' + (installed ? "true" : "false") + '"' + disabled + ">"
        + hostIcon(h.id) + "</button>";
    }).join("");

    return '<div class="lib-agents">' + allChipHtml + chips + "</div>";
  }

  // Magpie holdHand: fan overlapping agent chips apart on hover/focus, restack on row leave.
  function bindFanHands(container) {
    if (!container?.querySelectorAll) return;
    for (const box of container.querySelectorAll(".lib-row > .lib-agents")) {
      const row = box.parentElement;
      if (!row) continue;
      let inside = false;
      const update = () => {
        const focus = document.activeElement;
        const active = inside || (focus && focus.parentElement === box);
        box.classList.toggle("fanned", Boolean(active));
      };
      box.addEventListener("mouseenter", () => { inside = true; update(); });
      row.addEventListener("mouseleave", () => { inside = false; update(); });
      box.addEventListener("focusin", update);
      box.addEventListener("focusout", () => queueMicrotask(update));
    }
  }

  function renderPluginRow(p, hosts) {
    const tags = [];
    if (p.busy) tags.push(tag(T.busy, "lib-new"));
    else if (p.drift) tags.push(tag(T.drift, "warn"));
    else if (p.updateAvailable) {
      tags.push(tag(T.updateAvail(p.latestVersion), "lib-new link row-upd-tag", ' type="button"'));
    } else if (p.lastError) {
      tags.push(tag(T.notChecked, "lib-unchecked", ' title="' + esc(p.lastError) + '"'));
    } else if (isInSync(p)) {
      tags.push(tag(T.upToDate, "ok"));
    }
    if (p.policy === "pinned") tags.push(tag(T.pinnedTag));

    const ver = primaryVersion(p);
    const subParts = summaryParts(p);
    const desc = p.description || subParts;
    const sub2 = p.description && subParts ? subParts : "";

    return '<div class="row lib-row click lib-plugin" data-name="' + esc(p.name) + '">'
      + '<span class="lib-glyph" aria-hidden="true">' + ICONS.pkg + "</span>"
      + '<div class="who">'
      + '<div class="name mono"><span>' + esc(p.name) + "</span>"
      + (ver ? '<span class="ver">' + esc(ver) + "</span>" : "")
      + tags.join("") + "</div>"
      + (desc ? '<div class="sub">' + esc(desc) + "</div>" : "")
      + (sub2 ? '<div class="sub mono">' + esc(sub2) + "</div>" : "")
      + (p.lastError ? '<div class="sub err">' + esc(p.lastError) + "</div>" : "")
      + "</div>"
      + '<div class="lib-rowacts' + (p.busy ? " busy" : "") + '">'
      + '<button class="lib-icon row-upd-btn' + (p.busy ? " busy" : "") + '" title="' + esc(T.updateOne) + '"'
      + (p.busy ? " disabled" : "") + ">" + ICONS.up + "</button>"
      + "</div>"
      + renderHostChips(p, hosts, true)
      + "</div>";
  }

  function renderFoundRow(p, hosts) {
    const tags = [];
    if (p.builtin) tags.push(tag(T.builtinTag));
    else tags.push(tag(T.unmanaged));
    if (p.drift) tags.push(tag(T.drift, "warn"));

    const ver = primaryVersion(p);
    const parts = summaryParts(p);
    const desc = p.description || parts;
    const trackBtn = p.builtin ? "" : '<button class="action track-btn" data-src="' + esc(p.suggestedSource || "") + '">' + esc(T.track) + "</button>";

    return '<div class="row lib-row click lib-found" data-name="' + esc(p.name) + '">'
      + '<span class="lib-glyph" aria-hidden="true">' + ICONS.pkg + "</span>"
      + '<div class="who">'
      + '<div class="name mono"><span>' + esc(p.name) + "</span>"
      + (ver ? '<span class="ver">' + esc(ver) + "</span>" : "")
      + tags.join("") + "</div>"
      + (desc ? '<div class="sub">' + esc(desc) + "</div>" : "")
      + (p.description && parts ? '<div class="sub mono">' + esc(parts) + "</div>" : "")
      + "</div>"
      + renderHostChips(p, hosts, false)
      + trackBtn
      + "</div>";
  }

  function renderLog(log) {
    const level = log.level === "error" ? tag(T.error, "danger")
      : log.level === "success" ? tag(T.success, "ok")
      : log.level === "warn" || log.level === "warning" ? tag(T.warn, "warn")
      : tag(T.info, "lib-new");
    const who = [log.plugin, log.host, log.action].filter(Boolean).join(" / ");
    return '<tr><td><time datetime="' + esc(log.time) + '">' + esc(formatTime(log.time)) + "</time></td>"
      + "<td>" + level + "</td>"
      + "<td>" + (who ? "<b>" + esc(who) + "</b> " : "") + esc(log.message) + "</td></tr>";
  }

  function renderSegs(container, options, current, attr) {
    container.innerHTML = options.map(([val, label]) =>
      '<button class="opt' + (String(val) === String(current) ? " on" : "") + '" role="radio"'
      + ' aria-checked="' + (String(val) === String(current) ? "true" : "false") + '"'
      + ' data-' + attr + '="' + esc(val) + '">' + esc(label) + "</button>"
    ).join("");
  }

  function render(state) {
    const { hosts, plugins, settings, logs, lastCheckAt, checkingAll } = state;
    const tracked = plugins.filter((p) => p.tracked);
    const unmanaged = plugins.filter((p) => !p.tracked && !p.builtin);
    const builtins = plugins.filter((p) => !p.tracked && p.builtin);

    // Tab labels with counts (1:1 Magpie partsBar)
    $("tabBtnLibrary").innerHTML = ICONS.library + "<span>" + esc(T.tabLibrary) + "</span>"
      + (tracked.length ? '<span class="cnt">' + tracked.length + "</span>" : "");
    $("tabBtnFound").innerHTML = ICONS.found + "<span>" + esc(T.tabFound) + "</span>"
      + (unmanaged.length + builtins.length ? '<span class="cnt">' + (unmanaged.length + builtins.length) + "</span>" : "");
    $("tabBtnSettings").innerHTML = ICONS.settings + "<span>" + esc(T.tabSettings) + "</span>";

    // Top-right compact host pills with real brand icons
    $("headHosts").innerHTML = hosts.map((h) => {
      const dot = !h.available ? "" : h.error ? "warn" : "ok";
      const txt = !h.available ? T.missing : h.error ? T.scanFailed : String(h.installedCount);
      return '<span class="host-pill' + (!h.available ? " off" : "") + '">' + hostIcon(h.id)
        + "<b>" + esc(shortHostName(h)) + "</b>"
        + '<span class="dot ' + dot + '"></span><span>' + esc(txt) + "</span></span>";
    }).join("");

    // Checking / busy poll timer
    setChecking(checkingAll);
    clearTimeout(checkTimer);
    if (checkingAll || plugins.some((p) => p.busy)) checkTimer = setTimeout(onReturn, 5000);

    // New-found banner when tracked plugins already exist
    const banner = $("newFoundBanner");
    if (tracked.length > 0 && unmanaged.length > 0) {
      banner.hidden = false;
      banner.innerHTML = '<div class="list lib-newfound"><div class="row lib-row">'
        + '<span class="dot-accent" aria-hidden="true"></span>'
        + '<div class="who"><div class="name">' + esc(T.newFoundTitle(unmanaged.length)) + "</div>"
        + '<div class="sub mono">' + esc(unmanaged.map((p) => p.name).join(", ")) + "</div></div>"
        + '<button class="action" id="jumpFoundBtn">' + esc(T.viewFound) + "</button>"
        + "</div></div>";
      $("jumpFoundBtn").addEventListener("click", () => switchPart("found"));
    } else {
      banner.hidden = true;
      banner.innerHTML = "";
    }

    // Library section header (1:1 pluginsHead: pinned plugins are excluded from batch stale updates)
    const stale = tracked.filter((p) => p.policy !== "pinned" && (p.updateAvailable || p.drift));
    $("pluginSearch").hidden = tracked.length <= 5;
    const staleBtn = $("updateStaleBtn");
    if (stale.length > 0) {
      staleBtn.hidden = false;
      staleBtn.disabled = updatingBatch;
      staleBtn.textContent = updatingBatch ? T.updating : T.updateN(stale.length);
    } else {
      staleBtn.hidden = true;
    }
    const updAllBtn = $("updateAllBtn");
    if (stale.length === 0 && tracked.length > 1) {
      updAllBtn.hidden = false;
      updAllBtn.disabled = updatingBatch;
      updAllBtn.textContent = updatingBatch ? T.updating : T.updateAll;
    } else {
      updAllBtn.hidden = true;
    }
    $("libraryHead").hidden = tracked.length === 0;

    // Library tracked list
    const q = searchQuery.trim().toLowerCase();
    const visibleTracked = q
      ? tracked.filter((p) => (p.name + " " + p.description + " " + p.source).toLowerCase().includes(q))
      : tracked;
    $("pluginList").innerHTML = visibleTracked.length
      ? '<div class="list lib-list lib-plugins">' + visibleTracked.map((p) => renderPluginRow(p, hosts)).join("") + "</div>"
      : tracked.length === 0 && unmanaged.length === 0
        ? '<div class="lib-empty"><b>' + esc(T.emptyTitle) + "</b><p>" + esc(T.emptySub) + "</p></div>"
        : "";
    bindFanHands($("pluginList"));

    // When library has 0 tracked plugins, surface unmanaged plugins immediately inline so first open is never empty!
    const inlineWrap = $("inlineFoundWrap");
    if (tracked.length === 0 && unmanaged.length > 0) {
      inlineWrap.hidden = false;
      $("inlineFoundList").innerHTML = '<div class="list lib-list">' + unmanaged.map((p) => renderFoundRow(p, hosts)).join("") + "</div>";
    } else {
      inlineWrap.hidden = true;
      $("inlineFoundList").innerHTML = "";
    }

    // Found tab
    $("showBuiltin").checked = Boolean(settings.showBuiltin);
    $("foundList").innerHTML = unmanaged.length
      ? '<div class="list lib-list">' + unmanaged.map((p) => renderFoundRow(p, hosts)).join("") + "</div>"
      : '<div class="lib-empty"><b>' + esc(T.emptyFoundTitle) + "</b><p>" + esc(T.emptyFoundSub) + "</p></div>";

    const builtinSec = $("builtinSection");
    if (builtins.length > 0) {
      builtinSec.hidden = false;
      $("builtinList").innerHTML = '<div class="list lib-list">' + builtins.map((p) => renderFoundRow(p, hosts)).join("") + "</div>";
    } else {
      builtinSec.hidden = true;
      $("builtinList").innerHTML = "";
    }

    // Settings tab
    $("autoUpdateToggle").checked = settings.autoUpdate !== false;
    $("settingsBuiltinToggle").checked = Boolean(settings.showBuiltin);
    const intervalOpts = [["0", T.off], ["1", "1h"], ["6", "6h"], ["12", "12h"], ["24", "24h"]];
    const currentInterval = String(settings.checkIntervalHours ?? 6);
    if (!intervalOpts.some(([v]) => v === currentInterval)) intervalOpts.push([currentInterval, currentInterval + "h"]);
    renderSegs($("intervalSegs"), intervalOpts, currentInterval, "interval");
    renderSegs($("defaultPolicySegs"), [
      ["auto", T.policyAuto], ["notify", T.policyNotify], ["pinned", T.policyPinned],
    ], settings.defaultPolicy || "auto", "policy");

    $("hostsList").innerHTML = hosts.map((h) => {
      const status = !h.available ? T.missing : h.error ? T.scanFailed : T.available + " · " + h.installedCount;
      const cls = !h.available ? "lib-unchecked" : h.error ? "warn" : "ok";
      return '<div class="row lib-row">'
        + '<span class="lib-glyph" aria-hidden="true">' + hostIcon(h.id) + "</span>"
        + '<div class="who"><div class="name">' + esc(h.label) + '</div><div class="sub mono">' + esc(h.id) + "</div></div>"
        + tag(status, cls)
        + "</div>";
    }).join("");

    // Activity logs
    const recent = (logs || []).slice(0, 40);
    $("logMeta").textContent = lastCheckAt ? T.lastCheck(formatTime(lastCheckAt)) : "";
    $("logCount").textContent = recent.length ? String(recent.length) : "";
    $("logList").innerHTML = recent.length
      ? '<table aria-label="' + esc(T.logs) + '"><tbody>' + recent.map(renderLog).join("") + "</tbody></table>"
      : '<div class="log-empty">' + esc(T.noLogs) + "</div>";

    // Refresh open detail modal if still visible
    if ($("detailModal").open && activeDetailName) {
      const latest = plugins.find((p) => p.name === activeDetailName);
      if (latest) renderDetailModal(latest);
    }
  }

  // Confirmation modal (native confirm() is blocked in allow-scripts sandbox)
  const confirmModal = $("confirmModal");
  function confirmAction(title, message) {
    $("confirmTitle").textContent = title;
    $("confirmText").textContent = message;
    $("confirmBtn").textContent = title;
    confirmModal.returnValue = "";
    return new Promise((resolve) => {
      confirmModal.onclose = () => {
        resolve(confirmModal.returnValue === "confirm");
        resumeSidebar();
      };
      confirmModal.showModal();
      $("cancelConfirmBtn").focus();
    });
  }
  $("confirmBtn").addEventListener("click", () => confirmModal.close("confirm"));
  $("cancelConfirmBtn").addEventListener("click", () => confirmModal.close());

  // Inline Source Finder (1:1 Magpie pluginFind / pluginPicks)
  function clearProbe() {
    inspection?.abort();
    inspection = null;
    probeState = null;
    $("inspectBtn").disabled = false;
    $("inspectBtn").textContent = T.findBtn;
    $("finderError").hidden = true;
    $("finderError").textContent = "";
    $("probeBox").hidden = true;
    $("probePick").innerHTML = "";
    resumeSidebar();
  }

  function finderErr(msg) {
    $("finderError").textContent = msg;
    $("finderError").hidden = false;
  }

  function renderProbeHosts() {
    if (!probeState) return;
    const hosts = currentState?.hosts || [];
    $("probeHostChips").innerHTML = hosts.map((h) => {
      const on = probeState.hosts.has(h.id);
      const cls = "lib-ag probe-host-btn" + (on ? " on" : "") + (!h.available ? " blocked" : "");
      return '<button type="button" class="' + cls + '" data-host="' + esc(h.id) + '"'
        + ' aria-pressed="' + (on ? "true" : "false") + '"'
        + (!h.available ? " disabled" : "") + ">"
        + hostIcon(h.id) + "<span>" + esc(shortHostName(h)) + "</span></button>";
    }).join("");
  }

  function syncProbeSaveButton() {
    if (!probeState) return;
    const installNow = $("probeInstallNow").checked;
    $("savePluginBtn").textContent = installNow ? T.installBtn : T.trackSaveBtn;
  }

  async function inspectCurrentSource({ installDefault = true } = {}) {
    const source = $("srcInput").value.trim();
    if (!source) {
      $("srcInput").focus();
      return finderErr(T.needSource);
    }
    inspection?.abort();
    const controller = new AbortController();
    inspection = controller;
    $("finderError").hidden = true;
    $("inspectBtn").disabled = true;
    $("inspectBtn").textContent = T.finding;
    try {
      const info = await api("api/plugins/inspect", {
        method: "POST", body: { source }, signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      const available = (currentState?.hosts || []).filter((h) => h.available).map((h) => h.id);
      const already = (currentState?.plugins || []).some((p) => p.tracked && p.name === info.name);
      probeState = {
        source,
        info,
        hosts: new Set(available),
      };
      $("probePick").innerHTML = '<div class="lib-pick"><div class="who">'
        + '<div class="name"><span>' + esc(info.name) + "</span>"
        + (info.version ? '<span class="ver">v' + esc(info.version) + "</span>" : "")
        + tag(info.spec || "agent-plugins")
        + (already ? tag(T.alreadyTracked, "ok") : "")
        + "</div>"
        + (info.description ? '<div class="sub">' + esc(info.description) + "</div>" : "")
        + (info.marketplace?.name ? '<div class="sub mono">Marketplace · ' + esc(info.marketplace.name) + "</div>" : "")
        + "</div></div>";
      $("probePolicySelect").value = currentState?.settings?.defaultPolicy || "auto";
      $("probeInstallNow").disabled = available.length === 0;
      $("probeInstallNow").checked = installDefault && available.length > 0;
      renderProbeHosts();
      syncProbeSaveButton();
      $("probeBox").hidden = false;
    } catch (err) {
      if (!controller.signal.aborted) finderErr(err.message);
    } finally {
      if (inspection === controller) {
        inspection = null;
        $("inspectBtn").disabled = false;
        $("inspectBtn").textContent = T.findBtn;
      }
    }
  }

  $("srcInput").addEventListener("input", () => {
    if (probeState || !$("finderError").hidden) clearProbe();
  });
  $("srcInput").addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.isComposing) {
      event.preventDefault();
      inspectCurrentSource();
    } else if (event.key === "Escape") {
      $("srcInput").value = "";
      clearProbe();
    }
  });
  $("inspectBtn").addEventListener("click", () => inspectCurrentSource());
  $("cancelProbeBtn").addEventListener("click", () => {
    $("srcInput").value = "";
    clearProbe();
  });
  $("probeInstallNow").addEventListener("change", syncProbeSaveButton);
  $("probeHostChips").addEventListener("click", (event) => {
    const btn = event.target?.closest?.("button.probe-host-btn");
    if (!btn || btn.disabled || !probeState) return;
    const id = btn.dataset.host;
    if (probeState.hosts.has(id)) probeState.hosts.delete(id);
    else probeState.hosts.add(id);
    renderProbeHosts();
  });

  $("savePluginBtn").addEventListener("click", async () => {
    if (savingProbe || !probeState) return;
    const hosts = [...probeState.hosts];
    if (!hosts.length && !$("probeInstallNow").disabled) return finderErr(T.needHost);
    const policy = $("probePolicySelect").value;
    const installNow = $("probeInstallNow").checked;
    savingProbe = true;
    const label = $("savePluginBtn").textContent;
    $("savePluginBtn").disabled = true;
    $("cancelProbeBtn").disabled = true;
    $("savePluginBtn").textContent = T.busy;
    $("finderError").hidden = true;
    let result;
    try {
      result = await api("api/plugins", {
        method: "POST",
        body: { source: probeState.source, hosts, policy, installNow },
      });
    } catch (err) {
      finderErr(err.message);
      return;
    } finally {
      savingProbe = false;
      $("savePluginBtn").disabled = false;
      $("cancelProbeBtn").disabled = false;
      $("savePluginBtn").textContent = label;
    }
    $("srcInput").value = "";
    clearProbe();
    if (result.results?.ok === false) showToast(T.partial, "err");
    else showToast(installNow ? T.upgradedHint : T.saved);
    await refresh();
  });

  function startTrackFromSource(suggestedSource) {
    switchPart("library");
    $("srcInput").value = suggestedSource || "";
    clearProbe();
    $("srcInput").focus();
    if (suggestedSource) inspectCurrentSource({ installDefault: false });
  }

  // Detail modal (1:1 Magpie pluginDetail)
  const detailModal = $("detailModal");

  function closeDetailModal() {
    activeDetailName = null;
    detailModal.close();
    resumeSidebar();
  }
  $("closeDetailBtn").addEventListener("click", closeDetailModal);
  detailModal.addEventListener("cancel", (event) => {
    event.preventDefault();
    closeDetailModal();
  });

  function renderDetailModal(p, fullDetail) {
    const hosts = currentState?.hosts || [];
    $("detailTitle").textContent = p.name;
    const badges = [];
    const ver = primaryVersion(p);
    if (ver) badges.push(tag(ver));
    if (p.latestSpec) badges.push(tag(p.latestSpec));
    if (p.drift) badges.push(tag(T.drift, "warn"));
    else if (p.updateAvailable) badges.push(tag(T.updateAvail(p.latestVersion), "lib-new"));
    else if (isInSync(p)) badges.push(tag(T.upToDate, "ok"));
    else if (!p.tracked && !p.builtin) badges.push(tag(T.unmanaged));
    else if (p.builtin) badges.push(tag(T.builtinTag));
    $("detailBadges").innerHTML = badges.join("");

    const parts = [];
    if (p.description) parts.push('<p class="detail-desc">' + esc(p.description) + "</p>");
    const src = p.source || p.suggestedSource;
    if (src) parts.push('<div class="detail-src">' + esc(src) + (p.latestVersion ? " · " + esc(T.latest) + " v" + esc(p.latestVersion) : "") + "</div>");
    if (p.lastError) parts.push('<div class="lib-problems"><div class="lib-problems-head"><span class="lib-problems-dot"></span><b>' + esc(p.lastError) + "</b></div></div>");

    if (p.tracked) {
      parts.push('<div class="detail-row"><span class="detail-label">' + esc(T.policyLabel) + "</span>"
        + '<div class="segs" id="detailPolicySegs" role="radiogroup">'
        + [["auto", T.policyAuto], ["notify", T.policyNotify], ["pinned", T.policyPinned]].map(([val, lbl]) =>
          '<button type="button" class="opt' + (val === p.policy ? " on" : "") + '" data-detail-policy="' + val + '"'
          + (p.busy ? " disabled" : "") + ">" + esc(lbl) + "</button>"
        ).join("") + "</div></div>");
    }

    // Per-host breakdown list
    parts.push('<div class="detail-label">' + esc(T.detailHosts) + "</div>"
      + '<div class="list">' + hosts.map((h) => {
        const entry = p.hosts?.[h.id];
        const installed = Boolean(entry?.installed);
        const outdated = installed && ((p.outdatedHosts || []).includes(h.id) || (p.drift && !p.latestVersion));
        const sub = !h.available ? T.missing
          : !installed ? (h.error ? T.scanFailed : T.notInstalled)
          : "v" + (entry.version || "?") + " · " + T.skills(entry.skillsCount || 0) + " · " + T.mcp(entry.mcpCount || 0)
            + (entry.enabled === false ? " · " + T.disabled : "");
        const btns = [];
        if (h.available && !h.error && p.tracked && (!installed || outdated)) {
          btns.push('<button type="button" class="action detail-host-sync" data-host="' + esc(h.id) + '"' + (p.busy ? " disabled" : "") + ">"
            + esc(installed ? T.upgrade : T.install) + "</button>");
        }
        if (installed && !p.builtin) {
          if (h.id === "antigravity") {
            btns.push('<input type="checkbox" role="switch" class="lib-switch-in detail-host-toggle" data-host="' + esc(h.id) + '"'
              + (entry.enabled !== false ? " checked" : "") + (p.busy ? " disabled" : "")
              + ' aria-label="' + esc(entry.enabled !== false ? T.enabled : T.disabled) + '">');
          }
          btns.push('<button type="button" class="danger detail-host-rm" data-host="' + esc(h.id) + '"' + (p.busy ? " disabled" : "") + ">"
            + esc(T.uninstall) + "</button>");
        }
        return '<div class="row detail-host-row">'
          + '<span class="lib-glyph" aria-hidden="true">' + hostIcon(h.id) + "</span>"
          + '<div class="who"><div class="name">' + esc(h.label)
          + (outdated ? tag(T.upgrade, "warn") : "") + "</div>"
          + '<div class="sub mono">' + esc(sub) + "</div></div>"
          + (btns.length ? '<div class="buttons">' + btns.join("") + "</div>" : "")
          + "</div>";
      }).join("") + "</div>");

    // Skills & MCP servers collapsible lists (loaded on demand from authenticated endpoint)
    const detail = fullDetail || detailCache.get(p.name);
    if (detail) {
      const skillNames = [...new Set(Object.values(detail.hosts || {}).flatMap((e) => e?.skills || []))];
      const mcpNames = [...new Set(Object.values(detail.hosts || {}).flatMap((e) => e?.mcpServers || []))];
      if (skillNames.length) {
        parts.push('<details class="adv-fold"><summary>' + esc(T.detailSkills) + " (" + skillNames.length + ")</summary>"
          + '<div class="mono-list">' + esc(skillNames.join(", ")) + "</div></details>");
      }
      if (mcpNames.length) {
        parts.push('<details class="adv-fold"><summary>' + esc(T.detailMcp) + " (" + mcpNames.length + ")</summary>"
          + '<div class="mono-list">' + esc(mcpNames.join(", ")) + "</div></details>");
      }
    } else if (Object.values(p.hosts || {}).some((e) => e?.skillsCount || e?.mcpCount)) {
      parts.push('<div class="detail-label" id="detailPartsLoading">' + esc(T.detailLoading) + "</div>");
    }

    $("detailBody").innerHTML = parts.join("");

    // Footer actions
    const foot = [];
    if (p.tracked) {
      foot.push('<button type="button" class="danger" id="detailUntrackBtn"' + (p.busy ? " disabled" : "") + ">" + esc(T.untrack) + "</button>");
    }
    foot.push('<span class="grow"></span>');
    if (p.tracked) {
      foot.push('<button type="button" class="primary" id="detailSyncBtn"' + (p.busy ? " disabled" : "") + ">" + esc(T.updateOne) + "</button>");
    } else if (!p.builtin) {
      foot.push('<button type="button" class="primary" id="detailTrackBtn">' + esc(T.track) + "</button>");
    }
    foot.push('<button type="button" class="action" id="detailCloseBtn">' + esc(T.close) + "</button>");
    $("detailFooter").innerHTML = foot.join("");
  }

  async function openDetailModal(name) {
    const plugin = currentState?.plugins?.find((p) => p.name === name);
    if (!plugin) return;
    activeDetailName = name;
    renderDetailModal(plugin);
    detailModal.showModal();
    if (!detailCache.has(name) && Object.values(plugin.hosts || {}).some((e) => e?.skillsCount || e?.mcpCount)) {
      try {
        const res = await api("api/plugins/" + encodeURIComponent(name));
        if (res?.plugin) {
          detailCache.set(name, res.plugin);
          if (detailModal.open && activeDetailName === name) renderDetailModal(plugin, res.plugin);
        }
      } catch {
        const el = $("detailPartsLoading");
        if (el) el.remove();
      }
    }
  }

  $("detailBody").addEventListener("click", async (event) => {
    const plugin = currentState?.plugins?.find((p) => p.name === activeDetailName);
    if (!plugin) return;
    const pol = event.target?.closest?.("button[data-detail-policy]");
    if (pol && !pol.disabled) {
      const nextPolicy = pol.dataset.detailPolicy;
      if (nextPolicy === plugin.policy) return;
      try {
        await api("api/plugins/" + encodeURIComponent(plugin.name), { method: "PATCH", body: { policy: nextPolicy } });
        plugin.policy = nextPolicy;
        renderDetailModal(plugin);
        showToast(T.saved);
      } catch (err) {
        showToast(err.message, "err");
      }
      return;
    }
    const syncBtn = event.target?.closest?.("button.detail-host-sync");
    if (syncBtn && !syncBtn.disabled) {
      const host = syncBtn.dataset.host;
      const entry = plugin.hosts?.[host];
      await runPluginAction(syncBtn, () => api(
        "api/plugins/" + encodeURIComponent(plugin.name) + (entry?.installed ? "/upgrade" : "/install"),
        { method: "POST", body: { hosts: [host] } },
      ), T.upgradedHint);
      return;
    }
    const rmBtn = event.target?.closest?.("button.detail-host-rm");
    if (rmBtn && !rmBtn.disabled) {
      const host = rmBtn.dataset.host;
      const label = currentState.hosts.find((h) => h.id === host)?.label || host;
      if (!await confirmAction(T.uninstall, T.confirmUninstall(plugin.name, label))) return;
      await runPluginAction(rmBtn, () => api(
        "api/plugins/" + encodeURIComponent(plugin.name) + "/uninstall",
        { method: "POST", body: { host } },
      ), T.removed);
    }
  });

  $("detailBody").addEventListener("change", async (event) => {
    const toggle = event.target?.closest?.("input.detail-host-toggle");
    if (!toggle) return;
    const plugin = currentState?.plugins?.find((p) => p.name === activeDetailName);
    if (!plugin) return;
    const host = toggle.dataset.host;
    toggle.disabled = true;
    try {
      await api("api/plugins/" + encodeURIComponent(plugin.name) + "/toggle", {
        method: "POST", body: { host, enabled: toggle.checked },
      });
      showToast(T.saved);
      await forceRefreshAfterWrite();
    } catch (err) {
      toggle.checked = !toggle.checked;
      showToast(err.message, "err");
    } finally {
      toggle.disabled = false;
    }
  });

  $("detailFooter").addEventListener("click", async (event) => {
    const btn = event.target?.closest?.("button");
    if (!btn || btn.disabled) return;
    const plugin = currentState?.plugins?.find((p) => p.name === activeDetailName);
    if (btn.id === "detailCloseBtn") return closeDetailModal();
    if (!plugin) return;
    if (btn.id === "detailTrackBtn") {
      closeDetailModal();
      startTrackFromSource(plugin.suggestedSource || "");
      return;
    }
    if (btn.id === "detailUntrackBtn") {
      if (!await confirmAction(T.untrack, T.confirmUntrack(plugin.name))) return;
      await runPluginAction(btn, () => api("api/plugins/" + encodeURIComponent(plugin.name), { method: "DELETE" }), T.untracked);
      closeDetailModal();
      return;
    }
    if (btn.id === "detailSyncBtn") {
      await runPluginAction(btn, () => api("api/plugins/" + encodeURIComponent(plugin.name) + "/upgrade", { method: "POST", body: {} }), T.upgradedHint);
    }
  });

  async function forceRefreshAfterWrite() {
    if (expired) return;
    try {
      const next = await api("api/state");
      currentState = next;
      detailCache.clear();
      render(next);
      $("loadError").hidden = true;
    } catch (err) {
      showLoadError(err.message);
    }
  }

  async function runPluginAction(button, fn, okMsg) {
    const label = button.textContent;
    const keepHtml = button.classList?.contains?.("lib-icon") || button.classList?.contains?.("lib-ag");
    button.disabled = true;
    if (keepHtml) button.classList.add("busy");
    else button.textContent = T.busy;
    try {
      const result = await fn();
      if (result?.ok === false) showToast(T.partial, "err");
      else showToast(okMsg);
    } catch (err) {
      showToast(err.message, "err");
    } finally {
      if (keepHtml) button.classList.remove("busy");
      else button.textContent = label;
      button.disabled = false;
      if (!expired) await forceRefreshAfterWrite();
    }
  }

  // Row & chip click delegation across tracked + found lists
  async function handleListClick(event) {
    const row = event.target?.closest?.(".lib-row[data-name]");
    if (!row) return;
    const name = row.dataset.name;
    const plugin = currentState?.plugins?.find((p) => p.name === name);
    if (!plugin) return;

    const trackBtn = event.target.closest("button.track-btn");
    if (trackBtn) {
      event.stopPropagation();
      startTrackFromSource(trackBtn.dataset.src || "");
      return;
    }

    const updBtn = event.target.closest("button.row-upd-btn, button.row-upd-tag");
    if (updBtn && !updBtn.disabled) {
      event.stopPropagation();
      await runPluginAction(updBtn, () => api(
        "api/plugins/" + encodeURIComponent(plugin.name) + "/upgrade",
        { method: "POST", body: {} },
      ), T.upgradedHint);
      return;
    }

    const allBtn = event.target.closest("button.host-all-btn");
    if (allBtn && !allBtn.disabled) {
      event.stopPropagation();
      const avail = (currentState?.hosts || []).filter((h) => h.available);
      const allInstalled = avail.every((h) => plugin.hosts?.[h.id]?.installed);
      const anyOutdated = avail.some((h) => {
        const e = plugin.hosts?.[h.id];
        return e?.installed && ((plugin.outdatedHosts || []).includes(h.id) || (plugin.drift && !plugin.latestVersion));
      });
      if (!allInstalled || anyOutdated) {
        const targets = avail.filter((h) => {
          const e = plugin.hosts?.[h.id];
          return !e?.installed || (plugin.outdatedHosts || []).includes(h.id) || (plugin.drift && !plugin.latestVersion);
        }).map((h) => h.id);
        await runPluginAction(allBtn, () => api(
          "api/plugins/" + encodeURIComponent(plugin.name) + (allInstalled ? "/upgrade" : "/install"),
          { method: "POST", body: { hosts: targets } },
        ), T.upgradedHint);
      } else {
        if (!await confirmAction(T.uninstall, T.confirmUninstallAll(plugin.name, avail.length))) return;
        await runPluginAction(allBtn, async () => {
          let ok = true;
          for (const h of avail) {
            try {
              await api("api/plugins/" + encodeURIComponent(plugin.name) + "/uninstall", {
                method: "POST", body: { host: h.id },
              });
            } catch { ok = false; }
          }
          return { ok };
        }, T.removed);
      }
      return;
    }

    const chipBtn = event.target.closest("button.host-chip-btn");
    if (chipBtn && !chipBtn.disabled) {
      event.stopPropagation();
      const host = chipBtn.dataset.host;
      const entry = plugin.hosts?.[host];
      const installed = Boolean(entry?.installed);
      const outdated = installed && ((plugin.outdatedHosts || []).includes(host) || (plugin.drift && !plugin.latestVersion));
      if (!installed) {
        await runPluginAction(chipBtn, () => api(
          "api/plugins/" + encodeURIComponent(plugin.name) + "/install",
          { method: "POST", body: { hosts: [host] } },
        ), T.upgradedHint);
      } else if (outdated) {
        await runPluginAction(chipBtn, () => api(
          "api/plugins/" + encodeURIComponent(plugin.name) + "/upgrade",
          { method: "POST", body: { hosts: [host] } },
        ), T.upgradedHint);
      } else {
        const label = currentState.hosts.find((h) => h.id === host)?.label || host;
        if (!await confirmAction(T.uninstall, T.confirmUninstall(plugin.name, label))) return;
        await runPluginAction(chipBtn, () => api(
          "api/plugins/" + encodeURIComponent(plugin.name) + "/uninstall",
          { method: "POST", body: { host } },
        ), T.removed);
      }
      return;
    }

    openDetailModal(name);
  }

  for (const id of ["pluginList", "inlineFoundList", "foundList", "builtinList"]) {
    $(id).addEventListener("click", handleListClick);
  }

  // Search filter
  $("pluginSearch").addEventListener("input", () => {
    searchQuery = $("pluginSearch").value || "";
    if (currentState) render(currentState);
  });

  // Check for updates (Magpie 1:1: check without unexpectedly forcing notify/pinned writes)
  $("checkAllBtn").addEventListener("click", async () => {
    setChecking(true);
    try {
      const res = await api("api/check", {
        method: "POST", body: { applyAuto: false }, signal: AbortSignal.timeout(120000),
      });
      const results = res?.results || [];
      const updates = results.filter((r) => r.ok && (r.outdatedHosts || []).length > 0).length;
      const failed = results.filter((r) => !r.ok).length;
      let msg = updates ? T.updatesFound(updates) : T.allUpToDate;
      if (failed) msg += " · " + T.checkUnknown(failed);
      showToast(msg, failed ? "err" : "ok");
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

  async function runBatchUpdate(names) {
    if (updatingBatch) return;
    updatingBatch = true;
    if (currentState) render(currentState);
    try {
      const res = await api("api/plugins/update-all", {
        method: "POST", body: names ? { names } : {}, signal: AbortSignal.timeout(180000),
      });
      if (res?.ok === false) showToast(T.partial, "err");
      else showToast(T.upgradedHint);
    } catch (err) {
      showToast(err.message, "err");
    } finally {
      updatingBatch = false;
      if (!expired) await refresh();
    }
  }

  $("updateStaleBtn").addEventListener("click", () => {
    const stale = (currentState?.plugins || [])
      .filter((p) => p.tracked && p.policy !== "pinned" && (p.updateAvailable || p.drift))
      .map((p) => p.name);
    if (stale.length) runBatchUpdate(stale);
  });

  $("updateAllBtn").addEventListener("click", () => runBatchUpdate());

  // Settings mutations
  async function patchSettings(patch, rollback) {
    try {
      const res = await api("api/settings", { method: "PATCH", body: patch });
      if (currentState && res?.settings) currentState.settings = res.settings;
      showToast(T.saved);
      if (patch.showBuiltin !== undefined) await refresh();
      else if (currentState) render(currentState);
    } catch (err) {
      rollback?.();
      showToast(err.message, "err");
    }
  }

  $("autoUpdateToggle").addEventListener("change", () => {
    const el = $("autoUpdateToggle");
    const prev = currentState?.settings?.autoUpdate !== false;
    patchSettings({ autoUpdate: el.checked }, () => { el.checked = prev; });
  });

  function bindBuiltinSwitch(el) {
    el.addEventListener("change", () => {
      const prev = Boolean(currentState?.settings?.showBuiltin);
      const next = el.checked;
      $("showBuiltin").checked = next;
      $("settingsBuiltinToggle").checked = next;
      patchSettings({ showBuiltin: next }, () => {
        $("showBuiltin").checked = prev;
        $("settingsBuiltinToggle").checked = prev;
      });
    });
  }
  bindBuiltinSwitch($("showBuiltin"));
  bindBuiltinSwitch($("settingsBuiltinToggle"));

  $("intervalSegs").addEventListener("click", (event) => {
    const btn = event.target?.closest?.("button[data-interval]");
    if (!btn) return;
    const next = Number(btn.dataset.interval);
    const prev = currentState?.settings?.checkIntervalHours ?? 6;
    if (next === prev) return;
    patchSettings({ checkIntervalHours: next }, () => {
      if (currentState) render(currentState);
    });
  });

  $("defaultPolicySegs").addEventListener("click", (event) => {
    const btn = event.target?.closest?.("button[data-policy]");
    if (!btn) return;
    const next = btn.dataset.policy;
    const prev = currentState?.settings?.defaultPolicy || "auto";
    if (next === prev) return;
    patchSettings({ defaultPolicy: next }, () => {
      if (currentState) render(currentState);
    });
  });

  // Dismiss dialogs on true backdrop clicks only
  for (const dialog of [detailModal, confirmModal]) {
    let outside = false;
    dialog.addEventListener("pointerdown", (event) => { outside = event.target === dialog; });
    dialog.addEventListener("click", (event) => {
      if (outside && event.target === dialog) {
        if (dialog === detailModal) closeDetailModal();
        else confirmModal.close();
      }
      outside = false;
    });
  }

  // Visibility & theme messages from Magpie parent
  function onReturn() {
    if (frameVisible && !document.hidden) refresh();
  }
  window.addEventListener("focus", onReturn);
  document.addEventListener("visibilitychange", onReturn);
  window.addEventListener("message", ({ source, data }) => {
    if (source !== window.parent || source === window || data?.magpie !== 1) return;
    if (data.event === "theme" && typeof data.data?.dark === "boolean") {
      applyTheme(data.data);
      return;
    }
    if (data.event !== "visibility" || typeof data.data?.visible !== "boolean") return;
    frameVisible = data.data.visible;
    if (frameVisible) onReturn();
  });

  function applyTheme({ tokens = {}, dark, wall }) {
    const root = document.documentElement;
    if (typeof dark === "boolean") {
      root.dataset.theme = dark ? "dark" : "light";
      root.toggleAttribute("data-magpie-wall", Boolean(wall));
    }
    for (const key of CONFIG.themeKeys) {
      const value = tokens?.[key];
      const property = key === "font" || key === "code" ? "font-family" : "color";
      if (typeof value === "string" && value.length <= 1024 && CSS.supports(property, value)) {
        root.style.setProperty("--magpie-" + key, value);
      } else if (typeof dark === "boolean") {
        root.style.removeProperty("--magpie-" + key);
      }
    }
  }

  if (pageUrl.hash) {
    const extra = new URLSearchParams(pageUrl.hash.slice(1));
    applyTheme({ tokens: Object.fromEntries(CONFIG.themeKeys.map((key) => [key, extra.get("t_" + key)])) });
  }

  refresh(initialState);
}
