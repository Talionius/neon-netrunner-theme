// Claude Code tokens the legacy theme never set: effortUltra, 8 subagent colors, 14 ultrathink rainbow colors.
import { describe, expect, it } from "vitest";
import { contrast, mix } from "../src/lib/color.js";
import { paths, readDist, variants } from "./helpers.js";

const HEX6 = /^#[0-9a-f]{6}$/i;
const SUBAGENTS = ["red", "blue", "green", "yellow", "purple", "orange", "pink", "cyan"];
const RAINBOW = ["red", "orange", "yellow", "green", "blue", "indigo", "violet"];
const NEW_TOKENS = [
  "effortUltra",
  ...SUBAGENTS.map((c) => `${c}_FOR_SUBAGENTS_ONLY`),
  ...RAINBOW.flatMap((c) => [`rainbow_${c}`, `rainbow_${c}_shimmer`]),
];

describe.each(variants.map((v) => [v.key, v] as const))("claude-code new tokens: %s", (_k, v) => {
  const o = JSON.parse(readDist(...paths(v).claude)).overrides as Record<string, string>;
  const x = v.ansi.normal;
  const glow = (c: string) => mix(c, v.shared.white, 0.45);

  it("sets effortUltra, all 8 subagent colors and all 14 rainbow tokens as #rrggbb", () => {
    expect(NEW_TOKENS).toHaveLength(23);
    for (const t of NEW_TOKENS) expect(o[t], t).toMatch(HEX6);
    expect(Object.keys(o)).toHaveLength(40 + NEW_TOKENS.length);
  });

  it("subagent colors map to the palette", () => {
    const want = {
      red: x.red, blue: x.blue, green: x.green, yellow: x.yellow, cyan: x.cyan,
      purple: x.magenta, orange: v.syntax.number, pink: v.ui.pink,
    };
    for (const [c, hex] of Object.entries(want)) expect(o[`${c}_FOR_SUBAGENTS_ONLY`], c).toBe(hex);
  });

  it("rainbow maps to the palette and shimmers use glow()", () => {
    const want: Record<string, string> = {
      red: x.red, orange: v.syntax.number, yellow: x.yellow, green: x.green,
      blue: x.blue, indigo: mix(x.blue, x.magenta, 0.5), violet: x.magenta,
    };
    for (const c of RAINBOW) {
      expect(o[`rainbow_${c}`], c).toBe(want[c]);
      expect(o[`rainbow_${c}_shimmer`], `${c} shimmer`).toBe(glow(want[c]));
    }
    expect(o.effortUltra).toBe(x.magenta);
  });

  it("pink subagent is distinct from red and purple", () => {
    expect(v.ui.pink).not.toBe(x.red);
    expect(v.ui.pink).not.toBe(x.magenta);
  });

  it("all new tokens are readable on bgDeep (>=4.5:1)", () => {
    for (const t of NEW_TOKENS) {
      const r = contrast(o[t], v.ui.bgDeep);
      expect(r, `${v.key}: ${t} ${o[t]} on ${v.ui.bgDeep} = ${r.toFixed(2)}:1`).toBeGreaterThanOrEqual(4.5);
    }
  });
});
