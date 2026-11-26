// WezTerm variant order (wezterm-variant-order): the Ctrl+Alt+T cycle and default come from the palette.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { ROOT, loadPaletteFile, resolve } from "../src/lib/palette.js";
import { generateWezterm } from "../src/generators/wezterm.js";
import { defaultKey, readDist, variants } from "./helpers.js";

const luaList = (lua: string, key: string) => {
  const m = new RegExp(`^  ${key} = \\{ ([^}]*) \\},$`, "m").exec(lua);
  if (!m) throw new Error(`${key} not found in neon_netrunner.lua`);
  return m[1].split(",").map((s) => JSON.parse(s.trim()) as string);
};
const luaString = (lua: string, key: string) => {
  const m = new RegExp(`^  ${key} = ("[^"]*"),$`, "m").exec(lua);
  if (!m) throw new Error(`${key} not found in neon_netrunner.lua`);
  return JSON.parse(m[1]) as string;
};
const template = readFileSync(path.join(ROOT, "src/templates/wezterm.lua"), "utf8");

describe("wezterm variant order", () => {
  const lua = readDist("wezterm", "neon_netrunner.lua");

  it("neon_netrunner.lua _order equals the palette's variant order", () => {
    expect(luaList(lua, "_order")).toEqual(Object.keys(loadPaletteFile().variants));
    expect(luaList(lua, "_order")).toEqual(variants.map((v) => v.key));
  });

  it("neon_netrunner.lua _default equals the palette's defaultVariant", () => {
    expect(luaString(lua, "_default")).toBe(defaultKey);
  });

  it("every variant in _order has its own table", () => {
    for (const k of luaList(lua, "_order")) expect(lua).toMatch(new RegExp(`^  ${k} = \\{$`, "m"));
  });

  it("the template reads the order and default from the table", () => {
    expect(template).toMatch(/local order = themes\._order\b/);
    expect(template).toMatch(/themes\._default\b/);
  });

  it.each(variants.map((v) => v.key))("the template has no hard-coded variant key %s", (k) => {
    const code = template.split("\n").filter((l) => !/^\s*--/.test(l)).join("\n");
    expect(code).not.toMatch(new RegExp(`["']${k}["']|\\bthemes\\.${k}\\b`));
    expect(template, "comments should not list variant keys either").not.toMatch(new RegExp(`\\b${k}\\s*\\|`));
  });

  it("a new variant joins the cycle automatically", () => {
    const file = loadPaletteFile();
    file.variants.extra = { extends: file.defaultVariant, name: "Extra", file: "Extra" };
    const out = generateWezterm(resolve(file), file.defaultVariant, template)["neon_netrunner.lua"];
    expect(luaList(out, "_order")).toEqual([...variants.map((v) => v.key), "extra"]);
  });

  it("tracks the active variant per window instead of inferring it from colors", () => {
    // Variants may share colors (dim reuses red's backgrounds), so matching on a color misidentifies them.
    const code = template.split("\n").filter((l) => !/^\s*--/.test(l)).join("\n");
    expect(code).not.toMatch(/colors\.\w+\s*==/);
    expect(code).toMatch(/wezterm\.GLOBAL\.netrunner_variant/);
    expect(code).toMatch(/set_variant\(window:window_id\(\), next_variant\)/);
    expect(code).toMatch(/variant_for\(tab\.window_id\)/);
    expect(code).toMatch(/variant_for\(window:window_id\(\)\)/);
  });

  it("keeps Windows-only settings behind a platform check", () => {
    const lines = template.split("\n");
    const start = lines.findIndex((l) => /^if wezterm\.target_triple:find\("windows"\) then$/.test(l));
    const end = lines.findIndex((l, i) => i > start && /^end$/.test(l));
    expect(start).toBeGreaterThan(-1);
    for (const key of ["default_prog", "win32_system_backdrop", "integrated_title_button_style"]) {
      const at = lines.findIndex((l) => new RegExp(`config\\.${key}\\s*=`).test(l));
      expect(at, `${key} must be set inside the windows block`).toBeGreaterThan(start);
      expect(at).toBeLessThan(end);
    }
  });

  it("truncates tab titles by display width, never by bytes", () => {
    // Byte slicing can split a UTF-8 character, and wezterm then rejects the whole tab format.
    const code = template.split("\n").filter((l) => !/^\s*--/.test(l)).join("\n");
    expect(code).not.toMatch(/#title\b/);
    expect(code).not.toMatch(/title:sub\(/);
    expect(code).toMatch(/wezterm\.column_width\(title\)/);
    expect(code).toMatch(/wezterm\.truncate_right\(title,/);
  });

  it("uses the current update-status event, not the deprecated update-right-status", () => {
    expect(template).not.toMatch(/update-right-status/);
  });

  it("rejects variant keys that could collide with _order/_default", () => {
    const file = loadPaletteFile();
    file.variants._order = { extends: file.defaultVariant, name: "X", file: "X" };
    expect(() => generateWezterm(resolve(file), file.defaultVariant, template)).toThrow(/_order/);
  });
});
