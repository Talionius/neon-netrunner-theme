// VS Code: a complete theme extension (package.json + themes/*.json).
// Key order matters: new keys are appended so the generated output stays diff-stable.
import { alpha as a, contrast, mix } from "../lib/color.js";
import { json, type Files, type Variant } from "../lib/palette.js";

export const EXTENSION = {
  name: "neon-netrunner-theme",
  displayName: "Neon Netrunner",
  publisher: "local",
  version: "0.2.0",
  description: "Neon-noir dark color themes (Red, Yellow, Ice Blue, Dim) with crimson slabs and cyan readouts.",
};

/** Public source repository (also used for the manifest's repository, homepage and bugs fields). */
export const REPO_URL = "https://github.com/Talionius/neon-netrunner-theme";

export const themeFileName = (v: Variant) => `neon-netrunner-${v.key}-color-theme.json`;

/**
 * JSON key colors by nesting depth, cycling. `property` is not used: in Ice Blue it is almost the string
 * color, and keys must stay distinguishable from string values in every variant.
 */
export const JSON_KEY_ROLES = ["type", "constant", "keyword"] as const satisfies readonly (keyof Variant["syntax"])[];
/** Depths with their own rule; deeper keys keep the deepest rule's color. */
export const JSON_KEY_DEPTHS = 9;

/**
 * One rule per depth n: n `meta.structure.dictionary.json` ancestors (they need not be adjacent, so arrays in
 * between still count). A rule with more ancestors wins, so a key gets the rule for its own depth.
 * `.json` prefix-matches the JSONC (`.json.comments`) and JSON Lines (`.json.lines`) scopes too.
 */
function jsonKeyDepthRules(v: Variant) {
  return Array.from({ length: JSON_KEY_DEPTHS }, (_, i) => ({
    scope: [`${"meta.structure.dictionary.json ".repeat(i + 1)}support.type.property-name.json`],
    settings: { foreground: v.syntax[JSON_KEY_ROLES[i % JSON_KEY_ROLES.length]] },
  }));
}

/**
 * Markdown heading colors by level (h1..h6). h1 = keyword = the legacy heading color (ui.primary).
 * Chosen so neighbouring levels are >= ΔE 30 apart in every variant (property/param are too close to each other).
 */
export const MARKDOWN_HEADING_ROLES = ["keyword", "type", "func", "constant", "regex", "property"] as const satisfies readonly (keyof Variant["syntax"])[];

/**
 * One rule per heading level: the `#` markers and the text (`heading.N.markdown` wraps both) plus setext
 * headings (levels 1 and 2). The explicit `entity.name.section` / `punctuation` leaves outrank the generic rules.
 */
function markdownHeadingRules(v: Variant) {
  return MARKDOWN_HEADING_ROLES.map((role, i) => {
    const n = i + 1;
    return {
      scope: [
        `heading.${n}.markdown`,
        `heading.${n}.markdown entity.name.section.markdown`,
        `heading.${n}.markdown punctuation.definition.heading.markdown`,
        ...(n <= 2 ? [`markup.heading.setext.${n}.markdown`] : []),
      ],
      settings: { foreground: v.syntax[role], fontStyle: "bold" },
    };
  });
}

export function buildTheme(v: Variant) {
  const p = v.ui;
  const s = v.syntax;
  const x = v.ansi;
  const k = v.shared;
  // Icons are drawn on the dark panels and on the solid `bar` slabs (section, peek and notification
  // headers), so use the first role that reaches 3:1 on all of them.
  const icon = [p.primary, p.accent2, x.normal.red, p.barText].find((h) => [p.bar, p.bgAlt, p.bgDeep, p.bg].every((b) => contrast(h, b) >= 3)) ?? p.primary;
  // Hovered toolbar buttons sit on the same panels and slabs; pick a tint that keeps the icon at 3:1 on all of them.
  const slabs = [p.bar, p.bgAlt, p.bgDeep, p.bg];
  const hover = [a(p.bgDeep, "40"), a(k.white, "1a"), a(icon, "1a")].find((h) =>
    slabs.every((b) => contrast(icon, mix(b, h.slice(0, 7), parseInt(h.slice(7), 16) / 255)) >= 3)) ?? a(p.bgDeep, "40");
  const colors: Record<string, string> = {
    // Base
    focusBorder: p.primary,
    foreground: p.text,
    descriptionForeground: p.dim,
    errorForeground: k.error,
    "icon.foreground": icon,
    "selection.background": a(p.primary, "33"),
    "widget.shadow": k.shadow,
    "textLink.foreground": p.accent2,
    "textLink.activeForeground": p.primary,

    // Title bar
    "titleBar.activeBackground": p.bgDeep,
    "titleBar.activeForeground": p.primary,
    "titleBar.inactiveBackground": p.bgDeep,
    "titleBar.inactiveForeground": p.dim,
    "titleBar.border": p.line,

    // Menus / command center
    "menu.background": p.bgAlt,
    "menu.foreground": p.text,
    "menu.selectionBackground": p.bar,
    "menu.selectionForeground": p.barText,
    "menu.border": p.line,
    "commandCenter.background": p.bgAlt,
    "commandCenter.foreground": p.text,
    "commandCenter.border": p.line,

    // Activity bar
    "activityBar.background": p.bgDeep,
    "activityBar.foreground": p.primary,
    "activityBar.inactiveForeground": p.dim,
    "activityBar.border": p.line,
    "activityBar.activeBorder": p.primary,
    "activityBar.activeBackground": p.bgHi,
    "activityBarBadge.background": p.primary,
    "activityBarBadge.foreground": p.bgDeep,

    // Side bar: the "HELP" panel
    "sideBar.background": p.bgAlt,
    "sideBar.foreground": p.text,
    "sideBar.border": p.line,
    "sideBarTitle.foreground": p.primary,
    "sideBarSectionHeader.background": p.bar,
    "sideBarSectionHeader.foreground": p.barText,
    "sideBarSectionHeader.border": p.line,

    // Lists & trees
    "list.activeSelectionBackground": a(p.primary, "33"),
    "list.activeSelectionForeground": p.primary,
    "list.inactiveSelectionBackground": a(p.primary, "1f"),
    "list.inactiveSelectionForeground": p.text,
    "list.hoverBackground": p.bgHi,
    "list.hoverForeground": p.primary,
    "list.focusOutline": p.primary,
    "list.highlightForeground": p.accent2,
    "list.errorForeground": k.error,
    "list.warningForeground": s.number,
    "tree.indentGuidesStroke": p.line,

    // Editor groups & tabs
    "editorGroup.border": p.line,
    "editorGroupHeader.tabsBackground": p.bgDeep,
    "editorGroupHeader.tabsBorder": p.line,
    "tab.activeBackground": p.bg,
    "tab.activeForeground": p.primary,
    "tab.activeBorderTop": p.primary,
    "tab.activeBorder": p.bg,
    "tab.inactiveBackground": p.bgDeep,
    "tab.inactiveForeground": p.dim,
    "tab.hoverBackground": p.bgHi,
    "tab.hoverForeground": p.text,
    "tab.border": p.line,
    "tab.unfocusedActiveForeground": p.text,
    "breadcrumb.foreground": p.dim,
    "breadcrumb.focusForeground": p.primary,
    "breadcrumb.activeSelectionForeground": p.primary,

    // Editor
    "editor.background": p.bg,
    "editor.foreground": p.text,
    "editorCursor.foreground": p.primary,
    "editorCursor.background": p.bg,
    "editor.lineHighlightBackground": a(p.primary, "08"),
    "editorStickyScrollHover.background": a(p.primary, "1a"),
    "editor.lineHighlightBorder": a(p.primary, "22"),
    "editor.selectionBackground": a(p.primary, "33"),
    "editor.inactiveSelectionBackground": a(p.primary, "22"),
    "editor.selectionHighlightBackground": a(p.accent2, "22"),
    "editor.wordHighlightBackground": a(p.accent2, "22"),
    "editor.wordHighlightStrongBackground": a(p.primary, "33"),
    "editor.findMatchBackground": a(p.accent2, "24"),
    "editor.findMatchHighlightBackground": a(p.accent2, "1a"),
    "editor.findMatchBorder": p.accent2,
    "editorLineNumber.foreground": p.dim,
    "editorLineNumber.activeForeground": p.primary,
    "editorIndentGuide.background1": a(p.line, "aa"),
    "editorIndentGuide.activeBackground1": p.primary,
    "editorWhitespace.foreground": a(p.dim, "66"),
    "editorRuler.foreground": p.line,
    "editorBracketMatch.background": a(p.accent2, "22"),
    "editorBracketMatch.border": p.accent2,
    "editorBracketHighlight.foreground1": p.primary,
    "editorBracketHighlight.foreground2": p.accent2,
    "editorBracketHighlight.foreground3": s.number,
    "editorGutter.background": p.bg,
    "editorGutter.addedBackground": x.normal.green,
    "editorGutter.modifiedBackground": p.accent2,
    "editorGutter.deletedBackground": x.normal.red,
    "editorError.foreground": k.error,
    "editorWarning.foreground": s.number,
    "editorInfo.foreground": x.normal.blue,
    "editorOverviewRuler.border": p.line,
    "editorWidget.background": p.bgAlt,
    "editorWidget.border": p.primary,
    "editorSuggestWidget.background": p.bgAlt,
    "editorSuggestWidget.border": p.line,
    "editorSuggestWidget.selectedBackground": a(p.primary, "33"),
    "editorSuggestWidget.highlightForeground": p.accent2,
    "editorHoverWidget.background": p.bgAlt,
    "editorHoverWidget.border": p.primary,
    "peekView.border": p.primary,
    "peekViewEditor.background": p.bgDeep,
    "peekViewResult.background": p.bgAlt,
    "peekViewTitle.background": p.bar,
    "peekViewTitleLabel.foreground": p.barText,
    "peekViewTitleDescription.foreground": p.barText,
    "peekViewEditor.matchHighlightBackground": a(p.accent2, "26"),
    "minimap.background": p.bgDeep,
    "minimapSlider.background": a(p.primary, "22"),
    "scrollbarSlider.background": a(p.primary, "26"),
    "scrollbarSlider.hoverBackground": a(p.primary, "44"),
    "scrollbarSlider.activeBackground": a(p.primary, "66"),

    // Inputs & buttons
    "input.background": p.bgDeep,
    "input.foreground": p.text,
    "input.border": p.line,
    "input.placeholderForeground": p.dim,
    "inputOption.activeBorder": p.primary,
    "inputValidation.errorBorder": k.error,
    "inputValidation.errorBackground": mix(p.bgDeep, k.error, 0.15),
    "inputValidation.warningBackground": mix(p.bgDeep, s.number, 0.15),
    "inputValidation.infoBackground": mix(p.bgDeep, x.normal.blue, 0.15),
    "toolbar.hoverBackground": hover,
    "inputOption.hoverBackground": hover,
    "dropdown.background": p.bgDeep,
    "dropdown.border": p.line,
    "dropdown.foreground": p.text,
    "button.background": p.bar,
    "button.foreground": p.barText,
    "button.hoverBackground": mix(p.bar, p.bgDeep, 0.25),
    "button.secondaryBackground": p.bgHi,
    "button.secondaryForeground": p.text,
    "badge.background": p.primary,
    "badge.foreground": p.bgDeep,
    "progressBar.background": p.primary,
    "checkbox.background": p.bgDeep,
    "checkbox.border": p.primary,
    "quickInput.background": p.bgAlt,
    "quickInputList.focusBackground": a(p.primary, "33"),
    "quickInputList.focusForeground": p.primary,
    "pickerGroup.foreground": p.accent2,
    "pickerGroup.border": p.line,
    "keybindingLabel.background": p.bgHi,
    "keybindingLabel.foreground": p.primary,
    "keybindingLabel.border": p.line,

    // Panel & terminal: the readout zone
    "panel.background": p.bgDeep,
    "panelSectionHeader.background": p.bar,
    "panelSectionHeader.foreground": p.barText,
    "multiDiffEditor.headerBackground": p.bgAlt,
    "terminalStickyScrollHover.background": a(p.primary, "1a"),
    "panel.border": p.primary,
    "panelTitle.activeForeground": p.primary,
    "panelTitle.inactiveForeground": p.dim,
    "panelTitle.activeBorder": p.primary,
    "terminal.background": p.bgDeep,
    "terminal.foreground": p.accent2,
    "terminalCursor.foreground": p.primary,
    "terminalCursor.background": p.bgDeep,
    // Same selection as WezTerm and iTerm2: white text on `line`.
    "terminal.selectionBackground": p.line,
    "terminal.selectionForeground": k.white,
    "terminal.ansiBlack": x.normal.black,
    "terminal.ansiRed": x.normal.red,
    "terminal.ansiGreen": x.normal.green,
    "terminal.ansiYellow": x.normal.yellow,
    "terminal.ansiBlue": x.normal.blue,
    "terminal.ansiMagenta": x.normal.magenta,
    "terminal.ansiCyan": x.normal.cyan,
    "terminal.ansiWhite": x.normal.white,
    "terminal.ansiBrightBlack": x.bright.black,
    "terminal.ansiBrightRed": x.bright.red,
    "terminal.ansiBrightGreen": x.bright.green,
    "terminal.ansiBrightYellow": x.bright.yellow,
    "terminal.ansiBrightBlue": x.bright.blue,
    "terminal.ansiBrightMagenta": x.bright.magenta,
    "terminal.ansiBrightCyan": x.bright.cyan,
    "terminal.ansiBrightWhite": x.bright.white,

    // Status bar
    "statusBar.background": p.bar,
    "statusBar.foreground": p.barText,
    "statusBar.border": p.primary,
    "statusBar.debuggingBackground": p.accent2,
    "statusBar.debuggingForeground": p.bgDeep,
    "statusBar.noFolderBackground": p.bgHi,
    "statusBar.noFolderForeground": p.primary,
    "statusBarItem.hoverBackground": a(p.bgDeep, "55"),
    "statusBarItem.remoteBackground": p.bgDeep,
    "statusBarItem.remoteForeground": p.primary,
    "statusBarItem.offlineBackground": p.bar,
    "statusBarItem.offlineForeground": p.barText,

    // Notifications
    "notifications.background": p.bgAlt,
    "notifications.foreground": p.text,
    "notifications.border": p.primary,
    "notificationCenterHeader.background": p.bar,
    "notificationCenterHeader.foreground": p.barText,

    // Git decorations
    "gitDecoration.modifiedResourceForeground": p.accent2,
    "gitDecoration.untrackedResourceForeground": x.normal.green,
    "gitDecoration.addedResourceForeground": x.normal.green,
    "gitDecoration.deletedResourceForeground": x.normal.red,
    "gitDecoration.ignoredResourceForeground": p.dim,
    "gitDecoration.conflictingResourceForeground": s.number,

    // Added = ANSI green, removed = ANSI red in every variant (as in Claude Code and the terminal).
    // Line backgrounds are set explicitly: VS Code's defaults (20% stock green/red) would sit under the text.
    "diffEditor.insertedLineBackground": a(x.normal.green, "0d"),
    "diffEditor.removedLineBackground": a(x.normal.red, "10"),
    "diffEditor.insertedTextBackground": a(x.normal.green, "14"),
    "diffEditor.removedTextBackground": a(x.normal.red, "1a"),
    // Merge editor: same stacked tints as the diff editor (line, then changed characters on top).
    "mergeEditor.change.background": a(x.normal.green, "0d"),
    "mergeEditor.change.word.background": a(x.normal.green, "14"),
    "mergeEditor.changeBase.background": a(x.normal.red, "10"),
    "mergeEditor.changeBase.word.background": a(x.normal.red, "1a"),

    // Backgrounds VS Code would otherwise fill with bright stock defaults under the text.
    "merge.currentHeaderBackground": a(x.normal.green, "20"),
    "merge.currentContentBackground": a(x.normal.green, "10"),
    "merge.incomingHeaderBackground": a(x.normal.blue, "20"),
    "merge.incomingContentBackground": a(x.normal.blue, "10"),
    "merge.commonHeaderBackground": a(p.dim, "40"),
    "merge.commonContentBackground": a(p.dim, "20"),
    "editor.stackFrameHighlightBackground": a(x.normal.yellow, "1a"),
    "editor.focusedStackFrameHighlightBackground": a(x.normal.green, "1a"),
    "editor.linkedEditingBackground": a(p.primary, "1a"),
    "editor.snippetTabstopHighlightBackground": a(p.accent2, "1a"),

    // Markdown preview (tokens-markdown). Appended after the legacy keys. Alerts (> [!NOTE] ...) use the
    // ANSI hues, so each kind keeps its conventional color; quotes and code blocks echo the editor.
    "markdownAlert.note.foreground": x.normal.blue,
    "markdownAlert.tip.foreground": x.normal.green,
    "markdownAlert.important.foreground": x.normal.magenta,
    "markdownAlert.warning.foreground": x.normal.yellow,
    "markdownAlert.caution.foreground": k.error,
    "textBlockQuote.background": p.bgAlt,
    "textBlockQuote.border": p.primary,
    "textCodeBlock.background": p.bgDeep,
    "textPreformat.foreground": p.accent2,
    "textPreformat.background": p.bgHi,
    "textSeparator.foreground": p.line,
  };

  const tokenColors = [
    { scope: ["comment", "punctuation.definition.comment"], settings: { foreground: s.comment, fontStyle: "italic" } },
    { scope: ["keyword", "keyword.control", "keyword.other"], settings: { foreground: s.keyword, fontStyle: "bold" } },
    { scope: ["storage", "storage.type", "storage.modifier"], settings: { foreground: s.storage } },
    { scope: ["keyword.operator", "punctuation.accessor"], settings: { foreground: s.operator } },
    { scope: ["punctuation", "meta.brace"], settings: { foreground: s.punctuation } },
    { scope: ["string", "string.quoted", "string.template"], settings: { foreground: s.string } },
    { scope: ["constant.character.escape", "string.regexp"], settings: { foreground: s.regex } },
    { scope: ["constant.numeric"], settings: { foreground: s.number } },
    { scope: ["constant.language", "constant.other", "support.constant", "variable.other.constant"], settings: { foreground: s.constant } },
    { scope: ["entity.name.function", "support.function", "meta.function-call", "variable.function"], settings: { foreground: s.func } },
    { scope: ["entity.name.type", "entity.name.class", "support.type", "support.class", "entity.other.inherited-class"], settings: { foreground: s.type } },
    { scope: ["variable", "variable.other.readwrite"], settings: { foreground: s.variable } },
    { scope: ["variable.parameter"], settings: { foreground: s.param, fontStyle: "italic" } },
    { scope: ["variable.other.property", "variable.other.object.property", "meta.object-literal.key", "support.type.property-name"], settings: { foreground: s.property } },
    { scope: ["variable.language.this", "variable.language.self", "variable.language.super"], settings: { foreground: s.keyword, fontStyle: "italic" } },
    { scope: ["entity.name.tag"], settings: { foreground: s.tag } },
    { scope: ["entity.other.attribute-name"], settings: { foreground: s.attr, fontStyle: "italic" } },
    { scope: ["entity.name.section", "markup.heading"], settings: { foreground: p.primary, fontStyle: "bold" } },
    { scope: ["markup.bold"], settings: { fontStyle: "bold" } },
    { scope: ["markup.italic"], settings: { fontStyle: "italic" } },
    { scope: ["markup.inline.raw", "markup.fenced_code"], settings: { foreground: p.accent2 } },
    { scope: ["markup.underline.link"], settings: { foreground: p.accent2 } },
    { scope: ["markup.inserted"], settings: { foreground: x.normal.green } },
    { scope: ["markup.deleted"], settings: { foreground: x.normal.red } },
    { scope: ["invalid"], settings: { foreground: k.white, background: k.invalidBg } },

    // TypeScript / JavaScript / TSX (tokens-ts-js). Appended after the legacy rules; each is more
    // specific than the base rule it refines, so position is only a tie-breaker.
    // Decorators: `@` and the decorator name read as annotations.
    { scope: ["punctuation.decorator", "meta.decorator variable.other.readwrite", "meta.decorator entity.name.function"], settings: { foreground: s.attr } },
    // Template literals: backticks belong to the string, `${ }` to the operators, the expression body to code.
    { scope: ["punctuation.definition.string.template"], settings: { foreground: s.string } },
    { scope: ["punctuation.definition.template-expression"], settings: { foreground: s.operator } },
    { scope: ["meta.template.expression"], settings: { foreground: s.variable } },
    // Word operators (new, typeof, instanceof, keyof, in, of, void, delete) read as keywords.
    { scope: ["keyword.operator.new", "keyword.operator.expression"], settings: { foreground: s.keyword, fontStyle: "bold" } },
    // `import * as ns` / `export *`
    { scope: ["constant.language.import-export-all"], settings: { foreground: s.operator } },
    // Enum members are constants (matches the enumMember semantic token).
    { scope: ["variable.other.enummember"], settings: { foreground: s.constant } },

    // Python (tokens-python, MagicPython scopes).
    // Decorators: `@`, the (dotted) name and builtin decorators (@property, @staticmethod) read as annotations.
    { scope: ["entity.name.function.decorator", "punctuation.definition.decorator", "meta.function.decorator support.type", "meta.function.decorator support.function"], settings: { foreground: s.attr } },
    // Call arguments are code, not part of the callee (`meta.function-call` would paint them as functions).
    { scope: ["meta.function-call.arguments"], settings: { foreground: s.variable } },
    // self / cls, in bodies and as the first parameter, read like `this`.
    { scope: ["variable.language.special", "variable.parameter.function.language.special"], settings: { foreground: s.keyword, fontStyle: "italic" } },
    // Docstrings are documentation: comment-colored (>=3:1), quotes included.
    { scope: ["string.quoted.docstring", "string.quoted.docstring punctuation.definition.string"], settings: { foreground: s.comment, fontStyle: "italic" } },
    // f-string / str.format `{ }` delimit code, like `${ }` in template literals; the expression body is code.
    { scope: ["meta.fstring"], settings: { foreground: s.variable } },
    { scope: ["constant.character.format.placeholder"], settings: { foreground: s.operator } },
    // Dunder variables (__name__, __file__) are constants; dunder methods stay functions via support.function.
    { scope: ["support.variable.magic"], settings: { foreground: s.constant } },

    // Rust (tokens-rust, VS Code's built-in rust-syntax grammar).
    // Lifetimes ('a, 'static) are generic parameters: type italic, like typeParameter; the quote belongs to the name.
    { scope: ["entity.name.type.lifetime", "punctuation.definition.lifetime", "storage.modifier.lifetime"], settings: { foreground: s.type, fontStyle: "italic" } },
    // Macro invocations (println!, also uppercase names) read as calls; `macro_rules!` is a declaration keyword.
    { scope: ["entity.name.function.macro", "entity.name.constant.macro", "entity.name.type.macro"], settings: { foreground: s.func } },
    { scope: ["entity.name.function.macro.rules"], settings: { foreground: s.keyword, fontStyle: "bold" } },
    // macro_rules! fragment specifiers ($x:expr) are the metavariable's type.
    { scope: ["variable.other.metavariable.specifier"], settings: { foreground: s.type } },
    // Attributes #[...] / #![...] read as annotations, like decorators; types and strings inside keep their roles.
    { scope: ["meta.attribute.rust", "punctuation.definition.attribute", "punctuation.brackets.attribute", "keyword.operator.attribute.inner"], settings: { foreground: s.attr } },
    // Module paths (std::, crate modules) are namespaces: type, matching the namespace semantic token.
    { scope: ["entity.name.namespace"], settings: { foreground: s.type } },

    // Go (tokens-go, VS Code's built-in go-syntax grammar).
    // Builtin types (int, string, bool, byte, rune, error, uintptr) are types, not storage keywords:
    // this matches gopls, which sends them as `type.defaultLibrary`.
    { scope: ["storage.type.numeric.go", "storage.type.string.go", "storage.type.boolean.go", "storage.type.byte.go", "storage.type.rune.go", "storage.type.error.go", "storage.type.uintptr.go"], settings: { foreground: s.type } },
    // Import aliases name a package: type, matching the namespace semantic token.
    { scope: ["variable.other.import.go"], settings: { foreground: s.type } },
    // Struct field declarations are properties, like field access.
    { scope: ["variable.other.field"], settings: { foreground: s.property } },
    // printf verbs (%d, %-8.3f, %v) delimit formatting, like `{ }` in f-strings and Rust format specifiers.
    { scope: ["constant.other.placeholder"], settings: { foreground: s.operator } },

    // JSON / JSONC / JSON Lines (tokens-json-yaml). Object keys are colored by nesting depth.
    ...jsonKeyDepthRules(v),

    // YAML (tokens-json-yaml, VS Code's built-in YAML grammar). YAML has no nesting scopes, so every
    // key gets the top-level JSON key color. Quoted keys keep it too.
    { scope: ["entity.name.tag.yaml", "entity.name.tag.yaml string.quoted"], settings: { foreground: s[JSON_KEY_ROLES[0]] } },
    // Anchors (&name) define a reusable node and aliases (*name) refer to it: same color, `&` and `*` included.
    { scope: ["entity.name.type.anchor.yaml", "punctuation.definition.anchor.yaml", "variable.other.alias.yaml", "punctuation.definition.alias.yaml"], settings: { foreground: s.func } },
    // Block scalar headers (| > with chomping - + and an indentation digit) delimit the string that follows.
    // No `.yaml` on the first selector: the grammar scopes are `...block-scalar.literal.yaml` / `.folded.yaml`.
    { scope: ["keyword.control.flow.block-scalar", "storage.modifier.chomping-indicator.yaml", "constant.numeric.indentation-indicator.yaml"], settings: { foreground: s.operator } },
    // Document markers --- and ... separate documents: keyword.
    { scope: ["entity.other.document.begin.yaml", "entity.other.document.end.yaml"], settings: { foreground: s.keyword, fontStyle: "bold" } },

    // Markdown (tokens-markdown, VS Code's built-in markdown grammar). Rules carry `.markdown` so other
    // grammars that use markup.* (diffs, reStructuredText, AsciiDoc) are unaffected.
    // Headings: one color per level.
    ...markdownHeadingRules(v),
    // List bullets / numbers and quote markers are structure that should stand out from the prose.
    { scope: ["punctuation.definition.list.begin.markdown", "punctuation.definition.quote.begin.markdown"], settings: { foreground: s.operator } },
    // Quote body: body text, italic.
    { scope: ["markup.quote.markdown"], settings: { foreground: s.variable, fontStyle: "italic" } },
    // Links: the visible text is a constant-colored label; the target (URL, image source, reference id) is func,
    // and URLs are underlined. `string` for the label would be only ~ΔE 27 from func in Red.
    { scope: ["string.other.link.title.markdown", "string.other.link.description.markdown"], settings: { foreground: s.constant } },
    { scope: ["markup.underline.link.markdown", "markup.underline.link.image.markdown"], settings: { foreground: s.func, fontStyle: "underline" } },
    { scope: ["constant.other.reference.link.markdown"], settings: { foreground: s.func } },
    // Link titles ("title") are ordinary strings (`.description.title` would otherwise match the label rule).
    { scope: ["string.other.link.description.title.markdown"], settings: { foreground: s.string } },
    // Code: indented blocks read like inline code; the fence language id is a type label; code embedded in a
    // fence starts from the code text color, and its own grammar colors the tokens.
    { scope: ["markup.raw.block.markdown"], settings: { foreground: s.func } },
    { scope: ["fenced_code.block.language.markdown", "fenced_code.block.language.attributes.markdown"], settings: { foreground: s.type, fontStyle: "italic" } },
    { scope: ["markup.fenced_code.block.markdown meta.embedded.block"], settings: { foreground: s.variable } },
    // Emphasis: a color as well as the style; strikethrough fades to the comment color.
    { scope: ["markup.bold.markdown"], settings: { foreground: s.property, fontStyle: "bold" } },
    { scope: ["markup.italic.markdown"], settings: { foreground: s.param, fontStyle: "italic" } },
    { scope: ["markup.strikethrough.markdown"], settings: { foreground: s.comment, fontStyle: "strikethrough" } },
    // Table pipes, alignment rows and horizontal rules are punctuation.
    { scope: ["punctuation.separator.table.markdown", "meta.separator.markdown"], settings: { foreground: s.punctuation } },

    // CSS / SCSS / Less (tokens-css-html, VS Code's built-in css/scss/less grammars). Selectors carry no
    // language suffix so all three dialects share them.
    // Selectors: tag = tag, .class and %placeholder = attr, #id = constant, :pseudo / ::pseudo = type, each with
    // its prefix character (`.` `#` `:` `%`) in the same color instead of punctuation.
    { scope: ["entity.other.attribute-name.class punctuation.definition.entity", "entity.other.attribute-name.placeholder punctuation.definition.entity"], settings: { foreground: s.attr } },
    { scope: ["entity.other.attribute-name.id", "entity.other.attribute-name.id punctuation.definition.entity"], settings: { foreground: s.constant } },
    { scope: ["entity.other.attribute-name.pseudo-class", "entity.other.attribute-name.pseudo-element", "entity.other.attribute-name.pseudo-class punctuation.definition.entity", "entity.other.attribute-name.pseudo-element punctuation.definition.entity"], settings: { foreground: s.type } },
    // Vendor-prefixed property names (-webkit-*) are property names, not types.
    { scope: ["support.type.vendored.property-name"], settings: { foreground: s.property } },
    // Units (px, em, %, s) belong to their number: number color, and not bold like other keyword.other.
    { scope: ["keyword.other.unit"], settings: { foreground: s.number, fontStyle: "" } },
    // Color literals: the leading `#` of a hex color belongs to the literal.
    { scope: ["constant.other.color punctuation.definition.constant"], settings: { foreground: s.constant } },
    // At-rules: the `@` of @media / @mixin belongs to the keyword.
    { scope: ["keyword punctuation.definition.keyword"], settings: { foreground: s.keyword, fontStyle: "bold" } },
    // SCSS interpolation #{ } delimits code, like `${ }` in template literals.
    { scope: ["punctuation.definition.interpolation"], settings: { foreground: s.operator } },

    // HTML (tokens-css-html, VS Code's built-in html grammar).
    // Entities (named &amp; and numeric) are escapes, `&` and `;` included.
    { scope: ["constant.character.entity", "constant.character.entity punctuation.definition.entity"], settings: { foreground: s.regex } },
    // <!DOCTYPE html>: DOCTYPE is a keyword, the document type a type; `<!` `>` stay punctuation.
    { scope: ["meta.tag.metadata.doctype entity.name.tag"], settings: { foreground: s.keyword, fontStyle: "bold" } },
    { scope: ["meta.tag.metadata.doctype entity.other.attribute-name", "meta.tag.metadata.doctype string.unquoted"], settings: { foreground: s.type, fontStyle: "" } },

    // Shell (tokens-shell, VS Code's built-in shellscript grammar). Selectors carry `.shell` or a `source.shell`
    // ancestor, so PHP/Perl/Ruby sigils are unaffected.
    // Expansion delimiters (the `$` sigil, `${ }`, `$( )`, backticks, `$(( ))`) mark code, like `${ }` in template
    // literals: operator. In Ice Blue, variable is only ~ΔE 18 from string, so the sigil is what marks "$HOME" there.
    { scope: ["punctuation.definition.variable.shell", "source.shell punctuation.section.bracket.curly.variable", "source.shell punctuation.definition.subshell", "string.interpolated.dollar.shell punctuation.definition.string", "string.interpolated.backtick.shell punctuation.definition.string", "string.other.math.shell punctuation.definition.string", "source.shell punctuation.section.arithmetic"], settings: { foreground: s.operator } },
    // The body of $( ), backticks and $(( )) is code, not a string.
    { scope: ["string.interpolated.dollar.shell", "string.interpolated.backtick.shell", "string.other.math.shell"], settings: { foreground: s.variable } },
    // Special parameters ($? $$ $! $# $-) are read-only values: constant, and not Python's italic `variable.language.special`.
    { scope: ["variable.language.special.shell"], settings: { foreground: s.constant, fontStyle: "" } },
    // Unquoted command arguments take the param color (no italic). `string` would be only ~ΔE 27 from the command (func) in Red.
    { scope: ["string.unquoted.argument.shell"], settings: { foreground: s.param, fontStyle: "" } },

    // PowerShell (tokens-shell, VS Code's built-in powershell grammar). Every selector ends in `.powershell`
    // or has a `source.powershell` ancestor.
    // `$` / `@` sigils and the `$( )` subexpression delimiters: operator, like shell expansions.
    { scope: ["punctuation.definition.variable.powershell", "keyword.other.substatement.powershell", "source.powershell punctuation.section.embedded.substatement"], settings: { foreground: s.operator, fontStyle: "" } },
    // A subexpression inside a string is code.
    { scope: ["meta.embedded.substatement.powershell"], settings: { foreground: s.variable } },
    // Automatic variables ($_, $PSItem, $args, $PSScriptRoot) are constants, like shell special parameters.
    { scope: ["support.variable.automatic.powershell"], settings: { foreground: s.constant } },
    // Drive qualifiers (env: in $env:PATH) are namespaces: type.
    { scope: ["support.variable.drive.powershell"], settings: { foreground: s.type } },
    // [CmdletBinding()] / [Parameter()] attributes read as annotations, like decorators.
    { scope: ["support.function.attribute.powershell"], settings: { foreground: s.attr } },
    // Member access ($x.Name) is property access.
    { scope: ["variable.other.member.powershell"], settings: { foreground: s.property } },
  ];

  const semanticTokenColors = {
    function: s.func,
    method: s.func,
    class: s.type,
    type: s.type,
    interface: { foreground: s.type, italic: true },
    enumMember: s.constant,
    parameter: { foreground: s.param, italic: true },
    property: s.property,
    "variable.readonly": s.constant,
    keyword: s.keyword,
    // tokens-ts-js
    namespace: s.type,
    enum: s.type,
    typeParameter: { foreground: s.type, italic: true },
    decorator: s.attr,
    // tokens-python (Pylance)
    selfParameter: { foreground: s.keyword, italic: true },
    clsParameter: { foreground: s.keyword, italic: true },
    // tokens-rust (rust-analyzer). Traits arrive as `interface`, structs as `struct` (TextMate fallback = type).
    lifetime: { foreground: s.type, italic: true },
    macro: s.func,
    attribute: s.attr,
    builtinAttribute: s.attr,
    attributeBracket: s.attr,
    derive: s.type,
    builtinType: s.type,
    typeAlias: s.type,
    selfKeyword: { foreground: s.keyword, italic: true },
    selfTypeKeyword: s.type,
    formatSpecifier: s.operator,
    escapeSequence: s.regex,
    // Modifiers only add a style, so the token keeps its role color: mutable bindings are underlined
    // (rust-analyzer's own convention), unsafe operations are bold.
    "*.mutable": { underline: true },
    "*.unsafe": { bold: true },
  };

  return {
    $schema: "vscode://schemas/color-theme",
    name: v.name,
    type: "dark",
    semanticHighlighting: true,
    colors,
    tokenColors,
    semanticTokenColors,
  };
}

export function buildManifest(variants: Variant[]) {
  return {
    ...EXTENSION,
    license: "MIT",
    repository: { type: "git", url: `${REPO_URL}.git` },
    homepage: `${REPO_URL}#readme`,
    bugs: { url: `${REPO_URL}/issues` },
    engines: { vscode: "^1.80.0" },
    categories: ["Themes"],
    keywords: ["cyberpunk", "netrunner", "neon", "red", "dark", "theme"],
    contributes: {
      themes: variants.map((v) => ({ label: v.name, uiTheme: "vs-dark", path: `./themes/${themeFileName(v)}` })),
    },
  };
}

export const VSIX_FILE = `${EXTENSION.name}-${EXTENSION.version}.vsix`;

/** VS Code install steps, shared verbatim by dist/vscode/README.md and the repo README (tests/readme.test.ts). */
export const VSCODE_INSTALL = `\`\`\`sh
npm install
npm run package:vscode
code --install-extension ${VSIX_FILE}
\`\`\`

Then press **Ctrl+K Ctrl+T** and pick a **Neon Netrunner** theme. The extension id is \`${EXTENSION.publisher}.${EXTENSION.name}\`, so installing a newer .vsix upgrades it in place. If \`code\` isn't on your PATH (on macOS, run **Shell Command: Install 'code' command in PATH** from the Command Palette), use **Extensions → … → Install from VSIX…** instead.`;

const README = (variants: Variant[]) => `# Neon Netrunner

Crimson-terminal, neon-noir dark themes. Variants:

${variants.map((v) => `- **${v.name}**`).join("\n")}

## Install

${VSCODE_INSTALL}

Generated from a single palette; the source lives at ${REPO_URL}.

Unofficial fan-made theme. Not affiliated with or endorsed by CD PROJEKT RED, R. Talsorian Games or Microsoft.
`;

export function generateVscode(variants: Variant[]): Files {
  const files: Files = {
    "package.json": json(buildManifest(variants)),
    "README.md": README(variants),
    ".vscodeignore": "**/*.map\n**/*.ts\n.vscode/**\n",
  };
  for (const v of variants) files[`themes/${themeFileName(v)}`] = json(buildTheme(v));
  return files;
}
