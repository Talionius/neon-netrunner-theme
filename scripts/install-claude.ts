// npm run install:claude: copy dist/claude-code/*.json into ~/.claude/themes (Claude Code hot-reloads them).
// Kept out of the build so the generators stay pure. Pick one with /theme in Claude Code.
import { copyFileSync, mkdirSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { ROOT } from "../src/lib/palette.js";

const src = path.join(ROOT, "dist", "claude-code");
const dest = path.join(homedir(), ".claude", "themes");
mkdirSync(dest, { recursive: true });
for (const f of readdirSync(src).filter((f) => f.endsWith(".json"))) {
  copyFileSync(path.join(src, f), path.join(dest, f));
  console.log("installed", path.join(dest, f));
}
