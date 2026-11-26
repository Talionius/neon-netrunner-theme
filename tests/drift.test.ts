// Drift: dist/ on disk is exactly what the generators produce now (no stale, missing or extra files).
// The maintainer's local Claude Code Stop hook also rebuilds and lists dist/ files that differ from HEAD or are untracked.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { DIST, buildAll, listFiles } from "../src/build.js";

describe("dist/ is up to date", () => {
  const expected = buildAll();
  it("has exactly the generated file set", () => {
    expect(listFiles(DIST).sort(), "run `npm run build`").toEqual(Object.keys(expected).sort());
  });
  it.each(Object.keys(expected))("%s matches generator output", (rel) => {
    const onDisk = readFileSync(path.join(DIST, rel), "utf8");
    expect(onDisk === expected[rel], `dist/${rel} is stale; run \`npm run build\``).toBe(true);
  });
});
