import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { compareVersion, isNewerVersion, parseVersion } from "../src/semver.mjs";
import {
  isValidPluginName,
  normalizeMarketplaceManifest,
  normalizePluginManifest,
  readMarketplaceDirectory,
  readPluginDirectory,
} from "../src/manifest.mjs";
import { inspectSource, parseSourceSpec } from "../src/source.mjs";

function makeTempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "magpie-ap-test-"));
}

describe("semver", () => {
  test("parses and compares versions deterministically", () => {
    expect(parseVersion("2.4.1")).toMatchObject({ major: 2, minor: 4, patch: 1 });
    expect(compareVersion("1.0.2", "2.4.1")).toBe(-1);
    expect(compareVersion("2.4.1", "2.4.1")).toBe(0);
    expect(compareVersion("2.5.0", "2.4.1")).toBe(1);
    expect(compareVersion("2.0.0-alpha.1", "2.0.0")).toBe(-1);
    expect(isNewerVersion("2.4.1", "1.0.2")).toBe(true);
    expect(isNewerVersion("2.4.1", "2.4.1")).toBe(false);
    expect(isNewerVersion("1.0.0", "2.4.1")).toBe(false);
  });
});

describe("manifest", () => {
  test("validates plugin names and rejects traversal or flag injection", () => {
    expect(isValidPluginName("altair-mode")).toBe(true);
    expect(isValidPluginName("my.plugin_1")).toBe(true);
    expect(isValidPluginName("-evil")).toBe(false);
    expect(isValidPluginName("../escape")).toBe(false);
    expect(isValidPluginName("a..b")).toBe(false);
  });

  test("reads Agent Plugins 1.0.0 directory with skills and mcp.json", () => {
    const dir = makeTempDir();
    try {
      fs.writeFileSync(
        path.join(dir, "plugin.json"),
        JSON.stringify({
          $schema: "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json",
          name: "demo-plugin",
          version: "1.2.3",
          description: "Demo bundle",
          repository: "https://github.com/example/demo-plugin",
        }),
      );
      fs.mkdirSync(path.join(dir, "skills", "alpha"), { recursive: true });
      fs.writeFileSync(path.join(dir, "skills", "alpha", "SKILL.md"), "# alpha\n");
      fs.writeFileSync(
        path.join(dir, "mcp.json"),
        JSON.stringify({ mcpServers: { demo: { command: "node", args: ["server.mjs"] } } }),
      );

      const meta = readPluginDirectory(dir);
      expect(meta.name).toBe("demo-plugin");
      expect(meta.version).toBe("1.2.3");
      expect(meta.spec).toBe("agent-plugins-1.0");
      expect(meta.skills).toEqual(["alpha"]);
      expect(meta.mcpServers).toEqual(["demo"]);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  test("reads marketplace.json and blocks path traversal entries", () => {
    const mkt = normalizeMarketplaceManifest({
      name: "demo-market",
      plugins: [
        { name: "good-one", source: "./plugins/good-one" },
        { name: "bad-one", source: "../../etc" },
      ],
    });
    expect(mkt.name).toBe("demo-market");
    expect(mkt.plugins).toHaveLength(1);
    expect(mkt.plugins[0]).toMatchObject({ name: "good-one", path: "plugins/good-one" });
  });

  test("rejects malformed plugin manifest", () => {
    expect(() => normalizePluginManifest({ name: "-bad" })).toThrow();
    expect(() => normalizePluginManifest([])).toThrow();
  });
});

describe("source parsing & inspection", () => {
  test("parses GitHub tree URL, shorthand, and local path", () => {
    const tree = parseSourceSpec("https://github.com/yuanv4/altair-mode/tree/release/plugins/altair-mode");
    expect(tree).toMatchObject({
      kind: "github",
      owner: "yuanv4",
      repo: "altair-mode",
      ref: "release",
      subpath: "plugins/altair-mode",
    });

    const short = parseSourceSpec("yuanv4/altair-mode@release");
    expect(short).toMatchObject({
      kind: "github",
      owner: "yuanv4",
      repo: "altair-mode",
      ref: "release",
      subpath: "",
    });

    expect(() => parseSourceSpec("http://github.com/yuanv4/altair-mode")).toThrow(/https/i);
    expect(() =>
      parseSourceSpec("https://github.com/yuanv4/altair-mode/tree/release/../secret"),
    ).toThrow(/Unsafe subpath|Invalid/);
  });

  test("inspects GitHub marketplace & plugin.json over HTTP without cloning", async () => {
    const fakeFetch = async (url) => {
      const u = String(url);
      if (u.endsWith("/release/plugins/altair-mode/plugin.json")) {
        return new Response(
          JSON.stringify({
            $schema: "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json",
            name: "altair-mode",
            version: "2.4.1",
            description: "Altair Mode",
          }),
          { status: 200 },
        );
      }
      if (u.endsWith("/release/.agents/plugins/marketplace.json")) {
        return new Response(
          JSON.stringify({
            name: "altair-mode",
            plugins: [{ name: "altair-mode", source: "./plugins/altair-mode" }],
          }),
          { status: 200 },
        );
      }
      return new Response("Not found", { status: 404 });
    };

    const res = await inspectSource(
      "https://github.com/yuanv4/altair-mode/tree/release/plugins/altair-mode",
      { fetchImpl: fakeFetch },
    );
    expect(res.manifest.name).toBe("altair-mode");
    expect(res.manifest.version).toBe("2.4.1");
    expect(res.marketplace?.name).toBe("altair-mode");
  });

  test("inspects local marketplace directory", async () => {
    const root = makeTempDir();
    try {
      fs.mkdirSync(path.join(root, ".agents", "plugins"), { recursive: true });
      fs.writeFileSync(
        path.join(root, ".agents", "plugins", "marketplace.json"),
        JSON.stringify({
          name: "local-mkt",
          plugins: [{ name: "sample", source: "./plugins/sample" }],
        }),
      );
      fs.mkdirSync(path.join(root, "plugins", "sample"), { recursive: true });
      fs.writeFileSync(
        path.join(root, "plugins", "sample", "plugin.json"),
        JSON.stringify({ name: "sample", version: "0.3.0" }),
      );

      expect(readMarketplaceDirectory(root)?.name).toBe("local-mkt");
      const inspected = await inspectSource(root);
      expect(inspected.manifest.name).toBe("sample");
      expect(inspected.manifest.version).toBe("0.3.0");
      expect(inspected.marketplace?.name).toBe("local-mkt");
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
});
