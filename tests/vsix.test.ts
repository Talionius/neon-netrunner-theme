// vsix-package: `npm run package:vscode` packages dist/vscode non-interactively into
// neon-netrunner-theme-0.2.0.vsix whose contents are only package.json, the themes, README and
// LICENSE (plus vsce's two metadata files), and the .vsix stays gitignored.
import { describe, expect, it } from "vitest";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { ROOT } from "../src/lib/palette.js";
import { VSIX_FILE } from "../src/generators/vscode.js";
import { buildAll } from "../src/build.js";
import { expectedVsixEntries, zipEntries } from "../src/lib/vsix.js";
import { inGitCheckout, variants } from "./helpers.js";

const pkg = JSON.parse(readFileSync(path.join(ROOT, "package.json"), "utf8"));
const TSX = path.join(ROOT, "node_modules", "tsx", "dist", "cli.mjs");

describe("vsix name", () => {
  it("is neon-netrunner-theme-0.2.0.vsix and package:vscode runs the packaging script", () => {
    expect(VSIX_FILE).toBe("neon-netrunner-theme-0.2.0.vsix");
    expect(pkg.scripts["package:vscode"]).toBe("tsx scripts/package-vscode.ts");
  });

  // Needs a git checkout; a "Download ZIP" copy has no .git, so the check is skipped there.
  it.skipIf(!inGitCheckout)("is gitignored and not tracked", () => {
    const ignored = spawnSync("git", ["check-ignore", "-q", VSIX_FILE], { cwd: ROOT });
    expect(ignored.status, `${VSIX_FILE} is not gitignored`).toBe(0);
    // Anywhere in the repo (the legacy 0.1.0 vsix fixture went away with retire-legacy).
    const tracked = execFileSync("git", ["ls-files", ":(glob)**/*.vsix"], { cwd: ROOT, encoding: "utf8" });
    expect(tracked.trim()).toBe("");
  });
});

describe("expectedVsixEntries", () => {
  it("lists package.json, README, LICENSE and one theme per variant, and no sources", () => {
    const want = expectedVsixEntries(buildAll());
    expect(want).toContain("extension/package.json");
    expect(want).toContain("extension/readme.md");
    expect(want).toContain("extension/LICENSE.txt");
    for (const v of variants) expect(want).toContain(`extension/themes/neon-netrunner-${v.key}-color-theme.json`);
    expect(want.filter((f) => f.startsWith("extension/themes/"))).toHaveLength(variants.length);
    expect(want).toHaveLength(5 + variants.length);
  });
});

describe("zipEntries", () => {
  it("rejects non-zip data", () => {
    expect(() => zipEntries(Buffer.from("not a zip at all, just some bytes......"))).toThrow(/not a zip/);
  });
});

describe("npm run package:vscode", () => {
  it("packages non-interactively and the vsix holds exactly the expected files", { timeout: 180_000 }, () => {
    const dir = mkdtempSync(path.join(tmpdir(), "netrunner-vsix-"));
    try {
      const out = path.join(dir, VSIX_FILE);
      const r = spawnSync(process.execPath, [TSX, "scripts/package-vscode.ts", "--no-build", "--out", out], {
        cwd: ROOT,
        stdio: ["ignore", "pipe", "pipe"], // no stdin: any prompt would fail instead of hanging
        encoding: "utf8",
        timeout: 170_000,
      });
      expect(r.status, `package:vscode failed:\n${r.stdout}\n${r.stderr}`).toBe(0);
      const entries = zipEntries(readFileSync(out)).sort();
      expect(entries).toEqual(expectedVsixEntries(buildAll()));
      for (const e of entries) expect(e, `source file in vsix: ${e}`).not.toMatch(/\.(ts|lua|map|toml|itermcolors)$|^extension\/(src|node_modules|\.vscode)\//);
      expect(r.stdout).toContain(`packaged ${out}`);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
