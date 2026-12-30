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
    const classes = new Set();
    elements.set(id, {
      ...eventTarget(),
      innerHTML: "",
      focus() {},
      classList: {
        add: (name) => classes.add(name),
        remove: (name) => classes.delete(name),
        contains: (name) => classes.has(name),
      },
    });
  }
  const document = {
    ...eventTarget(),
    hidden: false,
    getElementById: (id) => elements.get(id),
    querySelectorAll: () => [],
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
  new Function("document", "window", "location", "fetch", "setTimeout", script)(
    document, window, location, fetch, timer,
  );
  return {
    get: document.getElementById,
    location,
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

test("the bridge uses direct loopback or the complete window.magpie.service prefix for state requests", async () => {
  const boot = readFileSync(new URL("../page/boot.js", import.meta.url), "utf8");
  const run = new Function("window", "document", "location", "setTimeout", boot);
  const snapshot = await makeManager().getSnapshot();
  const html = renderAppHtml({ pageToken: "test" });
  for (const [service, base] of [
    [undefined, "http://127.0.0.1:3495/"],
    ["/pages/agent/service/", "https://magpie.invalid/pages/agent/service/"],
    ["https://magpie.invalid/pages/agent/service", "https://magpie.invalid/pages/agent/service/"],
  ]) {
    const location = { href: "https://magpie.invalid/pages/agent/index.html", replace(url) { this.href = url; } };
    const magpie = { service, ready: Promise.resolve({ lang: "zh", dark: true }) };
    run({ magpie }, { documentElement: {}, getElementById: () => null }, location, () => {});
    await settle();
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
    // The URL placeholder in the "add" dialog also contains altair-mode.
    const cards = get("pluginList").innerHTML;
    expect(cards).toContain('<div class="plugin-name">altair-mode');
    expect(cards).toContain("未纳管");
    expect(cards.match(/v2\.4\.1 · 1 skills · 1 MCP/g)).toHaveLength(2);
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
  expect(frame.get("addModal").classList.contains("open")).toBe(true);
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
