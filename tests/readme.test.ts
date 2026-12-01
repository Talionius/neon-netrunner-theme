// readme-install: README.md has one install section per app with exact commands, no stale
// build.js / OneDrive instructions, and dist/vscode/README.md shows the same VS Code steps.
import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { ROOT } from "../src/lib/palette.js";
import { VSCODE_INSTALL, VSIX_FILE, EXTENSION } from "../src/generators/vscode.js";
import { tomlName } from "../src/generators/wezterm.js";
import { itermName } from "../src/generators/iterm2.js";
import { WT_FRAGMENT } from "../src/generators/windows-terminal.js";
import { PS_FILE } from "../src/generators/powershell.js";
import { ghosttyName } from "../src/generators/ghostty.js";
import { terminalAppName } from "../src/generators/terminal-app.js";
import { defaultKey, readDist, variants } from "./helpers.js";

const readme = readFileSync(path.join(ROOT, "README.md"), "utf8").replace(/\r\n/g, "\n");
const vscodeReadme = readDist("vscode", "README.md");
const pkg = JSON.parse(readFileSync(path.join(ROOT, "package.json"), "utf8"));

/** The body of a `### <title>` section under `## Install`, up to the next heading of level <= 3. */
function installSection(title: string): string {
  const install = readme.split(/^## Install$/m)[1]?.split(/^## /m)[0];
  expect(install, "README has no '## Install' section").toBeDefined();
  const parts = install!.split(/^### /m).slice(1);
  const hits = parts.filter((p) => p.split("\n")[0].trim() === title);
  expect(hits, `README needs exactly one '### ${title}' install section`).toHaveLength(1);
  return hits[0];
}
const codeBlocks = (s: string) => [...s.matchAll(/^```\w*\n([\s\S]*?)^```$/gm)].map((m) => m[1]);
const code = (s: string) => codeBlocks(s).join("\n");

describe("README install sections", () => {
  it("has exactly one section per app, each with a code block", () => {
    const install = readme.split(/^## Install$/m)[1].split(/^## /m)[0];
    const titles = [...install.matchAll(/^### (.+)$/gm)].map((m) => m[1].trim());
    expect(titles).toEqual(["VS Code", "Claude Code", "WezTerm", "Windows Terminal", "PowerShell", "iTerm2", "Terminal.app", "Ghostty"]);
    for (const t of titles) expect(codeBlocks(installSection(t)).length, t).toBeGreaterThan(0);
  });

  it("VS Code: packages and installs the vsix by its exact file name", () => {
    const c = code(installSection("VS Code"));
    expect(VSIX_FILE).toBe(`${EXTENSION.name}-${pkg.version}.vsix`);
    expect(c).toContain("npm run package:vscode");
    expect(c).toContain(`code --install-extension ${VSIX_FILE}`);
  });

  it("Claude Code: install:claude, then /theme", () => {
    const s = installSection("Claude Code");
    expect(code(s)).toContain("npm run install:claude");
    expect(s).toContain("/theme");
    expect(s).toContain("~/.claude/themes");
  });

  it("WezTerm: full config via dofile and the color_scheme_dirs snippet with every scheme name", () => {
    const s = installSection("WezTerm");
    const c = code(s);
    expect(c).toMatch(/NETRUNNER_DIR = ".*\/dist\/wezterm"/);
    expect(c).toContain('return dofile(NETRUNNER_DIR .. "/wezterm.lua")');
    expect(c).toMatch(/config\.color_scheme_dirs = \{ ".*\/dist\/wezterm" \}/);
    for (const v of variants) {
      expect(c, v.name).toContain(`"${v.name}"`);
      expect(readDist("wezterm", tomlName(v, defaultKey))).toContain(`name = "${v.name}"`);
      expect(s, `NETRUNNER_VARIANT value ${v.key}`).toContain(`\`${v.key}\``);
    }
    expect(s).toContain("Ctrl+Alt+T");
  });

  it("iTerm2: opens every generated .itermcolors file", () => {
    const c = code(installSection("iTerm2"));
    for (const v of variants) {
      const f = `dist/iterm2/${itermName(v, defaultKey)}`;
      expect(existsSync(path.join(ROOT, f)), f).toBe(true);
      expect(c, f).toContain(`open ${f}`);
    }
  });
});

describe("README references", () => {
  it.each([
    ["README.md", readme],
    ["dist/vscode/README.md", vscodeReadme],
  ])("%s has no build.js or OneDrive references", (_, text) => {
    expect(text).not.toMatch(/build\.js/i);
    expect(text).not.toMatch(/onedrive/i);
    expect(text).not.toMatch(/C:[\\/]Users/i);
  });

  it("every npm run script it mentions exists", () => {
    const used = [...readme.matchAll(/npm run ([\w:-]+)/g)].map((m) => m[1]);
    expect(used.length).toBeGreaterThan(0);
    for (const s of used) expect(pkg.scripts, s).toHaveProperty(s);
  });

  it("every repo path it mentions exists", () => {
    const refs = [...readme.matchAll(/\b((?:dist|docs|palette|scripts|src)\/[\w./<>-]*[\w>])/g)].map((m) => m[1]);
    const concrete = refs.filter((r) => !r.includes("<"));
    expect(concrete.length).toBeGreaterThan(0);
    for (const r of concrete) expect(existsSync(path.join(ROOT, r)), r).toBe(true);
  });

  it("shows a screenshot and names every variant", () => {
    for (const v of variants) {
      expect(readme).toContain(`](docs/screenshots/${v.key}.png)`);
      expect(readme).toContain(v.name);
    }
  });
});

describe("dist/vscode/README.md", () => {
  it("shows the same VS Code install steps as README.md", () => {
    expect(VSCODE_INSTALL).toContain(`code --install-extension ${VSIX_FILE}`);
    expect(vscodeReadme).toContain(VSCODE_INSTALL);
    expect(installSection("VS Code").trim()).toBe(`VS Code\n\n${VSCODE_INSTALL}`);
  });
});

describe("README install sections for the terminal targets", () => {
  const section = (title: string) => {
    const install = readme.split(/^## Install$/m)[1].split(/^## /m)[0];
    return install.split(/^### /m).find((p) => p.split("\n")[0].trim() === title)!;
  };
  it("Windows Terminal: install script, fragment folder and the scheme picker", () => {
    const s = section("Windows Terminal");
    expect(code(s)).toContain("npm run install:windows-terminal");
    expect(s).toContain(`dist/windows-terminal/${WT_FRAGMENT}`);
    expect(s).toContain("Fragments");
    const schemes = JSON.parse(readDist("windows-terminal", WT_FRAGMENT)).schemes.map((x: { name: string }) => x.name);
    expect(schemes).toEqual(variants.map((v) => v.name));
  });
  it("PowerShell: dot-sources the generated script and names every variant key", () => {
    const s = section("PowerShell");
    expect(code(s)).toMatch(new RegExp(`^\. ".*/dist/powershell/${PS_FILE}"$`, "m"));
    for (const v of variants) expect(s, v.key).toContain(`\`${v.key}\``);
    expect(s).toContain("NETRUNNER_VARIANT");
  });
  it("Terminal.app: opens the .terminal files and names every profile", () => {
    const s = section("Terminal.app");
    expect(code(s)).toContain("open dist/terminal-app/*.terminal");
    for (const v of variants) expect(existsSync(path.join(ROOT, "dist", "terminal-app", terminalAppName(v))), terminalAppName(v)).toBe(true);
  });
  it("Ghostty: install script and a theme line for every generated theme name", () => {
    const s = section("Ghostty");
    expect(code(s)).toContain("npm run install:ghostty");
    for (const v of variants) {
      expect(existsSync(path.join(ROOT, "dist", "ghostty", "themes", ghosttyName(v))), ghosttyName(v)).toBe(true);
      expect(code(s), ghosttyName(v)).toContain(ghosttyName(v));
    }
    expect(code(s)).toContain(`theme = ${ghosttyName(variants[0])}`);
  });
});
