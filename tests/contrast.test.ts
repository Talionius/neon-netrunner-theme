// Contrast: body text >= 4.5:1, comments / punctuation / UI chrome text >= 3:1 (WCAG ratios).
import { describe, expect, it } from "vitest";
import { contrast } from "../src/lib/color.js";
import type { Variant } from "../src/lib/palette.js";
import { variants } from "./helpers.js";

const BODY = 4.5;
const UI = 3;

type Pair = [label: string, fg: string, bg: string, min: number];

function pairs(v: Variant): Pair[] {
  const p = v.ui;
  const s = v.syntax;
  const out: Pair[] = [
    ["text on bg (editor body)", p.text, p.bg, BODY],
    ["text on bgAlt (sidebar/menus)", p.text, p.bgAlt, BODY],
    ["text on bgDeep (inputs, Claude Code)", p.text, p.bgDeep, BODY],
    ["text on bgHi (hovered rows, user msg)", p.text, p.bgHi, BODY],
    ["accent2 on bgDeep (terminal foreground)", p.accent2, p.bgDeep, BODY],
    ["pink on bgDeep (Claude Code pink subagent)", p.pink, p.bgDeep, BODY],
    ["barText on bar (status bar, buttons)", p.barText, p.bar, BODY],
    ["comment on bg", s.comment, p.bg, UI],
    ["punctuation on bg", s.punctuation, p.bg, UI],
    ["dim on bg (line numbers)", p.dim, p.bg, UI],
    ["dim on bgAlt (descriptions)", p.dim, p.bgAlt, UI],
    ["dim on bgDeep (inactive tabs, Claude Code inactive)", p.dim, p.bgDeep, UI],
    ["primary on bg (active tab)", p.primary, p.bg, UI],
    ["primary on bgDeep (title/activity bar)", p.primary, p.bgDeep, UI],
    ["primary on bgHi (hovered list item)", p.primary, p.bgHi, UI],
    ["bgDeep on primary (badges)", p.bgDeep, p.primary, UI],
  ];
  for (const [tok, hex] of Object.entries(s)) {
    if (tok === "comment" || tok === "punctuation") continue;
    out.push([`syntax.${tok} on bg`, hex, p.bg, BODY]);
  }
  for (const [n, hex] of Object.entries(v.ansi.normal)) {
    if (n === "black") continue; // ANSI black is a background-ish color by convention
    out.push([`ansi.${n} on bgDeep (terminal)`, hex, p.bgDeep, BODY]);
  }
  out.push(["ansi.brightBlack on bgDeep (terminal dim)", v.ansi.bright.black, p.bgDeep, UI]);
  return out;
}

describe.each(variants.map((v) => [v.key, v] as const))("contrast: %s", (_k, v) => {
  it.each(pairs(v))("%s", (label, fg, bg, min) => {
    const r = contrast(fg, bg);
    expect(r, `${v.key}: ${label}: ${fg} on ${bg} = ${r.toFixed(2)}:1, needs ${min}:1`).toBeGreaterThanOrEqual(min);
  });
});
