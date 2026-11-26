// Validity: each target's output is well-formed for the app that loads it.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import * as plist from "plist";
import { parse as parseToml } from "smol-toml";
import { ITERM_REQUIRED_KEYS } from "../src/generators/iterm2.js";
import { ROOT } from "../src/lib/palette.js";
import { paths, readDist, variants } from "./helpers.js";

const HEX = /^#[0-9a-f]{6}([0-9a-f]{2})?$/i;
const VSCODE_KEYS = new Set<string>(
  JSON.parse(readFileSync(path.join(ROOT, "tests/fixtures/vscode-color-keys.json"), "utf8")).keys,
);
// Claude Code override tokens per code.claude.com/docs/en/terminal-config ("Match the color theme").
const CLAUDE_TOKENS = new Set([
  "claude", "text", "inverseText", "inactive", "subtle", "suggestion", "permission", "remember",
  "success", "error", "warning", "merged",
  "promptBorder", "planMode", "autoAccept", "bashBorder", "ide", "fastMode", "effortUltra",
  "diffAdded", "diffRemoved", "diffAddedDimmed", "diffRemovedDimmed", "diffAddedWord", "diffRemovedWord",
  "userMessageBackground", "userMessageBackgroundHover", "bashMessageBackgroundColor", "memoryBackgroundColor",
  "selectionBg", "composerSidebarBackground",
  "rate_limit_fill", "rate_limit_empty", "briefLabelYou", "briefLabelClaude",
  "claudeShimmer", "warningShimmer", "permissionShimmer", "promptBorderShimmer", "inactiveShimmer", "fastModeShimmer",
  ...["red", "blue", "green", "yellow", "purple", "orange", "pink", "cyan"].map((c) => `${c}_FOR_SUBAGENTS_ONLY`),
  ...["red", "orange", "yellow", "green", "blue", "indigo", "violet"].flatMap((c) => [`rainbow_${c}`, `rainbow_${c}_shimmer`]),
]);

describe("vscode extension", () => {
  const manifest = JSON.parse(readDist("vscode", "package.json"));
  it("manifest keeps the installed extension identity", () => {
    expect(manifest.name).toBe("neon-netrunner-theme");
    expect(manifest.publisher).toBe("local");
    expect(manifest.engines.vscode).toBeTruthy();
    expect(manifest.contributes.themes.map((t: { label: string }) => t.label)).toEqual(variants.map((v) => v.name));
  });
  it.each(variants.map((v) => [v.key, v] as const))("%s theme uses only valid workbench keys", (_k, v) => {
    const theme = JSON.parse(readDist(...paths(v).vscode));
    const unknown = Object.keys(theme.colors).filter((k) => !VSCODE_KEYS.has(k));
    expect(unknown, `unknown workbench color keys: ${unknown.join(", ")}`).toEqual([]);
    const bad = Object.entries(theme.colors).filter(([, c]) => !HEX.test(c as string));
    expect(bad, `non-hex values: ${JSON.stringify(bad)}`).toEqual([]);
    expect(theme.type).toBe("dark");
    expect(Array.isArray(theme.tokenColors) && theme.tokenColors.length).toBeTruthy();
    for (const t of theme.tokenColors) {
      expect(t.scope, JSON.stringify(t)).toBeTruthy();
      for (const c of [t.settings.foreground, t.settings.background].filter(Boolean)) expect(c).toMatch(HEX);
    }
    expect(Object.keys(theme.semanticTokenColors).length).toBeGreaterThan(0);
  });
  it("every contributed theme path exists", () => {
    for (const t of manifest.contributes.themes) expect(() => readDist("vscode", t.path)).not.toThrow();
  });
});

describe.each(variants.map((v) => [v.key, v] as const))("iterm2 %s", (_k, v) => {
  it("parses as a plist with every required key as float sRGB", () => {
    const doc = plist.parse(readDist(...paths(v).iterm)) as Record<string, Record<string, unknown>>;
    for (const key of ITERM_REQUIRED_KEYS) {
      const c = doc[key];
      expect(c, `missing "${key}"`).toBeTruthy();
      for (const comp of ["Red Component", "Green Component", "Blue Component", "Alpha Component"]) {
        const n = c[comp] as number;
        expect(typeof n === "number" && n >= 0 && n <= 1, `${key}.${comp} = ${n}`).toBe(true);
      }
      expect(c["Color Space"]).toBe("sRGB");
    }
  });
});

describe.each(variants.map((v) => [v.key, v] as const))("wezterm %s", (_k, v) => {
  it("TOML has metadata, 8 ansi and 8 brights", () => {
    const t = parseToml(readDist(...paths(v).toml)) as { metadata: { name: string }; colors: Record<string, unknown> };
    expect(t.metadata.name).toBe(v.name);
    const ansi = t.colors.ansi as string[];
    const brights = t.colors.brights as string[];
    expect(ansi).toHaveLength(8);
    expect(brights).toHaveLength(8);
    for (const c of [...ansi, ...brights, t.colors.foreground, t.colors.background]) expect(c).toMatch(HEX);
  });
});

describe.each(variants.map((v) => [v.key, v] as const))("claude-code %s", (_k, v) => {
  it("uses the documented schema and tokens", () => {
    const t = JSON.parse(readDist(...paths(v).claude));
    expect(Object.keys(t).sort()).toEqual(["base", "name", "overrides"]);
    expect(["dark", "light", "dark-daltonized", "light-daltonized", "dark-ansi", "light-ansi"]).toContain(t.base);
    const unknown = Object.keys(t.overrides).filter((k) => !CLAUDE_TOKENS.has(k));
    expect(unknown, `unknown Claude Code tokens: ${unknown.join(", ")}`).toEqual([]);
    for (const [k, c] of Object.entries(t.overrides)) expect(c, k).toMatch(/^#[0-9a-f]{6}$/i);
  });
});
