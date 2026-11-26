// screenshots: docs/screenshots/<key>.png exists for every variant, and scripts/screenshots.ts
// fails clearly (exit 1, readable message) when no browser can be found.
import { describe, expect, it } from "vitest";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { ROOT } from "../src/lib/palette.js";
import { BROWSER_ENV, browserCandidates, findBrowser, pngSize } from "../src/lib/browser.js";
import { inGitCheckout, variants } from "./helpers.js";

const DIR = path.join(ROOT, "docs", "screenshots");

describe("docs/screenshots", () => {
  it.each(variants.map((v) => [v.key]))("%s.png is a full-width PNG", (key) => {
    const file = path.join(DIR, `${key}.png`);
    expect(existsSync(file), `missing ${file}: run npm run screenshots`).toBe(true);
    const size = pngSize(readFileSync(file));
    expect(size, `${key}.png is not a PNG`).not.toBeNull();
    expect(size!.width).toBe(1448);
    expect(size!.height).toBeGreaterThan(1000);
  });

  it("holds exactly one PNG per variant", () => {
    const pngs = readdirSync(DIR).filter((f) => f.endsWith(".png")).sort();
    expect(pngs).toEqual(variants.map((v) => `${v.key}.png`).sort());
  });

  // Needs a git checkout; a "Download ZIP" copy has no .git, so the check is skipped there.
  it.skipIf(!inGitCheckout)("is committed to git", () => {
    const tracked = execFileSync("git", ["ls-files", "docs/screenshots"], { cwd: ROOT, encoding: "utf8" });
    for (const v of variants) expect(tracked).toContain(`docs/screenshots/${v.key}.png`);
  });
});

describe("findBrowser", () => {
  const env = { ProgramFiles: "C:\\PF", "ProgramFiles(x86)": "C:\\PF86", LOCALAPPDATA: "C:\\LA" };

  it("lists Edge and Chrome locations on every platform", () => {
    for (const p of ["win32", "darwin", "linux"] as const) {
      const c = browserCandidates(p, env).join("\n").toLowerCase();
      expect(c).toMatch(/edge/);
      expect(c).toMatch(/chrome/);
    }
  });

  it("returns the first existing candidate", () => {
    const edge = "C:\\PF86\\Microsoft\\Edge\\Application\\msedge.exe";
    expect(findBrowser("win32", env, (p) => p === edge)).toEqual({ ok: true, path: edge });
  });

  it("explains where it looked when nothing is installed", () => {
    const r = findBrowser("win32", env, () => false);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.message).toMatch(/no Chromium-based browser/);
    expect(r.message).toContain("msedge.exe");
    expect(r.message).toContain(BROWSER_ENV);
  });

  it("honours the override and does not fall back when it is missing", () => {
    expect(findBrowser("linux", { [BROWSER_ENV]: "/x/chrome" }, () => true)).toEqual({ ok: true, path: "/x/chrome" });
    const r = findBrowser("linux", { [BROWSER_ENV]: "/x/chrome" }, (p) => p !== "/x/chrome");
    expect(r.ok).toBe(false);
  });

  it("pngSize rejects non-PNG data", () => {
    expect(pngSize(Buffer.from("not a png at all, just some text"))).toBeNull();
  });
});

describe("npm run screenshots without a browser", () => {
  it("exits 1 with a clear message and writes nothing", () => {
    const tsx = path.join(ROOT, "node_modules", "tsx", "dist", "cli.mjs");
    const missing = path.join(ROOT, "no-such-dir", "no-browser.exe");
    const r = spawnSync(process.execPath, [tsx, "scripts/screenshots.ts"], {
      cwd: ROOT,
      encoding: "utf8",
      env: { ...process.env, [BROWSER_ENV]: missing },
      timeout: 60_000,
    });
    expect(r.status).toBe(1);
    expect(r.stderr).toContain(`${BROWSER_ENV} is set to`);
    expect(r.stderr).toContain(missing);
    expect(r.stdout).not.toMatch(/wrote/);
  }, 60_000);
});
