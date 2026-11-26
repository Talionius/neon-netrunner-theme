// TextMate scope resolution against a VS Code theme's tokenColors, shared by tests/tokens.test.ts and the preview
// (so the preview colors code exactly the way the generated VS Code theme does).

export type TokenSettings = { foreground?: string; background?: string; fontStyle?: string };
export type TokenRule = { scope: string | string[]; settings: TokenSettings };

/** `a.b` matches scope `a.b` and `a.b.c`, but not `a.bc` (TextMate prefix match on dot boundaries). */
const prefixMatch = (selector: string, scope: string) => scope === selector || scope.startsWith(selector + ".");
/** Lexicographic comparison of two equal-length score tuples. */
const compare = (a: number[], b: number[]) => a.reduce((acc, n, k) => acc || n - b[k], 0);

/**
 * Resolve a scope stack (outermost first, innermost last) against tokenColors, the way vscode-textmate does:
 * every scope level is matched in turn and a deeper level's foreground overrides its ancestors'.
 * At one level the best rule is the one whose last selector part is the longest prefix match of that scope,
 * then the one with more matching ancestor parts, then the later rule.
 * Returns the foreground and the selector that set it (or undefined: default editor foreground).
 */
export function resolveScope(theme: { tokenColors: TokenRule[] }, stack: string[]) {
  const r = resolveSetting(theme, stack, "foreground");
  return r && { foreground: r.value, selector: r.selector };
}

/** The effective fontStyle of a scope stack, resolved like the foreground ("" = none). */
export function resolveFontStyle(theme: { tokenColors: TokenRule[] }, stack: string[]) {
  return resolveSetting(theme, stack, "fontStyle")?.value ?? "";
}

function resolveSetting(theme: { tokenColors: TokenRule[] }, stack: string[], key: "foreground" | "fontStyle") {
  const rules = theme.tokenColors.flatMap((r, index) =>
    (Array.isArray(r.scope) ? r.scope : r.scope.split(",")).map((sel) => ({ sel: sel.trim(), parts: sel.trim().split(/\s+/), settings: r.settings, index })),
  );
  let result: { value: string; selector: string } | undefined;
  stack.forEach((scope, depth) => {
    let best: { score: number[]; fg: string; sel: string } | undefined;
    for (const r of rules) {
      if (r.settings[key] === undefined) continue;
      const leaf = r.parts[r.parts.length - 1];
      if (!prefixMatch(leaf, scope)) continue;
      // Ancestor parts must match ancestors of this scope, in order (not necessarily adjacent).
      let i = depth - 1;
      let ok = true;
      for (let p = r.parts.length - 2; p >= 0; p--) {
        while (i >= 0 && !prefixMatch(r.parts[p], stack[i])) i--;
        if (i < 0) { ok = false; break; }
        i--;
      }
      if (!ok) continue;
      const score = [leaf.split(".").length, r.parts.length, r.index];
      if (!best || compare(score, best.score) > 0) best = { score, fg: r.settings[key]!, sel: r.sel };
    }
    if (best) result = { value: best.fg, selector: best.sel };
  });
  return result;
}
