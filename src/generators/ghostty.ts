// Ghostty: one theme file per variant, named after the variant (no extension, no colon).
// Install: copy dist/ghostty/themes/* to ~/.config/ghostty/themes/, then `theme = Neon Netrunner Red` in the config.
import type { Files, Variant } from "../lib/palette.js";
import { plainName, terminal16, terminalColors } from "../lib/terminal.js";

export const ghosttyName = (v: Variant) => plainName(v);

/** Ghostty config keys this generator emits (tests check them against Ghostty's documented keys). */
export function ghosttyEntries(v: Variant): [string, string][] {
  const t = terminalColors(v);
  return [
    ...terminal16(t).map((hex, i): [string, string] => ["palette", `${i}=${hex}`]),
    ["background", t.background],
    ["foreground", t.foreground],
    ["cursor-color", t.cursor],
    ["cursor-text", t.cursorText],
    ["selection-background", t.selectionBg],
    ["selection-foreground", t.selectionFg],
  ];
}

export function buildGhostty(v: Variant): string {
  return (
    `# ${v.name}. Generated from palette/netrunner.json; do not edit.\n` +
    ghosttyEntries(v).map(([k, val]) => `${k} = ${val}`).join("\n") +
    "\n"
  );
}

export function generateGhostty(variants: Variant[]): Files {
  return Object.fromEntries(variants.map((v) => [`themes/${ghosttyName(v)}`, buildGhostty(v)]));
}
