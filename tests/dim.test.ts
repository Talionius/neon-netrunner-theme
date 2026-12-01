// variant-dim: `Neon Netrunner: Dim` extends red with partial overrides, every target picks it up,
// and adding it leaves the other three variants' output byte-identical.
import { describe, expect, it } from "vitest";
import { generate } from "../src/generate.js";
import { readAssets } from "../src/build.js";
import { loadPaletteFile, resolve, ANSI_NAMES, type PaletteFile } from "../src/lib/palette.js";
import { deltaE, hexToRgb } from "../src/lib/color.js";
import { paths, readDist, variants } from "./helpers.js";

const file = loadPaletteFile();
const raw = file.variants.dim;
const dim = variants.find((v) => v.key === "dim")!;
const red = variants.find((v) => v.key === "red")!;

/** HSL saturation (0..1). */
const sat = (hex: string) => {
  const [r, g, b] = hexToRgb(hex).map((c) => c / 255);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  return mx === mn ? 0 : (mx - mn) / (1 - Math.abs(2 * l - 1));
};

describe("dim palette", () => {
  it("exists with the agreed key, label and file suffix", () => {
    expect(raw).toBeDefined();
    expect({ name: dim.name, file: dim.file }).toEqual({ name: "Neon Netrunner: Dim", file: "Dim" });
  });
  it('uses extends: "red" with partial overrides only', () => {
    expect(raw.extends).toBe("red");
    const redRaw = file.variants.red;
    const count = (o: object | undefined): number =>
      Object.values(o ?? {}).reduce<number>((n, v) => n + (typeof v === "object" ? count(v) : 1), 0);
    // Strictly fewer colors than a full variant, and nothing that red doesn't define.
    expect(count(raw.ui) + count(raw.syntax) + count(raw.ansi)).toBeLessThan(count(redRaw.ui) + count(redRaw.syntax) + count(redRaw.ansi));
    for (const group of ["ui", "syntax"] as const) {
      for (const k of Object.keys(raw[group] ?? {})) expect(Object.keys(redRaw[group]!), `${group}.${k}`).toContain(k);
    }
    // Same backgrounds as red (inherited, not copied); the dimming is in the foregrounds.
    for (const k of ["bg", "bgAlt", "bgDeep", "bgHi"] as const) {
      expect(raw.ui?.[k], `ui.${k} should be inherited`).toBeUndefined();
      expect(dim.ui[k]).toBe(red.ui[k]);
    }
    expect(raw.ansi?.normal?.black).toBeUndefined();
    expect(raw.ansi?.bright?.white).toBeUndefined();
  });
  it("keeps the brights rule: brights = normals except brightBlack = dim and brightWhite = white", () => {
    for (const n of ANSI_NAMES) {
      if (n === "black") expect(dim.ansi.bright.black).toBe(dim.ui.dim);
      else if (n === "white") expect(dim.ansi.bright.white).toBe(dim.shared.white);
      else expect(dim.ansi.bright[n], n).toBe(dim.ansi.normal[n]);
    }
  });
  it("every overridden foreground is less saturated than red's, with the same hue family", () => {
    const pairs = [
      ...Object.keys(raw.ui ?? {}).map((k) => [`ui.${k}`, dim.ui[k as keyof typeof dim.ui], red.ui[k as keyof typeof red.ui]]),
      ...Object.keys(raw.syntax ?? {}).map((k) => [`syntax.${k}`, dim.syntax[k as keyof typeof dim.syntax], red.syntax[k as keyof typeof red.syntax]]),
    ];
    for (const [label, d, r] of pairs) {
      expect(sat(d), `${label} ${d} vs red ${r}`).toBeLessThan(sat(r));
      expect(deltaE(d, r), `${label} ${d} should stay close to red ${r}`).toBeLessThan(60);
    }
  });
});

describe("dim in every target", () => {
  it.each(Object.entries(paths(dim)))("%s output exists", (_t, p) => {
    expect(readDist(...p).length).toBeGreaterThan(0);
  });
  it("is contributed by the VS Code extension", () => {
    const labels = JSON.parse(readDist("vscode", "package.json")).contributes.themes.map((t: { label: string }) => t.label);
    expect(labels).toContain("Neon Netrunner: Dim");
  });
  it("is in the WezTerm cycle order", () => {
    expect(readDist("wezterm", "neon_netrunner.lua")).toMatch(/_order = \{[^}]*"dim"/);
  });
  it("file names follow the convention", () => {
    expect(paths(dim)).toMatchObject({
      vscode: ["vscode", "themes", "neon-netrunner-dim-color-theme.json"],
      claude: ["claude-code", "neon-netrunner-dim.json"],
      toml: ["wezterm", "netrunner-dim.toml"],
      iterm: ["iterm2", "Netrunner-Dim.itermcolors"],
    });
  });
});

describe("adding dim leaves the existing variants byte-identical", () => {
  const assets = readAssets();
  const withDim = generate(file, assets);
  const without: PaletteFile = structuredClone(file);
  delete without.variants.dim;
  const before = generate(without, assets);
  const dimFiles = Object.values(paths(dim)).map((p) => p.join("/"));
  // Files listing all variants necessarily gain the new entry; everything else must be identical.
  const SHARED = [
    "vscode/package.json", "vscode/README.md", "wezterm/neon_netrunner.lua", "wezterm/snippet.lua",
    "windows-terminal/neon-netrunner.json", "powershell/NeonNetrunner.ps1",
  ];

  it("the only new files are dim's own", () => {
    expect(Object.keys(withDim).filter((f) => !(f in before)).sort()).toEqual([...dimFiles].sort());
  });
  it.each(Object.keys(before).filter((f) => !SHARED.includes(f)))("%s is unchanged", (f) => {
    expect(withDim[f] === before[f]).toBe(true);
  });
  it("shared files differ only by the dim entry", () => {
    const pkgA = JSON.parse(before["vscode/package.json"]);
    const pkgB = JSON.parse(withDim["vscode/package.json"]);
    expect(pkgB.contributes.themes.slice(0, -1)).toEqual(pkgA.contributes.themes);
    expect(pkgB.contributes.themes.at(-1)).toEqual({ label: "Neon Netrunner: Dim", uiTheme: "vs-dark", path: "./themes/neon-netrunner-dim-color-theme.json" });
    expect({ ...pkgB, contributes: {} }).toEqual({ ...pkgA, contributes: {} });

    expect(withDim["vscode/README.md"].replace("- **Neon Netrunner: Dim**\n", "")).toBe(before["vscode/README.md"]);
    expect(withDim["wezterm/snippet.lua"].replace(', "Neon Netrunner: Dim"', "")).toBe(before["wezterm/snippet.lua"]);

    const lua = withDim["wezterm/neon_netrunner.lua"];
    const start = lua.indexOf("\n  dim = {\n");
    const end = lua.indexOf("\n  },\n", start) + "\n  },".length;
    expect(start).toBeGreaterThan(0);
    expect((lua.slice(0, start) + lua.slice(end)).replace(', "dim" }', " }")).toBe(before["wezterm/neon_netrunner.lua"]);

    const wtA = JSON.parse(before["windows-terminal/neon-netrunner.json"]);
    const wtB = JSON.parse(withDim["windows-terminal/neon-netrunner.json"]);
    expect(wtB.schemes.slice(0, -1)).toEqual(wtA.schemes);
    expect(wtB.schemes.at(-1).name).toBe("Neon Netrunner: Dim");

    const ps = withDim["powershell/NeonNetrunner.ps1"];
    const psStart = ps.indexOf("\n  dim = @{\n");
    const psEnd = ps.indexOf("\n  }", psStart) + "\n  }".length;
    expect(psStart).toBeGreaterThan(0);
    expect((ps.slice(0, psStart) + ps.slice(psEnd)).replace(" | 'dim'", "")).toBe(before["powershell/NeonNetrunner.ps1"]);
  });
  it("resolve() of the other variants is unaffected", () => {
    expect(resolve(without)).toEqual(variants.filter((v) => v.key !== "dim"));
  });
});
