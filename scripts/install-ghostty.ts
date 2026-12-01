// npm run install:ghostty: copy the Ghostty themes to $XDG_CONFIG_HOME/ghostty/themes (default ~/.config/ghostty/themes),
// where Ghostty looks for user themes on macOS and Linux. Then set e.g. `theme = Neon Netrunner Red` in the Ghostty config.
import { copyFileSync, mkdirSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { ROOT } from "../src/lib/palette.js";

const config = process.env.XDG_CONFIG_HOME || path.join(homedir(), ".config");
const dest = path.join(config, "ghostty", "themes");
const src = path.join(ROOT, "dist", "ghostty", "themes");
mkdirSync(dest, { recursive: true });
for (const f of readdirSync(src)) {
  copyFileSync(path.join(src, f), path.join(dest, f));
  console.log("installed", path.join(dest, f));
}
