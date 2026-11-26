// Preview: every language sample for every variant, colored with the VS Code theme's role mapping, a Claude Code
// transcript using the generated Claude Code tokens, and no hex literals in the preview sources.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { ROOT } from "../src/lib/palette.js";
import { buildTheme } from "../src/generators/vscode.js";
import { buildClaudeCode } from "../src/generators/claude-code.js";
import { SAMPLES, stackOf } from "../src/lib/preview-samples.js";
import { renderPreview, renderSample, tokenStyle, transcript } from "../src/lib/preview.js";
import { variants } from "./helpers.js";

const HEX_LITERAL = /#[0-9a-fA-F]{3,8}\b/g;
const html = renderPreview(variants);
/** The HTML of one variant's <section>. */
const sectionOf = (key: string) => {
  const start = html.indexOf(`<section data-variant="${key}"`);
  expect(start, `section for ${key}`).toBeGreaterThanOrEqual(0);
  return html.slice(start, html.indexOf("</section>", start));
};

const LANGUAGES = ["TypeScript", "Python", "Rust", "Go", "JSON", "YAML", "Markdown", "CSS", "HTML", "Bash", "PowerShell"];

describe("preview languages", () => {
  it("has a sample for every covered language", () => {
    for (const l of LANGUAGES) expect(SAMPLES.some((s) => s.name.startsWith(l)), l).toBe(true);
  });

  it.each(variants.map((v) => [v.key, v] as const))("%s: shows every language sample", (key, v) => {
    const sec = sectionOf(key);
    const theme = buildTheme(v);
    for (const s of SAMPLES) {
      expect(sec, `${key} ${s.name} panel`).toContain(`data-lang="${s.name}"`);
      expect(sec, `${key} ${s.name} code`).toContain(renderSample(v, s, theme));
    }
  });

  // The role mapping: every tokenized piece resolves through the VS Code theme to its intended role's color.
  const cases = variants.flatMap((v) => SAMPLES.map((s) => [v.key, s.name, v, s] as const));
  it.each(cases)("%s / %s: tokens resolve to their syntax roles", (_k, _n, v, s) => {
    const theme = buildTheme(v);
    for (const line of s.lines)
      for (const p of line) {
        if (typeof p === "string") continue;
        const [role] = s.scopes[p[0]];
        expect(tokenStyle(theme, s, p).color, `${s.name} ${p[0]} "${p[1]}" (${stackOf(s, p).join(" ")}) should be ${role}`).toBe(v.syntax[role]);
      }
  });

  it.each(SAMPLES.map((s) => [s.name, s] as const))("%s: every scope alias is used and every used alias exists", (_n, s) => {
    const used = new Set(s.lines.flat().filter((p) => typeof p !== "string").map((p) => p[0]));
    expect([...used].filter((a) => !(a in s.scopes))).toEqual([]);
    expect(Object.keys(s.scopes).filter((a) => !used.has(a))).toEqual([]);
  });

  it("plain text uses editor.foreground", () => {
    for (const v of variants) {
      const theme = buildTheme(v);
      expect(tokenStyle(theme, SAMPLES[0], " ").color).toBe(theme.colors["editor.foreground"]);
    }
  });

  it("font styles come from the theme (keywords bold, comments italic, links underlined)", () => {
    const v = variants[0];
    const theme = buildTheme(v);
    const md = SAMPLES.find((s) => s.name === "Markdown")!;
    expect(tokenStyle(theme, md, ["url", "x"]).fontStyle).toContain("underline");
    expect(renderSample(v, md, theme)).toContain("text-decoration:underline");
    expect(renderSample(v, md, theme)).toContain("text-decoration:line-through");
    expect(renderSample(v, SAMPLES[0], theme)).toContain("font-style:italic");
  });
});

describe("preview Claude Code transcript", () => {
  const attrs = (h: string) => [...h.matchAll(/data-cc="([^"]+)" data-prop="([^"]+)" style="([^"]*)"/g)].map((m) => ({ token: m[1], prop: m[2], style: m[3] }));

  it.each(variants.map((v) => [v.key, v] as const))("%s: every Claude Code token is shown in its generated color", (key, v) => {
    const o = buildClaudeCode(v).overrides as Record<string, string>;
    const t = transcript(v);
    expect(sectionOf(key)).toContain(t);
    const found = attrs(t);
    for (const a of found) {
      expect(o[a.token], `unknown token ${a.token}`).toBeDefined();
      expect(a.style.split(";"), `${a.token} ${a.prop}`).toContain(`${a.prop}:${o[a.token]}`);
    }
    const used = new Set(found.map((a) => a.token));
    expect(Object.keys(o).filter((k) => !used.has(k)), "tokens missing from the transcript").toEqual([]);
  });
});

describe("preview sources", () => {
  const files = ["src/preview.ts", "src/lib/preview.ts", "src/lib/preview-samples.ts", "src/lib/scopes.ts"];
  it.each(files)("%s has no hex color literals", (f) => {
    const src = readFileSync(path.join(ROOT, f), "utf8");
    expect(src.match(HEX_LITERAL) ?? []).toEqual([]);
  });
  it("every color in the HTML comes from the palette or a generated theme", () => {
    const allowed = new Set<string>();
    for (const v of variants) {
      const add = (o: unknown): void => {
        if (typeof o === "string") { if (o.startsWith("#")) allowed.add(o.toLowerCase()); }
        else if (o && typeof o === "object") Object.values(o).forEach(add);
      };
      add(v);
      add(buildTheme(v));
      add(buildClaudeCode(v));
    }
    const used = [...new Set((html.match(/#[0-9a-f]{6}([0-9a-f]{2})?\b/gi) ?? []).map((c) => c.toLowerCase()))];
    expect(used.filter((c) => !allowed.has(c))).toEqual([]);
  });
});
