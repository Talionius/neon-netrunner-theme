// The terminal mapping shared by every terminal emulator target, so they all look the same.
// Matches the existing WezTerm / iTerm2 / VS Code terminal panel: bg = bgDeep, fg = accent2, cursor = primary.
import { ANSI_NAMES, type AnsiName, type Variant } from "./palette.js";

export interface TerminalColors {
  background: string;
  foreground: string;
  bold: string;
  cursor: string;
  cursorText: string;
  selectionBg: string;
  selectionFg: string;
  normal: Record<AnsiName, string>;
  bright: Record<AnsiName, string>;
}

export function terminalColors(v: Variant): TerminalColors {
  const p = v.ui;
  return {
    background: p.bgDeep,
    foreground: p.accent2,
    bold: p.accent2,
    cursor: p.primary,
    cursorText: p.bgDeep,
    selectionBg: p.line,
    selectionFg: v.shared.white,
    normal: v.ansi.normal,
    bright: v.ansi.bright,
  };
}

/** ANSI 0..15 of a TerminalColors set. */
export const terminal16 = (t: TerminalColors): string[] => [
  ...ANSI_NAMES.map((n) => t.normal[n]),
  ...ANSI_NAMES.map((n) => t.bright[n]),
];

/** Display name without the colon, for file names and apps that dislike ':' (e.g. "Neon Netrunner Ice Blue"). */
export const plainName = (v: Variant) => v.name.replace(/:\s*/, " ");
