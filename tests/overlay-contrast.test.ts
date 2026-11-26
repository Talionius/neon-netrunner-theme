// Contrast measured on the generated dist/ files, with translucent overlays (selection, find match,
// current line, diff) composited over the background they're drawn on. contrast.test.ts checks palette
// pairs only; this covers what the user actually sees.
// Floors (README, Editing the palette): body text >= 4.5:1, comments / UI chrome >= 3:1. On an overlay, body text keeps
// 4.5:1 and syntax tokens keep 3:1. Comments, punctuation and dim text are exempt there: they sit at
// ~3:1 on the plain background by design, so any tint pushes them below it (README, Known limitations).
import { describe, expect, it } from "vitest";
import * as plist from "plist";
import { contrast, mix } from "../src/lib/color.js";
import { paths, readDist, variants } from "./helpers.js";

const BODY = 4.5;
const UI = 3;

/** Composite a #rrggbb or #rrggbbaa color over an opaque #rrggbb background. */
const over = (c: string, bg: string) => (c.length === 9 ? mix(bg, c.slice(0, 7), parseInt(c.slice(7), 16) / 255) : c);

type Theme = {
  colors: Record<string, string>;
  tokenColors: { scope?: string | string[]; settings: { foreground?: string; background?: string } }[];
  semanticTokenColors: Record<string, string | { foreground?: string }>;
};

describe.each(variants.map((v) => [v.key, v] as const))("%s", (_, v) => {
  const p = paths(v);
  const theme = JSON.parse(readDist(...p.vscode)) as Theme;
  const c = theme.colors;
  const bg = c["editor.background"];
  const fg = c["editor.foreground"];
  const exempt = new Set([v.syntax.comment, v.syntax.punctuation, v.ui.dim]);
  const tokens = [
    ...theme.tokenColors.map((r) => r.settings.foreground),
    ...Object.values(theme.semanticTokenColors).map((s) => (typeof s === "string" ? s : s.foreground)),
  ].filter((h): h is string => !!h && !exempt.has(h));
  const uniqueTokens = [...new Set(tokens)];

  const overlays = [
    "editor.selectionBackground", "editor.inactiveSelectionBackground", "editor.selectionHighlightBackground",
    "editor.wordHighlightBackground", "editor.wordHighlightStrongBackground",
    "editor.findMatchBackground", "editor.findMatchHighlightBackground", "editor.lineHighlightBackground",
    "merge.currentHeaderBackground", "merge.currentContentBackground", "merge.incomingHeaderBackground",
    "merge.incomingContentBackground", "merge.commonHeaderBackground", "merge.commonContentBackground",
    "editor.stackFrameHighlightBackground", "editor.focusedStackFrameHighlightBackground",
    "editor.linkedEditingBackground", "editor.snippetTabstopHighlightBackground",
    "editorStickyScrollHover.background",
  ];
  it.each(overlays)("editor text and syntax tokens stay readable on %s", (key) => {
    const under = over(c[key], bg);
    expect(contrast(fg, under), `editor.foreground on ${key}`).toBeGreaterThanOrEqual(BODY);
    for (const t of uniqueTokens) expect(contrast(t, under), `${t} on ${key}`).toBeGreaterThanOrEqual(UI);
  });

  // Diff editor: VS Code paints the line background over the editor, then the changed-text tint over that.
  // The theme must set the line backgrounds itself, or VS Code's 20% stock green/red defaults apply.
  describe.each(["inserted", "removed"])("diff %s", (kind) => {
    const lineKey = `diffEditor.${kind}LineBackground`;
    const textKey = `diffEditor.${kind}TextBackground`;
    const line = () => over(c[lineKey], bg);
    const changed = () => over(c[textKey], line());

    it("sets its own line background", () => {
      expect(c[lineKey], `${lineKey} must be set by the theme`).toMatch(/^#[0-9a-f]{8}$/);
    });
    it("keeps body text and syntax tokens at 4.5:1 on the changed line", () => {
      expect(contrast(fg, line()), `editor.foreground on ${lineKey}`).toBeGreaterThanOrEqual(BODY);
      for (const t of uniqueTokens) expect(contrast(t, line()), `${t} on ${lineKey}`).toBeGreaterThanOrEqual(BODY);
    });
    it("keeps body text at 4.5:1 and syntax tokens at 3:1 on changed characters", () => {
      expect(contrast(fg, changed()), `editor.foreground on ${textKey}`).toBeGreaterThanOrEqual(BODY);
      for (const t of uniqueTokens) expect(contrast(t, changed()), `${t} on ${textKey}`).toBeGreaterThanOrEqual(UI);
    });
  });

  describe.each([["change", "mergeEditor.change.background", "mergeEditor.change.word.background"], ["base", "mergeEditor.changeBase.background", "mergeEditor.changeBase.word.background"]])("merge editor %s", (_, lineKey, wordKey) => {
    it("keeps body text and syntax tokens at 4.5:1 on changed lines, and body 4.5 / tokens 3 on changed characters", () => {
      const line = over(c[lineKey], bg);
      const word = over(c[wordKey], line);
      expect(contrast(fg, line), lineKey).toBeGreaterThanOrEqual(BODY);
      for (const t of uniqueTokens) expect(contrast(t, line), `${t} on ${lineKey}`).toBeGreaterThanOrEqual(BODY);
      expect(contrast(fg, word), wordKey).toBeGreaterThanOrEqual(BODY);
      for (const t of uniqueTokens) expect(contrast(t, word), `${t} on ${wordKey}`).toBeGreaterThanOrEqual(UI);
    });
  });

  it("input validation messages (rename errors, invalid regex) keep body text at 4.5:1", () => {
    for (const k of ["errorBackground", "warningBackground", "infoBackground"]) {
      expect(contrast(c["foreground"], c[`inputValidation.${k}`]), k).toBeGreaterThanOrEqual(BODY);
    }
  });

  it("hovered toolbar icons stay visible on the dark panels and the bar slabs", () => {
    for (const k of ["peekViewTitle.background", "sideBarSectionHeader.background", "panelSectionHeader.background", "sideBar.background", "editor.background"]) {
      expect(contrast(c["icon.foreground"], over(c["toolbar.hoverBackground"], c[k])), `hovered icon on ${k}`).toBeGreaterThanOrEqual(UI);
    }
  });

  // Known limitation (README): list selection text is the accent on an accent tint, and dim text on a
  // hovered row sits just under 3:1. These pin the documented bounds.
  it("selected list and quick-pick rows keep text >= 4:1", () => {
    for (const [f, b, base] of [["list.activeSelectionForeground", "list.activeSelectionBackground", "sideBar.background"], ["quickInputList.focusForeground", "quickInputList.focusBackground", "quickInput.background"]]) {
      expect(contrast(c[f], over(c[b], c[base] ?? bg)), `${f} on ${b}`).toBeGreaterThanOrEqual(4);
    }
  });
  it("dim text on a hovered list row stays >= 2.8:1", () => {
    expect(contrast(c["descriptionForeground"] ?? v.ui.dim, c["list.hoverBackground"])).toBeGreaterThanOrEqual(2.8);
  });

  it("the offline remote status item is readable", () => {
    expect(contrast(c["statusBarItem.offlineForeground"], c["statusBarItem.offlineBackground"])).toBeGreaterThanOrEqual(UI);
  });

  it("uses ANSI green for additions and ANSI red for deletions", () => {
    const hue = (k: string) => c[k].slice(0, 7);
    for (const k of ["diffEditor.insertedLineBackground", "diffEditor.insertedTextBackground", "editorGutter.addedBackground", "gitDecoration.addedResourceForeground"]) {
      expect(hue(k), k).toBe(v.ansi.normal.green);
    }
    for (const k of ["diffEditor.removedLineBackground", "diffEditor.removedTextBackground", "editorGutter.deletedBackground", "gitDecoration.deletedResourceForeground"]) {
      expect(hue(k), k).toBe(v.ansi.normal.red);
    }
  });

  it("peek view: highlighted match text and the title description are readable", () => {
    const pb = c["peekViewEditor.background"];
    const under = over(c["peekViewEditor.matchHighlightBackground"], pb);
    expect(contrast(fg, under)).toBeGreaterThanOrEqual(BODY);
    for (const t of uniqueTokens) expect(contrast(t, under), `${t} on peek match`).toBeGreaterThanOrEqual(UI);
    expect(contrast(c["peekViewTitleDescription.foreground"], c["peekViewTitle.background"])).toBeGreaterThanOrEqual(UI);
  });

  it("icons are visible on the dark panels and on the bar slabs", () => {
    for (const k of ["peekViewTitle.background", "sideBarSectionHeader.background", "sideBar.background", "editor.background", "activityBar.background"]) {
      expect(contrast(c["icon.foreground"], c[k]), `icon.foreground on ${k}`).toBeGreaterThanOrEqual(UI);
    }
  });

  // Known limitation (README): where the current find match overlaps a selection, both tints stack.
  // Body text stays readable but below 4.5:1; this pins the documented bound.
  it("body text stays >= 3.5:1 where the current find match overlaps a selection", () => {
    const under = over(c["editor.findMatchBackground"], over(c["editor.selectionBackground"], bg));
    expect(contrast(fg, under)).toBeGreaterThanOrEqual(3.5);
  });

  // Known limitation (README): selecting a whole word also word-highlights it, so both tints stack.
  it("body text stays >= 3.5:1 where a selection overlaps a word highlight", () => {
    for (const k of ["editor.wordHighlightBackground", "editor.wordHighlightStrongBackground"]) {
      expect(contrast(fg, over(c[k], over(c["editor.selectionBackground"], bg))), k).toBeGreaterThanOrEqual(3.5);
    }
  });

  it("panel section headers, multi-diff headers and terminal sticky scroll are set and readable", () => {
    expect(contrast(c["panelSectionHeader.foreground"], c["panelSectionHeader.background"])).toBeGreaterThanOrEqual(UI);
    expect(contrast(c["editor.foreground"], c["multiDiffEditor.headerBackground"])).toBeGreaterThanOrEqual(BODY);
    expect(contrast(c["terminal.foreground"], over(c["terminalStickyScrollHover.background"], c["terminal.background"]))).toBeGreaterThanOrEqual(BODY);
  });

  it("the current find match is filled more strongly than the other matches", () => {
    const alpha = (k: string) => parseInt(c[k].slice(7) || "ff", 16);
    expect(alpha("editor.findMatchBackground")).toBeGreaterThan(alpha("editor.findMatchHighlightBackground"));
  });

  it("comments stay >= 3:1 on the current-line highlight", () => {
    expect(contrast(v.syntax.comment, over(c["editor.lineHighlightBackground"], bg))).toBeGreaterThanOrEqual(UI);
  });

  it("selected text in inputs stays readable", () => {
    const under = over(c["selection.background"], c["input.background"]);
    expect(contrast(c["input.foreground"], under)).toBeGreaterThanOrEqual(BODY);
  });

  it("button text stays readable on hover", () => {
    expect(contrast(c["button.foreground"], c["button.hoverBackground"])).toBeGreaterThanOrEqual(BODY);
  });

  it("the invalid token is readable", () => {
    const rule = theme.tokenColors.find((r) => [r.scope].flat().includes("invalid"))!;
    expect(contrast(rule.settings.foreground!, rule.settings.background!)).toBeGreaterThanOrEqual(BODY);
  });

  it("info and error are distinguishable", () => {
    expect(c["editorInfo.foreground"]).not.toBe(c["editorError.foreground"]);
    expect(contrast(c["editorInfo.foreground"], bg)).toBeGreaterThanOrEqual(UI);
  });

  it("terminal selection text is readable", () => {
    expect(contrast(c["terminal.selectionForeground"], over(c["terminal.selectionBackground"], c["terminal.background"]))).toBeGreaterThanOrEqual(BODY);
  });

  it("Claude Code text is readable on its diff and selection backgrounds", () => {
    const o = JSON.parse(readDist(...p.claude)).overrides as Record<string, string>;
    for (const k of ["diffAdded", "diffRemoved", "selectionBg"]) expect(contrast(o.text, o[k]), `text on ${k}`).toBeGreaterThanOrEqual(BODY);
    // Word-level diff highlights count as UI emphasis (3:1); 4.5:1 would leave them almost invisible (README, Known limitations).
    for (const k of ["diffAddedWord", "diffRemovedWord"]) expect(contrast(o.text, o[k]), `text on ${k}`).toBeGreaterThanOrEqual(UI);
  });
});

describe.each(variants.map((v) => [v.key, v] as const))("%s terminal parity", (_, v) => {
  // The same terminal roles must have the same color in VS Code's terminal, WezTerm and iTerm2.
  const p = paths(v);
  const c = (JSON.parse(readDist(...p.vscode)) as Theme).colors;
  const toml = readDist(...p.toml);
  const t = (k: string) => new RegExp(`^${k} = "(#[0-9a-f]{6})"$`, "m").exec(toml)?.[1];
  const iterm = plist.parse(readDist(...p.iterm)) as Record<string, Record<string, number>>;
  const h2 = (n: number) => Math.round(n * 255).toString(16).padStart(2, "0");
  const i = (k: string) => `#${h2(iterm[k]["Red Component"])}${h2(iterm[k]["Green Component"])}${h2(iterm[k]["Blue Component"])}`;
  const roles: [string, string, string, string][] = [
    ["foreground", c["terminal.foreground"], t("foreground")!, i("Foreground Color")],
    ["background", c["terminal.background"], t("background")!, i("Background Color")],
    ["cursor", c["terminalCursor.foreground"], t("cursor_bg")!, i("Cursor Color")],
    ["cursor text", c["terminalCursor.background"], t("cursor_fg")!, i("Cursor Text Color")],
    ["selection", c["terminal.selectionBackground"], t("selection_bg")!, i("Selection Color")],
    ["selected text", c["terminal.selectionForeground"], t("selection_fg")!, i("Selected Text Color")],
  ];
  it.each(roles)("%s matches across VS Code, WezTerm and iTerm2", (_, vscode, wez, it2) => {
    expect(vscode).toBe(wez);
    expect(it2).toBe(wez);
  });
});
