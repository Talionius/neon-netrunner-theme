// Validity + ANSI sync for Windows Terminal, PowerShell (PSReadLine), Ghostty and macOS Terminal.app.
import { describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import * as plist from "plist";
import { parseFileSync, UID } from "bplist-parser";
import { encodeBplist, Uid } from "../src/lib/bplist.js";
import { ansi16, ROOT } from "../src/lib/palette.js";
import { WT_FRAGMENT } from "../src/generators/windows-terminal.js";
import { PS_FILE, psReadLineColors } from "../src/generators/powershell.js";
import { ghosttyName } from "../src/generators/ghostty.js";
import { NSID_SRGB, terminalAppColors, terminalAppName } from "../src/generators/terminal-app.js";
import { terminalColors } from "../src/lib/terminal.js";
import { readDist, variants } from "./helpers.js";

const HEX = /^#[0-9a-f]{6}$/i;
const lower = (a: string[]) => a.map((c) => c.toLowerCase());
const each = variants.map((v) => [v.key, v] as const);

describe("windows terminal fragment", () => {
  const doc = JSON.parse(readDist("windows-terminal", WT_FRAGMENT)) as { schemes: Record<string, string>[] };
  const KEYS = [
    "name", "background", "foreground", "cursorColor", "selectionBackground",
    "black", "red", "green", "yellow", "blue", "purple", "cyan", "white",
    "brightBlack", "brightRed", "brightGreen", "brightYellow", "brightBlue", "brightPurple", "brightCyan", "brightWhite",
  ];
  it("is a fragment with only a schemes array, one per variant, named by display name", () => {
    expect(Object.keys(doc)).toEqual(["schemes"]);
    expect(doc.schemes.map((s) => s.name)).toEqual(variants.map((v) => v.name));
  });
  it.each(each)("%s scheme has exactly the Windows Terminal scheme keys, all hex", (_k, v) => {
    const s = doc.schemes.find((x) => x.name === v.name)!;
    expect(Object.keys(s).sort()).toEqual([...KEYS].sort());
    for (const k of KEYS.slice(1)) expect(s[k], k).toMatch(HEX);
  });
  it.each(each)("%s ANSI 16 = palette", (_k, v) => {
    const s = doc.schemes.find((x) => x.name === v.name)!;
    const names = ["black", "red", "green", "yellow", "blue", "purple", "cyan", "white"];
    const cap = (n: string) => n[0].toUpperCase() + n.slice(1);
    const got = [...names.map((n) => s[n]), ...names.map((n) => s[`bright${cap(n)}`])];
    expect(lower(got)).toEqual(lower(ansi16(v)));
  });
});

describe("ghostty themes", () => {
  // Documented Ghostty config keys used by theme files (ghostty.org/docs/config/reference).
  const ALLOWED = new Set(["palette", "background", "foreground", "cursor-color", "cursor-text", "selection-background", "selection-foreground"]);
  const parse = (text: string) =>
    text
      .split("\n")
      .filter((l) => l.trim() && !l.startsWith("#"))
      .map((l) => {
        const m = /^([a-z-]+) = (.+)$/.exec(l);
        expect(m, `bad line: ${l}`).toBeTruthy();
        return [m![1], m![2]] as const;
      });
  it.each(each)("%s uses only known keys with valid values", (_k, v) => {
    const entries = parse(readDist("ghostty", "themes", ghosttyName(v)));
    for (const [k, val] of entries) {
      expect(ALLOWED.has(k), `unknown Ghostty key ${k}`).toBe(true);
      if (k === "palette") expect(val).toMatch(/^([0-9]|1[0-5])=#[0-9a-f]{6}$/i);
      else expect(val, k).toMatch(HEX);
    }
    expect(ghosttyName(v)).not.toMatch(/[:\\/]/);
  });
  it.each(each)("%s palette 0..15 = palette ANSI 16", (_k, v) => {
    const pal = parse(readDist("ghostty", "themes", ghosttyName(v))).filter(([k]) => k === "palette").map(([, val]) => val.split("="));
    expect(pal.map(([i]) => Number(i))).toEqual([...Array(16).keys()]);
    expect(lower(pal.map(([, hex]) => hex))).toEqual(lower(ansi16(v)));
  });
  it.each(each)("%s background/foreground/cursor match the shared terminal mapping", (_k, v) => {
    const m = Object.fromEntries(parse(readDist("ghostty", "themes", ghosttyName(v))).filter(([k]) => k !== "palette"));
    const t = terminalColors(v);
    expect([m.background, m.foreground, m["cursor-color"], m["selection-background"]]).toEqual([t.background, t.foreground, t.cursor, t.selectionBg]);
  });
});

describe("bplist encoder", () => {
  it("round-trips dicts, arrays, strings, ints, data and UIDs through bplist-parser", () => {
    const value = { a: "hello", n: 300, big: 70000, d: Buffer.from("xyz\0"), u: new Uid(2), list: ["x", 1, { k: "v" }] };
    const [out] = parseFileSync(encodeBplist(value));
    expect(out.a).toBe("hello");
    expect(out.n).toBe(300);
    expect(out.big).toBe(70000);
    expect(Buffer.from(out.d).toString()).toBe("xyz\0");
    expect(out.u).toBeInstanceOf(UID);
    expect(out.u.UID).toBe(2);
    expect(out.list).toEqual(["x", 1, { k: "v" }]);
  });
  it("handles more than 15 entries and long strings (extended length markers)", () => {
    const many = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [`key${i}`, "s".repeat(i)]));
    const [out] = parseFileSync(encodeBplist(many));
    expect(out).toEqual(many);
  });
});

describe("terminal.app profiles", () => {
  /** Decode an archived NSColor back to #rrggbb. */
  const decodeColor = (data: Buffer) => {
    const [archive] = parseFileSync(data);
    expect(archive.$archiver).toBe("NSKeyedArchiver");
    const root = archive.$objects[archive.$top.root.UID];
    expect(archive.$objects[root.$class.UID].$classname).toBe("NSColor");
    expect(root.NSColorSpace).toBe(1);
    // AppKit uses NSComponents in NSCustomColorSpace and ignores NSRGB; the space must be sRGB,
    // or Terminal.app reads the palette's sRGB numbers as Generic RGB and shifts every color.
    const space = archive.$objects[root.NSCustomColorSpace.UID];
    expect(archive.$objects[space.$class.UID].$classname).toBe("NSColorSpace");
    expect(space.NSID).toBe(NSID_SRGB);
    const parts = Buffer.from(root.NSComponents).toString("ascii").replace(/\0$/, "").split(" ").map(Number);
    expect(parts).toHaveLength(4);
    expect(parts[3]).toBe(1);
    return "#" + parts.slice(0, 3).map((c) => Math.round(c * 255).toString(16).padStart(2, "0")).join("");
  };
  it.each(each)("%s parses, has profile metadata and every color decodes back to the palette", (_k, v) => {
    const doc = plist.parse(readDist("terminal-app", terminalAppName(v))) as Record<string, unknown>;
    expect(doc.type).toBe("Window Settings");
    expect(doc.name).toBe(terminalAppName(v).replace(/\.terminal$/, ""));
    expect(typeof doc.ProfileCurrentVersion).toBe("number");
    for (const [key, hex] of Object.entries(terminalAppColors(v))) {
      expect(doc[key], `missing ${key}`).toBeInstanceOf(Uint8Array);
      expect(decodeColor(Buffer.from(doc[key] as Uint8Array)), key).toBe(hex.toLowerCase());
    }
  });
  it.each(each)("%s ANSI 16 = palette", (_k, v) => {
    const doc = plist.parse(readDist("terminal-app", terminalAppName(v))) as Record<string, Uint8Array>;
    const names = ["Black", "Red", "Green", "Yellow", "Blue", "Magenta", "Cyan", "White"];
    const got = [...names.map((n) => doc[`ANSI${n}Color`]), ...names.map((n) => doc[`ANSIBright${n}Color`])].map((d) => decodeColor(Buffer.from(d)));
    expect(got).toEqual(lower(ansi16(v)));
  });
  // The real decoder: AppKit's NSKeyedUnarchiver via JXA, converted to sRGB. macOS only.
  it.skipIf(process.platform !== "darwin")("AppKit decodes every color to the palette (macOS)", () => {
    const jxa = `ObjC.import('AppKit');
      function run(argv) {
        const out = {};
        for (const f of argv) {
          const d = $.NSDictionary.dictionaryWithContentsOfFile(f), row = {};
          for (const k of ObjC.unwrap(d.allKeys)) {
            const v = d.objectForKey(k);
            if (!v.isKindOfClass($.NSData)) continue;
            const c = $.NSKeyedUnarchiver.unarchiveObjectWithData(v).colorUsingColorSpace($.NSColorSpace.sRGBColorSpace);
            row[ObjC.unwrap(k)] = '#' + [c.redComponent, c.greenComponent, c.blueComponent]
              .map((x) => Math.round(x * 255).toString(16).padStart(2, '0')).join('');
          }
          out[f] = row;
        }
        return JSON.stringify(out);
      }`;
    const files = variants.map((v) => `${ROOT}/dist/terminal-app/${terminalAppName(v)}`);
    const r = spawnSync("osascript", ["-l", "JavaScript", "-e", jxa, ...files], { encoding: "utf8" });
    expect(r.status, r.stderr).toBe(0);
    const got = JSON.parse(r.stdout) as Record<string, Record<string, string>>;
    variants.forEach((v, i) => {
      const want = Object.fromEntries(Object.entries(terminalAppColors(v)).map(([k, h]) => [k, h.toLowerCase()]));
      expect(got[files[i]], v.key).toEqual(want);
    });
  });
});

const pwsh =spawnSync("pwsh", ["-NoProfile", "-Command", "$PSVersionTable.PSVersion.Major"], { encoding: "utf8" });
const hasPwsh = pwsh.status === 0;

describe("powershell PSReadLine script", () => {
  const script = readDist("powershell", PS_FILE);
  it.each(each)("%s: every slot is in the script with the palette color", (_k, v) => {
    for (const [slot, [hex, layer]] of Object.entries(psReadLineColors(v))) {
      expect(script, `${v.key}.${slot}`).toContain(`${slot} = @('${hex}', '${layer}')`);
    }
  });
  it.each(each)("%s: Default and Command differ so typed commands stand out", (_k, v) => {
    const c = psReadLineColors(v);
    expect(c.Default[0]).not.toBe(c.Command[0]);
  });
  it.skipIf(!hasPwsh)("parses without syntax errors", () => {
    const r = spawnSync(
      "pwsh",
      ["-NoProfile", "-Command", `$e=$null; [void][System.Management.Automation.Language.Parser]::ParseFile('dist/powershell/${PS_FILE}', [ref]$null, [ref]$e); $e.Count`],
      { cwd: ROOT, encoding: "utf8" },
    );
    expect(r.stdout.trim(), r.stderr).toBe("0");
  });
  it.skipIf(!hasPwsh).each(each)("%s: dot-sourcing applies the colors in PSReadLine", (_k, v) => {
    const r = spawnSync(
      "pwsh",
      ["-NoProfile", "-Command", `Import-Module PSReadLine; . ./dist/powershell/${PS_FILE}; (Get-PSReadLineOption).CommandColor`],
      { cwd: ROOT, encoding: "utf8", env: { ...process.env, NETRUNNER_VARIANT: v.key } },
    );
    const [hex] = psReadLineColors(v).Command;
    const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(";");
    expect(r.stdout.trim(), r.stderr).toBe(`\x1b[38;2;${rgb}m`);
  }, 30_000);
});
