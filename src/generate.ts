// Pure: palette + static assets in, { "dist-relative/path": contents } out. No file system access.
import type { Files, PaletteFile } from "./lib/palette.js";
import { resolve } from "./lib/palette.js";
import { generateVscode } from "./generators/vscode.js";
import { generateClaudeCode } from "./generators/claude-code.js";
import { generateWezterm } from "./generators/wezterm.js";
import { generateIterm2 } from "./generators/iterm2.js";
import { generateWindowsTerminal } from "./generators/windows-terminal.js";
import { generatePowerShell } from "./generators/powershell.js";
import { generateGhostty } from "./generators/ghostty.js";
import { generateTerminalApp } from "./generators/terminal-app.js";

export interface Assets {
  /** src/templates/wezterm.lua */
  weztermConfig: string;
  /** LICENSE, shipped inside the VS Code extension */
  license: string;
}

export const TARGETS = ["vscode", "claude-code", "wezterm", "iterm2", "windows-terminal", "powershell", "ghostty", "terminal-app"] as const;

export function generate(palette: PaletteFile, assets: Assets): Files {
  const variants = resolve(palette);
  const def = palette.defaultVariant;
  if (!variants.some((v) => v.key === def)) throw new Error(`defaultVariant "${def}" is not a variant`);
  const byTarget: Record<(typeof TARGETS)[number], Files> = {
    vscode: { ...generateVscode(variants), LICENSE: assets.license },
    "claude-code": generateClaudeCode(variants),
    wezterm: generateWezterm(variants, def, assets.weztermConfig),
    iterm2: generateIterm2(variants, def),
    "windows-terminal": generateWindowsTerminal(variants),
    powershell: generatePowerShell(variants, def),
    ghostty: generateGhostty(variants),
    "terminal-app": generateTerminalApp(variants),
  };
  const out: Files = {};
  for (const [target, files] of Object.entries(byTarget)) {
    for (const [rel, body] of Object.entries(files)) out[`${target}/${rel}`] = body;
  }
  return out;
}
