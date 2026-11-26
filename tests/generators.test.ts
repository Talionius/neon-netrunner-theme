// Guardrails for generator code: pure, palette-driven, and supporting variant inheritance.
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { ROOT, loadPaletteFile, resolve } from "../src/lib/palette.js";

const GEN_DIR = path.join(ROOT, "src", "generators");
const genFiles = readdirSync(GEN_DIR).filter((f) => f.endsWith(".ts"));
const HEX_LITERAL = /#[0-9a-fA-F]{3,8}\b/g;

describe("generators", () => {
  it.each(genFiles)("%s has no hard-coded hex colors (use palette/netrunner.json)", (f) => {
    const src = readFileSync(path.join(GEN_DIR, f), "utf8");
    expect(src.match(HEX_LITERAL) ?? [], `hex literals in src/generators/${f}`).toEqual([]);
  });
  it.each(genFiles)("%s is pure (no fs / child_process imports)", (f) => {
    const src = readFileSync(path.join(GEN_DIR, f), "utf8");
    expect(src).not.toMatch(/from\s+["']node:(fs|child_process)["']|require\(["'](fs|child_process)/);
  });
  it("templates contain no hex colors", () => {
    const src = readFileSync(path.join(ROOT, "src/templates/wezterm.lua"), "utf8");
    expect(src.match(HEX_LITERAL) ?? []).toEqual([]);
  });
});

describe("palette", () => {
  it("resolves every variant with all roles", () => {
    expect(() => resolve(loadPaletteFile())).not.toThrow();
  });
  it("supports `extends` with partial overrides", () => {
    const file = loadPaletteFile();
    file.variants.test = { extends: file.defaultVariant, name: "T", file: "T", ui: { bg: "#000000" } };
    const v = resolve(file).find((x) => x.key === "test")!;
    const base = resolve(file).find((x) => x.key === file.defaultVariant)!;
    expect(v.ui.bg).toBe("#000000");
    expect(v.ui.primary).toBe(base.ui.primary);
    expect(v.ansi).toEqual(base.ansi);
  });
  it("rejects a variant with a missing color", () => {
    const file = loadPaletteFile();
    file.variants.bad = { name: "B", file: "B", ui: { bg: "#000000" } };
    expect(() => resolve(file)).toThrow(/bad\.ui\./);
  });
});
