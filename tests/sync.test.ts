// Sync: the ANSI 16 are identical across every target that carries them.
// Claude Code has no ANSI table, so its ANSI-derived tokens are checked instead.
import { describe, expect, it } from "vitest";
import * as plist from "plist";
import { parse as parseToml } from "smol-toml";
import { ansi16 } from "../src/lib/palette.js";
import { paths, readDist, variants } from "./helpers.js";

const VS_NAMES = ["Black", "Red", "Green", "Yellow", "Blue", "Magenta", "Cyan", "White"];
const lower = (a: string[]) => a.map((c) => c.toLowerCase());
const floatHex = (c: Record<string, number>) =>
  "#" + ["Red Component", "Green Component", "Blue Component"].map((k) => Math.round(c[k] * 255).toString(16).padStart(2, "0")).join("");

describe.each(variants.map((v) => [v.key, v] as const))("ANSI sync: %s", (_k, v) => {
  const expected = lower(ansi16(v));

  it("vscode terminal.ansi* = palette", () => {
    const c = JSON.parse(readDist(...paths(v).vscode)).colors;
    const got = [...VS_NAMES.map((n) => c[`terminal.ansi${n}`]), ...VS_NAMES.map((n) => c[`terminal.ansiBright${n}`])];
    expect(lower(got)).toEqual(expected);
  });

  it("wezterm TOML ansi+brights = palette", () => {
    const t = parseToml(readDist(...paths(v).toml)) as { colors: { ansi: string[]; brights: string[] } };
    expect(lower([...t.colors.ansi, ...t.colors.brights])).toEqual(expected);
  });

  it("wezterm Lua table ansi+brights = palette", () => {
    const lua = readDist("wezterm", "neon_netrunner.lua");
    const block = lua.slice(lua.indexOf(`  ${v.key} = {`));
    const ansi = /ansi = \{ ([^}]*) \}/.exec(block)![1];
    const brights = /brights = \{ ([^}]*) \}/.exec(block)![1];
    const list = (s: string) => s.split(",").map((x) => x.trim().replace(/"/g, ""));
    expect(lower([...list(ansi), ...list(brights)])).toEqual(expected);
  });

  it("iterm2 Ansi 0..15 = palette", () => {
    const doc = plist.parse(readDist(...paths(v).iterm)) as Record<string, Record<string, number>>;
    const got = Array.from({ length: 16 }, (_, i) => floatHex(doc[`Ansi ${i} Color`]));
    expect(got).toEqual(expected);
  });

  it("claude-code ANSI-derived tokens = palette", () => {
    const o = JSON.parse(readDist(...paths(v).claude)).overrides;
    const n = v.ansi.normal;
    expect([o.success, o.autoAccept, o.planMode, o.remember, o.merged, o.bashBorder]).toEqual([n.green, n.green, n.blue, n.magenta, n.magenta, n.magenta]);
  });
});
