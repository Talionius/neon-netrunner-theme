// Token coverage: language scopes resolve to the intended syntax role in every variant.
// Each M2 tokens-* feature adds its language's scopes to LANGUAGES below.
import { describe, expect, it } from "vitest";
import type { Variant } from "../src/lib/palette.js";
import { buildTheme, JSON_KEY_DEPTHS, JSON_KEY_ROLES, MARKDOWN_HEADING_ROLES } from "../src/generators/vscode.js";
import { contrast, deltaE } from "../src/lib/color.js";
import { paths, readDist, variants } from "./helpers.js";

import { resolveFontStyle, resolveScope, type TokenRule } from "../src/lib/scopes.js";

type SemanticStyle = { foreground?: string; bold?: boolean; italic?: boolean; underline?: boolean; strikethrough?: boolean };
type Theme = { tokenColors: TokenRule[]; semanticTokenColors: Record<string, string | SemanticStyle> };
type Role = keyof Variant["syntax"];

// The resolver lives in src/lib/scopes.ts (the preview uses it too); re-exported for existing importers.
export { resolveFontStyle, resolveScope };

/** The semanticTokenColors keys a token (`type` or `type.mod1.mod2`) matches, least specific first: `*.mod`, `type`, `type.mod`. */
const semanticKeys = (token: string) => {
  const [type, ...mods] = token.split(".");
  return [...mods.map((m) => `*.${m}`), type, ...mods.map((m) => `${type}.${m}`)];
};
const asStyle = (v: string | SemanticStyle | undefined): SemanticStyle => (v === undefined ? {} : typeof v === "string" ? { foreground: v } : v);

/**
 * Resolve a semantic token's foreground against semanticTokenColors: the most specific matching key that sets a
 * foreground wins (`type.mod` over `type` over `*.mod`). Style-only entries such as `*.mutable` don't change the color.
 */
export function resolveSemantic(theme: Pick<Theme, "semanticTokenColors">, token: string) {
  return semanticKeys(token).reverse().map((k) => asStyle(theme.semanticTokenColors[k]).foreground).find((f) => f !== undefined);
}

/** Merge the style flags (bold/italic/underline/strikethrough) of every matching key; more specific keys win. */
export function resolveSemanticStyle(theme: Pick<Theme, "semanticTokenColors">, token: string) {
  const out: Omit<SemanticStyle, "foreground"> = {};
  for (const k of semanticKeys(token)) {
    const { foreground: _f, ...flags } = asStyle(theme.semanticTokenColors[k]);
    Object.assign(out, flags);
  }
  return out;
}

/** A case: a scope stack written with `{l}` for the grammar suffix, and the syntax role it must resolve to. */
type Case = [what: string, stack: string, role: Role];
type Language = { name: string; suffixes: string[]; cases: Case[]; semantic?: [token: string, role: Role][] };

const TS_JS_SUFFIXES = ["ts", "tsx", "js", "js.jsx"];
const JSX_SUFFIXES = ["tsx", "js", "js.jsx"];
const JSON_SUFFIXES = ["json", "json.comments", "json.lines"];
const CSS_SUFFIXES = ["css", "css.scss", "css.less"];
const SH = "source.{l}";

const DICT = "source.{l} meta.structure.dictionary.{l}";
/** The scope stack of an object key at nesting depth n (1 = top-level object), optionally with each object inside an array. */
const jsonKey = (n: number, inArrays = false) => {
  const levels = Array.from({ length: n }, () => (inArrays ? "meta.structure.array.{l} " : "") + "meta.structure.dictionary.{l}");
  return `source.{l} ${levels.join(" meta.structure.dictionary.value.{l} ")} string.{l} support.type.property-name.{l}`;
};
/** The intended role at depth n: the roles cycle, and keys deeper than JSON_KEY_DEPTHS keep the deepest rule's role. */
const jsonKeyRole = (n: number): Role => JSON_KEY_ROLES[(Math.min(n, JSON_KEY_DEPTHS) - 1) % JSON_KEY_ROLES.length];

const LANGUAGES: Language[] = [
  {
    name: "TypeScript/JavaScript",
    suffixes: TS_JS_SUFFIXES,
    cases: [
      // decorators
      ["decorator @", "source.{l} meta.decorator.{l} punctuation.decorator.{l}", "attr"],
      ["decorator name", "source.{l} meta.decorator.{l} variable.other.readwrite.{l}", "attr"],
      ["decorator call", "source.{l} meta.decorator.{l} meta.function-call.{l} entity.name.function.{l}", "attr"],
      // type parameters
      ["type parameter", "source.{l} meta.type.parameters.{l} entity.name.type.{l}", "type"],
      ["type parameter <", "source.{l} meta.type.parameters.{l} punctuation.definition.typeparameters.begin.{l}", "punctuation"],
      ["type parameter extends", "source.{l} meta.type.parameters.{l} storage.modifier.{l}", "storage"],
      ["primitive type", "source.{l} meta.type.annotation.{l} support.type.primitive.{l}", "type"],
      ["interface name", "source.{l} meta.interface.{l} entity.name.type.interface.{l}", "type"],
      ["class name", "source.{l} meta.class.{l} entity.name.type.class.{l}", "type"],
      // template literals
      ["template backtick", "source.{l} string.template.{l} punctuation.definition.string.template.begin.{l}", "string"],
      ["template text", "source.{l} string.template.{l}", "string"],
      ["template ${", "source.{l} string.template.{l} meta.template.expression.{l} punctuation.definition.template-expression.begin.{l}", "operator"],
      ["template }", "source.{l} string.template.{l} meta.template.expression.{l} punctuation.definition.template-expression.end.{l}", "operator"],
      ["template expression body", "source.{l} string.template.{l} meta.template.expression.{l} meta.embedded.line.{l}", "variable"],
      ["template expression identifier", "source.{l} string.template.{l} meta.template.expression.{l} meta.embedded.line.{l} variable.other.readwrite.{l}", "variable"],
      ["template expression call", "source.{l} string.template.{l} meta.template.expression.{l} meta.embedded.line.{l} meta.function-call.{l} entity.name.function.{l}", "func"],
      ["tagged template tag", "source.{l} string.template.{l} entity.name.function.tagged-template.{l}", "func"],
      // imports / exports
      ["import keyword", "source.{l} meta.import.{l} keyword.control.import.{l}", "keyword"],
      ["export keyword", "source.{l} meta.export.{l} keyword.control.export.{l}", "keyword"],
      ["export default", "source.{l} meta.export.default.{l} keyword.control.default.{l}", "keyword"],
      ["from", "source.{l} meta.import.{l} keyword.control.from.{l}", "keyword"],
      ["as", "source.{l} meta.import.{l} meta.block.{l} keyword.control.as.{l}", "keyword"],
      ["import alias", "source.{l} meta.import.{l} meta.block.{l} variable.other.readwrite.alias.{l}", "variable"],
      ["import default alias", "source.{l} meta.import.{l} variable.other.readwrite.alias.{l}", "variable"],
      ["import * as", "source.{l} meta.import.{l} constant.language.import-export-all.{l}", "operator"],
      ["module path", "source.{l} meta.import.{l} string.quoted.double.{l}", "string"],
      // optional chaining
      ["?. property", "source.{l} punctuation.accessor.optional.{l}", "operator"],
      ["?. call", "source.{l} meta.function-call.{l} punctuation.accessor.optional.{l}", "operator"],
      ["property after ?.", "source.{l} variable.other.property.{l}", "property"],
      // async / await
      ["async", "source.{l} meta.function.{l} storage.modifier.async.{l}", "storage"],
      ["await", "source.{l} keyword.control.flow.{l}", "keyword"],
      ["arrow =>", "source.{l} meta.arrow.{l} storage.type.function.arrow.{l}", "storage"],
      // enums
      ["enum name", "source.{l} meta.enum.declaration.{l} entity.name.type.enum.{l}", "type"],
      ["enum member", "source.{l} meta.enum.declaration.{l} variable.other.enummember.{l}", "constant"],
      // word operators
      ["new", "source.{l} new.expr.{l} keyword.operator.new.{l}", "keyword"],
      ["typeof", "source.{l} keyword.operator.expression.typeof.{l}", "keyword"],
      ["keyof", "source.{l} meta.type.annotation.{l} keyword.operator.expression.keyof.{l}", "keyword"],
      ["instanceof", "source.{l} keyword.operator.expression.instanceof.{l}", "keyword"],
      ["arithmetic operator unchanged", "source.{l} keyword.operator.arithmetic.{l}", "operator"],
      ["this", "source.{l} variable.language.this.{l}", "keyword"],
    ],
    semantic: [
      ["class", "type"], ["interface", "type"], ["enum", "type"], ["namespace", "type"], ["typeParameter", "type"],
      ["enumMember", "constant"], ["function", "func"], ["method", "func"], ["decorator", "attr"],
      ["parameter", "param"], ["property", "property"], ["variable.readonly", "constant"],
    ],
  },
  {
    name: "JSX/TSX",
    suffixes: JSX_SUFFIXES,
    cases: [
      ["tag name", "source.{l} meta.tag.{l} entity.name.tag.{l}", "tag"],
      ["component name", "source.{l} meta.tag.{l} entity.name.tag.{l} support.class.component.{l}", "type"],
      ["tag <", "source.{l} meta.tag.{l} punctuation.definition.tag.begin.{l}", "punctuation"],
      ["tag />", "source.{l} meta.tag.{l} punctuation.definition.tag.end.{l}", "punctuation"],
      ["attribute", "source.{l} meta.tag.{l} meta.tag.attributes.{l} entity.other.attribute-name.{l}", "attr"],
      ["attribute string", "source.{l} meta.tag.{l} meta.tag.attributes.{l} string.quoted.double.{l}", "string"],
      ["embedded {", "source.{l} meta.tag.{l} meta.tag.attributes.{l} meta.embedded.expression.{l} punctuation.section.embedded.begin.{l}", "punctuation"],
      ["embedded expression", "source.{l} meta.tag.{l} meta.tag.attributes.{l} meta.embedded.expression.{l} variable.other.readwrite.{l}", "variable"],
    ],
  },
  {
    // Scope stacks follow MagicPython (VS Code's built-in Python grammar).
    name: "Python",
    suffixes: ["python"],
    cases: [
      // decorators
      ["decorator @", "source.{l} meta.function.decorator.{l} entity.name.function.decorator.{l} punctuation.definition.decorator.{l}", "attr"],
      ["decorator name", "source.{l} meta.function.decorator.{l} entity.name.function.decorator.{l}", "attr"],
      ["dotted decorator .", "source.{l} meta.function.decorator.{l} punctuation.separator.period.{l}", "punctuation"],
      ["builtin decorator @property", "source.{l} meta.function.decorator.{l} support.type.{l}", "attr"],
      ["decorator argument", "source.{l} meta.function.decorator.{l} meta.function-call.arguments.{l} constant.numeric.dec.{l}", "number"],
      ["decorator argument name", "source.{l} meta.function.decorator.{l} meta.function-call.arguments.{l}", "variable"],
      // self / cls
      ["self", "source.{l} variable.language.special.self.{l}", "keyword"],
      ["cls", "source.{l} variable.language.special.cls.{l}", "keyword"],
      ["self parameter", "source.{l} meta.function.{l} meta.function.parameters.{l} variable.parameter.function.language.special.self.{l}", "keyword"],
      ["cls parameter", "source.{l} meta.function.{l} meta.function.parameters.{l} variable.parameter.function.language.special.cls.{l}", "keyword"],
      ["ordinary parameter", "source.{l} meta.function.{l} meta.function.parameters.{l} variable.parameter.function.language.{l}", "param"],
      // f-strings
      ["f prefix", "source.{l} meta.fstring.{l} string.interpolated.{l} string.quoted.single.{l} storage.type.string.{l}", "storage"],
      ["f-string quote", "source.{l} meta.fstring.{l} punctuation.definition.string.begin.{l} string.interpolated.{l} string.quoted.single.{l}", "string"],
      ["f-string text", "source.{l} meta.fstring.{l} string.interpolated.{l} string.quoted.single.{l}", "string"],
      ["f-string {", "source.{l} meta.fstring.{l} constant.character.format.placeholder.other.{l}", "operator"],
      ["f-string expression", "source.{l} meta.fstring.{l}", "variable"],
      ["f-string expression call", "source.{l} meta.fstring.{l} meta.function-call.{l} meta.function-call.generic.{l}", "func"],
      ["f-string format spec", "source.{l} meta.fstring.{l} storage.type.format.{l}", "storage"],
      ["str.format {0}", "source.{l} string.quoted.single.{l} constant.character.format.placeholder.other.{l}", "operator"],
      ["escape in string", "source.{l} string.quoted.single.{l} constant.character.escape.{l}", "regex"],
      // docstrings (comment-like)
      ["docstring", "source.{l} string.quoted.docstring.multi.{l}", "comment"],
      ["docstring quotes", "source.{l} string.quoted.docstring.multi.{l} punctuation.definition.string.begin.{l}", "comment"],
      ["single-line docstring", "source.{l} string.quoted.docstring.single.{l}", "comment"],
      ["raw docstring", "source.{l} string.quoted.docstring.raw.multi.{l}", "comment"],
      ["comment", "source.{l} comment.line.number-sign.{l}", "comment"],
      // magic methods / variables
      ["def __init__", "source.{l} meta.function.{l} support.function.magic.{l}", "func"],
      ["call __len__", "source.{l} meta.member.access.{l} meta.function-call.{l} support.function.magic.{l}", "func"],
      ["__name__", "source.{l} support.variable.magic.{l}", "constant"],
      // type hints
      ["annotation :", "source.{l} meta.function.{l} meta.function.parameters.{l} punctuation.separator.annotation.{l}", "punctuation"],
      ["parameter builtin type", "source.{l} meta.function.{l} meta.function.parameters.{l} support.type.{l}", "type"],
      ["return ->", "source.{l} meta.function.{l} punctuation.separator.annotation.result.{l}", "punctuation"],
      ["return builtin type", "source.{l} meta.function.{l} support.type.{l}", "type"],
      ["variable annotation type", "source.{l} support.type.{l}", "type"],
      // builtins
      ["builtin function", "source.{l} meta.function-call.{l} support.function.builtin.{l}", "func"],
      ["builtin call argument", "source.{l} meta.function-call.{l} meta.function-call.arguments.{l}", "variable"],
      ["keyword argument", "source.{l} meta.function-call.{l} meta.function-call.arguments.{l} variable.parameter.function-call.{l}", "param"],
      ["builtin exception", "source.{l} support.type.exception.{l}", "type"],
      ["None / True", "source.{l} constant.language.{l}", "constant"],
      // definitions and keywords
      ["def", "source.{l} meta.function.{l} storage.type.function.{l}", "storage"],
      ["async def", "source.{l} meta.function.{l} storage.type.function.async.{l}", "storage"],
      ["function name", "source.{l} meta.function.{l} entity.name.function.{l}", "func"],
      ["class", "source.{l} meta.class.{l} storage.type.class.{l}", "storage"],
      ["class name", "source.{l} meta.class.{l} entity.name.type.class.{l}", "type"],
      ["base class", "source.{l} meta.class.{l} meta.class.inheritance.{l} entity.other.inherited-class.{l}", "type"],
      ["import", "source.{l} keyword.control.import.{l}", "keyword"],
      ["await / return", "source.{l} keyword.control.flow.{l}", "keyword"],
      ["call name", "source.{l} meta.function-call.{l} meta.function-call.generic.{l}", "func"],
    ],
    semantic: [
      ["selfParameter", "keyword"], ["clsParameter", "keyword"], ["decorator", "attr"], ["class", "type"],
      ["function", "func"], ["method", "func"], ["parameter", "param"], ["typeParameter", "type"],
    ],
  },
  {
    // Scope stacks follow rust-syntax (VS Code's built-in Rust grammar); semantic tokens follow rust-analyzer.
    name: "Rust",
    suffixes: ["rust"],
    cases: [
      // lifetimes
      ["lifetime '", "source.{l} punctuation.definition.lifetime.{l}", "type"],
      ["lifetime name", "source.{l} entity.name.type.lifetime.{l}", "type"],
      ["&'a borrow &", "source.{l} keyword.operator.borrow.{l}", "operator"],
      ["'static (older grammar)", "source.{l} storage.modifier.lifetime.{l}", "type"],
      // macros
      ["macro call println!", "source.{l} meta.macro.{l} entity.name.function.macro.{l}", "func"],
      ["uppercase macro", "source.{l} meta.macro.{l} entity.name.constant.macro.{l}", "func"],
      ["macro_rules!", "source.{l} entity.name.function.macro.rules.{l}", "keyword"],
      ["macro_rules name", "source.{l} entity.name.function.macro.{l}", "func"],
      ["metavariable $", "source.{l} meta.macro.metavariable.type.{l} keyword.operator.macro.dollar.{l}", "operator"],
      ["metavariable name", "source.{l} meta.macro.metavariable.type.{l} variable.other.metavariable.name.{l}", "variable"],
      ["metavariable :expr", "source.{l} meta.macro.metavariable.type.{l} variable.other.metavariable.specifier.{l}", "type"],
      ["macro string argument", "source.{l} meta.macro.{l} string.quoted.double.{l}", "string"],
      // attributes
      ["attribute #", "source.{l} meta.attribute.{l} punctuation.definition.attribute.{l}", "attr"],
      ["attribute [", "source.{l} meta.attribute.{l} punctuation.brackets.attribute.{l}", "attr"],
      ["inner attribute !", "source.{l} meta.attribute.{l} keyword.operator.attribute.inner.{l}", "attr"],
      ["attribute name derive", "source.{l} meta.attribute.{l}", "attr"],
      ["derived trait in attribute", "source.{l} meta.attribute.{l} entity.name.type.{l}", "type"],
      ["attribute string value", "source.{l} meta.attribute.{l} string.quoted.double.{l}", "string"],
      ["attribute ( ,", "source.{l} meta.attribute.{l} punctuation.brackets.round.{l}", "punctuation"],
      // traits / impl
      ["trait keyword", "source.{l} keyword.declaration.trait.{l} storage.type.{l}", "storage"],
      ["trait name", "source.{l} entity.name.type.trait.{l}", "type"],
      ["impl / dyn / where", "source.{l} keyword.other.{l}", "keyword"],
      ["impl .. for", "source.{l} keyword.control.{l}", "keyword"],
      ["type name", "source.{l} entity.name.type.{l}", "type"],
      ["primitive type i32", "source.{l} entity.name.type.numeric.{l}", "type"],
      ["Option / Result", "source.{l} entity.name.type.option.{l}", "type"],
      // self / Self (TextMate; rust-analyzer splits them via selfKeyword / selfTypeKeyword)
      ["self", "source.{l} variable.language.self.{l}", "keyword"],
      ["super", "source.{l} keyword.other.super.{l}", "keyword"],
      ["crate", "source.{l} keyword.other.crate.{l}", "keyword"],
      // mut / unsafe / declarations
      ["mut", "source.{l} storage.modifier.mut.{l}", "storage"],
      ["unsafe", "source.{l} keyword.other.{l}", "keyword"],
      ["fn", "source.{l} keyword.other.fn.{l}", "keyword"],
      ["let", "source.{l} keyword.other.{l} storage.type.{l}", "storage"],
      ["struct", "source.{l} keyword.declaration.struct.{l} storage.type.{l}", "storage"],
      ["const / static", "source.{l} storage.modifier.{l}", "storage"],
      // operators, functions, values
      [":: path separator", "source.{l} keyword.operator.namespace.{l}", "operator"],
      ["? operator", "source.{l} keyword.operator.question.{l}", "operator"],
      ["-> arrow", "source.{l} keyword.operator.arrow.skinny.{l}", "operator"],
      ["module path std::", "source.{l} entity.name.namespace.{l}", "type"],
      ["fn name", "source.{l} meta.function.definition.{l} entity.name.function.{l}", "func"],
      ["call", "source.{l} meta.function.call.{l} entity.name.function.{l}", "func"],
      ["field", "source.{l} variable.other.property.{l}", "property"],
      ["doc comment ///", "source.{l} comment.line.documentation.{l}", "comment"],
      ["char literal", "source.{l} string.quoted.single.char.{l}", "string"],
      ["escape", "source.{l} string.quoted.double.{l} constant.character.escape.{l}", "regex"],
      ["number 1u32", "source.{l} constant.numeric.decimal.{l}", "number"],
      ["number suffix", "source.{l} constant.numeric.decimal.{l} entity.name.type.numeric.{l}", "type"],
      ["true / false", "source.{l} constant.language.bool.{l}", "constant"],
    ],
    semantic: [
      ["lifetime", "type"], ["macro", "func"], ["attribute", "attr"], ["builtinAttribute", "attr"], ["attributeBracket", "attr"],
      ["derive", "type"], ["interface", "type"], ["namespace", "type"], ["enum", "type"], ["typeAlias", "type"], ["builtinType", "type"],
      ["selfKeyword", "keyword"], ["selfTypeKeyword", "type"], ["formatSpecifier", "operator"], ["escapeSequence", "regex"],
      ["function", "func"], ["method", "func"], ["parameter", "param"], ["enumMember", "constant"], ["typeParameter", "type"],
      // modifiers keep the role color
      ["parameter.mutable", "param"], ["function.unsafe", "func"], ["method.unsafe", "func"], ["keyword.unsafe", "keyword"],
      ["selfKeyword.mutable", "keyword"], ["variable.readonly", "constant"],
    ],
  },
  {
    // Scope stacks follow go-syntax (VS Code's built-in Go grammar); semantic tokens follow gopls.
    name: "Go",
    suffixes: ["go"],
    cases: [
      // package names
      ["package keyword", "source.{l} keyword.package.{l}", "keyword"],
      ["package name", "source.{l} entity.name.type.package.{l}", "type"],
      ["import keyword", "source.{l} keyword.import.{l}", "keyword"],
      ["import path", "source.{l} string.quoted.double.{l} entity.name.import.{l}", "string"],
      ["import path quote (quotes are punctuation theme-wide)", "source.{l} string.quoted.double.{l} punctuation.definition.string.begin.{l}", "punctuation"],
      ["import alias", "source.{l} variable.other.import.{l}", "type"],
      // builtin types
      ["int / float64", "source.{l} storage.type.numeric.{l}", "type"],
      ["string", "source.{l} storage.type.string.{l}", "type"],
      ["bool", "source.{l} storage.type.boolean.{l}", "type"],
      ["byte", "source.{l} storage.type.byte.{l}", "type"],
      ["rune", "source.{l} storage.type.rune.{l}", "type"],
      ["error", "source.{l} storage.type.error.{l}", "type"],
      ["uintptr", "source.{l} storage.type.uintptr.{l}", "type"],
      ["user type", "source.{l} entity.name.type.{l}", "type"],
      // builtin functions and constants
      ["builtin len/make/append", "source.{l} entity.name.function.support.builtin.{l}", "func"],
      ["builtin (support scope)", "source.{l} support.function.builtin.{l}", "func"],
      ["package function call", "source.{l} entity.name.function.support.{l}", "func"],
      ["nil / true / iota", "source.{l} constant.language.{l}", "constant"],
      // struct definitions and tags (the grammar doesn't tokenize tag keys; the tag reads as a string)
      ["struct keyword", "source.{l} keyword.struct.{l}", "keyword"],
      ["struct field", "source.{l} variable.other.field.{l}", "property"],
      ["struct tag", "source.{l} string.quoted.raw.{l}", "string"],
      ["struct tag backtick", "source.{l} string.quoted.raw.{l} punctuation.definition.string.begin.{l}", "punctuation"],
      ["field access", "source.{l} variable.other.property.{l}", "property"],
      // format verbs
      ["format verb %v", "source.{l} string.quoted.double.{l} constant.other.placeholder.{l}", "operator"],
      ["escape \\n", "source.{l} string.quoted.double.{l} constant.character.escape.{l}", "regex"],
      ["string text", "source.{l} string.quoted.double.{l}", "string"],
      // declarations and keywords
      ["func", "source.{l} keyword.function.{l}", "keyword"],
      ["func name", "source.{l} meta.function.declaration.{l} entity.name.function.{l}", "func"],
      ["type / var / const", "source.{l} keyword.type.{l}", "keyword"],
      ["chan / map / interface", "source.{l} keyword.channel.{l}", "keyword"],
      [":= operator", "source.{l} keyword.operator.assignment.{l}", "operator"],
      ["<- operator", "source.{l} keyword.operator.channel.{l}", "operator"],
      ["parameter", "source.{l} variable.parameter.{l}", "param"],
      ["number", "source.{l} constant.numeric.decimal.{l}", "number"],
      ["comment", "source.{l} comment.line.double-slash.{l}", "comment"],
    ],
    semantic: [
      ["namespace", "type"], ["type", "type"], ["type.defaultLibrary", "type"], ["function.defaultLibrary", "func"],
      ["function", "func"], ["method", "func"], ["parameter", "param"], ["typeParameter", "type"], ["interface", "type"],
      ["variable.readonly", "constant"], ["variable.readonly.defaultLibrary", "constant"], ["keyword", "keyword"],
    ],
  },
  {
    // Scope stacks follow VS Code's built-in JSON grammars (JSON, JSONC = `.json.comments`, JSON Lines = `.json.lines`).
    name: "JSON",
    suffixes: JSON_SUFFIXES,
    cases: [
      // nested key depth colors, objects nested directly and through arrays
      ...Array.from({ length: JSON_KEY_DEPTHS + 2 }, (_, i): Case => [`key depth ${i + 1}`, jsonKey(i + 1), jsonKeyRole(i + 1)]),
      ...Array.from({ length: 4 }, (_, i): Case => [`key depth ${i + 1} inside arrays`, jsonKey(i + 1, true), jsonKeyRole(i + 1)]),
      ["key quote", `${jsonKey(1)} punctuation.support.type.property-name.begin.{l}`, "punctuation"],
      // values
      ["string value", `${DICT} meta.structure.dictionary.value.{l} string.quoted.double.{l}`, "string"],
      ["nested string value", `${DICT} meta.structure.dictionary.value.{l} ${DICT} meta.structure.dictionary.value.{l} string.quoted.double.{l}`, "string"],
      ["string in array", "source.{l} meta.structure.array.{l} string.quoted.double.{l}", "string"],
      ["string value quote", `${DICT} meta.structure.dictionary.value.{l} string.quoted.double.{l} punctuation.definition.string.begin.{l}`, "punctuation"],
      ["escape in value", `${DICT} meta.structure.dictionary.value.{l} string.quoted.double.{l} constant.character.escape.{l}`, "regex"],
      ["number", `${DICT} meta.structure.dictionary.value.{l} constant.numeric.{l}`, "number"],
      ["true / false / null", `${DICT} meta.structure.dictionary.value.{l} constant.language.{l}`, "constant"],
      // structure
      ["{", `${DICT} punctuation.definition.dictionary.begin.{l}`, "punctuation"],
      [":", `${DICT} punctuation.separator.dictionary.key-value.{l}`, "punctuation"],
      [",", `${DICT} meta.structure.dictionary.value.{l} punctuation.separator.dictionary.pair.{l}`, "punctuation"],
      ["[", "source.{l} meta.structure.array.{l} punctuation.definition.array.begin.{l}", "punctuation"],
      // JSONC comments (the grammar scopes line comments with `.js`)
      ["line comment", `${DICT} comment.line.double-slash.js`, "comment"],
      ["block comment", `${DICT} comment.block.{l}`, "comment"],
    ],
  },
  {
    // Scope stacks follow VS Code's built-in YAML grammar.
    name: "YAML",
    suffixes: ["yaml"],
    cases: [
      // keys
      ["key", "source.{l} string.unquoted.plain.out.{l} entity.name.tag.{l}", "type"],
      ["key in a sequence item", "source.{l} meta.block.sequence.{l} string.unquoted.plain.out.{l} entity.name.tag.{l}", "type"],
      ["quoted key (key inside string)", "source.{l} string.quoted.double.{l} entity.name.tag.{l}", "type"],
      ["quoted key (string inside key)", "source.{l} entity.name.tag.{l} string.quoted.double.{l}", "type"],
      ["key in a flow mapping", "source.{l} meta.flow-mapping.{l} meta.flow-pair.key.{l} string.unquoted.plain.in.{l} entity.name.tag.{l}", "type"],
      [":", "source.{l} punctuation.separator.key-value.mapping.{l}", "punctuation"],
      // values
      ["plain value", "source.{l} string.unquoted.plain.out.{l}", "string"],
      ["double-quoted value", "source.{l} string.quoted.double.{l}", "string"],
      ["single-quoted value", "source.{l} string.quoted.single.{l}", "string"],
      ["escape", "source.{l} string.quoted.double.{l} constant.character.escape.{l}", "regex"],
      ["true / false", "source.{l} constant.language.boolean.{l}", "constant"],
      ["null / ~", "source.{l} constant.language.null.{l}", "constant"],
      ["integer", "source.{l} constant.numeric.integer.{l}", "number"],
      ["float", "source.{l} constant.numeric.float.{l}", "number"],
      // anchors and aliases
      ["anchor &", "source.{l} punctuation.definition.anchor.{l}", "func"],
      ["anchor name", "source.{l} entity.name.type.anchor.{l}", "func"],
      ["anchor in node properties", "source.{l} meta.property.{l} entity.name.type.anchor.{l}", "func"],
      ["alias *", "source.{l} variable.other.alias.{l} punctuation.definition.alias.{l}", "func"],
      ["alias name", "source.{l} variable.other.alias.{l}", "func"],
      ["tag !!str", "source.{l} storage.type.tag-handle.{l}", "storage"],
      // block scalars
      ["literal |", "source.{l} keyword.control.flow.block-scalar.literal.{l}", "operator"],
      ["folded >", "source.{l} keyword.control.flow.block-scalar.folded.{l}", "operator"],
      ["chomping - / +", "source.{l} storage.modifier.chomping-indicator.{l}", "operator"],
      ["indentation indicator", "source.{l} constant.numeric.indentation-indicator.{l}", "operator"],
      ["block scalar content", "source.{l} string.unquoted.block.{l}", "string"],
      // documents and directives
      ["document start ---", "source.{l} entity.other.document.begin.{l}", "keyword"],
      ["document end ...", "source.{l} entity.other.document.end.{l}", "keyword"],
      ["%YAML directive", "source.{l} meta.directive.{l} keyword.other.directive.yaml.{l}", "keyword"],
      ["directive version", "source.{l} meta.directive.{l} constant.numeric.yaml-version.{l}", "number"],
      // sequences, flow collections, comments
      ["sequence -", "source.{l} punctuation.definition.block.sequence.item.{l}", "punctuation"],
      ["flow {", "source.{l} meta.flow-mapping.{l} punctuation.definition.mapping.begin.{l}", "punctuation"],
      ["flow [", "source.{l} meta.flow-sequence.{l} punctuation.definition.sequence.begin.{l}", "punctuation"],
      ["comment", "source.{l} comment.line.number-sign.{l}", "comment"],
      ["comment #", "source.{l} comment.line.number-sign.{l} punctuation.definition.comment.{l}", "comment"],
    ],
  },
  {
    // Scope stacks follow VS Code's built-in markdown grammar (vscode-markdown-tm-grammar).
    name: "Markdown",
    suffixes: ["markdown"],
    cases: [
      // headings: ATX levels 1-6 (marker, text, closing marker), setext, inline content keeps its role
      ...MARKDOWN_HEADING_ROLES.flatMap((role, i): Case[] => [
        [`h${i + 1} text`, `text.html.{l} markup.heading.{l} heading.${i + 1}.{l} entity.name.section.{l}`, role],
        [`h${i + 1} #`, `text.html.{l} markup.heading.{l} heading.${i + 1}.{l} punctuation.definition.heading.{l}`, role],
        [`h${i + 1} space`, `text.html.{l} markup.heading.{l} heading.${i + 1}.{l}`, role],
      ]),
      ["setext h1", "text.html.{l} markup.heading.setext.1.{l}", MARKDOWN_HEADING_ROLES[0]],
      ["setext h2", "text.html.{l} markup.heading.setext.2.{l}", MARKDOWN_HEADING_ROLES[1]],
      ["inline code in a heading", "text.html.{l} markup.heading.{l} heading.2.{l} entity.name.section.{l} markup.inline.raw.string.{l}", "func"],
      // lists and quotes
      ["bullet -", "text.html.{l} markup.list.unnumbered.{l} punctuation.definition.list.begin.{l}", "operator"],
      ["number 1.", "text.html.{l} markup.list.numbered.{l} punctuation.definition.list.begin.{l}", "operator"],
      ["nested bullet", "text.html.{l} markup.list.unnumbered.{l} markup.list.unnumbered.{l} punctuation.definition.list.begin.{l}", "operator"],
      ["quote >", "text.html.{l} markup.quote.{l} punctuation.definition.quote.begin.{l}", "operator"],
      ["quote body", "text.html.{l} markup.quote.{l} meta.paragraph.{l}", "variable"],
      ["nested quote >", "text.html.{l} markup.quote.{l} markup.quote.{l} punctuation.definition.quote.begin.{l}", "operator"],
      // links and images
      ["link [", "text.html.{l} meta.paragraph.{l} meta.link.inline.{l} punctuation.definition.link.title.begin.{l}", "punctuation"],
      ["link text", "text.html.{l} meta.paragraph.{l} meta.link.inline.{l} string.other.link.title.{l}", "constant"],
      ["link (", "text.html.{l} meta.paragraph.{l} meta.link.inline.{l} punctuation.definition.metadata.{l}", "punctuation"],
      ["link URL", "text.html.{l} meta.paragraph.{l} meta.link.inline.{l} markup.underline.link.{l}", "func"],
      ["link title", "text.html.{l} meta.paragraph.{l} meta.link.inline.{l} string.other.link.description.title.{l}", "string"],
      ["link title quote", "text.html.{l} meta.paragraph.{l} meta.link.inline.{l} string.other.link.description.title.{l} punctuation.definition.string.begin.{l}", "punctuation"],
      ["image ![", "text.html.{l} meta.paragraph.{l} meta.image.inline.{l} punctuation.definition.link.description.begin.{l}", "punctuation"],
      ["image alt text", "text.html.{l} meta.paragraph.{l} meta.image.inline.{l} string.other.link.description.{l}", "constant"],
      ["image source", "text.html.{l} meta.paragraph.{l} meta.image.inline.{l} markup.underline.link.image.{l}", "func"],
      ["reference link text", "text.html.{l} meta.paragraph.{l} meta.link.reference.{l} string.other.link.title.{l}", "constant"],
      ["reference link id", "text.html.{l} meta.paragraph.{l} meta.link.reference.{l} constant.other.reference.link.{l}", "func"],
      ["reference definition id", "text.html.{l} meta.link.reference.def.{l} constant.other.reference.link.{l}", "func"],
      ["reference definition URL", "text.html.{l} meta.link.reference.def.{l} markup.underline.link.{l}", "func"],
      ["reference definition :", "text.html.{l} meta.link.reference.def.{l} punctuation.separator.key-value.{l}", "punctuation"],
      ["autolink <url>", "text.html.{l} meta.paragraph.{l} meta.link.inet.{l} markup.underline.link.{l}", "func"],
      ["link text inside a heading", "text.html.{l} markup.heading.{l} heading.1.{l} entity.name.section.{l} meta.link.inline.{l} string.other.link.title.{l}", "constant"],
      // code
      ["inline code", "text.html.{l} meta.paragraph.{l} markup.inline.raw.string.{l}", "func"],
      ["inline code backtick", "text.html.{l} meta.paragraph.{l} markup.inline.raw.string.{l} punctuation.definition.raw.{l}", "punctuation"],
      ["fence ```", "text.html.{l} markup.fenced_code.block.{l} punctuation.definition.{l}", "punctuation"],
      ["fence language id", "text.html.{l} markup.fenced_code.block.{l} fenced_code.block.language.{l}", "type"],
      ["fence attributes", "text.html.{l} markup.fenced_code.block.{l} fenced_code.block.language.attributes.{l}", "type"],
      ["unknown-language fence body", "text.html.{l} markup.fenced_code.block.{l}", "func"],
      ["embedded code body", "text.html.{l} markup.fenced_code.block.{l} meta.embedded.block.typescript", "variable"],
      ["embedded keyword", "text.html.{l} markup.fenced_code.block.{l} meta.embedded.block.typescript source.ts storage.type.ts", "storage"],
      ["embedded string", "text.html.{l} markup.fenced_code.block.{l} meta.embedded.block.python source.python string.quoted.single.python", "string"],
      ["embedded YAML key", "text.html.{l} markup.fenced_code.block.{l} meta.embedded.block.yaml source.yaml string.unquoted.plain.out.yaml entity.name.tag.yaml", "type"],
      ["indented code block", "text.html.{l} markup.raw.block.{l}", "func"],
      // emphasis
      ["bold", "text.html.{l} meta.paragraph.{l} markup.bold.{l}", "property"],
      ["bold **", "text.html.{l} meta.paragraph.{l} markup.bold.{l} punctuation.definition.bold.{l}", "punctuation"],
      ["italic", "text.html.{l} meta.paragraph.{l} markup.italic.{l}", "param"],
      ["italic _", "text.html.{l} meta.paragraph.{l} markup.italic.{l} punctuation.definition.italic.{l}", "punctuation"],
      ["bold inside italic", "text.html.{l} meta.paragraph.{l} markup.italic.{l} markup.bold.{l}", "property"],
      ["strikethrough", "text.html.{l} meta.paragraph.{l} markup.strikethrough.{l}", "comment"],
      // tables, rules, escapes
      ["table |", "text.html.{l} markup.table.{l} punctuation.definition.table.{l}", "punctuation"],
      ["table alignment row", "text.html.{l} markup.table.{l} punctuation.separator.table.{l}", "punctuation"],
      ["inline code in a table", "text.html.{l} markup.table.{l} markup.inline.raw.string.{l}", "func"],
      ["horizontal rule", "text.html.{l} meta.separator.{l}", "punctuation"],
      ["escape \\*", "text.html.{l} meta.paragraph.{l} constant.character.escape.{l}", "regex"],
    ],
  },
  {
    // Scope stacks follow VS Code's built-in CSS grammar; the selector and value rules carry no suffix, so the
    // same cases also run against the SCSS (`.css.scss`) and Less (`.css.less`) suffixes.
    name: "CSS",
    suffixes: CSS_SUFFIXES,
    cases: [
      // selectors
      ["tag selector", "source.{l} meta.selector.{l} entity.name.tag.{l}", "tag"],
      ["universal *", "source.{l} meta.selector.{l} entity.name.tag.wildcard.{l}", "tag"],
      [".class", "source.{l} meta.selector.{l} entity.other.attribute-name.class.{l}", "attr"],
      [".class dot", "source.{l} meta.selector.{l} entity.other.attribute-name.class.{l} punctuation.definition.entity.{l}", "attr"],
      ["#id", "source.{l} meta.selector.{l} entity.other.attribute-name.id.{l}", "constant"],
      ["#id hash", "source.{l} meta.selector.{l} entity.other.attribute-name.id.{l} punctuation.definition.entity.{l}", "constant"],
      [":hover", "source.{l} meta.selector.{l} entity.other.attribute-name.pseudo-class.{l}", "type"],
      [":hover colon", "source.{l} meta.selector.{l} entity.other.attribute-name.pseudo-class.{l} punctuation.definition.entity.{l}", "type"],
      ["::before", "source.{l} meta.selector.{l} entity.other.attribute-name.pseudo-element.{l}", "type"],
      ["::before colons", "source.{l} meta.selector.{l} entity.other.attribute-name.pseudo-element.{l} punctuation.definition.entity.{l}", "type"],
      [":nth-child( argument", "source.{l} meta.selector.{l} constant.numeric.{l}", "number"],
      ["[attr]", "source.{l} meta.selector.{l} meta.attribute-selector.{l} entity.other.attribute-name.{l}", "attr"],
      ["[attr] bracket", "source.{l} meta.selector.{l} meta.attribute-selector.{l} punctuation.definition.entity.begin.bracket.square.{l}", "punctuation"],
      ["[attr=value]", "source.{l} meta.selector.{l} meta.attribute-selector.{l} string.quoted.double.{l}", "string"],
      ["combinator >", "source.{l} meta.selector.{l} keyword.operator.combinator.{l}", "operator"],
      ["selector ,", "source.{l} meta.selector.{l} punctuation.separator.list.comma.{l}", "punctuation"],
      // property names vs values
      ["property name", "source.{l} meta.property-list.{l} support.type.property-name.{l}", "property"],
      ["vendor property -webkit-", "source.{l} meta.property-list.{l} support.type.vendored.property-name.{l}", "property"],
      ["property :", "source.{l} meta.property-list.{l} punctuation.separator.key-value.{l}", "punctuation"],
      ["keyword value", "source.{l} meta.property-list.{l} meta.property-value.{l} support.constant.property-value.{l}", "constant"],
      ["font name", "source.{l} meta.property-list.{l} meta.property-value.{l} support.constant.font-name.{l}", "constant"],
      ["string value", "source.{l} meta.property-list.{l} meta.property-value.{l} string.quoted.double.{l}", "string"],
      ["!important", "source.{l} meta.property-list.{l} meta.property-value.{l} keyword.other.important.{l}", "keyword"],
      ["declaration ;", "source.{l} meta.property-list.{l} punctuation.terminator.rule.{l}", "punctuation"],
      // numbers and units
      ["number", "source.{l} meta.property-list.{l} meta.property-value.{l} constant.numeric.{l}", "number"],
      ["unit px", "source.{l} meta.property-list.{l} meta.property-value.{l} constant.numeric.{l} keyword.other.unit.px.{l}", "number"],
      ["unit %", "source.{l} meta.property-list.{l} meta.property-value.{l} constant.numeric.{l} keyword.other.unit.percentage.{l}", "number"],
      ["unit rem", "source.{l} meta.property-list.{l} meta.property-value.{l} constant.numeric.{l} keyword.other.unit.rem.{l}", "number"],
      // color literals
      ["hex color", "source.{l} meta.property-list.{l} meta.property-value.{l} constant.other.color.rgb-value.hex.{l}", "constant"],
      ["hex color #", "source.{l} meta.property-list.{l} meta.property-value.{l} constant.other.color.rgb-value.hex.{l} punctuation.definition.constant.{l}", "constant"],
      ["named color", "source.{l} meta.property-list.{l} meta.property-value.{l} support.constant.color.w3c-standard-color-name.{l}", "constant"],
      ["rgb( function", "source.{l} meta.property-list.{l} meta.property-value.{l} meta.function.color.{l} support.function.misc.{l}", "func"],
      ["function (", "source.{l} meta.property-list.{l} meta.property-value.{l} meta.function.color.{l} punctuation.section.function.begin.bracket.round.{l}", "punctuation"],
      ["calc operator", "source.{l} meta.property-list.{l} meta.property-value.{l} meta.function.calc.{l} keyword.operator.arithmetic.{l}", "operator"],
      // at-rules
      ["@media", "source.{l} meta.at-rule.media.header.{l} keyword.control.at-rule.media.{l}", "keyword"],
      ["@media @", "source.{l} meta.at-rule.media.header.{l} keyword.control.at-rule.media.{l} punctuation.definition.keyword.{l}", "keyword"],
      ["media type screen", "source.{l} meta.at-rule.media.header.{l} support.constant.media.{l}", "constant"],
      ["media feature", "source.{l} meta.at-rule.media.header.{l} support.type.property-name.media.{l}", "property"],
      ["media and", "source.{l} meta.at-rule.media.header.{l} keyword.operator.logical.and.media.{l}", "operator"],
      ["@import", "source.{l} meta.at-rule.import.{l} keyword.control.at-rule.import.{l}", "keyword"],
      ["@keyframes", "source.{l} meta.at-rule.keyframes.header.{l} keyword.control.at-rule.keyframes.{l}", "keyword"],
      ["@font-face", "source.{l} meta.at-rule.font-face.{l} keyword.control.at-rule.font-face.{l}", "keyword"],
      // custom properties
      ["custom property --x", "source.{l} meta.property-list.{l} variable.{l}", "variable"],
      ["var( function", "source.{l} meta.property-list.{l} meta.property-value.{l} meta.function.variable.{l} support.function.misc.{l}", "func"],
      ["var(--x) argument", "source.{l} meta.property-list.{l} meta.property-value.{l} meta.function.variable.{l} variable.argument.{l}", "variable"],
      // structure and comments
      ["{", "source.{l} meta.property-list.{l} punctuation.section.property-list.begin.bracket.curly.{l}", "punctuation"],
      ["comment", "source.{l} comment.block.{l}", "comment"],
    ],
  },
  {
    // SCSS-only constructs, scope stacks per VS Code's built-in SCSS grammar.
    name: "SCSS",
    suffixes: ["scss"],
    cases: [
      ["$variable definition", "source.css.{l} meta.definition.variable.{l} variable.{l}", "variable"],
      ["$variable use", "source.css.{l} meta.property-list.{l} variable.{l}", "variable"],
      ["!default", "source.css.{l} meta.definition.variable.{l} keyword.other.default.{l}", "keyword"],
      ["@mixin", "source.css.{l} meta.at-rule.mixin.{l} keyword.control.at-rule.mixin.{l}", "keyword"],
      ["@mixin @", "source.css.{l} meta.at-rule.mixin.{l} keyword.control.at-rule.mixin.{l} punctuation.definition.keyword.{l}", "keyword"],
      ["mixin name", "source.css.{l} meta.at-rule.mixin.{l} entity.name.function.{l}", "func"],
      ["@include", "source.css.{l} meta.at-rule.include.{l} keyword.control.at-rule.include.{l}", "keyword"],
      ["included mixin", "source.css.{l} meta.at-rule.include.{l} entity.name.function.{l}", "func"],
      ["@use", "source.css.{l} meta.at-rule.use.{l} keyword.control.at-rule.use.{l}", "keyword"],
      ["@if", "source.css.{l} meta.at-rule.if.{l} keyword.control.if.{l}", "keyword"],
      ["%placeholder", "source.css.{l} meta.selector.css entity.other.attribute-name.placeholder.css", "attr"],
      ["%placeholder %", "source.css.{l} meta.selector.css entity.other.attribute-name.placeholder.css punctuation.definition.entity.css", "attr"],
      ["parent &", "source.css.{l} meta.property-list.{l} entity.name.tag.reference.{l}", "tag"],
      ["interpolation #{", "source.css.{l} variable.interpolation.{l} punctuation.definition.interpolation.begin.bracket.curly.{l}", "operator"],
      ["interpolation body", "source.css.{l} variable.interpolation.{l}", "variable"],
      ["nested property name", "source.css.{l} meta.property-list.{l} meta.property-name.{l} support.type.property-name.css", "property"],
      ["unit (scss suffix)", "source.css.{l} meta.property-list.{l} constant.numeric.css keyword.other.unit.{l}", "number"],
      ["line comment", "source.css.{l} comment.line.{l}", "comment"],
    ],
  },
  {
    // Scope stacks follow VS Code's built-in HTML grammar.
    name: "HTML",
    suffixes: ["html"],
    cases: [
      // tags
      ["tag name", "text.{l}.basic meta.tag.structure.div.start.{l} entity.name.tag.{l}", "tag"],
      ["inline tag", "text.{l}.basic meta.tag.inline.a.start.{l} entity.name.tag.{l}", "tag"],
      ["void tag", "text.{l}.basic meta.tag.inline.img.void.{l} entity.name.tag.{l}", "tag"],
      ["custom element", "text.{l}.basic meta.tag.custom.start.{l} entity.name.tag.{l}", "tag"],
      ["end tag", "text.{l}.basic meta.tag.structure.div.end.{l} entity.name.tag.{l}", "tag"],
      ["tag <", "text.{l}.basic meta.tag.structure.div.start.{l} punctuation.definition.tag.begin.{l}", "punctuation"],
      ["tag >", "text.{l}.basic meta.tag.structure.div.start.{l} punctuation.definition.tag.end.{l}", "punctuation"],
      // attributes
      ["attribute name", "text.{l}.basic meta.tag.structure.div.start.{l} meta.attribute.class.{l} entity.other.attribute-name.{l}", "attr"],
      ["attribute =", "text.{l}.basic meta.tag.structure.div.start.{l} meta.attribute.class.{l} punctuation.separator.key-value.{l}", "punctuation"],
      ["attribute value", "text.{l}.basic meta.tag.structure.div.start.{l} meta.attribute.class.{l} string.quoted.double.{l}", "string"],
      ["unquoted value", "text.{l}.basic meta.tag.structure.div.start.{l} meta.attribute.id.{l} string.unquoted.{l}", "string"],
      ["value quote", "text.{l}.basic meta.tag.structure.div.start.{l} meta.attribute.class.{l} string.quoted.double.{l} punctuation.definition.string.begin.{l}", "punctuation"],
      ["entity in a value", "text.{l}.basic meta.tag.inline.a.start.{l} meta.attribute.href.{l} string.quoted.double.{l} constant.character.entity.named.amp.{l}", "regex"],
      // entities
      ["named entity", "text.{l}.basic constant.character.entity.named.amp.{l}", "regex"],
      ["entity &", "text.{l}.basic constant.character.entity.named.amp.{l} punctuation.definition.entity.{l}", "regex"],
      ["decimal entity", "text.{l}.basic constant.character.entity.numeric.decimal.{l}", "regex"],
      ["hex entity", "text.{l}.basic constant.character.entity.numeric.hexadecimal.{l}", "regex"],
      // doctype
      ["DOCTYPE", "text.{l}.basic meta.tag.metadata.doctype.{l} entity.name.tag.{l}", "keyword"],
      ["doctype html", "text.{l}.basic meta.tag.metadata.doctype.{l} entity.other.attribute-name.{l}", "type"],
      ["doctype html (string scope)", "text.{l}.basic meta.tag.metadata.doctype.{l} string.unquoted.{l}", "type"],
      ["doctype <!", "text.{l}.basic meta.tag.metadata.doctype.{l} punctuation.definition.tag.begin.{l}", "punctuation"],
      // comments and embedded code
      ["comment", "text.{l}.basic comment.block.{l}", "comment"],
      ["comment <!--", "text.{l}.basic comment.block.{l} punctuation.definition.comment.{l}", "comment"],
      ["embedded <style> selector", "text.{l}.basic meta.embedded.block.{l} source.css meta.selector.css entity.other.attribute-name.class.css", "attr"],
      ["embedded <style> unit", "text.{l}.basic meta.embedded.block.{l} source.css meta.property-list.css meta.property-value.css constant.numeric.css keyword.other.unit.px.css", "number"],
      ["embedded <script> keyword", "text.{l}.basic meta.embedded.block.{l} source.js storage.type.js", "storage"],
      ["style attribute property", "text.{l}.basic meta.tag.structure.div.start.{l} meta.attribute.style.{l} string.quoted.double.{l} source.css meta.property-list.css support.type.property-name.css", "property"],
    ],
  },
  {
    // Scope stacks follow VS Code's built-in shellscript grammar (better-shell-syntax), with the older
    // TextMate bash names where the two differ.
    name: "Bash",
    suffixes: ["shell"],
    cases: [
      // commands, builtins, functions
      ["command name", `${SH} meta.statement.command.{l} entity.name.function.call.{l} entity.name.command.{l}`, "func"],
      ["builtin", `${SH} meta.statement.command.{l} support.function.builtin.{l}`, "func"],
      ["function definition name", `${SH} meta.function.{l} entity.name.function.{l}`, "func"],
      ["function keyword", `${SH} meta.function.{l} storage.type.function.{l}`, "storage"],
      // arguments and flags
      ["unquoted argument", `${SH} meta.statement.command.{l} meta.argument.{l} string.unquoted.argument.{l}`, "param"],
      ["short flag -l", `${SH} meta.statement.command.{l} string.unquoted.argument.{l} constant.other.option.{l}`, "constant"],
      ["flag dash", `${SH} meta.statement.command.{l} string.unquoted.argument.{l} constant.other.option.{l} constant.other.option.dash.{l}`, "constant"],
      ["long flag --force", `${SH} meta.statement.command.{l} constant.other.option.{l}`, "constant"],
      ["number argument", `${SH} meta.statement.command.{l} constant.numeric.integer.{l}`, "number"],
      // variables
      ["$var", `${SH} variable.other.normal.{l}`, "variable"],
      ["$var $", `${SH} variable.other.normal.{l} punctuation.definition.variable.{l}`, "operator"],
      ["${var}", `${SH} meta.parameter-expansion.{l} variable.other.bracket.{l}`, "variable"],
      ["${ (with sigil scope)", `${SH} meta.parameter-expansion.{l} punctuation.definition.variable.{l} punctuation.section.bracket.curly.variable.begin.{l}`, "operator"],
      ["${ }", `${SH} meta.parameter-expansion.{l} punctuation.section.bracket.curly.variable.end.{l}`, "operator"],
      ["${x:-default} operator", `${SH} meta.parameter-expansion.{l} keyword.operator.expansion.{l}`, "operator"],
      ["$1 positional", `${SH} variable.parameter.positional.{l}`, "param"],
      ["$@ all positional", `${SH} variable.parameter.positional.all.{l}`, "param"],
      ["$? special", `${SH} variable.language.special.{l}`, "constant"],
      ["$? $", `${SH} variable.language.special.{l} punctuation.definition.variable.{l}`, "operator"],
      ["assignment name", `${SH} meta.expression.assignment.{l} variable.other.assignment.{l}`, "variable"],
      ["assignment =", `${SH} meta.expression.assignment.{l} keyword.operator.assignment.{l}`, "operator"],
      ["variable in a double-quoted string", `${SH} string.quoted.double.{l} variable.other.normal.{l}`, "variable"],
      ["variable $ in a double-quoted string", `${SH} string.quoted.double.{l} variable.other.normal.{l} punctuation.definition.variable.{l}`, "operator"],
      // $() / backtick / arithmetic substitution
      ["$( (better-shell-syntax)", `${SH} meta.scope.subshell.{l} punctuation.definition.subshell.single.{l}`, "operator"],
      ["$( (TextMate bash)", `${SH} string.interpolated.dollar.{l} punctuation.definition.string.begin.{l}`, "operator"],
      [") (TextMate bash)", `${SH} string.interpolated.dollar.{l} punctuation.definition.string.end.{l}`, "operator"],
      ["$( body", `${SH} string.interpolated.dollar.{l}`, "variable"],
      ["$( command", `${SH} string.interpolated.dollar.{l} meta.statement.command.{l} entity.name.function.call.{l}`, "func"],
      ["$( inside a string", `${SH} string.quoted.double.{l} string.interpolated.dollar.{l} punctuation.definition.string.begin.{l}`, "operator"],
      ["backtick", `${SH} string.interpolated.backtick.{l} punctuation.definition.string.begin.{l}`, "operator"],
      ["backtick body", `${SH} string.interpolated.backtick.{l}`, "variable"],
      ["$(( arithmetic", `${SH} string.other.math.{l} punctuation.definition.string.begin.{l}`, "operator"],
      ["$(( arithmetic (better-shell-syntax)", `${SH} meta.arithmetic.{l} punctuation.section.arithmetic.begin.{l}`, "operator"],
      ["arithmetic body", `${SH} string.other.math.{l}`, "variable"],
      ["arithmetic number", `${SH} string.other.math.{l} constant.numeric.integer.{l}`, "number"],
      ["arithmetic operator", `${SH} string.other.math.{l} keyword.operator.arithmetic.{l}`, "operator"],
      // strings and escapes
      ["double-quoted string", `${SH} string.quoted.double.{l}`, "string"],
      ["single-quoted string", `${SH} string.quoted.single.{l}`, "string"],
      ["$'...' ANSI-C string", `${SH} string.quoted.single.dollar.{l}`, "string"],
      ["escape", `${SH} string.quoted.double.{l} constant.character.escape.{l}`, "regex"],
      ["string quote", `${SH} string.quoted.double.{l} punctuation.definition.string.begin.{l}`, "punctuation"],
      // heredocs
      ["heredoc <<", `${SH} string.quoted.heredoc.{l} keyword.operator.heredoc.{l}`, "operator"],
      ["heredoc delimiter", `${SH} string.quoted.heredoc.{l} keyword.control.heredoc-token.{l}`, "keyword"],
      ["heredoc body", `${SH} string.quoted.heredoc.no-indent.eof.{l}`, "string"],
      ["heredoc body (TextMate bash)", `${SH} string.unquoted.heredoc.{l}`, "string"],
      ["heredoc variable", `${SH} string.quoted.heredoc.no-indent.eof.{l} variable.other.normal.{l}`, "variable"],
      ["heredoc variable $", `${SH} string.quoted.heredoc.no-indent.eof.{l} variable.other.normal.{l} punctuation.definition.variable.{l}`, "operator"],
      // control flow, operators, comments
      ["if/then/fi", `${SH} keyword.control.{l}`, "keyword"],
      ["for/do/done", `${SH} meta.scope.for-loop.{l} keyword.control.{l}`, "keyword"],
      ["pipe |", `${SH} keyword.operator.pipe.{l}`, "operator"],
      ["&& ||", `${SH} keyword.operator.logical.{l}`, "operator"],
      ["redirect >", `${SH} keyword.operator.redirect.{l}`, "operator"],
      ["; terminator", `${SH} punctuation.terminator.statement.semicolon.{l}`, "punctuation"],
      ["[[ ]]", `${SH} meta.scope.logical-expression.{l} punctuation.definition.logical-expression.{l}`, "punctuation"],
      ["comment", `${SH} comment.line.number-sign.{l}`, "comment"],
      ["comment #", `${SH} comment.line.number-sign.{l} punctuation.definition.comment.{l}`, "comment"],
      ["shebang", `${SH} comment.line.number-sign.shebang.{l}`, "comment"],
      // embedded in a Markdown ```bash fence
      ["fenced bash command", "text.html.markdown markup.fenced_code.block.markdown meta.embedded.block.shellscript source.shell entity.name.function.call.shell", "func"],
      ["fenced bash $", "text.html.markdown markup.fenced_code.block.markdown meta.embedded.block.shellscript source.shell variable.other.normal.shell punctuation.definition.variable.shell", "operator"],
    ],
  },
  {
    // Scope stacks follow VS Code's built-in powershell grammar (PowerShell/EditorSyntax).
    name: "PowerShell",
    suffixes: ["powershell"],
    cases: [
      // cmdlets, functions, parameters
      ["cmdlet Get-ChildItem", "source.{l} support.function.{l}", "func"],
      ["function keyword", "source.{l} meta.function.{l} storage.type.{l}", "storage"],
      ["function name", "source.{l} meta.function.{l} entity.name.function.{l}", "func"],
      ["parameter -Path", "source.{l} variable.parameter.{l}", "param"],
      ["attribute argument Mandatory", "source.{l} meta.attribute.{l} variable.parameter.attribute.{l}", "param"],
      ["[CmdletBinding()]", "source.{l} meta.attribute.{l} support.function.attribute.{l}", "attr"],
      ["[Parameter()]", "source.{l} meta.scriptblock.{l} meta.attribute.{l} support.function.attribute.{l}", "attr"],
      // variables
      ["$var", "source.{l} variable.other.readwrite.{l}", "variable"],
      ["$var $", "source.{l} variable.other.readwrite.{l} punctuation.definition.variable.{l}", "operator"],
      ["@splat @", "source.{l} variable.other.readwrite.{l} punctuation.definition.variable.{l}", "operator"],
      ["$_ automatic", "source.{l} support.variable.automatic.{l}", "constant"],
      ["$_ $", "source.{l} support.variable.automatic.{l} punctuation.definition.variable.{l}", "operator"],
      ["$true / $null", "source.{l} constant.language.{l}", "constant"],
      ["$env: drive", "source.{l} variable.other.readwrite.{l} support.variable.drive.{l}", "type"],
      ["$env:PATH name", "source.{l} variable.other.readwrite.{l}", "variable"],
      ["$script: scope", "source.{l} storage.modifier.scope.{l}", "storage"],
      ["member .Name", "source.{l} variable.other.member.{l}", "property"],
      ["::", "source.{l} punctuation.accessor.{l}", "operator"],
      // $( ) subexpressions
      ["$( $", "source.{l} meta.embedded.substatement.{l} keyword.other.substatement.{l}", "operator"],
      ["$( (", "source.{l} meta.embedded.substatement.{l} punctuation.section.embedded.substatement.begin.{l}", "operator"],
      [")", "source.{l} meta.embedded.substatement.{l} punctuation.section.embedded.substatement.end.{l}", "operator"],
      ["$( in a string", "source.{l} string.quoted.double.{l} meta.embedded.substatement.{l} keyword.other.substatement.{l}", "operator"],
      ["$( body in a string", "source.{l} string.quoted.double.{l} meta.embedded.substatement.{l}", "variable"],
      ["$( cmdlet in a string", "source.{l} string.quoted.double.{l} meta.embedded.substatement.{l} support.function.{l}", "func"],
      ["variable in a string", "source.{l} string.quoted.double.{l} variable.other.readwrite.{l}", "variable"],
      // types, keywords, operators
      ["[string] type", "source.{l} storage.type.{l}", "storage"],
      ["if / foreach / return", "source.{l} keyword.control.{l}", "keyword"],
      ["-eq comparison", "source.{l} keyword.operator.comparison.{l}", "operator"],
      ["-and logical", "source.{l} keyword.operator.logical.{l}", "operator"],
      ["= assignment", "source.{l} keyword.operator.assignment.{l}", "operator"],
      ["| pipe", "source.{l} punctuation.separator.pipe.{l}", "punctuation"],
      ["scriptblock {", "source.{l} meta.scriptblock.{l} punctuation.section.braces.begin.{l}", "punctuation"],
      // strings, numbers, comments
      ["double-quoted string", "source.{l} string.quoted.double.{l}", "string"],
      ["single-quoted string", "source.{l} string.quoted.single.{l}", "string"],
      ["here-string", "source.{l} string.quoted.double.heredoc.{l}", "string"],
      ["backtick escape", "source.{l} string.quoted.double.{l} constant.character.escape.{l}", "regex"],
      ["number", "source.{l} constant.numeric.integer.{l}", "number"],
      ["line comment", "source.{l} comment.line.{l}", "comment"],
      ["block comment", "source.{l} comment.block.{l}", "comment"],
    ],
    // PowerShell Editor Services semantic tokens
    semantic: [
      ["function", "func"],
      ["parameter", "param"],
      ["keyword", "keyword"],
      ["type", "type"],
    ],
  },
];

const themes = variants.map((v) => [v.key, v, JSON.parse(readDist(...paths(v).vscode)) as Theme] as const);

describe("resolveScope helper", () => {
  const theme = {
    tokenColors: [
      { scope: ["string"], settings: { foreground: "s" } },
      { scope: ["punctuation"], settings: { foreground: "p" } },
      { scope: ["punctuation.definition.string"], settings: { foreground: "ps" } },
      { scope: ["meta.x entity.name"], settings: { foreground: "x" } },
      { scope: ["entity.name"], settings: { foreground: "e" } },
      { scope: ["markup.bold"], settings: { fontStyle: "bold" } },
    ],
  };
  it("matches prefixes on dot boundaries only", () => {
    expect(resolveScope(theme, ["source", "strings"])).toBeUndefined();
    expect(resolveScope(theme, ["source", "string.quoted.ts"])?.foreground).toBe("s");
  });
  it("a deeper scope overrides its ancestors, and a longer prefix wins at one level", () => {
    expect(resolveScope(theme, ["string.quoted", "punctuation.other"])?.foreground).toBe("p");
    expect(resolveScope(theme, ["string.quoted", "punctuation.definition.string.begin"])?.foreground).toBe("ps");
  });
  it("descendant selectors need their ancestor, and beat the bare selector (even when earlier)", () => {
    expect(resolveScope(theme, ["source", "entity.name.function"])?.foreground).toBe("e");
    expect(resolveScope(theme, ["meta.x", "meta.y", "entity.name.function"])?.foreground).toBe("x");
  });
  it("rules without a foreground don't change the color", () => {
    expect(resolveScope(theme, ["string", "markup.bold"])?.foreground).toBe("s");
  });
});

describe("resolveSemantic helpers", () => {
  const theme = {
    semanticTokenColors: {
      variable: "v",
      "variable.readonly": "r",
      "*.readonly": "w",
      parameter: { foreground: "p", italic: true },
      "*.mutable": { underline: true },
      "*.unsafe": { bold: true },
    },
  };
  it("type.mod beats type beats *.mod; style-only entries don't change the color", () => {
    expect(resolveSemantic(theme, "variable.readonly")).toBe("r");
    expect(resolveSemantic(theme, "property.readonly")).toBe("w");
    expect(resolveSemantic(theme, "parameter.mutable")).toBe("p");
    expect(resolveSemantic(theme, "property")).toBeUndefined();
  });
  it("style flags merge across matching keys", () => {
    expect(resolveSemanticStyle(theme, "parameter.mutable")).toEqual({ italic: true, underline: true });
    expect(resolveSemanticStyle(theme, "function.unsafe.mutable")).toEqual({ bold: true, underline: true });
    expect(resolveSemanticStyle(theme, "variable")).toEqual({});
  });
});

describe("Rust semantic modifiers", () => {
  it.each(themes)("%s: mutable is underlined and unsafe is bold, without overriding the role color", (_key, v, theme) => {
    for (const mod of ["*.mutable", "*.unsafe"]) expect(asStyle(theme.semanticTokenColors[mod]).foreground, mod).toBeUndefined();
    expect(resolveSemanticStyle(theme, "variable.mutable").underline).toBe(true);
    expect(resolveSemanticStyle(theme, "parameter.mutable")).toEqual({ italic: true, underline: true });
    expect(resolveSemanticStyle(theme, "selfKeyword.mutable")).toEqual({ italic: true, underline: true });
    expect(resolveSemanticStyle(theme, "function.unsafe").bold).toBe(true);
    expect(resolveSemanticStyle(theme, "method.unsafe").bold).toBe(true);
    expect(resolveSemanticStyle(theme, "keyword.unsafe").bold).toBe(true);
    expect(resolveSemanticStyle(theme, "variable").underline).toBeUndefined();
    expect(resolveSemanticStyle(theme, "lifetime").italic).toBe(true);
    expect(resolveSemantic(theme, "parameter.mutable")).toBe(v.syntax.param);
  });
});

describe("token coverage generator output", () => {
  it("dist matches the generator (the tests below read dist)", () => {
    for (const [, v, theme] of themes) {
      expect(theme.tokenColors).toEqual(buildTheme(v).tokenColors);
      expect(theme.semanticTokenColors).toEqual(buildTheme(v).semanticTokenColors);
    }
  });
});

describe("Python docstrings readable", () => {
  it.each(themes)("%s docstring >= 3:1 on editor and panel backgrounds", (_key, v, theme) => {
    for (const stack of ["source.python string.quoted.docstring.multi.python", "source.python string.quoted.docstring.multi.python punctuation.definition.string.begin.python"]) {
      const fg = resolveScope(theme, stack.split(" "))!.foreground;
      for (const [name, bg] of [["bg", v.ui.bg], ["bgDeep", v.ui.bgDeep], ["bgAlt", v.ui.bgAlt]] as const) {
        const ratio = contrast(fg, bg);
        expect(ratio, `docstring ${fg} on ${name} ${bg} = ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(3);
      }
    }
  });
});

describe("Go consistency", () => {
  const go = (theme: Theme, scope: string) => resolveScope(theme, ["source.go", ...scope.split(" ")])?.foreground;
  it.each(themes)("%s: builtin types look the same with and without gopls", (_key, _v, theme) => {
    for (const t of ["numeric", "string", "boolean", "byte", "rune", "error", "uintptr"]) {
      expect(go(theme, `storage.type.${t}.go`), t).toBe(resolveSemantic(theme, "type.defaultLibrary"));
    }
    expect(go(theme, "variable.other.import.go")).toBe(resolveSemantic(theme, "namespace"));
  });
  it.each(themes)("%s: a struct tag is distinguishable from the field name and its type", (_key, _v, theme) => {
    const tag = go(theme, "string.quoted.raw.go");
    expect(tag).not.toBe(go(theme, "variable.other.field.go"));
    expect(tag).not.toBe(go(theme, "storage.type.string.go"));
  });
  it.each(themes)("%s: format verbs stand out from the string around them", (_key, _v, theme) => {
    expect(go(theme, "string.quoted.double.go constant.other.placeholder.go")).not.toBe(go(theme, "string.quoted.double.go"));
  });
});

describe("deltaE helper", () => {
  it("is 0 for equal colors, symmetric, and ~100 from black to white", () => {
    const [k, w] = [variants[0].ui.bgDeep, variants[0].shared.white];
    expect(deltaE(k, k)).toBe(0);
    expect(deltaE(k, w)).toBeCloseTo(deltaE(w, k));
    expect(deltaE(k, w)).toBeGreaterThan(95);
  });
});

/** CIE76 distance that reads as a different color at a glance (not just a different hex). */
const DISTINCT = 30;

describe("JSON/YAML keys are distinguishable from string values", () => {
  const fg = (theme: Theme, stack: string, l: string) => resolveScope(theme, stack.replaceAll("{l}", l).split(" "))!.foreground;
  it.each(themes)("%s: JSON keys at every depth vs string values", (_key, v, theme) => {
    for (const l of JSON_SUFFIXES) {
      for (let n = 1; n <= JSON_KEY_DEPTHS + 2; n++) {
        const key = fg(theme, jsonKey(n), l);
        const value = fg(theme, `${jsonKey(n).replace(/ string\.\{l\} support\.type\.property-name\.\{l\}$/, "")} meta.structure.dictionary.value.{l} string.quoted.double.{l}`, l);
        expect(value).toBe(v.syntax.string);
        const d = deltaE(key, value);
        expect(d, `.${l} depth ${n}: key ${key} vs value ${value}, deltaE ${d.toFixed(1)}`).toBeGreaterThanOrEqual(DISTINCT);
      }
    }
  });
  it.each(themes)("%s: neighbouring JSON depths differ", (_key, _v, theme) => {
    for (let n = 1; n < JSON_KEY_DEPTHS; n++) {
      const [a, b] = [fg(theme, jsonKey(n), "json"), fg(theme, jsonKey(n + 1), "json")];
      expect(deltaE(a, b), `depth ${n} ${a} vs depth ${n + 1} ${b}`).toBeGreaterThanOrEqual(DISTINCT);
    }
  });
  it.each(themes)("%s: YAML keys vs plain, quoted and block values", (_key, _v, theme) => {
    const key = fg(theme, "source.{l} string.unquoted.plain.out.{l} entity.name.tag.{l}", "yaml");
    for (const value of ["string.unquoted.plain.out.{l}", "string.quoted.double.{l}", "string.quoted.single.{l}", "string.unquoted.block.{l}"]) {
      const c = fg(theme, `source.{l} ${value}`, "yaml");
      expect(deltaE(key, c), `${value}: key ${key} vs value ${c}`).toBeGreaterThanOrEqual(DISTINCT);
    }
    // the YAML key matches a top-level JSON key, and anchors/aliases share one color distinct from keys
    expect(key).toBe(fg(theme, jsonKey(1), "json"));
    const anchor = fg(theme, "source.{l} entity.name.type.anchor.{l}", "yaml");
    expect(anchor).toBe(fg(theme, "source.{l} variable.other.alias.{l}", "yaml"));
    expect(deltaE(anchor, key)).toBeGreaterThanOrEqual(DISTINCT);
  });
  it.each(themes)("%s: key colors meet the 4.5:1 token floor on the editor background", (_key, v) => {
    for (const r of JSON_KEY_ROLES) expect(contrast(v.syntax[r], v.ui.bg), r).toBeGreaterThanOrEqual(4.5);
  });
});

describe("resolveFontStyle helper", () => {
  const theme = {
    tokenColors: [
      { scope: ["markup.bold"], settings: { fontStyle: "bold" } },
      { scope: ["markup.bold punctuation"], settings: { foreground: "p" } },
      { scope: ["markup.plain"], settings: { fontStyle: "" } },
    ],
  };
  it("inherits from ancestors until a deeper rule sets fontStyle", () => {
    expect(resolveFontStyle(theme, ["text", "markup.bold.md", "punctuation.x"])).toBe("bold");
    expect(resolveFontStyle(theme, ["text", "markup.bold.md", "markup.plain.md"])).toBe("");
    expect(resolveFontStyle(theme, ["text"])).toBe("");
  });
});

describe("Markdown", () => {
  const md = (scopes: string) => ["text.html.markdown", ...scopes.split(" ").map((s) => `${s}.markdown`)];
  const fg = (theme: Theme, scopes: string) => resolveScope(theme, md(scopes))?.foreground;
  const style = (theme: Theme, scopes: string) => resolveFontStyle(theme, md(scopes));
  const LINK_TEXT = ["meta.link.inline string.other.link.title", "meta.image.inline string.other.link.description", "meta.link.reference string.other.link.title"];
  const LINK_TARGET = ["meta.link.inline markup.underline.link", "meta.image.inline markup.underline.link.image", "meta.link.reference constant.other.reference.link", "meta.link.reference.def markup.underline.link"];

  it.each(themes)("%s: link text and URL use different roles and look different", (_key, v, theme) => {
    for (const text of LINK_TEXT) {
      expect(fg(theme, text)).toBe(v.syntax.constant);
      for (const target of LINK_TARGET) {
        const [a, b] = [fg(theme, text)!, fg(theme, target)!];
        expect(b, target).toBe(v.syntax.func);
        expect(deltaE(a, b), `${text} ${a} vs ${target} ${b}`).toBeGreaterThanOrEqual(DISTINCT);
      }
      expect(deltaE(fg(theme, text)!, v.syntax.variable), `${text} vs body text`).toBeGreaterThanOrEqual(DISTINCT);
    }
    // URLs are underlined; the link text is not
    expect(style(theme, "meta.link.inline markup.underline.link")).toBe("underline");
    expect(style(theme, "meta.image.inline markup.underline.link.image")).toBe("underline");
    expect(style(theme, "meta.link.inline string.other.link.title")).toBe("");
  });

  it.each(themes)("%s: neighbouring heading levels differ, every heading is bold and >= 4.5:1", (_key, v, theme) => {
    const h = (n: number) => fg(theme, `markup.heading heading.${n} entity.name.section`)!;
    for (let n = 1; n <= 6; n++) {
      expect(style(theme, `markup.heading heading.${n} entity.name.section`), `h${n}`).toBe("bold");
      expect(contrast(h(n), v.ui.bg), `h${n} ${h(n)}`).toBeGreaterThanOrEqual(4.5);
      if (n < 6) expect(deltaE(h(n), h(n + 1)), `h${n} ${h(n)} vs h${n + 1} ${h(n + 1)}`).toBeGreaterThanOrEqual(DISTINCT);
    }
    // h1 keeps the legacy heading color
    expect(h(1)).toBe(v.ui.primary);
  });

  it.each(themes)("%s: emphasis and quote styles", (_key, _v, theme) => {
    expect(style(theme, "meta.paragraph markup.bold")).toBe("bold");
    expect(style(theme, "meta.paragraph markup.italic")).toBe("italic");
    expect(style(theme, "meta.paragraph markup.strikethrough")).toBe("strikethrough");
    expect(style(theme, "markup.quote meta.paragraph")).toBe("italic");
    expect(style(theme, "markup.fenced_code.block fenced_code.block.language")).toBe("italic");
  });

  it.each(themes)("%s: Markdown rules don't leak into other markup grammars", (_key, v, theme) => {
    // reStructuredText / diff etc. keep the legacy markup.* behaviour
    expect(resolveScope(theme, ["text.restructuredtext", "markup.bold.restructuredtext"])).toBeUndefined();
    expect(resolveScope(theme, ["text.restructuredtext", "markup.underline.link.restructuredtext"])?.foreground).toBe(v.ui.accent2);
    expect(resolveFontStyle(theme, ["text.restructuredtext", "markup.underline.link.restructuredtext"])).toBe("");
  });

  it.each(themes)("%s: preview colors are valid and readable", (_key, v) => {
    const c = buildTheme(v).colors;
    for (const kind of ["note", "tip", "important", "warning", "caution"]) {
      const f = c[`markdownAlert.${kind}.foreground`];
      expect(f, kind).toBeDefined();
      for (const bg of [v.ui.bg, v.ui.bgAlt]) expect(contrast(f, bg), `${kind} ${f} on ${bg}`).toBeGreaterThanOrEqual(3);
    }
    expect(contrast(c["textPreformat.foreground"], c["textPreformat.background"])).toBeGreaterThanOrEqual(4.5);
    expect(contrast(v.ui.text, c["textBlockQuote.background"])).toBeGreaterThanOrEqual(4.5);
    expect(contrast(v.ui.text, c["textCodeBlock.background"])).toBeGreaterThanOrEqual(4.5);
  });
});

describe("CSS/HTML", () => {
  const at = (theme: Theme, stack: string) => resolveScope(theme, stack.split(" "))?.foreground;
  const styleAt = (theme: Theme, stack: string) => resolveFontStyle(theme, stack.split(" "));
  const NUM = (l: string) => `source.${l} meta.property-list.${l} meta.property-value.${l} constant.numeric.${l}`;
  const UNITS = ["px", "em", "rem", "percentage", "vh", "s", "ms", "deg", "fr", "ch"];

  it.each(themes)("%s: units are colored like numbers and not bold", (_key, v, theme) => {
    for (const l of CSS_SUFFIXES) {
      expect(at(theme, NUM(l)), `.${l} number`).toBe(v.syntax.number);
      for (const u of UNITS) {
        const stack = `${NUM(l)} keyword.other.unit.${u}.${l}`;
        expect(at(theme, stack), `.${l} unit ${u}`).toBe(at(theme, NUM(l)));
        expect(styleAt(theme, stack), `.${l} unit ${u}`).not.toContain("bold");
      }
    }
    // the unit rule doesn't change other keyword.other scopes
    expect(at(theme, "source.css keyword.other.important.css")).toBe(v.syntax.keyword);
    expect(styleAt(theme, "source.css keyword.other.important.css")).toBe("bold");
  });

  it.each(themes)("%s: tag, class, id and pseudo selectors look different from each other", (_key, _v, theme) => {
    const sel = (kind: string) => at(theme, `source.css meta.selector.css ${kind}.css`)!;
    const kinds = ["entity.name.tag", "entity.other.attribute-name.class", "entity.other.attribute-name.id", "entity.other.attribute-name.pseudo-class"];
    for (let i = 0; i < kinds.length; i++) {
      for (let j = i + 1; j < kinds.length; j++) {
        const [a, b] = [sel(kinds[i]), sel(kinds[j])];
        expect(deltaE(a, b), `${kinds[i]} ${a} vs ${kinds[j]} ${b}`).toBeGreaterThanOrEqual(DISTINCT);
      }
    }
  });

  it.each(themes)("%s: property names are distinguishable from keyword, number and color values", (_key, _v, theme) => {
    const name = at(theme, "source.css meta.property-list.css support.type.property-name.css")!;
    for (const value of ["support.constant.property-value", "constant.numeric", "constant.other.color.rgb-value.hex", "support.function.misc"]) {
      const c = at(theme, `source.css meta.property-list.css meta.property-value.css ${value}.css`)!;
      expect(deltaE(name, c), `name ${name} vs ${value} ${c}`).toBeGreaterThanOrEqual(DISTINCT);
    }
  });

  it.each(themes)("%s: HTML tags, attributes and entities are distinguishable; DOCTYPE is bold", (_key, _v, theme) => {
    const tag = at(theme, "text.html.basic meta.tag.structure.div.start.html entity.name.tag.html")!;
    const attr = at(theme, "text.html.basic meta.tag.structure.div.start.html meta.attribute.class.html entity.other.attribute-name.html")!;
    const entity = at(theme, "text.html.basic constant.character.entity.named.amp.html")!;
    expect(deltaE(tag, attr)).toBeGreaterThanOrEqual(DISTINCT);
    expect(deltaE(tag, entity)).toBeGreaterThanOrEqual(DISTINCT);
    expect(deltaE(attr, entity)).toBeGreaterThanOrEqual(DISTINCT);
    // plain text between tags keeps the editor foreground
    expect(at(theme, "text.html.basic")).toBeUndefined();
    expect(styleAt(theme, "text.html.basic meta.tag.metadata.doctype.html entity.name.tag.html")).toBe("bold");
    expect(styleAt(theme, "text.html.basic meta.tag.metadata.doctype.html entity.other.attribute-name.html")).toBe("");
  });
});

describe("Shell", () => {
  const at = (theme: Theme, stack: string) => resolveScope(theme, stack.split(" "))?.foreground;
  const styleAt = (theme: Theme, stack: string) => resolveFontStyle(theme, stack.split(" "));
  const SHV = "source.shell variable.other.normal.shell";
  const PSV = "source.powershell variable.other.readwrite.powershell";

  it.each(themes)("%s: bash command, argument and flag look different from each other", (_key, _v, theme) => {
    const cmd = at(theme, "source.shell meta.statement.command.shell entity.name.function.call.shell")!;
    const arg = at(theme, "source.shell meta.statement.command.shell string.unquoted.argument.shell")!;
    const flag = at(theme, "source.shell meta.statement.command.shell string.unquoted.argument.shell constant.other.option.shell")!;
    expect(deltaE(cmd, arg), `command ${cmd} vs argument ${arg}`).toBeGreaterThanOrEqual(DISTINCT);
    expect(deltaE(cmd, flag), `command ${cmd} vs flag ${flag}`).toBeGreaterThanOrEqual(DISTINCT);
    expect(deltaE(arg, flag), `argument ${arg} vs flag ${flag}`).toBeGreaterThanOrEqual(DISTINCT);
    expect(styleAt(theme, "source.shell string.unquoted.argument.shell")).toBe("");
  });

  it.each(themes)("%s: PowerShell cmdlet, parameter and variable look different from each other", (_key, _v, theme) => {
    const cmdlet = at(theme, "source.powershell support.function.powershell")!;
    const param = at(theme, "source.powershell variable.parameter.powershell")!;
    const variable = at(theme, PSV)!;
    expect(deltaE(cmdlet, param), `cmdlet ${cmdlet} vs parameter ${param}`).toBeGreaterThanOrEqual(DISTINCT);
    expect(deltaE(cmdlet, variable), `cmdlet ${cmdlet} vs variable ${variable}`).toBeGreaterThanOrEqual(DISTINCT);
  });

  it.each(themes)("%s: TextMate colors match PowerShell Editor Services semantic tokens", (_key, _v, theme) => {
    expect(at(theme, "source.powershell variable.parameter.powershell")).toBe(resolveSemantic(theme, "parameter"));
    expect(at(theme, "source.powershell support.function.powershell")).toBe(resolveSemantic(theme, "function"));
  });

  it.each(themes)("%s: a variable inside a double-quoted string is marked (name or sigil ΔE ≥ 30 from the string)", (_key, _v, theme) => {
    const cases: [string, string, string][] = [
      ["bash", "source.shell string.quoted.double.shell", "variable.other.normal.shell"],
      ["bash heredoc", "source.shell string.quoted.heredoc.no-indent.eof.shell", "variable.other.normal.shell"],
      ["powershell", "source.powershell string.quoted.double.powershell", "variable.other.readwrite.powershell"],
    ];
    for (const [what, str, variable] of cases) {
      const sep = str.endsWith("powershell") ? "powershell" : "shell";
      const s = at(theme, str)!;
      const name = at(theme, `${str} ${variable}`)!;
      const sigil = at(theme, `${str} ${variable} punctuation.definition.variable.${sep}`)!;
      expect(Math.max(deltaE(name, s), deltaE(sigil, s)), `${what}: string ${s}, name ${name}, sigil ${sigil}`).toBeGreaterThanOrEqual(DISTINCT);
    }
  });

  it.each(themes)("%s: substitution delimiters match template-literal `${ }`", (_key, v, theme) => {
    const tpl = at(theme, "source.ts string.template.ts meta.template.expression.ts punctuation.definition.template-expression.begin.ts");
    expect(tpl).toBe(v.syntax.operator);
    for (const stack of [
      `${SHV} punctuation.definition.variable.shell`,
      "source.shell string.interpolated.dollar.shell punctuation.definition.string.begin.shell",
      "source.shell meta.scope.subshell.shell punctuation.definition.subshell.single.shell",
      "source.powershell meta.embedded.substatement.powershell keyword.other.substatement.powershell",
      "source.powershell meta.embedded.substatement.powershell punctuation.section.embedded.substatement.begin.powershell",
    ]) {
      expect(at(theme, stack), stack).toBe(tpl);
      expect(styleAt(theme, stack), stack).not.toContain("bold");
    }
  });

  it.each(themes)("%s: special parameters are constant and not italic (no Python self/cls leak)", (_key, v, theme) => {
    expect(at(theme, "source.shell variable.language.special.shell")).toBe(v.syntax.constant);
    expect(styleAt(theme, "source.shell variable.language.special.shell")).toBe("");
    // Python's rule is unchanged
    expect(at(theme, "source.python variable.language.special.self.python")).toBe(v.syntax.keyword);
    expect(styleAt(theme, "source.python variable.language.special.self.python")).toBe("italic");
  });

  it.each(themes)("%s: shell rules don't leak into PHP / Perl sigils", (_key, v, theme) => {
    expect(at(theme, "source.php variable.other.php punctuation.definition.variable.php")).toBe(v.syntax.punctuation);
    expect(at(theme, "source.perl variable.other.readwrite.global.perl punctuation.definition.variable.perl")).toBe(v.syntax.punctuation);
    expect(at(theme, "source.php punctuation.section.embedded.substatement.begin.php")).toBe(v.syntax.punctuation);
  });
});

for (const lang of LANGUAGES) {
  describe(`${lang.name} scopes`, () => {
    const rows = themes.flatMap(([key, v, theme]) =>
      lang.suffixes.flatMap((l) => lang.cases.map(([what, stack, role]) => [key, l, what, stack.replaceAll("{l}", l), role, v, theme] as const)),
    );
    it.each(rows)("%s .%s %s", (_key, _l, what, stack, role, v, theme) => {
      const got = resolveScope(theme, stack.split(" "));
      expect(got?.foreground, `${what}: "${stack}" resolved via ${got?.selector ?? "nothing"}, expected syntax.${role}`).toBe(v.syntax[role]);
    });
  });
  if (lang.semantic) {
    describe(`${lang.name} semantic tokens`, () => {
      const rows = themes.flatMap(([key, v, theme]) => lang.semantic!.map(([tok, role]) => [key, tok, role, v, theme] as const));
      it.each(rows)("%s %s", (_key, tok, role, v, theme) => {
        expect(resolveSemantic(theme, tok), `semantic ${tok}, expected syntax.${role}`).toBe(v.syntax[role]);
      });
    });
  }
}
