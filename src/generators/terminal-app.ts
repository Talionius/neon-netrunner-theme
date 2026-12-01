// macOS Terminal.app: one .terminal profile per variant. Double-click (or `open`) to import.
// A .terminal file is an XML plist whose colors are NSKeyedArchiver-archived NSColor objects,
// stored as binary plists inside <data>. Colors are written in the calibrated RGB space
// (NSColorSpace 1), the form Terminal.app itself exports, using the palette's sRGB values.
import { toFloats } from "../lib/color.js";
import { encodeBplist, Uid } from "../lib/bplist.js";
import { ANSI_NAMES, type Files, type Variant } from "../lib/palette.js";
import { plainName, terminalColors } from "../lib/terminal.js";

export const terminalAppName = (v: Variant) => `${plainName(v)}.terminal`;
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/** Profile key -> palette color. Tests assert every key is present and decodes back to this color. */
export function terminalAppColors(v: Variant): Record<string, string> {
  const t = terminalColors(v);
  const out: Record<string, string> = {
    BackgroundColor: t.background,
    TextColor: t.foreground,
    TextBoldColor: t.bold,
    CursorColor: t.cursor,
    SelectionColor: t.selectionBg,
  };
  for (const n of ANSI_NAMES) out[`ANSI${cap(n)}Color`] = t.normal[n];
  for (const n of ANSI_NAMES) out[`ANSIBright${cap(n)}Color`] = t.bright[n];
  return out;
}

/** NSKeyedArchiver archive of an NSColor in the calibrated RGB color space. */
export function archiveColor(hex: string): Buffer {
  const rgb = toFloats(hex).map((c) => c.toFixed(6)).join(" ");
  return encodeBplist({
    $archiver: "NSKeyedArchiver",
    $objects: [
      "$null",
      { NSColorSpace: 1, NSRGB: Buffer.from(rgb + "\0", "ascii"), $class: new Uid(2) },
      { $classname: "NSColor", $classes: ["NSColor", "NSObject"] },
    ],
    $top: { root: new Uid(1) },
    $version: 100000,
  });
}

const xmlEscape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function buildTerminalApp(v: Variant): string {
  const colors = terminalAppColors(v);
  const entries: [string, string][] = [
    ...Object.entries(colors).map(([k, hex]): [string, string] => [k, `<data>${archiveColor(hex).toString("base64")}</data>`]),
    ["ProfileCurrentVersion", "<real>2.07</real>"],
    ["name", `<string>${xmlEscape(plainName(v))}</string>`],
    ["type", "<string>Window Settings</string>"],
  ];
  entries.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n` +
    `<!-- ${xmlEscape(v.name)}. Generated from palette/netrunner.json; do not edit. -->\n` +
    `<plist version="1.0">\n<dict>\n` +
    entries.map(([k, val]) => `\t<key>${k}</key>\n\t${val}\n`).join("") +
    `</dict>\n</plist>\n`
  );
}

export function generateTerminalApp(variants: Variant[]): Files {
  return Object.fromEntries(variants.map((v) => [terminalAppName(v), buildTerminalApp(v)]));
}
