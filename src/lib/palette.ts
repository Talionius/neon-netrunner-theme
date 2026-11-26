import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const PALETTE_PATH = path.join(ROOT, "palette", "netrunner.json");

export const ANSI_NAMES = ["black", "red", "green", "yellow", "blue", "magenta", "cyan", "white"] as const;
export type AnsiName = (typeof ANSI_NAMES)[number];
export type AnsiSet = Record<AnsiName, string>;

export interface Ui {
  bg: string; bgAlt: string; bgDeep: string; bgHi: string; line: string;
  primary: string; bar: string; barText: string; text: string; dim: string;
  /** Secondary neon: functions, links, terminal foreground (cyan in Red/Yellow, hot pink in Ice Blue). */
  accent2: string;
  /** A pink distinct from ansi.red and ansi.magenta (Claude Code pink subagent). Red: = syntax.type; Yellow: = syntax.string. */
  pink: string;
}
export interface Syntax {
  keyword: string; storage: string; func: string; string: string; number: string; constant: string;
  type: string; variable: string; property: string; param: string; tag: string; attr: string;
  operator: string; punctuation: string; comment: string; regex: string;
}
export interface Shared { error: string; invalidBg: string; white: string; shadow: string }

/** A fully resolved variant: what every generator receives. */
export interface Variant {
  key: string;
  /** Display label, e.g. "Neon Netrunner: Red". Never rename: VS Code settings select themes by label. */
  name: string;
  /** PascalCase suffix for file names, e.g. "IceBlue". */
  file: string;
  ui: Ui;
  syntax: Syntax;
  ansi: { normal: AnsiSet; bright: AnsiSet };
  shared: Shared;
}

type DeepPartial<T> = { [K in keyof T]?: T[K] extends object ? DeepPartial<T[K]> : T[K] };
interface RawVariant extends DeepPartial<Omit<Variant, "key" | "shared">> {
  /** Inherit from another variant and override only what's listed. */
  extends?: string;
}
export interface PaletteFile {
  name: string;
  defaultVariant: string;
  shared: Shared;
  variants: Record<string, RawVariant>;
}

function merge<T>(base: T, over: unknown): T {
  if (over === undefined) return base;
  if (typeof base !== "object" || base === null || typeof over !== "object" || over === null) return over as T;
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const [k, v] of Object.entries(over)) out[k] = merge((base as Record<string, unknown>)[k], v);
  return out as T;
}

const HEX = /^#[0-9a-f]{6}([0-9a-f]{2})?$/i;

export function resolve(file: PaletteFile): Variant[] {
  const cache = new Map<string, Omit<Variant, "key" | "shared">>();
  const build = (key: string, seen: string[] = []): Omit<Variant, "key" | "shared"> => {
    if (cache.has(key)) return cache.get(key)!;
    if (seen.includes(key)) throw new Error(`palette: extends cycle ${[...seen, key].join(" -> ")}`);
    const raw = file.variants[key];
    if (!raw) throw new Error(`palette: unknown variant "${key}"`);
    const { extends: parent, ...own } = raw;
    const base = parent ? build(parent, [...seen, key]) : ({} as Omit<Variant, "key" | "shared">);
    const v = merge(base, own) as Omit<Variant, "key" | "shared">;
    cache.set(key, v);
    return v;
  };
  return Object.keys(file.variants).map((key) => {
    const v = { key, ...build(key), shared: file.shared } as Variant;
    validate(v);
    return v;
  });
}

function validate(v: Variant): void {
  const check = (where: string, obj: Record<string, string>, keys: readonly string[]) => {
    for (const k of keys) {
      if (!HEX.test(obj?.[k] ?? "")) throw new Error(`palette: ${v.key}.${where}.${k} missing or not a hex color (${obj?.[k]})`);
    }
  };
  check("ui", v.ui as unknown as Record<string, string>, ["bg", "bgAlt", "bgDeep", "bgHi", "line", "primary", "bar", "barText", "text", "dim", "accent2", "pink"]);
  check("syntax", v.syntax as unknown as Record<string, string>, ["keyword", "storage", "func", "string", "number", "constant", "type", "variable", "property", "param", "tag", "attr", "operator", "punctuation", "comment", "regex"]);
  check("ansi.normal", v.ansi?.normal, ANSI_NAMES);
  check("ansi.bright", v.ansi?.bright, ANSI_NAMES);
  if (!v.name || !v.file) throw new Error(`palette: ${v.key} needs name and file`);
}

export function loadPaletteFile(p = PALETTE_PATH): PaletteFile {
  return JSON.parse(readFileSync(p, "utf8")) as PaletteFile;
}

export function loadVariants(p = PALETTE_PATH): Variant[] {
  return resolve(loadPaletteFile(p));
}

/** ANSI 0..15 in order: normal black..white then bright black..white. */
export const ansi16 = (v: Variant): string[] => [
  ...ANSI_NAMES.map((n) => v.ansi.normal[n]),
  ...ANSI_NAMES.map((n) => v.ansi.bright[n]),
];

/** Output of every generator: relative path inside dist/<target>/ -> file contents. */
export type Files = Record<string, string>;

/** Pretty-printed JSON with a trailing newline, as written to dist/. */
export const json = (o: unknown) => JSON.stringify(o, null, 2) + "\n";
