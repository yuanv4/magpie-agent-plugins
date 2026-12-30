import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { PluginManager } from "../src/manager.mjs";
import { startService } from "../src/server.mjs";
import { renderAppHtml } from "../src/ui.mjs";

// Exercise the script the WebView actually receives. Only provide elements
// present in the document so a missing ID also fails startup.
function openSidebar(html, fetch, href = "http://127.0.0.1:3495/?lang=zh&theme=light", timer = () => {}) {
  const elements = new Map();
  const eventTarget = () => ({
    listeners: {},
    addEventListener(type, fn) { this.listeners[type] = fn; },
  });
  for (const [, id] of html.split("<script>")[0].matchAll(/\bid="([^"]+)"/g)) {
    elements.set(id, {
      ...eventTarget(),
      innerHTML: "",
      focus() {},
      showModal() { this.open = true; },
      close() { this.open = false; },
    });
  }
  const variables = new Map();
  const root = {
    dataset: {},
    toggleAttribute(name, enabled) { this[name] = enabled; },
    style: {
      setProperty(name, value) { variables.set(name, value); },
      removeProperty(name) { variables.delete(name); },
    },
  };
  const document = {
    ...eventTarget(),
    documentElement: root,
    hidden: false,
    getElementById: (id) => elements.get(id),
    querySelectorAll(selector) {
      if (selector !== ".host-chk:checked") return [];
      return [...elements.get("hostCheckboxes").innerHTML.matchAll(/value="([^"]+)" checked/g)]
        .map(([, value]) => ({ value }));
    },
  };
  const script = /<script>([\s\S]*?)<\/script>/.exec(html)[1];
  const window = { ...eventTarget(), parent: {} };
  const location = {
    href,
    reloads: 0,
    reload() { this.reloads++; },
    replace(url) {
      // A fragment-only navigation doesn't fetch a new document.
      if (!this.href.includes("#") || this.href.split("#")[0] !== String(url).split("#")[0]) this.reloads++;
      this.href = String(url);
    },
  };
  new Function("document", "window", "location", "fetch", "setTimeout", "CSS", script)(
    document, window, location, fetch, timer, { supports: () => true },
  );
  return {
    get: document.getElementById,
    location,
    variables,
    root,
    theme(data, source = window.parent) {
      window.listeners.message?.({ source, data: { magpie: 1, event: "theme", data } });
    },
    focus() { window.listeners.focus?.(); },
    visibility(hidden) {
      document.hidden = hidden;
      document.listeners.visibilitychange?.();
    },
    visible(visible, source = window.parent) {
      window.listeners.message?.({ source, data: { magpie: 1, event: "visibility", data: { visible } } });
    },
  };
}

const settle = () => new Promise((resolve) => setImmediate(resolve));
const unauthorized = () => Response.json({ error: "Unauthorized" }, { status: 401 });

async function bridgeUrl(service, theme = { lang: "zh", dark: true }, port = 3495) {
  const boot = readFileSync(new URL("../page/boot.js", import.meta.url), "utf8");
  const run = new Function("window", "document", "location", "setTimeout", boot);
  const location = { href: "https://magpie.invalid/pages/agent/index.html", replace(url) { this.href = url; } };
  const magpie = { service, ready: Promise.resolve(theme), options: { get: async () => ({ port }) } };
  run({ magpie }, { documentElement: {}, getElementById: () => null }, location, () => {});
  await settle();
  return new URL(location.href);
}

test("the bridge uses direct loopback or the complete window.magpie.service prefix for state requests", async () => {
  const snapshot = await makeManager().getSnapshot();
  const html = renderAppHtml({ pageToken: "test" });
  for (const [service, base] of [
    [undefined, "http://127.0.0.1:3495/"],
    ["/pages/agent/service/", "https://magpie.invalid/pages/agent/service/"],
    ["https://magpie.invalid/pages/agent/service", "https://magpie.invalid/pages/agent/service/"],
  ]) {
    const location = await bridgeUrl(service);
    expect(location.href).toBe(base + "?lang=zh&theme=dark");
    const requests = [];
    openSidebar(html, async (url, opts) => {
      requests.push([url, opts.method, opts.headers["X-Plugin-Token"]]);
      return Response.json(snapshot);
    }, location.href);
    await settle();
    expect(requests).toEqual([[base + "api/state", "GET", "test"]]);
  }
});

// Exact bridge key set, including the Windows font stack that exceeded 80 characters.
const tokens = {
  bg: "#f4f4f6", card: "#ffffff", pane: "rgb(255 255 255 / 84%)", fg: "#1c1c21", "fg-2": "#4b4b53",
  muted: "#68686f", faint: "#6e6e76", line: "#e3e3e8", accent: "#004f88", "accent-soft": "#d4ecfe",
  "accent-fg": "#ffffff", green: "#189a58", red: "#c13232", amber: "#b45309",
  font: '"Segoe UI Variable Text", "Segoe UI", "Microsoft YaHei UI", "Microsoft YaHei", system-ui, sans-serif',
  code: '"Cascadia Mono", Consolas, "Microsoft YaHei UI", "Microsoft YaHei", monospace',
};

test("the real boot script and HTML service preserve all bridge colours, long fonts and wallpaper", async () => {
  const service = await startService({ port: 0, manager: makeManager(), enableScheduler: false });
  try {
    for (const dark of [false, true]) {
      const theme = { dark, lang: dark ? "zh-CN" : "en-US", wall: dark, tokens: { ...tokens, unknown: "ignore" } };
      const url = await bridgeUrl(undefined, theme, service.port);
      expect(url.href.length).toBeLessThan(1800);
      expect(url.searchParams.has("t_unknown")).toBe(false);
      const response = await fetch(url, { headers: { Origin: "null" } });
      expect(response.headers.has("access-control-allow-origin")).toBe(false);
      const html = await response.text();
      const root = html.match(/<html [^>]+>/)[0];
      expect(root).toContain(dark ? 'lang="zh" data-theme="dark"' : 'lang="en" data-theme="light"');
      expect(root.includes("data-magpie-wall")).toBe(dark);
      for (const [key, value] of Object.entries(tokens)) {
        expect(url.searchParams.get("t_" + key)).toBe(value);
        expect(root.replaceAll("&quot;", '"')).toContain("--magpie-" + key + ": " + value + ";");
      }
      const frame = openSidebar(html);
      expect(frame.get("pageTitle").textContent).toBe(dark ? "Agent 插件" : "Agent Plugins");
      expect(frame.get("addBtn").textContent).toBe(dark ? "+ 添加插件源" : "+ Add plugin source");
    }
  } finally {
    await service.close();
  }
});

test("a long custom font can cross the proxy without enlarging its HTTP request or losing routing data", async () => {
  const font = '"' + "字体".repeat(280) + '", system-ui';
  const url = await bridgeUrl("/pages/agent/service/?mode=proxy#plugins", { tokens: { ...tokens, font } });
  expect(url.href.split("#")[0].length).toBeLessThanOrEqual(1800);
  expect(url.pathname).toBe("/pages/agent/service/");
  expect(url.searchParams.get("mode")).toBe("proxy");
  expect(url.hash.startsWith("#plugins&")).toBe(true);
  expect(new URLSearchParams(url.hash.slice(1)).get("t_font")).toBe(font);
  const html = renderAppHtml({ pageToken: "test", initialState: await makeManager().getSnapshot() });
  const frame = openSidebar(html, undefined, url.href);
  expect(frame.variables.get("--magpie-font")).toBe(font);
});

test("a parent theme update applies in place and preserves the open draft", async () => {
  const html = renderAppHtml({ pageToken: "test", initialState: await makeManager().getSnapshot() });
  const calls = [];
  const frame = openSidebar(html, (url) => calls.push(url));
  frame.get("addBtn").listeners.click();
  frame.get("srcInput").value = "unsaved/repo";
  const theme = { dark: false, wall: true, tokens: { ...tokens, other: "ignored" } };
  frame.theme(theme, {});
  expect(frame.variables.size).toBe(0);
  frame.theme(theme);
  expect(frame.root.dataset.theme).toBe("light");
  expect(frame.root["data-magpie-wall"]).toBe(true);
  expect(frame.variables.size).toBe(16);
  for (const [key, value] of Object.entries(tokens)) {
    expect(frame.variables.get("--magpie-" + key)).toBe(value);
  }
  frame.theme({ dark: true, tokens: { accent: "#ffeebb" } });
  expect(frame.root.dataset.theme).toBe("dark");
  expect(frame.root["data-magpie-wall"]).toBe(false);
  expect([...frame.variables]).toEqual([["--magpie-accent", "#ffeebb"]]);
  expect(frame.get("addModal").open).toBe(true);
  expect(frame.get("srcInput").value).toBe("unsaved/repo");
  expect(frame.location.reloads).toBe(0);
  expect(calls).toEqual([]);
});

test("theme values cannot inject styles, attributes or script into the streamed document", async () => {
  const html = renderAppHtml({
    pageToken: '</script><script>bad()</script>-->\u2028\u2029',
    tokens: {
      bg: 'red; background:url(https://invalid.example/)', font: '" onload="bad()"',
      card: '</style><script>bad()</script>', line: 'url(file:///C:/private)',
      red: '#fff/*', bad: '#bad', code: '"等距字体", monospace',
    },
    initialState: await makeManager().getSnapshot(),
  });
  expect(html.match(/<html [^>]+>/)[0]).toContain('style="--magpie-code: &quot;等距字体&quot;, monospace;"');
  expect(html.match(/<\/?script>/g)).toEqual(["<script>", "</script>"]);
  expect(/<!--|-->|[\u2028\u2029]/.test(html)).toBe(false);
  expect(openSidebar(html).get("pluginList").innerHTML).toContain("altair-mode");
});

function makeManager() {
  const store = {
    listTracked: () => ({}),
    getSettings: () => ({ checkIntervalHours: 6, showBuiltin: false, defaultPolicy: "auto" }),
    getLogs: () => [],
  };
  const hosts = ["antigravity", "codex"].map((id) => ({
    id,
    async detect() { return { id, label: id, available: true }; },
    async list() {
      return [{
        name: "altair-mode", version: "2.4.1", enabled: true,
        description: '<!--</script><script>throw "unexpected"</script>-->\u2028\u2029',
        installPath: "private-install-path", skills: ["private-skill-name"], mcpServers: ["private-server-name"],
      }];
    },
  }));
  return new PluginManager({ hosts, store });
}

test("the Chinese sidebar shows the discovered card even if WebView fetch never settles", async () => {
  const service = await startService({ port: 0, manager: makeManager(), enableScheduler: false });
  try {
    const res = await fetch(`http://127.0.0.1:${service.port}/?lang=zh&theme=light`, { headers: { Origin: "null" } });
    expect(res.status).toBe(200);
    expect(res.headers.get("access-control-allow-origin")).toBeNull();
    const html = await res.text();
    const requests = [];
    const { get } = openSidebar(html, (url) => { requests.push(url); return new Promise(() => {}); });
    expect(requests).toEqual([]);
    const cards = get("pluginList").innerHTML;
    expect(cards).toContain('<div class="plugin-name">altair-mode');
    expect(cards).toContain("未纳管");
    expect(cards.match(/<div class="host-stats">/g)).toHaveLength(2);
    expect(cards.match(/v2\.4\.1<\/code>/g)).toHaveLength(2);
    expect(cards.match(/1 项技能/g)).toHaveLength(2);
    expect(cards.match(/1 个 MCP/g)).toHaveLength(2);
    expect(get("intervalSelect").value).toBe("6");
    expect(get("hostStrip").innerHTML).toContain("已就绪");
    expect(cards).toContain("&lt;/script&gt;");
    expect(cards).toContain("--&gt;\u2028\u2029");
    expect(/<!--|-->|[\u2028\u2029]/.test(html)).toBe(false);
    expect(html.match(/<\/?script>/g)).toEqual(["<script>", "</script>"]);
    expect(html).not.toContain("private-install-path");
    expect(html).not.toContain("private-skill-name");
    expect(html).not.toContain("private-server-name");
  } finally {
    await service.close();
  }
});

test("the sync badge requires every selected host to have the upstream version", async () => {
  const manager = makeManager();
  manager.store.listTracked = () => ({
    "altair-mode": { hosts: ["antigravity", "codex"], policy: "notify", latestVersion: "2.4.1" },
  });
  const snapshot = await manager.getSnapshot();
  const cards = () => openSidebar(renderAppHtml({ pageToken: "test", initialState: snapshot }))
    .get("pluginList").innerHTML;
  expect(cards()).toContain("In sync");
  delete snapshot.plugins[0].hosts.codex;
  expect(cards()).not.toContain("In sync");
  expect(cards()).toContain('data-host="codex">Install</button>');
  snapshot.plugins[0].targetHosts = ["antigravity"];
  expect(cards()).toContain("In sync");
});

test("the source editor ignores a late preview and escapes untrusted manifest content", async () => {
  const html = renderAppHtml({ pageToken: "test", initialState: await makeManager().getSnapshot() });
  const slow = Promise.withResolvers();
  const calls = [];
  const { get } = openSidebar(html, (url, options) => {
    calls.push([options.method, new URL(url).pathname, JSON.parse(options.body).source]);
    if (calls.length === 1) return slow.promise;
    return Response.json({
      name: "new", version: "1.0", description: '<img src=x onerror="bad()">', marketplace: { name: "<script>" },
    });
  }, "https://example.invalid/page/service/");
  get("addBtn").listeners.click();
  await get("savePluginBtn").listeners.click();
  expect(get("modalError").hidden).toBe(false);
  get("srcInput").value = "old/source";
  const pending = get("inspectBtn").listeners.click();
  get("srcInput").value = "new/source";
  get("srcInput").listeners.input();
  await get("inspectBtn").listeners.click();
  slow.resolve(Response.json({ name: "old" }));
  await pending;
  expect(get("previewBox").innerHTML).toContain("<b>new</b>");
  expect(get("previewBox").innerHTML).toContain("&lt;img src=x onerror=&quot;bad()&quot;&gt;");
  expect(get("previewBox").innerHTML).toContain("&lt;script&gt;");
  expect(calls).toEqual([
    ["POST", "/page/service/api/plugins/inspect", "old/source"],
    ["POST", "/page/service/api/plugins/inspect", "new/source"],
  ]);
});

test("simultaneous page loads share one host scan and later visits see external changes", async () => {
  const manager = makeManager();
  const snapshot = await manager.getSnapshot();
  const scan = Promise.withResolvers();
  let scans = 0;
  manager.getSnapshot = async () => {
    scans++;
    return scans === 1 ? scan.promise : { ...snapshot, plugins: [] };
  };
  const service = await startService({ port: 0, manager, enableScheduler: false });
  const base = `http://127.0.0.1:${service.port}/`;
  try {
    // Both documents must start streaming before either CLI finishes.
    const signal = AbortSignal.timeout(2000);
    const responses = await Promise.all([fetch(base, { signal }), fetch(base + "index.html?lang=zh", { signal })]);
    expect(scans).toBe(1);
    scan.resolve(snapshot);
    for (const response of responses) {
      const { get } = openSidebar(await response.text());
      expect(get("pluginList").innerHTML).toContain('<div class="plugin-name">altair-mode');
    }
    const { get } = openSidebar(await (await fetch(base)).text());
    expect(scans).toBe(2);
    expect(get("pluginList").innerHTML).toContain("No third-party Agent Plugins found");
  } finally {
    scan.resolve(snapshot);
    await service.close();
  }
});

test("a failed first scan falls back to the authenticated state API under the proxy prefix", async () => {
  const manager = makeManager();
  const snapshot = await manager.getSnapshot();
  manager.getSnapshot = async () => { throw new Error("temporary scan failure"); };
  const service = await startService({ port: 0, manager, enableScheduler: false });
  try {
    const html = await (await fetch(`http://127.0.0.1:${service.port}/index.html`)).text();
    const requests = [];
    const { get } = openSidebar(html, async (url, options) => {
      requests.push([url, options.headers["X-Plugin-Token"] === service.pageToken]);
      return Response.json(snapshot);
    }, "https://example.invalid/magpie/service/?lang=en");
    await settle();
    expect(requests).toEqual([["https://example.invalid/magpie/service/api/state", true]]);
    expect(get("pluginList").innerHTML).toContain('<div class="plugin-name">altair-mode');
    expect(get("loadError").hidden).toBe(true);
  } finally {
    await service.close();
  }
});

test("Magpie visibility, document visibility and focus only refresh state, coalescing simultaneous events", async () => {
  const snapshot = await makeManager().getSnapshot();
  const html = renderAppHtml({ pageToken: "test", initialState: snapshot });
  const calls = [];
  const frame = openSidebar(html, async (url, options) => {
    calls.push([new URL(url).pathname, options.method, options.headers["X-Plugin-Token"]]);
    return Response.json({ ...snapshot, plugins: [] });
  });
  frame.visible(false);
  frame.visible(true, {});
  frame.focus();
  frame.visibility(true);
  frame.focus();
  expect(calls).toEqual([]);
  frame.visibility(false);
  frame.visible(true);
  frame.focus();
  await settle();
  expect(frame.get("pluginList").innerHTML).toContain("No third-party Agent Plugins found");
  frame.focus();
  await settle();
  frame.visible(true);
  await settle();
  expect(calls).toEqual(Array(3).fill(["/api/state", "GET", "test"]));
  expect(frame.location.reloads).toBe(0);
});

test("opening during a background check reads its completion without starting another check or upgrade", async () => {
  const manager = makeManager();
  manager.store.listTracked = () => ({
    "altair-mode": { policy: "auto", latestVersion: "2.5.0", hosts: ["antigravity", "codex"] },
  });
  const calls = [];
  manager.checkUpdates = () => calls.push("check");
  manager.syncPlugin = () => calls.push("upgrade");
  manager.inFlight.add("__check_all__");
  const service = await startService({ port: 0, manager, enableScheduler: false });
  try {
    const base = "http://127.0.0.1:" + service.port + "/";
    const html = await (await fetch(base)).text();
    const timers = [];
    const frame = openSidebar(html, async (url, options) => {
      calls.push([options.method, new URL(url).pathname]);
      return Response.json(await manager.getSnapshot());
    }, base, (fn) => timers.push(fn));
    expect(frame.get("pluginList").innerHTML).toContain("Update available");
    expect(frame.get("checkAllBtn").disabled).toBe(true);
    expect(timers).toHaveLength(1);
    manager.inFlight.clear();
    timers.shift()();
    await settle();
    expect(frame.get("checkAllBtn").disabled).toBe(false);
    expect(timers).toHaveLength(0);
    expect(calls).toEqual([["GET", "/api/state"]]);
  } finally {
    await service.close();
  }
});

test("a busy sidebar defers its next read until the source dialog closes", async () => {
  const snapshot = await makeManager().getSnapshot();
  const html = renderAppHtml({ pageToken: "test", initialState: { ...snapshot, checkingAll: true } });
  const calls = [];
  const timers = [];
  const frame = openSidebar(html, async (url, options) => {
    calls.push([options.method, new URL(url).pathname]);
    return Response.json(snapshot);
  }, undefined, (fn) => timers.push(fn));
  const { get } = frame;
  get("addBtn").listeners.click();
  get("srcInput").value = "draft/plugin";
  timers.shift()();
  frame.visible(true);
  frame.focus();
  expect(calls).toEqual([]);
  expect(get("srcInput").value).toBe("draft/plugin");
  get("addModal").listeners.cancel({ preventDefault() {} });
  await settle();
  expect(get("addModal").open).toBe(false);
  expect(get("checkAllBtn").disabled).toBe(false);
  expect(calls).toEqual([["GET", "/api/state"]]);
});

test("failed toolbar changes restore the saved interval and built-in filter", async () => {
  const html = renderAppHtml({ pageToken: "test", initialState: await makeManager().getSnapshot() });
  const calls = [];
  const { get } = openSidebar(html, async (url, options) => {
    calls.push([options.method, new URL(url).pathname, JSON.parse(options.body)]);
    throw new Error("Settings unavailable");
  });
  get("intervalSelect").value = "24";
  await get("intervalSelect").listeners.change();
  get("showBuiltin").checked = true;
  await get("showBuiltin").listeners.change();
  expect(get("intervalSelect").value).toBe("6");
  expect(get("showBuiltin").checked).toBe(false);
  expect(get("toast").textContent).toBe("Settings unavailable");
  expect(calls).toEqual([
    ["PATCH", "/api/settings", { checkIntervalHours: 24 }],
    ["PATCH", "/api/settings", { showBuiltin: true }],
  ]);
});

test("a stalled manual check has a timeout, keeps the cards and never repeats the write", async () => {
  const html = renderAppHtml({ pageToken: "test", initialState: await makeManager().getSnapshot() });
  const calls = [];
  const frame = openSidebar(html, async (url, options) => {
    calls.push([options.method, new URL(url).pathname, options.signal instanceof AbortSignal]);
    throw new DOMException("timed out", "TimeoutError");
  });
  await frame.get("checkAllBtn").listeners.click();
  expect(calls).toEqual([["POST", "/api/check", true]]);
  expect(frame.get("checkAllBtn").disabled).toBe(false);
  expect(frame.get("loadMessage").textContent).toContain("still");
  expect(frame.get("pluginList").innerHTML).toContain("altair-mode");
  expect(frame.location.reloads).toBe(0);
});

test("a delayed focus scan cannot overwrite a newer edit, and a failed read keeps the cards", async () => {
  const snapshot = await makeManager().getSnapshot();
  const html = renderAppHtml({ pageToken: "test", initialState: snapshot });
  const scan = Promise.withResolvers();
  const methods = [];
  const frame = openSidebar(html, async (_, { method }) => {
    methods.push(method);
    if (methods.length === 1) return scan.promise;
    if (method === "PATCH") return Response.json({ settings: { checkIntervalHours: 12 } });
    throw new TypeError("Failed to fetch");
  });
  frame.focus();
  const interval = frame.get("intervalSelect");
  interval.value = "12";
  await interval.listeners.change();
  scan.resolve(Response.json({ ...snapshot, plugins: [] }));
  await settle();
  expect(interval.value).toBe("12");
  frame.visible(true);
  await settle();
  expect(frame.get("loadError").hidden).toBe(false);
  expect(frame.get("pluginList").innerHTML).toContain("altair-mode");
  expect(frame.location.reloads).toBe(0);
  expect(methods).toEqual(["GET", "PATCH", "GET"]);
});

test("a retained frame recovers once on 401, even when a fresh page also gets 401 and storage is unavailable", async () => {
  const snapshot = await makeManager().getSnapshot();
  const html = renderAppHtml({ pageToken: "old", initialState: snapshot });
  const href = "https://example.invalid/magpie/service/?lang=zh&theme=dark#plugins";
  const frame = openSidebar(html, unauthorized, href);
  frame.visible(true);
  frame.focus();
  await settle();
  expect(frame.location.reloads).toBe(1);
  const next = new URL(frame.location.href);
  expect(next.pathname).toBe("/magpie/service/");
  expect(next.searchParams.get("lang")).toBe("zh");
  expect(next.searchParams.get("theme")).toBe("dark");
  expect(next.hash).toBe("#plugins");
  expect(next.href).not.toContain("old");

  // A failed scan falls back to GET immediately on every load. A per-document
  // boolean alone would cause unbounded navigation here.
  const fallback = renderAppHtml({ pageToken: "still-invalid" });
  const retry = openSidebar(fallback, unauthorized, next.href);
  await settle();
  retry.visible(true);
  retry.focus();
  await settle();
  expect(retry.location.reloads).toBe(0);
  expect(retry.get("loadError").hidden).toBe(false);
  expect(retry.get("loadMessage").textContent).toContain("expired");
  retry.get("retryLoadBtn").listeners.click();
  expect(retry.location.reloads).toBe(1);

  // After a confirmed authenticated read a later restart can recover again.
  let stale = false;
  const fresh = openSidebar(renderAppHtml({ pageToken: "fresh", initialState: snapshot }), async (_, options) =>
    !stale && options.headers["X-Plugin-Token"] === "fresh" ? Response.json(snapshot) : unauthorized(), next.href);
  fresh.focus();
  await settle();
  expect(fresh.location.reloads).toBe(0);
  stale = true;
  fresh.visibility(false);
  await settle();
  expect(fresh.location.reloads).toBe(1);
});

test("401 in a modal preserves the typed draft until close and never resubmits it", async () => {
  const html = renderAppHtml({ pageToken: "test", initialState: await makeManager().getSnapshot() });
  const calls = [];
  const frame = openSidebar(html, async (url, options) => {
    calls.push([new URL(url).pathname, options.method]);
    return unauthorized();
  });
  frame.get("addBtn").listeners.click();
  frame.get("srcInput").value = "draft/repo";
  frame.visible(true);
  frame.focus();
  await frame.get("savePluginBtn").listeners.click();
  expect(frame.location.reloads).toBe(0);
  expect(frame.get("srcInput").value).toBe("draft/repo");
  expect(frame.get("addModal").open).toBe(true);
  expect(frame.get("modalError").textContent).toContain("expired");
  expect(frame.get("savePluginBtn").disabled).toBe(false);
  frame.get("cancelModalBtn").listeners.click();
  expect(frame.location.reloads).toBe(1);
  expect(calls).toEqual([["/api/plugins", "POST"]]);
});

test("a rejected check releases the button and reloads once without retrying the write", async () => {
  const service = await startService({ port: 0, manager: makeManager(), enableScheduler: false });
  try {
    const html = await (await fetch(`http://127.0.0.1:${service.port}/?lang=zh`)).text();
    const calls = [];
    const post = Promise.withResolvers();
    const frame = openSidebar(html, async (url, options) => {
      calls.push([new URL(url).pathname, options.method, options.headers["X-Plugin-Token"] === service.pageToken]);
      if (options.method === "POST") await post.promise;
      return unauthorized();
    });
    const { get } = frame;
    const button = get("checkAllBtn");
    const checking = button.listeners.click();
    expect(button.disabled).toBe(true);
    frame.visible(false);
    frame.visible(true);
    frame.focus();
    expect(frame.location.reloads).toBe(0);
    post.resolve();
    await checking;
    expect(button.disabled).toBe(false);
    expect(button.textContent).toBe("检查更新");
    expect(get("pluginList").innerHTML).toContain('<div class="plugin-name">altair-mode');
    expect(get("loadError").hidden).toBe(false);
    expect(get("loadMessage").textContent).toContain("重新加载");
    expect(frame.location.reloads).toBe(1);
    expect(calls).toEqual([["/api/check", "POST", true]]);
  } finally {
    await service.close();
  }
});
