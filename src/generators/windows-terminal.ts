// Windows Terminal: one JSON fragment holding every variant as a color scheme.
// Install by copying it to %LOCALAPPDATA%\Microsoft\Windows Terminal\Fragments\NeonNetrunner\ (npm run install:windows-terminal);
// the schemes then appear under Settings -> Profiles -> Appearance -> Color scheme.
import { json, type Files, type Variant } from "../lib/palette.js";
import { terminalColors } from "../lib/terminal.js";

export const WT_FRAGMENT = "neon-netrunner.json";
/** Windows Terminal calls ANSI magenta "purple". */
const WT_NAMES = { black: "black", red: "red", green: "green", yellow: "yellow", blue: "blue", magenta: "purple", cyan: "cyan", white: "white" } as const;
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export function buildScheme(v: Variant) {
  const t = terminalColors(v);
  const scheme: Record<string, string> = {
    name: v.name,
    background: t.background,
    foreground: t.foreground,
    cursorColor: t.cursor,
    selectionBackground: t.selectionBg,
  };
  for (const [ansi, wt] of Object.entries(WT_NAMES)) scheme[wt] = t.normal[ansi as keyof typeof WT_NAMES];
  for (const [ansi, wt] of Object.entries(WT_NAMES)) scheme[`bright${cap(wt)}`] = t.bright[ansi as keyof typeof WT_NAMES];
  return scheme;
}

export function generateWindowsTerminal(variants: Variant[]): Files {
  return { [WT_FRAGMENT]: json({ schemes: variants.map(buildScheme) }) };
}
