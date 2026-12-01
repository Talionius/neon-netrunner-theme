// PowerShell: PSReadLine syntax colors for the command line you type, per variant.
// Dot-source NeonNetrunner.ps1 from $PROFILE; $env:NETRUNNER_VARIANT picks the variant (same as WezTerm).
// Colors are written as 24-bit ANSI escapes, which every PSReadLine 2.x accepts.
import type { Files, Variant } from "../lib/palette.js";

export const PS_FILE = "NeonNetrunner.ps1";

/** PSReadLine color slot -> [palette color, "fg" | "bg"]. */
export function psReadLineColors(v: Variant): Record<string, [string, "fg" | "bg"]> {
  const p = v.ui;
  const s = v.syntax;
  return {
    // Body text, like the editor; differs from Command (func) in every variant, unlike the terminal foreground.
    Default: [p.text, "fg"],
    Command: [s.func, "fg"],
    Comment: [s.comment, "fg"],
    ContinuationPrompt: [p.dim, "fg"],
    Emphasis: [p.primary, "fg"],
    Error: [v.shared.error, "fg"],
    InlinePrediction: [p.dim, "fg"],
    Keyword: [s.keyword, "fg"],
    ListPrediction: [p.primary, "fg"],
    ListPredictionSelected: [p.bgHi, "bg"],
    Member: [s.property, "fg"],
    Number: [s.number, "fg"],
    Operator: [s.operator, "fg"],
    Parameter: [s.param, "fg"],
    Selection: [p.line, "bg"],
    String: [s.string, "fg"],
    Type: [s.type, "fg"],
    Variable: [s.variable, "fg"],
  };
}

const psString = (s: string) => `'${s.replace(/'/g, "''")}'`;

export function buildPowerShell(variants: Variant[], defaultKey: string): string {
  const table = variants
    .map((v) => {
      const rows = Object.entries(psReadLineColors(v))
        .map(([slot, [hex, layer]]) => `    ${slot} = @(${psString(hex)}, ${psString(layer)})`)
        .join("\n");
      return `  ${v.key} = @{\n    # ${v.name}\n${rows}\n  }`;
    })
    .join("\n");
  return `# Neon Netrunner for PowerShell (PSReadLine syntax colors). Generated from palette/netrunner.json; do not edit.
# Use: add this line to your $PROFILE, then open a new PowerShell window:
#   . "<path to>\\dist\\powershell\\${PS_FILE}"
# Pick a variant with $env:NETRUNNER_VARIANT = ${variants.map((v) => psString(v.key)).join(" | ")} (default ${psString(defaultKey)}).
# Pair it with the matching Windows Terminal color scheme for the background and ANSI colors.

$NeonNetrunnerVariants = @{
${table}
}

function Get-NeonNetrunnerAnsi([string]$Hex, [string]$Layer) {
  $r = [Convert]::ToInt32($Hex.Substring(1, 2), 16)
  $g = [Convert]::ToInt32($Hex.Substring(3, 2), 16)
  $b = [Convert]::ToInt32($Hex.Substring(5, 2), 16)
  $code = if ($Layer -eq 'bg') { 48 } else { 38 }
  "$([char]27)[$code;2;$r;$g;$($b)m"
}

$NeonNetrunnerVariant = if ($env:NETRUNNER_VARIANT -and $NeonNetrunnerVariants.ContainsKey($env:NETRUNNER_VARIANT)) { $env:NETRUNNER_VARIANT } else { ${psString(defaultKey)} }

if (Get-Module -Name PSReadLine) {
  $colors = @{}
  foreach ($slot in $NeonNetrunnerVariants[$NeonNetrunnerVariant].Keys) {
    $hex, $layer = $NeonNetrunnerVariants[$NeonNetrunnerVariant][$slot]
    $colors[$slot] = Get-NeonNetrunnerAnsi $hex $layer
  }
  # Older PSReadLine versions lack the prediction slots; drop any slot this version doesn't know.
  $known = (Get-PSReadLineOption).PSObject.Properties.Name
  foreach ($slot in @($colors.Keys)) {
    if ($known -notcontains "$($slot)Color" -and $known -notcontains "$($slot)TokenColor") { $colors.Remove($slot) }
  }
  Set-PSReadLineOption -Colors $colors
}
`;
}

export function generatePowerShell(variants: Variant[], defaultKey: string): Files {
  return { [PS_FILE]: buildPowerShell(variants, defaultKey) };
}
