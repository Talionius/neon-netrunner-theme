// Key-color snapshot per target and variant: replaces the legacy reproduction test (feature retire-legacy).
// It reads the committed dist/ output, so an accidental palette or generator change shows up as a named diff.
// If a color change is intentional, update ROWS below.
import { describe, expect, it } from "vitest";
import * as plist from "plist";
import { existsSync } from "node:fs";
import path from "node:path";
import { ROOT } from "../src/lib/palette.js";
import { resolveScope, type TokenRule } from "../src/lib/scopes.js";
import { paths, readDist, variants } from "./helpers.js";

const VSCODE_COLORS = [
  "editor.background",
  "editor.foreground",
  "activityBar.background",
  "statusBar.background",
  "statusBar.foreground",
  "editorCursor.foreground",
  "tab.activeBorder",
  "editor.selectionBackground",
] as const;
const VSCODE_TOKENS: Record<string, string[]> = {
  comment: ["source.ts", "comment.line.double-slash.ts"],
  keyword: ["source.ts", "keyword.control.flow.ts"],
  string: ["source.ts", "string.quoted.double.ts"],
  func: ["source.ts", "meta.function-call.ts", "entity.name.function.ts"],
  number: ["source.ts", "constant.numeric.decimal.ts"],
  type: ["source.ts", "meta.type.annotation.ts", "entity.name.type.ts"],
};
const CLAUDE_KEYS = ["claude", "text", "inactive", "suggestion", "success", "error", "warning", "promptBorder", "diffAdded", "diffRemoved", "userMessageBackground", "effortUltra"] as const;
const TERM_KEYS = ["foreground", "background", "cursor_bg", "selection_bg"] as const;
const ITERM_KEYS = ["Background Color", "Foreground Color", "Cursor Color", "Selection Color"] as const;

const hex2 = (n: number) => Math.round(n * 255).toString(16).padStart(2, "0");
const itermHex = (c: Record<string, number>) => `#${hex2(c["Red Component"])}${hex2(c["Green Component"])}${hex2(c["Blue Component"])}`;
const pick = <K extends string>(o: Record<string, string>, keys: readonly K[]) => Object.fromEntries(keys.map((k) => [k, o[k]]));

/** The key colors of one variant, read from dist/. */
function keyColors(v: (typeof variants)[number]) {
  const p = paths(v);
  const theme = JSON.parse(readDist(...p.vscode)) as { colors: Record<string, string>; tokenColors: TokenRule[] };
  const claude = JSON.parse(readDist(...p.claude)).overrides as Record<string, string>;
  const toml = readDist(...p.toml);
  const tomlStr = (k: string) => new RegExp(`^${k} = "(#[0-9a-f]{6})"$`, "m").exec(toml)?.[1];
  const tomlList = (k: string) => (new RegExp(`^${k} = \\[(.*)\\]$`, "m").exec(toml)?.[1].match(/#[0-9a-f]{6}/g) ?? []).join(" ");
  const iterm = plist.parse(readDist(...p.iterm)) as Record<string, Record<string, number>>;
  return {
    vscode: {
      colors: pick(theme.colors, VSCODE_COLORS),
      tokens: Object.fromEntries(Object.entries(VSCODE_TOKENS).map(([role, stack]) => [role, resolveScope(theme, stack)?.foreground])),
    },
    claude: pick(claude, CLAUDE_KEYS),
    wezterm: { ...Object.fromEntries(TERM_KEYS.map((k) => [k, tomlStr(k)])), ansi: tomlList("ansi"), brights: tomlList("brights") },
    iterm2: {
      ...Object.fromEntries(ITERM_KEYS.map((k) => [k, itermHex(iterm[k])])),
      ansi: Array.from({ length: 16 }, (_, i) => itermHex(iterm[`Ansi ${i} Color`])).join(" "),
    },
  };
}

/** Compact snapshot row: space-separated colors in the order of the key lists above. */
type Row = { colors: string; tokens: string; claude: string; term: string; ansi: string; brights: string; iterm: string };
const ROWS: Record<string, Row> = {
  red: {
    colors: "#0b0406 #f0506e #060203 #a3002c #ffd6df #ff1f4f #0b0406 #ff1f4f33",
    tokens: "#a2374e #ff1f4f #5ef2c8 #4ee8f0 #ffb347 #ff7aa8",
    claude: "#ff1f4f #f0506e #a1374d #4ee8f0 #5ef2c8 #ff3355 #ffb347 #ff1f4f #132621 #380c13 #1a0910 #ff4fd8",
    term: "#4ee8f0 #060203 #ff1f4f #4a0c1d",
    ansi: "#1a0910 #ff1f4f #5ef2c8 #f3e600 #3fa9ff #ff4fd8 #4ee8f0 #ffd6df",
    brights: "#a1374d #ff1f4f #5ef2c8 #f3e600 #3fa9ff #ff4fd8 #4ee8f0 #ffffff",
    iterm: "#060203 #4ee8f0 #ff1f4f #4a0c1d",
  },
  yellow: {
    colors: "#0a0a06 #e9e3a6 #050503 #fcee0a #0a0a06 #fcee0a #0a0a06 #fcee0a33",
    tokens: "#66622f #fcee0a #ff5f6d #00f0ff #ff9f1c #5ef2c8",
    claude: "#fcee0a #e9e3a6 #6b6630 #00f0ff #5ef2c8 #ff3355 #ff9f1c #fcee0a #122921 #370e13 #1a1a0c #ff4fd8",
    term: "#00f0ff #050503 #fcee0a #3d3a0a",
    ansi: "#1a1a0c #ff003c #5ef2c8 #fcee0a #3fa9ff #ff4fd8 #00f0ff #f6f0c2",
    brights: "#6b6630 #ff003c #5ef2c8 #fcee0a #3fa9ff #ff4fd8 #00f0ff #ffffff",
    iterm: "#050503 #00f0ff #fcee0a #3d3a0a",
  },
  blue: {
    colors: "#03080d #8fdcf5 #020507 #0a6f96 #e0f8ff #19d3ff #03080d #19d3ff33",
    tokens: "#35647b #19d3ff #d1f7ff #ff2a6d #fcee0a #05ffa1",
    claude: "#19d3ff #8fdcf5 #35647b #ff2a6d #05ffa1 #ff3355 #fcee0a #19d3ff #022b1e #350e17 #0b1724 #d16bff",
    term: "#ff2a6d #020507 #19d3ff #0e3550",
    ansi: "#0b1724 #ff2a6d #05ffa1 #fcee0a #19d3ff #d16bff #5ef2f0 #e0f8ff",
    brights: "#35647b #ff2a6d #05ffa1 #fcee0a #19d3ff #d16bff #5ef2f0 #ffffff",
    iterm: "#020507 #ff2a6d #19d3ff #0e3550",
  },
  dim: {
    colors: "#0b0406 #cf6478 #060203 #781e36 #e9a5b4 #dc4d66 #0b0406 #dc4d6633",
    tokens: "#8f4f5c #dc4d66 #67ceb1 #5bc4c9 #d5a157 #d98ac4",
    claude: "#dc4d66 #cf6478 #8f4f5c #5bc4c9 #67ceb1 #ff3355 #d5a157 #dc4d66 #15211d #380c13 #1a0910 #d65dbc",
    term: "#5bc4c9 #060203 #dc4d66 #391620",
    ansi: "#1a0910 #dc4d66 #67ceb1 #c6c53e #5199d4 #d65dbc #5bc4c9 #e9a5b4",
    brights: "#8f4f5c #dc4d66 #67ceb1 #c6c53e #5199d4 #d65dbc #5bc4c9 #ffffff",
    iterm: "#060203 #5bc4c9 #dc4d66 #391620",
  },
};
const zip = (keys: readonly string[], row: string) => {
  const vals = row.split(" ");
  expect(vals, `snapshot row has ${vals.length} colors for ${keys.length} keys`).toHaveLength(keys.length);
  return Object.fromEntries(keys.map((k, i) => [k, vals[i]]));
};
const expand = (r: Row): ReturnType<typeof keyColors> => ({
  vscode: { colors: zip(VSCODE_COLORS, r.colors), tokens: zip(Object.keys(VSCODE_TOKENS), r.tokens) },
  claude: zip(CLAUDE_KEYS, r.claude),
  wezterm: { ...zip(TERM_KEYS, r.term), ansi: r.ansi, brights: r.brights },
  iterm2: { ...zip(ITERM_KEYS, r.iterm), ansi: `${r.ansi} ${r.brights}` },
});

describe("legacy retired", () => {
  it("legacy/ and its reproduction test are gone", () => {
    expect(existsSync(path.join(ROOT, "legacy"))).toBe(false);
    expect(existsSync(path.join(ROOT, "tests", "legacy.test.ts"))).toBe(false);
  });
});

describe("key-color snapshot", () => {
  it("covers exactly the palette's variants", () => {
    expect(Object.keys(ROWS).sort()).toEqual(variants.map((v) => v.key).sort());
  });
  describe.each(variants.map((v) => [v.key, v] as const))("%s", (key, v) => {
    it.each(["vscode", "claude", "wezterm", "iterm2"] as const)("%s", (target) => {
      expect(keyColors(v)[target], `${key} ${target} key colors changed; if intended, update ROWS`).toEqual(expand(ROWS[key])[target]);
    });
  });
});
