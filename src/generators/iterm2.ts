// iTerm2: one .itermcolors plist per variant, float sRGB components.
// Netrunner.itermcolors is the default variant; others are Netrunner-<File>.itermcolors.
// Mapping mirrors the WezTerm/VS Code terminal: bg = bgDeep, fg = accent2, cursor = primary.
import { toFloats } from "../lib/color.js";
import { ANSI_NAMES, type Files, type Variant } from "../lib/palette.js";

/** Keys iTerm2 needs for a complete profile color set. Tests assert all of these exist. */
export const ITERM_REQUIRED_KEYS = [
  ...Array.from({ length: 16 }, (_, i) => `Ansi ${i} Color`),
  "Background Color", "Foreground Color", "Bold Color", "Cursor Color", "Cursor Text Color",
  "Selection Color", "Selected Text Color", "Link Color", "Badge Color", "Cursor Guide Color",
];

const comp = (hex: string, a = 1) => {
  const [r, g, b] = toFloats(hex);
  const f = (n: number) => n.toFixed(6);
  return (
    `\t<dict>\n` +
    `\t\t<key>Alpha Component</key>\n\t\t<real>${f(a)}</real>\n` +
    `\t\t<key>Blue Component</key>\n\t\t<real>${f(b)}</real>\n` +
    `\t\t<key>Color Space</key>\n\t\t<string>sRGB</string>\n` +
    `\t\t<key>Green Component</key>\n\t\t<real>${f(g)}</real>\n` +
    `\t\t<key>Red Component</key>\n\t\t<real>${f(r)}</real>\n` +
    `\t</dict>\n`
  );
};

export function itermColors(v: Variant): Record<string, [string, number]> {
  const p = v.ui;
  const out: Record<string, [string, number]> = {};
  ANSI_NAMES.forEach((n, i) => (out[`Ansi ${i} Color`] = [v.ansi.normal[n], 1]));
  ANSI_NAMES.forEach((n, i) => (out[`Ansi ${i + 8} Color`] = [v.ansi.bright[n], 1]));
  Object.assign(out, {
    "Background Color": [p.bgDeep, 1],
    "Foreground Color": [p.accent2, 1],
    "Bold Color": [p.accent2, 1],
    "Cursor Color": [p.primary, 1],
    "Cursor Text Color": [p.bgDeep, 1],
    "Selection Color": [p.line, 1],
    "Selected Text Color": [v.shared.white, 1],
    "Link Color": [p.accent2, 1],
    "Badge Color": [p.primary, 0.5],
    "Cursor Guide Color": [p.bgHi, 0.25],
  });
  return out;
}

export function buildItermcolors(v: Variant): string {
  const colors = itermColors(v);
  const body = Object.keys(colors)
    .sort()
    .map((k) => `\t<key>${k}</key>\n` + comp(...colors[k]))
    .join("");
  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n` +
    `<!-- ${v.name}. Generated from palette/netrunner.json; do not edit. -->\n` +
    `<plist version="1.0">\n<dict>\n${body}</dict>\n</plist>\n`
  );
}

export const itermName = (v: Variant, defaultKey: string) =>
  v.key === defaultKey ? "Netrunner.itermcolors" : `Netrunner-${v.file}.itermcolors`;

export function generateIterm2(variants: Variant[], defaultKey: string): Files {
  return Object.fromEntries(variants.map((v) => [itermName(v, defaultKey), buildItermcolors(v)]));
}
