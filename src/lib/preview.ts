// Pure preview renderer: variants in, preview/index.html contents out (src/preview.ts writes the file).
// Per variant: the TypeScript sample as the main editor, a mock terminal (ANSI 16 grid), one panel per covered
// language, a mock Claude Code transcript and UI swatches. Code is colored by resolving each token's TextMate scope
// stack against the generated VS Code theme, and the transcript uses the generated Claude Code overrides, so the
// preview shows what the themes actually do. No color literals here: every color comes from the palette.
import { buildTheme } from "../generators/vscode.js";
import { buildClaudeCode } from "../generators/claude-code.js";
import { contrast } from "./color.js";
import { ANSI_NAMES, type Variant } from "./palette.js";
import { resolveFontStyle, resolveScope } from "./scopes.js";
import { SAMPLES, stackOf, type Piece, type Sample } from "./preview-samples.js";

type VscodeTheme = ReturnType<typeof buildTheme>;
export type ClaudeToken = keyof ReturnType<typeof buildClaudeCode>["overrides"];

export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** The color and font style VS Code gives a sample piece (untokenized text: editor.foreground). */
export function tokenStyle(theme: VscodeTheme, sample: Sample, piece: Piece) {
  const stack = stackOf(sample, piece);
  return {
    color: resolveScope(theme, stack)?.foreground ?? theme.colors["editor.foreground"],
    fontStyle: resolveFontStyle(theme, stack),
  };
}

function css({ color, fontStyle }: { color: string; fontStyle: string }) {
  const f = fontStyle.split(/\s+/);
  const deco = ["underline", "strikethrough"].filter((d) => f.includes(d)).map((d) => (d === "strikethrough" ? "line-through" : d));
  return `color:${color}${f.includes("italic") ? ";font-style:italic" : ""}${f.includes("bold") ? ";font-weight:bold" : ""}${deco.length ? `;text-decoration:${deco.join(" ")}` : ""}`;
}

/** One language sample as numbered code lines, colored through the variant's VS Code theme. */
export function renderSample(v: Variant, sample: Sample, theme: VscodeTheme = buildTheme(v)): string {
  const lineNo = theme.colors["editorLineNumber.foreground"] ?? v.ui.dim;
  return sample.lines
    .map((line, i) => {
      const body = line.map((p) => `<span style="${css(tokenStyle(theme, sample, p))}">${esc(typeof p === "string" ? p : p[1])}</span>`).join("");
      return `<div class="ln"><span class="no" style="color:${lineNo}">${i + 1}</span>${body || "&nbsp;"}</div>`;
    })
    .join("");
}

function langPanel(v: Variant, s: Sample, theme: VscodeTheme): string {
  const p = v.ui;
  return `<div class="panel" data-lang="${esc(s.name)}" style="background:${theme.colors["editor.background"] ?? p.bg};border-color:${p.line}">
      <div class="slab" style="background:${p.bar};color:${p.barText}">${esc(s.name.toUpperCase())} // ${esc(s.file)}</div>
      <pre class="code">${renderSample(v, s, theme)}</pre>
    </div>`;
}

function terminal(v: Variant): string {
  const p = v.ui;
  const row = (set: "normal" | "bright") =>
    ANSI_NAMES.map((n, i) => {
      const c = v.ansi[set][n];
      const idx = set === "normal" ? i : i + 8;
      return `<div class="cell"><div class="chip" style="background:${c}"></div><span style="color:${idx === 0 ? p.dim : c}">${idx} ${set === "bright" ? "br" : ""}${n}</span><code style="color:${p.dim}">${c}</code></div>`;
    }).join("");
  return `
    <div class="prompt" style="color:${v.ansi.normal.red}">runner@kestrel_619007 $: <span style="color:${p.accent2}">ls --color</span></div>
    <div style="color:${p.accent2};font-style:italic">cat cd clear cmds exit file irc ls scp ssh steghide</div>
    <div class="grid">${row("normal")}</div>
    <div class="grid">${row("bright")}</div>`;
}

/**
 * A mock Claude Code session. Every element colored by a Claude Code token carries
 * `data-cc="<token>" data-prop="<css property>"` so tests can check it against the generated overrides.
 */
export function transcript(v: Variant): string {
  const o = buildClaudeCode(v).overrides;
  const at = (t: ClaudeToken, prop = "color", extra = "") => `data-cc="${t}" data-prop="${prop}" style="${prop}:${o[t]}${extra ? ";" + extra : ""}"`;
  const span = (t: ClaudeToken, text: string, prop = "color", extra = "") => `<span ${at(t, prop, extra)}>${esc(text)}</span>`;
  const shimmer = (base: ClaudeToken, glow: ClaudeToken, word: string) =>
    [...word].map((ch, i) => span(i % 4 === 1 ? glow : base, ch)).join("");
  const RAINBOW = ["red", "orange", "yellow", "green", "blue", "indigo", "violet"] as const;
  // "ultrathink" letters cycle through the 7 rainbow colors; the prompt box shows the shimmer frame.
  const ultra = (glow: boolean) =>
    [..."ultrathink"].map((ch, i) => span(`rainbow_${RAINBOW[i % RAINBOW.length]}${glow ? "_shimmer" : ""}` as ClaudeToken, ch)).join("");
  const SUBAGENTS = ["red", "blue", "green", "yellow", "purple", "orange", "pink", "cyan"] as const;
  const agents = SUBAGENTS.map((c) => `<span class="agent" ${at(`${c}_FOR_SUBAGENTS_ONLY` as ClaudeToken, "background", `color:${o.inverseText}`)}>${c}</span>`).join(" ");
  const text = (s: string) => span("text", s);
  const diff = (kind: "Added" | "Removed", sign: string, before: string, word: string, after: string, dimmed = false) =>
    `<div class="dl" ${at(`diff${kind}${dimmed ? "Dimmed" : ""}` as ClaudeToken, "background")}>${text(`${sign} ${before}`)}<span ${at(`diff${kind}Word` as ClaudeToken, "background")}>${text(word)}</span>${text(after)}</div>`;
  return `
    <div class="cc-head">${span("claude", "✻")} ${span("text", "Welcome to Claude Code")} ${span("inactive", "· /theme custom:neon-netrunner-" + v.key)}</div>
    <div class="cc-user" ${at("userMessageBackground", "background")}>${span("briefLabelYou", "you ")}${text("> ")}${ultra(false)}${text(": breach the gridwarden ICE on port 619")}</div>
    <div class="cc-user" ${at("userMessageBackgroundHover", "background")}>${text("> (hovered message) ")}${span("subtle", "earlier prompt")}</div>
    <div>${span("briefLabelClaude", "claude ")}${span("claude", "●")} ${text("Tracing the target first, then patching the payload.")}</div>
    <div class="cc-tool" ${at("bashBorder", "border-color")}><div ${at("bashMessageBackgroundColor", "background")}>${span("bashBorder", "! ")}${text("ssh -p 619 root@kestrel")}</div></div>
    <div class="cc-out">${span("success", "✓ connected")} ${span("inactive", "· 3 hops")} ${span("warning", "⚠ ")}${shimmer("warning", "warningShimmer", "black ICE detected")} ${span("error", "✗ trace failed on hop 2")}</div>
    <div class="cc-out">${text("Update(")}${span("ide", "src/ice.ts")}${text(")")} ${span("merged", "merged")} ${span("remember", "# remember: never jack in twice")}</div>
    <div class="cc-diff">
      ${diff("Removed", "-", "const ram = ", "12", ";")}
      ${diff("Added", "+", "const ram = ", "15", ";")}
      ${diff("Removed", "-", "retries = ", "1", "", true)}
      ${diff("Added", "+", "retries = ", "3", "", true)}
    </div>
    <div class="cc-perm" ${at("permission", "border-color")}>${span("permission", "Allow ")}${shimmer("permission", "permissionShimmer", "Bash(rm -rf /tmp/trace)")}${text("? ")}${span("selectionBg", " 1. Yes ", "background", `color:${o.text}`)} ${span("inactive", "2. No")}</div>
    <div class="cc-agents">${span("inactive", "subagents: ")}${agents}</div>
    <div>${shimmer("claude", "claudeShimmer", "Breaching…")} ${span("inactive", "(esc to interrupt · ")}${shimmer("inactive", "inactiveShimmer", "thinking")}${span("inactive", ")")}</div>
    <div class="cc-prompt" ${at("promptBorder", "border-color")}>${shimmer("promptBorder", "promptBorderShimmer", "> ")}${ultra(true)}${text(" about the ")}${span("suggestion", "/review")}${span("inactive", " suggestion")}</div>
    <div class="cc-status" ${at("composerSidebarBackground", "background")}>
      ${span("autoAccept", "⏵⏵ accept edits on")} ${span("planMode", "⏸ plan mode")} ${span("fastMode", "↯ ")}${shimmer("fastMode", "fastModeShimmer", "fast")} ${span("effortUltra", "◉ ultra")} ${span("ide", "⧉ IDE")}
      <span class="rate">${span("rate_limit_fill", "▮▮▮▮▮▮", "color")}${span("rate_limit_empty", "▮▮▮▮", "color")}</span>
      <span ${at("memoryBackgroundColor", "background")}>${text(" memory ")}</span>
      <span ${at("claude", "background", `color:${o.inverseText}`)}><span ${at("inverseText")}> custom </span></span>
    </div>`;
}

function swatches(v: Variant): string {
  const p = v.ui;
  const on = (fg: string, bg: string) => contrast(fg, bg).toFixed(1);
  return Object.entries(p)
    .map(([role, c]) => {
      const fg = contrast(c, p.bgDeep) > contrast(c, v.shared.white) ? p.bgDeep : v.shared.white;
      return `<div class="sw" style="background:${c};color:${fg};border-color:${p.line}"><b>${role}</b><code>${c}</code><small>${on(c, p.bg)}:1 vs bg</small></div>`;
    })
    .join("");
}

function section(v: Variant): string {
  const p = v.ui;
  const theme = buildTheme(v);
  const [main, ...rest] = SAMPLES;
  return `
<section data-variant="${esc(v.key)}" style="background:${p.bgDeep};color:${p.text};border-color:${p.bar}">
  <header style="background:${p.bgDeep};color:${p.primary};border-color:${p.bar}">
    <span class="logo">GRIDWARDEN</span><h2>${esc(v.name.toUpperCase())}</h2><span style="color:${p.dim}">variant: ${esc(v.key)}</span>
  </header>
  <div class="cols">
    ${langPanel(v, main, theme)}
    <div class="panel" style="background:${p.bgDeep};border-color:${p.line}">
      <div class="slab" style="background:${p.bar};color:${p.barText}">TERMINAL // ANSI 16</div>
      <div class="term">${terminal(v)}</div>
    </div>
  </div>
  <div class="langs">
    ${rest.map((s) => langPanel(v, s, theme)).join("\n    ")}
  </div>
  <div class="panel" data-cc-transcript style="background:${p.bgDeep};border-color:${p.line}">
    <div class="slab" style="background:${p.bar};color:${p.barText}">CLAUDE CODE // ${esc(v.name)}</div>
    <div class="cc">${transcript(v)}</div>
  </div>
  <div class="panel" style="background:${p.bgAlt};border-color:${p.line}">
    <div class="slab" style="background:${p.bar};color:${p.barText}">UI SWATCHES</div>
    <div class="sws">${swatches(v)}</div>
  </div>
  <footer style="background:${p.bar};color:${p.barText}">/ POWERED BY KESTREL /|\\ PROTECTED BY GRIDWARDEN \\</footer>
</section>`;
}

const CSS = `
*{box-sizing:border-box}body{margin:0;background:var(--page);font:13px/1.5 "JetBrains Mono","Cascadia Mono",Consolas,monospace}
section{margin:24px;border:2px solid;max-width:1400px}
header{display:flex;align-items:center;justify-content:space-between;padding:10px 18px;border-bottom:2px solid}
header h2{margin:0;letter-spacing:.3em;font-size:20px}.logo{font-weight:900;letter-spacing:.15em;font-size:18px}
.cols{display:grid;grid-template-columns:1.2fr 1fr}
.langs{display:grid;grid-template-columns:repeat(auto-fill,minmax(560px,1fr))}
.panel{border:1px solid;margin:10px;min-width:0}.slab{padding:6px 14px;letter-spacing:.2em;font-size:12px;clip-path:polygon(14px 0,100% 0,100% 100%,0 100%,0 14px)}
.code{margin:0;padding:12px 0;overflow:auto}.ln{white-space:pre;padding-right:12px}.no{display:inline-block;width:3.5em;text-align:right;padding-right:1.2em}
.term{padding:12px 16px}.prompt{margin-bottom:4px}.grid{display:grid;grid-template-columns:repeat(8,1fr);gap:6px;margin-top:12px}
.cell{display:flex;flex-direction:column;gap:2px;font-size:11px}.chip{height:30px;border-radius:2px}
.cc{padding:12px 16px;display:flex;flex-direction:column;gap:6px;white-space:pre-wrap}
.cc-user{padding:4px 8px}.cc-tool{border-left:3px solid;margin-left:14px}.cc-tool>div{padding:2px 8px}.cc-out{margin-left:14px}
.cc-diff{margin-left:14px}.dl{padding:0 8px}.cc-perm,.cc-prompt{border:1px solid;border-radius:4px;padding:6px 10px}
.agent{padding:0 6px;border-radius:2px}.cc-status{padding:4px 8px;display:flex;gap:14px;flex-wrap:wrap;align-items:center}
.sws{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px;padding:12px}
.sw{border:1px solid;padding:10px;display:flex;flex-direction:column;gap:2px;min-height:72px}.sw small{opacity:.8}
footer{text-align:center;letter-spacing:.3em;padding:8px;font-weight:bold}`;

export function renderPreview(variants: Variant[]): string {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Neon Netrunner preview</title>
<style>:root{--page:${variants[0].ui.bgDeep}}${CSS}</style></head>
<body>${variants.map(section).join("\n")}</body></html>
`;
}
