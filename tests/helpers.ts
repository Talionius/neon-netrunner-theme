import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { ROOT, loadVariants, type Variant } from "../src/lib/palette.js";
import { themeFileName } from "../src/generators/vscode.js";
import { claudeSlug } from "../src/generators/claude-code.js";
import { tomlName } from "../src/generators/wezterm.js";
import { itermName } from "../src/generators/iterm2.js";
import { ghosttyName } from "../src/generators/ghostty.js";
import { terminalAppName } from "../src/generators/terminal-app.js";
import { loadPaletteFile } from "../src/lib/palette.js";

export const variants: Variant[] = loadVariants();
/** True inside a git checkout (false for a source archive such as GitHub's "Download ZIP"). */
export const inGitCheckout = spawnSync("git", ["rev-parse", "--is-inside-work-tree"], { cwd: ROOT }).status === 0;
export const defaultKey = loadPaletteFile().defaultVariant;
export const dist = (...p: string[]) => path.join(ROOT, "dist", ...p);
export const readDist = (...p: string[]) => {
  const f = dist(...p);
  if (!existsSync(f)) throw new Error(`missing ${path.relative(ROOT, f)}; run npm run build`);
  return readFileSync(f, "utf8");
};

export const paths = (v: Variant) => ({
  vscode: ["vscode", "themes", themeFileName(v)],
  claude: ["claude-code", `${claudeSlug(v)}.json`],
  toml: ["wezterm", tomlName(v, defaultKey)],
  iterm: ["iterm2", itermName(v, defaultKey)],
  ghostty: ["ghostty", "themes", ghosttyName(v)],
  terminalApp: ["terminal-app", terminalAppName(v)],
});
