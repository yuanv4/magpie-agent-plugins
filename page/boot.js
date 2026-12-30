// Magpie sandboxed bridge page: resolves theme, language, port, and service URL,
// then navigates this frame to the plugin's local HTTP service.
(async () => {
  const DEFAULT_PORT = 3495;
  const BRIDGE_TIMEOUT_MS = 1800;
  const NAV_STALL_MS = 4500;

  const copy = {
    en: {
      title: "Agent Plugins",
      connecting: "Connecting to Agent Plugins service…",
      opening: "Opening Agent Plugins…",
      openingProxy: "Opening Agent Plugins via Magpie proxy…",
      stalled: (p) => `Service on 127.0.0.1:${p} did not answer.`,
      hint: (p) => `Check that port ${p} is free, or change "port" in plugin options and toggle the plugin off/on.`,
      retry: "Retry",
    },
    zh: {
      title: "Agent 插件",
      connecting: "正在连接到 Agent 插件本地服务…",
      opening: "已就绪，正在打开 Agent 插件管理页…",
      openingProxy: "已定位 Magpie 代理地址，正在进入…",
      stalled: (p) => `未能连接到本机服务 127.0.0.1:${p}。`,
      hint: (p) => `请确认端口 ${p} 未被其他程序占用，或在插件选项中修改 port 后重新开关插件。`,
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

  const q = new URLSearchParams();
  q.set("lang", lang);
  q.set("theme", dark ? "dark" : "light");
  if (tokens) {
    for (const [k, v] of Object.entries(tokens)) {
      if (typeof v === "string" && /^[a-z0-9-]+$/i.test(k) && v.length <= 80) {
        q.set(`t_${k}`, v);
      }
    }
  }

  let destination;
  if (serviceUrl) {
    const u = new URL(serviceUrl);
    for (const [k, v] of q.entries()) u.searchParams.set(k, v);
    destination = u.href;
    setMessage(t.openingProxy, false);
  } else {
    destination = `http://127.0.0.1:${port}/?${q.toString()}`;
    setMessage(t.opening, false);
  }

  const navigate = () => {
    setProgress(85, false);
    if (hintEl) hintEl.hidden = true;
    if (retryBtn) retryBtn.hidden = true;
    setTimeout(() => {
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
