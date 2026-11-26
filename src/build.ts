// npm run build: regenerate dist/ from palette/netrunner.json. Removes files the generators no longer emit.
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import { ROOT, loadPaletteFile } from "./lib/palette.js";
import { generate, type Assets } from "./generate.js";

export const DIST = path.join(ROOT, "dist");

export function readAssets(): Assets {
  const lf = (p: string) => readFileSync(path.join(ROOT, p), "utf8").replace(/\r\n/g, "\n");
  return { weztermConfig: lf("src/templates/wezterm.lua"), license: lf("LICENSE") };
}

export function buildAll() {
  return generate(loadPaletteFile(), readAssets());
}

export function listFiles(dir: string, base = dir): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    return e.isDirectory() ? listFiles(full, base) : [path.relative(base, full).split(path.sep).join("/")];
  });
}

/** Write dist/ from the palette and remove stale files (what `npm run build` does). */
export function writeDist() {
  const files = buildAll();
  for (const stale of listFiles(DIST).filter((f) => !(f in files))) {
    rmSync(path.join(DIST, stale));
    console.log("removed", `dist/${stale}`);
  }
  let changed = 0;
  for (const [rel, body] of Object.entries(files)) {
    const out = path.join(DIST, rel);
    if (existsSync(out) && readFileSync(out, "utf8") === body) continue;
    mkdirSync(path.dirname(out), { recursive: true });
    writeFileSync(out, body);
    changed++;
    console.log("wrote", `dist/${rel}`);
  }
  console.log(`build: ${Object.keys(files).length} files, ${changed} changed`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename ?? "")) writeDist();
