# Neon Netrunner

Crimson-terminal, neon-noir dark themes for **VS Code, Claude Code, WezTerm, Windows Terminal, PowerShell, iTerm2, macOS Terminal and Ghostty**, all generated from one palette (`palette/netrunner.json`). Crimson slabs and borders, near-black panels, hot-red text and cyan readouts.

| Variant | Key | Look |
|---|---|---|
| **Neon Netrunner: Red** (default) | `red` | crimson UI slabs, red code, cyan functions and terminal output |
| **Neon Netrunner: Yellow** | `yellow` | chrome-yellow on near-black, with red and cyan accents |
| **Neon Netrunner: Ice Blue** | `blue` | cold blue UI with hot-pink accents |
| **Neon Netrunner: Dim** | `dim` | Red with desaturated foregrounds |

## Screenshots

| Red | Yellow | Ice Blue | Dim |
|---|---|---|---|
| ![Red](docs/screenshots/red.png) | ![Yellow](docs/screenshots/yellow.png) | ![Ice Blue](docs/screenshots/blue.png) | ![Dim](docs/screenshots/dim.png) |

## Requirements

- **Node.js 22.12+, 24 or 26+** (the test runner does not support 23 or 25; developed on Node 24).
- **VS Code 1.80+**. **Claude Code** with custom themes (`/theme`); the `effortUltra` color needs v2.1.239+, and older versions ignore it. **WezTerm**: tested with 20240203-110809. **iTerm2** and **Terminal.app**: macOS only. **Windows Terminal** 1.11+ (JSON fragments). **PowerShell**: PSReadLine 2.x (ships with PowerShell 7). **Ghostty** 1.0+.

## Setup

Clone the repo, then from its root:

```sh
npm install
npm run build
```

`dist/` is committed, so the built files are already there; `npm run build` only matters after you change something.

## Install

### VS Code

```sh
npm install
npm run package:vscode
code --install-extension neon-netrunner-theme-0.2.0.vsix
```

Then press **Ctrl+K Ctrl+T** and pick a **Neon Netrunner** theme. The extension id is `local.neon-netrunner-theme`, so installing a newer .vsix upgrades it in place. If `code` isn't on your PATH (on macOS, run **Shell Command: Install 'code' command in PATH** from the Command Palette), use **Extensions → … → Install from VSIX…** instead.

### Claude Code

```sh
npm run install:claude
```

This copies `dist/claude-code/neon-netrunner-<key>.json` into `~/.claude/themes`. In Claude Code, run `/theme` and pick a **Neon Netrunner** theme (it is saved as `custom:neon-netrunner-<key>`). Claude Code picks up changes to theme files without a restart, but if `~/.claude/themes` didn't exist when Claude Code started (a first install), restart it once.

### WezTerm

**Full config** (colors, fonts, keys, tab bar and status line). Put this in `~/.wezterm.lua`, with the path to this repo's `dist/wezterm` folder (forward slashes, also on Windows):

```lua
NETRUNNER_DIR = "/path/to/neon-netrunner-theme/dist/wezterm"
return dofile(NETRUNNER_DIR .. "/wezterm.lua")
```

Red is the default. **Ctrl+Alt+T** cycles Red → Yellow → Ice Blue → Dim; to start on another variant, set the `NETRUNNER_VARIANT` environment variable to `red`, `yellow`, `blue` or `dim`. Because the config points at `dist/wezterm`, `npm run build` updates WezTerm directly; reload with **Ctrl+Shift+R**.

The full config expects the **JetBrainsMono Nerd Font** (falls back to Cascadia Mono). On Windows it also starts **PowerShell 7** (`pwsh.exe`), uses Windows-style title buttons and asks for the Acrylic backdrop, though the window background stays solid (the theme's opaque background layer covers it); other platforms keep your login shell. On every platform the window uses WezTerm's integrated title-bar buttons (`INTEGRATED_BUTTONS|RESIZE`) in the theme's accent color. It overlays `~/.wezterm/cyberbrain-scanlines.png` as faint scanlines if you add that image yourself (none ships with the repo).

**Colors only** (keep your own config). Add the scheme folder and pick a scheme by name, as in `dist/wezterm/snippet.lua`:

```lua
config.color_scheme_dirs = { "/path/to/neon-netrunner-theme/dist/wezterm" }
config.color_scheme = "Neon Netrunner: Red"
-- or "Neon Netrunner: Yellow", "Neon Netrunner: Ice Blue", "Neon Netrunner: Dim"
```

### Windows Terminal

```sh
npm run install:windows-terminal
```

This copies `dist/windows-terminal/neon-netrunner.json` into `%LOCALAPPDATA%MicrosoftWindows TerminalFragmentsNeonNetrunner`. Restart Windows Terminal, then open **Settings → Profiles → (your profile) → Appearance → Color scheme** and pick a **Neon Netrunner** scheme. To install by hand instead, paste the objects from the file's `schemes` array into the `schemes` list of your `settings.json`.

### PowerShell

The Windows Terminal scheme colors the window; this script colors what you type (PSReadLine syntax highlighting: commands, strings, parameters, variables, selection). Add this line to your `$PROFILE` with the path to this repo:

```powershell
. "C:/path/to/neon-netrunner-theme/dist/powershell/NeonNetrunner.ps1"
```

Red is the default; set `$env:NETRUNNER_VARIANT` to `red`, `yellow`, `blue` or `dim` before that line to pick another. It works in any terminal with 24-bit color (Windows Terminal, WezTerm, VS Code's terminal), and does nothing if PSReadLine isn't loaded.

### iTerm2

```sh
open dist/iterm2/Netrunner.itermcolors
open dist/iterm2/Netrunner-Yellow.itermcolors
open dist/iterm2/Netrunner-IceBlue.itermcolors
open dist/iterm2/Netrunner-Dim.itermcolors
```

Opening a `.itermcolors` file imports it as a color preset (or use **Settings → Profiles → Colors → Color Presets… → Import…**). Then select the preset from the same **Color Presets…** menu. `Netrunner.itermcolors` is Red.

### Terminal.app

```sh
open dist/terminal-app/*.terminal
```

Each `.terminal` file imports as a profile (**Neon Netrunner Red**, **Yellow**, **Ice Blue**, **Dim**) in **Terminal → Settings → Profiles**; select one and click **Default** to use it for new windows. The profiles set colors only, so your font and window size stay as they are.

### Ghostty

```sh
npm run install:ghostty
```

This copies the themes in `dist/ghostty/themes` to `~/.config/ghostty/themes` (or `$XDG_CONFIG_HOME/ghostty/themes`). Then add one line to your Ghostty config and reload it (**Cmd+Shift+,** on macOS, **Ctrl+Shift+,** on Linux):

```ini
theme = Neon Netrunner Red
# or: Neon Netrunner Yellow, Neon Netrunner Ice Blue, Neon Netrunner Dim
```

## Editing the palette

All colors live in `palette/netrunner.json`: shared colors plus one entry per variant (`ui`, `syntax`, `ansi.normal`/`ansi.bright`); a variant can `extends` another. The generators in `src/generators/` contain no color literals. After editing:

```sh
npm run build       # regenerate dist/
npm test            # contrast floors, validity, ANSI sync, drift
npm run preview     # preview/index.html: code samples, ANSI grid, UI swatches per variant
npm run screenshots # docs/screenshots/<key>.png (needs Edge or Chrome)
```

Then reinstall the targets you use (the WezTerm full config picks up the build by itself).

Rules the tests enforce:

- **Never edit `dist/` by hand.** It is build output, and the drift test fails if it doesn't match the palette.
- **No color literals in the generators.** Every color comes from `palette/netrunner.json`.
- **Keep the theme names.** VS Code selects a theme by its label, so `Neon Netrunner: Red` / `Yellow` / `Ice Blue` / `Dim` never change.
- **Contrast floors.** Body text and syntax colors reach 4.5:1; comments, punctuation and UI chrome text reach 3:1. Tinted overlays and diffs have their own floors (see Known limitations).

## The build loop

This theme was built by Claude Code running unattended, one feature per iteration. The backlog is `features.json`. `scripts/loop.ps1` is the driver:

```sh
pwsh scripts/loop.ps1 -Max 3
```

Each iteration builds, tests, gets a reviewer's approval and commits locally; it never pushes or publishes. The loop stops when `features.json` has no `todo` items left, so add one (`"status": "todo"`) to start it again. It also needs files that aren't published: `PROMPT.md` (the per-iteration prompt) and a `.claude/` folder (project settings that auto-approve the build, test and git commands, a Stop hook and a reviewer agent); it exits with a message if they are missing. The repo ships no `.claude/` folder, so opening it in Claude Code auto-approves nothing. `loop.ps1` runs Claude Code with no one watching and with `--permission-mode acceptEdits` (every file edit is approved automatically).

## Extras

The theme API only controls colors. For the full look, add to your VS Code `settings.json`:

```jsonc
"editor.fontFamily": "'Share Tech Mono', 'JetBrains Mono', Consolas, monospace",
"editor.cursorStyle": "block",
"editor.cursorBlinking": "phase",
"terminal.integrated.cursorStyle": "block",
"window.titleBarStyle": "custom"
```

## Known limitations

- Comments and dim text (and punctuation in Red and Dim) sit at about 3:1 contrast by design (so do Python docstrings and Markdown ~~strikethrough~~, which use the comment color), so they drop below that on any tinted background (selection, find match, diff).
- On tinted backgrounds (selection, find match, current line), body text keeps 4.5:1 and syntax colors keep at least 3:1. In VS Code diffs, changed lines keep 4.5:1 for body text and syntax colors; the changed characters within them keep 4.5:1 for body text and 3:1 for syntax colors. Additions are the variant's ANSI green and deletions its ANSI red.
- Where the current find match overlaps a selection, the two tints stack and body text drops to about 3.6:1 (Dim) and 3.9:1 (Red); it stays at 4.5:1 or more in Yellow and Ice Blue, where some syntax colors drop to about 2.2:1 (Yellow).
- Selecting a whole word also word-highlights it, so the tints stack there too: body text drops to about 3.5–3.9:1 in Red and Dim, and some syntax colors to about 1.8:1 (Yellow) and 2.4:1 (Ice Blue).
- In VS Code lists (Explorer, Quick Open, command palette, IntelliSense), the selected row's text is the accent color on an accent tint: about 4.4:1 in Red and 4.1:1 in Dim. On a hovered row, dim text (path descriptions, ignored files) is about 2.8–3.2:1.
- Claude Code's `subtle` color (faint borders and dividers) is intentionally low contrast (1.3–1.8:1).
- Claude Code's word-level diff highlights keep text at 3:1 or more rather than 4.5:1 (about 4:1 in Red and Dim); a stronger contrast would make the highlight itself nearly invisible.
- Ice Blue's orange is the same color as its yellow, so orange subagent labels and the orange step of the ultrathink rainbow look yellow there.
- Terminal.app profiles store colors as archived `NSColor` objects in the calibrated RGB color space (the form Terminal.app exports), filled with the palette's sRGB values, so colors may look very slightly different from iTerm2 or Ghostty on the same screen.
- Colors were checked statically, with the WezTerm binary and with PowerShell 7 / PSReadLine 2.4. The Windows Terminal, Terminal.app and Ghostty files are checked against each app's documented format, but have not been screen-tested inside those apps.

## Disclaimer

Neon Netrunner is an unofficial, fan-made theme inspired by the cyberpunk genre. It is not affiliated with, endorsed by or sponsored by CD PROJEKT RED, R. Talsorian Games, Microsoft, Anthropic, WezTerm or iTerm2. All trademarks belong to their owners. The code is MIT-licensed; see [LICENSE](LICENSE).
