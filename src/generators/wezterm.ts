// WezTerm:
//   netrunner.toml (+ netrunner-<variant>.toml)  color-scheme files for `color_scheme_dirs`
//   neon_netrunner.lua                           the Lua table the full config (wezterm.lua) reads
//   wezterm.lua                                  full config, copied verbatim from src/templates (no colors in it)
//   snippet.lua                                  minimal "just the colors" snippet for an existing config
import { ANSI_NAMES, type Files, type Variant } from "../lib/palette.js";

export function buildWezterm(v: Variant) {
  const p = v.ui;
  const x = v.ansi;
  return {
    name: v.name,
    colors: {
      foreground: p.accent2,
      background: p.bgDeep,
      cursor_bg: p.primary,
      cursor_fg: p.bgDeep,
      cursor_border: p.primary,
      selection_fg: v.shared.white,
      selection_bg: p.line,
      compose_cursor: v.syntax.number,
      scrollbar_thumb: p.bgHi,
      split: p.line,
      ansi: ANSI_NAMES.map((n) => x.normal[n]),
      brights: ANSI_NAMES.map((n) => x.bright[n]),
      tab_bar: {
        background: p.bgDeep,
        active_tab: { bg_color: p.bar, fg_color: p.barText, intensity: "Bold" },
        inactive_tab: { bg_color: p.bgAlt, fg_color: p.dim },
        inactive_tab_hover: { bg_color: p.bgHi, fg_color: p.primary },
        new_tab: { bg_color: p.bgAlt, fg_color: p.primary },
        new_tab_hover: { bg_color: p.bgHi, fg_color: v.shared.white },
      },
    },
    accents: {
      bg: p.bg, bgAlt: p.bgAlt, bgDeep: p.bgDeep, bgHi: p.bgHi, line: p.line,
      primary: p.primary, bar: p.bar, barText: p.barText, text: p.text,
      // `cyan` kept as the Lua key name for compatibility with existing configs.
      dim: p.dim, cyan: p.accent2, green: x.normal.green, warn: v.syntax.number,
    },
  };
}

/** Serialize a plain JS value as a Lua table literal. */
export function toLua(v: unknown, indent = ""): string {
  if (Array.isArray(v)) return "{ " + v.map((e) => toLua(e, indent)).join(", ") + " }";
  if (v && typeof v === "object") {
    const inner = indent + "  ";
    const rows = Object.entries(v).map(([k, e]) => `${inner}${/^[a-z_]\w*$/i.test(k) ? k : `["${k}"]`} = ${toLua(e, inner)},`);
    return "{\n" + rows.join("\n") + "\n" + indent + "}";
  }
  return typeof v === "string" ? JSON.stringify(v) : String(v);
}

const q = (s: string) => JSON.stringify(s);
const arr = (a: string[]) => "[" + a.map(q).join(", ") + "]";

export function buildToml(v: Variant): string {
  const c = buildWezterm(v).colors;
  const t = c.tab_bar;
  const tab = (name: string, o: Record<string, string>) =>
    `\n[colors.tab_bar.${name}]\n` + Object.entries(o).map(([k, val]) => `${k} = ${q(val)}`).join("\n") + "\n";
  return (
    `# ${v.name}. Generated from palette/netrunner.json; do not edit.\n` +
    `[metadata]\nname = ${q(v.name)}\nauthor = "Neon Netrunner"\n\n` +
    `[colors]\n` +
    ["foreground", "background", "cursor_bg", "cursor_fg", "cursor_border", "selection_fg", "selection_bg", "compose_cursor", "scrollbar_thumb", "split"]
      .map((k) => `${k} = ${q((c as unknown as Record<string, string>)[k])}`)
      .join("\n") +
    `\nansi = ${arr(c.ansi)}\nbrights = ${arr(c.brights)}\n` +
    `\n[colors.tab_bar]\nbackground = ${q(t.background)}\n` +
    tab("active_tab", t.active_tab) +
    tab("inactive_tab", t.inactive_tab) +
    tab("inactive_tab_hover", t.inactive_tab_hover) +
    tab("new_tab", t.new_tab) +
    tab("new_tab_hover", t.new_tab_hover)
  );
}

export const tomlName = (v: Variant, defaultKey: string) => (v.key === defaultKey ? "netrunner.toml" : `netrunner-${v.key}.toml`);

const snippet = (variants: Variant[], defaultKey: string) => `-- Neon Netrunner color schemes for an existing WezTerm config.
-- Point color_scheme_dirs at this folder, then pick a scheme by name.
local wezterm = require("wezterm")
local config = wezterm.config_builder()

config.color_scheme_dirs = { "/path/to/neon-netrunner-theme/dist/wezterm" }
config.color_scheme = ${q(variants.find((v) => v.key === defaultKey)!.name)}
-- Other schemes: ${variants.filter((v) => v.key !== defaultKey).map((v) => q(v.name)).join(", ")}

return config
`;

export function generateWezterm(variants: Variant[], defaultKey: string, configTemplate: string): Files {
  // `_order` / `_default` drive the Ctrl+Alt+T cycle and the fallback variant in wezterm.lua.
  // The leading underscore keeps them apart from variant keys, which must be plain identifiers.
  for (const v of variants) {
    if (!/^[a-z][a-z0-9]*$/.test(v.key)) throw new Error(`wezterm: variant key "${v.key}" must match [a-z][a-z0-9]*`);
  }
  const table = {
    _order: variants.map((v) => v.key),
    _default: defaultKey,
    ...Object.fromEntries(variants.map((v) => [v.key, buildWezterm(v)])),
  };
  const files: Files = {
    "neon_netrunner.lua": "-- Generated from palette/netrunner.json. Edit the palette, not this file.\nreturn " + toLua(table) + "\n",
    "wezterm.lua": configTemplate,
    "snippet.lua": snippet(variants, defaultKey),
  };
  for (const v of variants) files[tomlName(v, defaultKey)] = buildToml(v);
  return files;
}
