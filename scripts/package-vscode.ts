// npm run package:vscode: build, then `vsce package` dist/vscode into ./neon-netrunner-theme-<version>.vsix.
// Non-interactive: no prompts, no shell. `--out <file>` writes elsewhere and `--no-build` skips the build
// (both used by tests/vsix.test.ts).
// After packaging, the vsix file list is checked against expectedVsixEntries(); any extra file fails.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { ROOT } from "../src/lib/palette.js";
import { VSIX_FILE } from "../src/generators/vscode.js";
import { buildAll, writeDist } from "../src/build.js";
import { expectedVsixEntries, zipEntries } from "../src/lib/vsix.js";

const i = process.argv.indexOf("--out");
const out = path.resolve(i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : path.join(ROOT, VSIX_FILE));

// --no-build: package dist/ as it is (tests use it so they never write dist/ while the drift test reads it).
if (!process.argv.includes("--no-build")) writeDist();
const vsce = path.join(ROOT, "node_modules", "@vscode", "vsce", "vsce");
execFileSync(
  process.execPath,
  [vsce, "package", "--no-dependencies", "--skip-license", "-o", out],
  { cwd: path.join(ROOT, "dist", "vscode"), stdio: ["ignore", "inherit", "inherit"] },
);

const got = zipEntries(readFileSync(out)).sort();
const want = expectedVsixEntries(buildAll());
const extra = got.filter((f) => !want.includes(f));
const missing = want.filter((f) => !got.includes(f));
if (extra.length || missing.length) {
  console.error(`unexpected vsix contents in ${out}\n  extra: ${extra.join(", ") || "-"}\n  missing: ${missing.join(", ") || "-"}`);
  process.exit(1);
}
console.log("packaged", out, `(${got.length} entries)`);
