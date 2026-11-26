// Claude Code custom theme: ~/.claude/themes/<slug>.json, selected via /theme (stored as `custom:<slug>`).
// Schema (code.claude.com/docs/en/terminal-config): { name, base, overrides: { <token>: color } }.
// The first 40 overrides keep the original theme's order; later additions are appended after them.
import { mix } from "../lib/color.js";
import { json, type Files, type Variant } from "../lib/palette.js";

export const claudeSlug = (v: Variant) => `neon-netrunner-${v.key}`;

export function buildClaudeCode(v: Variant) {
  const p = v.ui;
  const x = v.ansi.normal;
  const warn = v.syntax.number;
  const err = v.shared.error;
  const bg = p.bgDeep;
  const glow = (c: string) => mix(c, v.shared.white, 0.45);
  return {
    name: v.name,
    base: "dark",
    overrides: {
      claude: p.primary,
      claudeShimmer: glow(p.primary),
      text: p.text,
      inverseText: bg,
      inactive: p.dim,
      inactiveShimmer: p.text,
      subtle: p.line,
      suggestion: p.accent2,
      permission: p.primary,
      permissionShimmer: glow(p.primary),
      remember: x.magenta,
      success: x.green,
      error: err,
      warning: warn,
      warningShimmer: glow(warn),
      merged: x.magenta,
      promptBorder: p.primary,
      promptBorderShimmer: glow(p.primary),
      planMode: x.blue,
      autoAccept: x.green,
      bashBorder: x.magenta,
      ide: p.accent2,
      fastMode: warn,
      fastModeShimmer: glow(warn),
      diffAdded: mix(bg, x.green, 0.15),
      diffRemoved: mix(bg, err, 0.2),
      diffAddedDimmed: mix(bg, x.green, 0.08),
      diffRemovedDimmed: mix(bg, err, 0.08),
      diffAddedWord: mix(bg, x.green, 0.2),
      diffRemovedWord: mix(bg, err, 0.3),
      userMessageBackground: p.bgHi,
      userMessageBackgroundHover: mix(p.bgHi, p.primary, 0.12),
      bashMessageBackgroundColor: mix(bg, x.magenta, 0.1),
      memoryBackgroundColor: mix(bg, x.magenta, 0.1),
      selectionBg: mix(p.bgHi, p.line, 0.5),
      composerSidebarBackground: p.bgAlt,
      rate_limit_fill: p.primary,
      rate_limit_empty: p.line,
      briefLabelYou: p.accent2,
      briefLabelClaude: p.primary,
      // Tokens the legacy theme never set (feature claude-code-tokens). Appended so the 40 legacy keys keep their order.
      effortUltra: x.magenta,
      ...subagentColors(v),
      ...rainbow(v, glow),
    },
  };
}

/** Subagent label colors: the variant's ANSI set plus orange (syntax.number) and pink (ui.pink). */
export function subagentColors(v: Variant): Record<string, string> {
  const x = v.ansi.normal;
  const c = {
    red: x.red, blue: x.blue, green: x.green, yellow: x.yellow,
    purple: x.magenta, orange: v.syntax.number, pink: v.ui.pink, cyan: x.cyan,
  };
  return Object.fromEntries(Object.entries(c).map(([k, hex]) => [`${k}_FOR_SUBAGENTS_ONLY`, hex]));
}

/** Ultrathink rainbow: ANSI hues, orange = syntax.number, indigo = blue/magenta midpoint; shimmer = glow(). */
export function rainbowColors(v: Variant): Record<string, string> {
  const x = v.ansi.normal;
  return {
    red: x.red, orange: v.syntax.number, yellow: x.yellow, green: x.green,
    blue: x.blue, indigo: mix(x.blue, x.magenta, 0.5), violet: x.magenta,
  };
}

function rainbow(v: Variant, glow: (c: string) => string): Record<string, string> {
  return Object.fromEntries(
    Object.entries(rainbowColors(v)).flatMap(([k, hex]) => [[`rainbow_${k}`, hex], [`rainbow_${k}_shimmer`, glow(hex)]]),
  );
}

export function generateClaudeCode(variants: Variant[]): Files {
  return Object.fromEntries(variants.map((v) => [`${claudeSlug(v)}.json`, json(buildClaudeCode(v))]));
}
