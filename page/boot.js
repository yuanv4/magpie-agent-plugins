// Magpie sandboxed bridge page: resolves theme, language, port, and service URL,
// then navigates this frame to the plugin's local HTTP service.
(async () => {
  const DEFAULT_PORT = 3495;
  const BRIDGE_TIMEOUT_MS = 1800;
  const NAV_STALL_MS = 4500;
  const THEME_KEYS = [
    "bg", "card", "pane", "fg", "fg-2", "muted", "faint", "line", "accent", "accent-soft",
    "accent-fg", "green", "red", "amber", "font", "code",
  ];

  const copy = {
    en: {
      title: "Agent Plugins",
      connecting: "Connecting to Agent Plugins service…",
      opening: "Opening Agent Plugins…",
      openingProxy: "Opening Agent Plugins via Magpie proxy…",
      stalled: (p) => `Service on 127.0.0.1:${p} did not answer.`,
      hint: (p) => `Check the plugin's port setting (${p}) and try again.`,
      retry: "Retry",
    },
    zh: {
      title: "Agent 插件",
      connecting: "正在连接到 Agent 插件本地服务…",
      opening: "已就绪，正在打开 Agent 插件管理页…",
      openingProxy: "已定位 Magpie 代理地址，正在进入…",
      stalled: (p) => `未能连接到本机服务 127.0.0.1:${p}。`,
      hint: (p) => `请检查插件的端口设置（${p}），然后重试。`,
      retry: "重试",
    },
  };

  function withTimeout(promise, ms, fallback) {
    if (!promise || typeof promise.then !== "function") return Promise.resolve(fallback);
    let timer = null;
    return Promise.race([
      Promise.resolve(promise).finally(() => { if (timer) clearTimeout(timer); }),
      new Promise((resolve) => { timer = setTimeout(() => resolve(fallback), ms); }),
    ]);
  }

  let lang = String(navigator.language || "en").toLowerCase().startsWith("zh") ? "zh" : "en";
  let dark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  let port = DEFAULT_PORT;
  let serviceUrl = "";
  let tokens = null;
  let wall = false;

  const titleEl = document.getElementById("title");
  const msgEl = document.getElementById("msg");
  const hintEl = document.getElementById("hint");
  const barWrap = document.getElementById("barWrap");
  const bar = document.getElementById("bar");
  const retryBtn = document.getElementById("retry");

  const setProgress = (pct, bad) => {
    if (bar) bar.style.width = `${pct}%`;
    if (barWrap) barWrap.classList.toggle("bad", Boolean(bad));
  };
  const setMessage = (text, bad) => {
    if (msgEl) {
      msgEl.textContent = text;
      msgEl.classList.toggle("bad", Boolean(bad));
    }
  };

  try {
    const info = await withTimeout(window.magpie?.ready, BRIDGE_TIMEOUT_MS, null);
    if (info && typeof info === "object") {
      if (typeof info.lang === "string" && info.lang) {
        lang = info.lang.toLowerCase().startsWith("zh") ? "zh" : "en";
      }
      if (typeof info.dark === "boolean") dark = info.dark;
      if (info.tokens && typeof info.tokens === "object") tokens = info.tokens;
      wall = info.wall === true;
    }
  } catch {}

  try {
    const opts = await withTimeout(window.magpie?.options?.get?.(), BRIDGE_TIMEOUT_MS, null);
    const parsed = Number(opts?.port);
    if (Number.isInteger(parsed) && parsed > 0 && parsed < 65536) {
      port = parsed;
    }
  } catch {}

  try {
    const raw = window.magpie?.service;
    if (typeof raw === "string" && raw.trim()) {
      const resolved = new URL(raw.trim(), location.href);
      if (resolved.protocol === "http:" || resolved.protocol === "https:") {
        // Relative API URLs must stay under the whole proxy mount.
        if (!resolved.pathname.endsWith("/") && !resolved.pathname.endsWith("/index.html")) {
          resolved.pathname += "/";
        }
        serviceUrl = resolved.href;
      }
    }
  } catch {}

  const t = copy[lang] || copy.en;
  document.documentElement.lang = lang;
  document.title = t.title;
  if (titleEl) titleEl.textContent = t.title;
  if (retryBtn) retryBtn.textContent = t.retry;
  setProgress(55, false);

  const url = new URL(serviceUrl || `http://127.0.0.1:${port}/`);
  url.searchParams.set("lang", lang);
  url.searchParams.set("theme", dark ? "dark" : "light");
  if (wall) url.searchParams.set("wall", "1");
  // Keep long font stacks intact. A fragment carries overflow without
  // increasing the HTTP request target or reaching the reverse proxy.
  const overflow = new URLSearchParams();
  for (const key of THEME_KEYS) {
    const value = tokens?.[key];
    if (typeof value !== "string" || !value || value.length > 1024) continue;
    const param = "t_" + key;
    url.searchParams.set(param, value);
    if (url.href.length > 1800) {
      url.searchParams.delete(param);
      overflow.set(param, value);
    }
  }
  if (overflow.size) url.hash = (url.hash ? url.hash + "&" : "") + overflow;
  const destination = url.href;
  setMessage(serviceUrl ? t.openingProxy : t.opening, false);

  let stallTimer;
  const navigate = () => {
    clearTimeout(stallTimer);
    setProgress(85, false);
    if (hintEl) hintEl.hidden = true;
    if (retryBtn) retryBtn.hidden = true;
    stallTimer = setTimeout(() => {
      setProgress(100, true);
      setMessage(t.stalled(port), true);
      if (hintEl) {
        hintEl.textContent = t.hint(port);
        hintEl.hidden = false;
      }
      if (retryBtn) retryBtn.hidden = false;
    }, NAV_STALL_MS);
    location.replace(destination);
  };

  if (retryBtn) retryBtn.addEventListener("click", navigate);
  navigate();
})();
