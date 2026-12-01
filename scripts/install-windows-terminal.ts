// npm run install:windows-terminal: install the color schemes as a Windows Terminal JSON fragment.
// Windows Terminal loads user fragments from %LOCALAPPDATA%\Microsoft\Windows Terminal\Fragments\<app>\ at startup;
// restart it, then pick a "Neon Netrunner: ..." scheme in Settings -> Profiles -> Appearance -> Color scheme.
import { copyFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { ROOT } from "../src/lib/palette.js";
import { WT_FRAGMENT } from "../src/generators/windows-terminal.js";

const local = process.env.LOCALAPPDATA;
if (process.platform !== "win32" || !local) {
  console.error("install:windows-terminal only works on Windows (needs %LOCALAPPDATA%).");
  process.exit(1);
}
const dest = path.join(local, "Microsoft", "Windows Terminal", "Fragments", "NeonNetrunner");
mkdirSync(dest, { recursive: true });
copyFileSync(path.join(ROOT, "dist", "windows-terminal", WT_FRAGMENT), path.join(dest, WT_FRAGMENT));
console.log("installed", path.join(dest, WT_FRAGMENT), "- restart Windows Terminal to load it");
