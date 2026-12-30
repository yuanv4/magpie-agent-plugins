// This script is inlined by ui.mjs, including in Magpie's opaque sandbox.
function mountSidebar(CONFIG, initialState) {
  const I18N = {
    zh: {
      title: "Agent 插件",
      sub: "管理 Antigravity 和 Codex 的插件与更新。",
      interval: "检查间隔", off: "关闭", builtin: "显示内置插件",
      checkAll: "检查更新", checking: "检查中…", checked: "检查完成",
      checkTimeout: "等待检查结果超时，服务可能仍在运行。请重新加载查看进度。",
      retry: "重新加载", expired: "此页面已过期。请重新加载后再试。",
      add: "+ 添加插件源", available: "已就绪", missing: "未安装 CLI", scanFailed: "读取失败",
      drift: "版本不一致", updateAvail: "有更新", upToDate: "已同步", unmanaged: "未纳管",
      builtinTag: "内置", policyAuto: "自动更新", policyNotify: "仅提醒", policyPinned: "锁定版本",
      syncAll: "同步更新", install: "安装", upgrade: "升级", uninstall: "卸载",
      enable: "启用", disable: "禁用", track: "纳管插件", untrack: "取消纳管",
      notInstalled: "未安装", disabled: "已禁用", latest: "上游版本", busy: "处理中…",
      skills: (n) => n + " 项技能", mcp: (n) => n + " 个 MCP",
      logs: "活动日志", noLogs: "暂无记录", info: "信息", success: "成功", error: "错误", warn: "警告",
      empty: "尚未检测到第三方 Agent 插件。添加插件源即可开始管理。",
      modalTitle: "添加插件源", trackTitle: "纳管已安装的插件", close: "关闭",
      srcLabel: "插件源", sourceHint: "支持 GitHub 地址、owner/repo 或本地目录。",
      inspect: "检查来源", inspecting: "检查中…", hostsLabel: "目标宿主", policyLabel: "更新策略",
      installNow: "立即安装到所选宿主", cancel: "取消", save: "添加插件", saved: "已保存",
      needSource: "请填写插件源。", needHost: "请至少选择一个目标宿主。",
      confirmUntrack: (name) => "确定取消纳管 " + name + "？已安装的插件将保留。",
      confirmUninstall: (name, host) => "确定从 " + host + " 卸载 " + name + "？",
      removed: "已卸载插件", untracked: "已取消纳管", partial: "部分操作失败，请查看活动日志。",
      upgradedHint: "更新完成。新建会话或重新连接 MCP 后生效。",
    },
    en: {
      title: "Agent Plugins",
      sub: "Manage plugins across Antigravity and Codex.",
      interval: "Auto-check", off: "Off", builtin: "Show built-in",
      checkAll: "Check updates", checking: "Checking…", checked: "Check complete",
      checkTimeout: "The check timed out and may still be running. Reload to see its progress.",
      retry: "Reload", expired: "This page has expired. Reload it and try again.",
      add: "+ Add plugin source", available: "Ready", missing: "CLI not found", scanFailed: "Scan failed",
      drift: "Version drift", updateAvail: "Update available", upToDate: "In sync", unmanaged: "Unmanaged",
      builtinTag: "Built-in", policyAuto: "Auto-update", policyNotify: "Notify only", policyPinned: "Pinned",
      syncAll: "Sync & upgrade", install: "Install", upgrade: "Upgrade", uninstall: "Uninstall",
      enable: "Enable", disable: "Disable", track: "Track source", untrack: "Untrack",
      notInstalled: "Not installed", disabled: "Disabled", latest: "Upstream", busy: "Working…",
      skills: (n) => n + (n === 1 ? " skill" : " skills"), mcp: (n) => n + " MCP",
      logs: "Activity log", noLogs: "No activity yet.", info: "Info", success: "Success", error: "Error", warn: "Warning",
      empty: "No third-party Agent Plugins found. Add a source to start managing plugins.",
      modalTitle: "Add plugin source", trackTitle: "Track installed plugin", close: "Close",
      srcLabel: "Source", sourceHint: "Enter a GitHub URL, owner/repo or local directory.",
      inspect: "Inspect", inspecting: "Inspecting…", hostsLabel: "Target hosts", policyLabel: "Update policy",
      installNow: "Install on selected hosts now", cancel: "Cancel", save: "Add plugin", saved: "Saved",
      needSource: "Enter a plugin source.", needHost: "Select at least one target host.",
      confirmUntrack: (name) => "Stop tracking " + name + "? Installed copies will stay on your hosts.",
      confirmUninstall: (name, host) => "Uninstall " + name + " from " + host + "?",
      removed: "Plugin uninstalled", untracked: "Stopped tracking plugin", partial: "Some actions failed. See the activity log.",
      upgradedHint: "Updated. Start a new session or reconnect MCP to activate.",
    },
  };
  const T = I18N[CONFIG.lang] || I18N.en;

  let currentState = null;
  let pendingWrites = 0;
  let activeRead = null;
  let refreshPending = false;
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
  $("intervalOff").textContent = T.off;
  $("closeModalBtn").ariaLabel = T.close;
  $("cancelConfirmBtn").textContent = T.cancel;
  $("sourceHint").textContent = T.sourceHint;
  $("srcLabel").textContent = T.srcLabel;
  $("inspectBtn").textContent = T.inspect;
  $("hostsLabel").textContent = T.hostsLabel;
  $("policyLabel").textContent = T.policyLabel;
  $("installNowLabel").textContent = T.installNow;
  $("cancelModalBtn").textContent = T.cancel;
  $("savePluginBtn").textContent = T.save;

  function policyOptions(selected) {
    return [["auto", T.policyAuto], ["notify", T.policyNotify], ["pinned", T.policyPinned]]
      .map(([v, label]) => '<option value="' + v + '"' + (v === selected ? " selected" : "") + '>' + label + '</option>')
      .join("");
  }
  $("policySelect").innerHTML = policyOptions();

  let toastTimer = null;
  function showToast(msg, kind = "ok") {
    const el = $("toast");
    el.textContent = msg;
    el.className = "toast show " + (kind === "err" ? "err" : "ok");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.className = "toast"; }, 4200);
  }

  function canRefresh() {
    return !pendingWrites && !$("addModal").open && !$("confirmModal").open;
  }

  // A check can finish while a dialog or another edit blocks rendering.
  // Coalesce missed reads and resume only after the last blocker is gone.
  function resumeSidebar() {
    if (!canRefresh()) return;
    if (!expired) {
      if (refreshPending) onReturn();
      return;
    }
    if (!canRecover) return;
    canRecover = false;
    // Replacing an identical URL with a fragment is a same-document navigation.
    if (pageUrl.searchParams.has("_mp_retry")) return location.reload();
    pageUrl.searchParams.set("_mp_retry", "1");
    location.replace(pageUrl.href);
  }

  async function api(path, { method = "GET", body, signal } = {}) {
    if (expired) throw new Error(T.expired);
    // Resolve under the service mount, including Magpie Web's proxy prefix.
    const targetUrl = new URL(path, location.href).href;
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
      resumeSidebar();
    }
  }

  function esc(s) {
    return String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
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
    if (expired || activeRead) return;
    if (!initialState && !canRefresh()) {
      refreshPending = true;
      return;
    }
    refreshPending = false;
    const read = initialState ? null : api("api/state");
    activeRead = read;
    try {
      const next = initialState ?? await read;
      if (activeRead !== read || expired) return;
      if (currentState && !canRefresh()) {
        refreshPending = true;
        return;
      }
      render(next);
      currentState = next;
      $("loadError").hidden = true;
    } catch (err) {
      if (activeRead !== read) return;
      showLoadError(err.message);
      setChecking(false);
    } finally {
      if (activeRead === read) activeRead = null;
    }
  }

  function render({ hosts, plugins, settings, logs, checkingAll }) {
    const interval = String(settings.checkIntervalHours ?? 6);
    if (!["0", "1", "6", "12", "24"].includes(interval)) {
      // Magpie options also accept fractional and custom intervals.
      const select = $("intervalSelect");
      if (![...select.options].some((o) => o.value === interval)) select.add(new Option(interval + "h", interval));
    }
    $("intervalSelect").value = interval;
    $("showBuiltin").checked = Boolean(settings.showBuiltin);
    setChecking(checkingAll);
    clearTimeout(checkTimer);
    if (checkingAll || plugins.some((p) => p.busy)) checkTimer = setTimeout(onReturn, 5000);

    const driftCount = plugins.filter((p) => p.drift).length;
    $("hostStrip").innerHTML = hosts.map((h) => {
      const dot = !h.available ? "" : h.error ? "warn" : "ok";
      const status = !h.available ? T.missing : h.error ? T.scanFailed : T.available + " · " + h.installedCount;
      return '<div class="chip"><span class="dot ' + dot + '"></span><b>' + esc(h.label)
        + '</b><span class="status">' + esc(status) + '</span></div>';
    }).join("") + (driftCount
      ? '<div class="chip drift"><span class="dot"></span>' + T.drift + ' · ' + driftCount + '</div>' : "");

    const focused = document.activeElement;
    const list = $("pluginList");
    const previous = focused?.closest(".card")?.dataset.name;
    list.innerHTML = plugins.length
      ? plugins.map((p) => renderPluginCard(p, hosts)).join("")
      : '<div class="list empty">' + T.empty + '</div>';
    if (previous) {
      const controls = [...list.querySelectorAll("select, button")];
      controls.find((el) => el.closest(".card").dataset.name === previous
        && el.className === focused.className && el.dataset.host === focused.dataset.host)?.focus({ preventScroll: true });
    }

    const recent = logs.slice(0, 40);
    $("logCount").textContent = recent.length || "";
    $("logList").innerHTML = recent.length
      ? '<table aria-label="' + T.logs + '"><tbody>' + recent.map(renderLog).join("") + '</tbody></table>'
      : '<p class="empty">' + T.noLogs + '</p>';
  }

  function badge(text, type = "") {
    return '<span class="badge ' + type + '">' + esc(text) + '</span>';
  }

  function renderLog(log) {
    const level = log.level === "error" ? badge(T.error, "danger")
      : log.level === "success" ? badge(T.success, "ok")
      : log.level === "warn" || log.level === "warning" ? badge(T.warn, "warn") : badge(T.info, "accent");
    const tag = [log.plugin, log.host, log.action].filter(Boolean).join(" / ");
    const date = new Date(log.time);
    const stamp = Number.isNaN(date.getTime()) ? log.time : date.toLocaleString("sv-SE");
    return '<tr><td><time datetime="' + esc(log.time) + '">' + esc(stamp) + '</time></td><td>' + level
      + '</td><td>' + (tag ? '<b>' + esc(tag) + '</b>' : "") + esc(log.message) + '</td></tr>';
  }

  function renderPluginCard(p, hosts) {
    const badges = [];
    const inSync = p.tracked && p.latestVersion && !p.drift && !p.updateAvailable
      && p.uniqueVersions.includes(p.latestVersion)
      && (p.targetHosts ?? []).every((id) => p.hosts[id]?.version === p.latestVersion);
    if (p.latestSpec) badges.push(badge(p.latestSpec));
    if (p.builtin) badges.push(badge(T.builtinTag));
    if (!p.tracked && !p.builtin) badges.push(badge(T.unmanaged));
    if (p.busy) badges.push(badge(T.busy, "accent"));
    else if (p.drift) badges.push(badge(T.drift, "danger"));
    else if (p.updateAvailable) badges.push(badge(T.updateAvail, "warn"));
    else if (inSync) badges.push(badge(T.upToDate, "ok"));

    const disabled = p.busy ? " disabled" : "";
    const controls = p.tracked
      ? '<div class="buttons"><select class="policy-sel" aria-label="' + T.policyLabel + '"' + disabled + '>'
          + policyOptions(p.policy) + '</select>'
          + '<button class="' + (inSync ? "quiet" : "primary") + ' sync-btn"' + disabled + '>' + esc(T.syncAll) + '</button>'
          + '<button class="danger untrack-btn"' + disabled + '>' + T.untrack + '</button></div>'
      : p.builtin ? "" : '<button class="primary track-btn" data-src="' + esc(p.suggestedSource) + '">' + T.track + '</button>';

    const source = p.source || p.suggestedSource;
    const meta = [];
    if (source) {
      meta.push('<span class="source"><svg aria-hidden="true" width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round">'
        + '<path d="m6 10 4-4M5.7 6.7 3 9.4a2.55 2.55 0 1 0 3.6 3.6l2.7-2.7M6.7 5.7 9.4 3a2.55 2.55 0 1 1 3.6 3.6l-2.7 2.7"/></svg>'
        + '<code>' + esc(source) + '</code></span>');
    }
    if (p.latestVersion) meta.push('<span>' + T.latest + ' <code>v' + esc(p.latestVersion) + '</code></span>');

    return '<article class="list card" data-name="' + esc(p.name) + '">'
      + '<div class="card-head"><div class="card-top">'
      + '<div class="plugin-name">' + esc(p.name) + badges.join("") + '</div>' + controls + '</div>'
      + (p.description ? '<p class="description">' + esc(p.description) + '</p>' : '')
      + (meta.length ? '<div class="meta">' + meta.join("") + '</div>' : '')
      + (p.lastError ? '<div class="alert">' + esc(p.lastError) + '</div>' : '')
      + '</div>' + hosts.filter((h) => h.available).map((h) => renderHost(p, h)).join("") + '</article>';
  }

  function renderHost(p, h) {
    const entry = p.hosts[h.id];
    const installed = Boolean(entry?.installed);
    const outdated = installed && p.outdatedHosts.includes(h.id);
    const stats = !installed ? (h.error ? T.scanFailed : T.notInstalled)
      : '<code class="' + (outdated ? "old" : "") + '">v' + esc(entry.version || "?") + '</code>'
        + '<span class="skills">' + esc(T.skills(entry.skillsCount)) + '</span>'
        + '<span>' + esc(T.mcp(entry.mcpCount)) + '</span>'
        + (entry.enabled ? "" : badge(T.disabled, "warn"));
    const actions = [];
    const button = (cls, text) => '<button class="' + cls + '" data-host="' + esc(h.id) + '"'
      + (p.busy ? ' disabled' : '') + '>' + text + '</button>';
    if (!h.error && p.tracked && (!installed || outdated || (p.drift && !p.latestVersion))) {
      actions.push(button("host-sync-btn", installed ? T.upgrade : T.install));
    }
    if (installed && !p.builtin) {
      if (h.id === "antigravity") actions.push(button("host-toggle-btn", entry.enabled ? T.disable : T.enable));
      actions.push(button("danger host-rm-btn", T.uninstall));
    }
    return '<div class="host-box"><div class="host-info"><b>' + esc(h.label) + '</b>'
      + '<div class="host-stats">' + stats + '</div></div>'
      + (actions.length ? '<div class="buttons">' + actions.join("") + '</div>' : "") + '</div>';
  }

  // Native confirm() is blocked by the host's allow-scripts sandbox.
  const confirmation = $("confirmModal");
  function confirmAction(title, message) {
    $("confirmTitle").textContent = title;
    $("confirmText").textContent = message;
    $("confirmBtn").textContent = title;
    confirmation.returnValue = "";
    return new Promise((resolve) => {
      confirmation.onclose = () => {
        resolve(confirmation.returnValue === "confirm");
        resumeSidebar();
      };
      confirmation.showModal();
      $("cancelConfirmBtn").focus();
    });
  }
  $("confirmBtn").addEventListener("click", () => confirmation.close("confirm"));
  $("cancelConfirmBtn").addEventListener("click", () => confirmation.close());

  function pluginFor(control) {
    const name = control.closest(".card").dataset.name;
    return currentState.plugins.find((p) => p.name === name);
  }

  $("pluginList").addEventListener("change", async ({ target }) => {
    if (!target.matches(".policy-sel")) return;
    const plugin = pluginFor(target);
    target.disabled = true;
    try {
      await api("api/plugins/" + encodeURIComponent(plugin.name), {
        method: "PATCH", body: { policy: target.value },
      });
      plugin.policy = target.value;
      showToast(T.saved);
    } catch (err) {
      target.value = plugin.policy;
      showToast(err.message, "err");
    } finally {
      target.disabled = false;
    }
  });

  $("pluginList").addEventListener("click", async (event) => {
    const button = event.target.closest("button");
    if (!button || button.disabled) return;
    const plugin = pluginFor(button);
    const path = "api/plugins/" + encodeURIComponent(plugin.name);
    const host = button.dataset.host;
    const entry = plugin.hosts[host];
    let action;
    if (button.matches(".track-btn")) {
      openAddModal(button.dataset.src, false);
      return;
    } else if (button.matches(".untrack-btn")) {
      if (!await confirmAction(T.untrack, T.confirmUntrack(plugin.name))) return;
      action = () => api(path, { method: "DELETE" });
    } else if (button.matches(".host-rm-btn")) {
      const label = currentState.hosts.find((h) => h.id === host)?.label || host;
      if (!await confirmAction(T.uninstall, T.confirmUninstall(plugin.name, label))) return;
      action = () => api(path + "/uninstall", { method: "POST", body: { host } });
    } else if (button.matches(".host-toggle-btn")) {
      action = () => api(path + "/toggle", { method: "POST", body: { host, enabled: !entry.enabled } });
    } else if (button.matches(".sync-btn, .host-sync-btn")) {
      const endpoint = host && !entry?.installed ? "/install" : "/upgrade";
      action = () => api(path + endpoint, { method: "POST", body: host ? { hosts: [host] } : {} });
    } else {
      return;
    }

    const label = button.textContent;
    button.disabled = true;
    button.textContent = T.busy;
    try {
      const result = await action();
      if (result.ok === false) showToast(T.partial, "err");
      else if (button.matches(".untrack-btn")) showToast(T.untracked);
      else if (button.matches(".host-rm-btn")) showToast(T.removed);
      else if (button.matches(".host-toggle-btn")) showToast(T.saved);
      else showToast(T.upgradedHint);
    } catch (err) {
      showToast(err.message, "err");
    } finally {
      if (!expired) await refresh();
      button.disabled = false;
      button.textContent = label;
    }
  });

  const modal = $("addModal");
  let inspection = null;
  let saving = false;

  function resetPreview() {
    inspection?.abort();
    inspection = null;
    $("inspectBtn").disabled = false;
    $("inspectBtn").textContent = T.inspect;
    $("previewBox").hidden = true;
    $("previewBox").textContent = "";
    $("modalError").hidden = true;
  }

  function formError(message) {
    $("modalError").textContent = message;
    $("modalError").hidden = false;
  }

  function openAddModal(source = "", install = true) {
    resetPreview();
    $("modalTitle").textContent = install ? T.modalTitle : T.trackTitle;
    $("savePluginBtn").textContent = install ? T.save : T.track;
    $("srcInput").value = source;
    $("policySelect").value = currentState?.settings?.defaultPolicy || "auto";
    const hosts = currentState?.hosts || [];
    $("installNowCheck").disabled = !hosts.some((h) => h.available);
    $("installNowCheck").checked = install && !$("installNowCheck").disabled;
    $("hostCheckboxes").innerHTML = hosts.map((h) =>
      '<label class="inline"><input type="checkbox" class="host-chk" value="' + esc(h.id) + '"'
      + (h.available ? " checked" : " disabled") + '>' + esc(h.label)
      + (h.available ? "" : " (" + T.missing + ")") + '</label>'
    ).join("");
    modal.showModal();
    $("srcInput").focus();
  }

  function closeModal() {
    if (saving) return;
    resetPreview();
    modal.close();
    resumeSidebar();
  }

  $("addBtn").addEventListener("click", () => openAddModal());
  $("closeModalBtn").addEventListener("click", closeModal);
  $("cancelModalBtn").addEventListener("click", closeModal);
  modal.addEventListener("cancel", (event) => {
    event.preventDefault();
    closeModal();
  });
  // Don't dismiss a draft when a selection starts inside and ends outside.
  for (const dialog of [modal, confirmation]) {
    let outside = false;
    dialog.addEventListener("pointerdown", (event) => { outside = event.target === dialog; });
    dialog.addEventListener("click", (event) => {
      if (outside && event.target === dialog) {
        if (dialog === modal) closeModal();
        else confirmation.close();
      }
      outside = false;
    });
  }

  $("srcInput").addEventListener("input", resetPreview);
  $("srcInput").addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.isComposing) {
      event.preventDefault();
      $("inspectBtn").click();
    }
  });

  $("inspectBtn").addEventListener("click", async () => {
    resetPreview();
    const source = $("srcInput").value.trim();
    if (!source) {
      $("srcInput").focus();
      return formError(T.needSource);
    }
    const controller = new AbortController();
    inspection = controller;
    $("inspectBtn").disabled = true;
    $("inspectBtn").textContent = T.inspecting;
    try {
      const info = await api("api/plugins/inspect", {
        method: "POST", body: { source }, signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      $("previewBox").innerHTML = '<div class="inline"><b>' + esc(info.name) + '</b>'
        + '<code>v' + esc(info.version || "?") + '</code>' + badge(info.spec || "agent-plugins") + '</div>'
        + (info.description ? '<p class="description">' + esc(info.description) + '</p>' : "")
        + (info.marketplace?.name ? '<p class="hint">Marketplace · ' + esc(info.marketplace.name) + '</p>' : "");
      $("previewBox").hidden = false;
    } catch (err) {
      if (!controller.signal.aborted) formError(err.message);
    } finally {
      if (inspection === controller) {
        inspection = null;
        $("inspectBtn").disabled = false;
        $("inspectBtn").textContent = T.inspect;
      }
    }
  });

  $("savePluginBtn").addEventListener("click", async () => {
    if (saving) return;
    const source = $("srcInput").value.trim();
    if (!source) {
      $("srcInput").focus();
      return formError(T.needSource);
    }
    const hosts = [...document.querySelectorAll(".host-chk:checked")].map((c) => c.value);
    // An empty array means "all available hosts" to the manager.
    if (!hosts.length && !$("installNowCheck").disabled) return formError(T.needHost);
    const policy = $("policySelect").value;
    const installNow = $("installNowCheck").checked;
    inspection?.abort();
    $("modalError").hidden = true;
    const label = $("savePluginBtn").textContent;
    saving = true;
    for (const id of ["savePluginBtn", "cancelModalBtn", "closeModalBtn", "sourceEditor"]) $(id).disabled = true;
    $("savePluginBtn").textContent = T.busy;
    let result;
    try {
      result = await api("api/plugins", { method: "POST", body: { source, hosts, policy, installNow } });
    } catch (err) {
      formError(err.message);
      return;
    } finally {
      saving = false;
      for (const id of ["savePluginBtn", "cancelModalBtn", "closeModalBtn", "sourceEditor"]) $(id).disabled = false;
      $("savePluginBtn").textContent = label;
    }
    closeModal();
    if (result.results?.ok === false) showToast(T.partial, "err");
    else showToast(installNow ? T.upgradedHint : T.saved);
    await refresh();
  });

  $("checkAllBtn").addEventListener("click", async () => {
    setChecking(true);
    try {
      await api("api/check", {
        method: "POST", body: { applyAuto: true }, signal: AbortSignal.timeout(120000),
      });
      showToast(T.checked);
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
    const select = $("intervalSelect");
    const checkIntervalHours = Number(select.value);
    select.disabled = true;
    try {
      await api("api/settings", { method: "PATCH", body: { checkIntervalHours } });
      if (currentState) currentState.settings.checkIntervalHours = checkIntervalHours;
      showToast(T.saved);
    } catch (err) {
      select.value = String(currentState?.settings.checkIntervalHours ?? 6);
      showToast(err.message, "err");
    } finally {
      select.disabled = false;
    }
  });

  $("showBuiltin").addEventListener("change", async () => {
    const toggle = $("showBuiltin");
    toggle.disabled = true;
    try {
      await api("api/settings", { method: "PATCH", body: { showBuiltin: toggle.checked } });
      if (currentState) currentState.settings.showBuiltin = toggle.checked;
      await refresh();
    } catch (err) {
      toggle.checked = Boolean(currentState?.settings.showBuiltin);
      showToast(err.message, "err");
    } finally {
      toggle.disabled = false;
    }
  });

  // Magpie keeps hidden frames alive. Its parent still sends visibility
  // messages after the bridge navigates here. A return only reads state.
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

  // After navigation the bridge is gone. Keep receiving the parent's
  // theme changes in place so open forms and in-flight requests survive.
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

  // A sandbox can navigate even when a separate loopback fetch stalls.
  refresh(initialState);
}
