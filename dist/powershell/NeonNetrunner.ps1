# Neon Netrunner for PowerShell (PSReadLine syntax colors). Generated from palette/netrunner.json; do not edit.
# Use: add this line to your $PROFILE, then open a new PowerShell window:
#   . "<path to>\dist\powershell\NeonNetrunner.ps1"
# Pick a variant with $env:NETRUNNER_VARIANT = 'red' | 'yellow' | 'blue' | 'dim' (default 'red').
# Pair it with the matching Windows Terminal color scheme for the background and ANSI colors.

$NeonNetrunnerVariants = @{
  red = @{
    # Neon Netrunner: Red
    Default = @('#f0506e', 'fg')
    Command = @('#4ee8f0', 'fg')
    Comment = @('#a2374e', 'fg')
    ContinuationPrompt = @('#a1374d', 'fg')
    Emphasis = @('#ff1f4f', 'fg')
    Error = @('#ff3355', 'fg')
    InlinePrediction = @('#a1374d', 'fg')
    Keyword = @('#ff1f4f', 'fg')
    ListPrediction = @('#ff1f4f', 'fg')
    ListPredictionSelected = @('#1a0910', 'bg')
    Member = @('#ff8fa6', 'fg')
    Number = @('#ffb347', 'fg')
    Operator = @('#ff6e8c', 'fg')
    Parameter = @('#ffc2cf', 'fg')
    Selection = @('#4a0c1d', 'bg')
    String = @('#5ef2c8', 'fg')
    Type = @('#ff7aa8', 'fg')
    Variable = @('#f0506e', 'fg')
  }
  yellow = @{
    # Neon Netrunner: Yellow
    Default = @('#e9e3a6', 'fg')
    Command = @('#00f0ff', 'fg')
    Comment = @('#66622f', 'fg')
    ContinuationPrompt = @('#6b6630', 'fg')
    Emphasis = @('#fcee0a', 'fg')
    Error = @('#ff3355', 'fg')
    InlinePrediction = @('#6b6630', 'fg')
    Keyword = @('#fcee0a', 'fg')
    ListPrediction = @('#fcee0a', 'fg')
    ListPredictionSelected = @('#1a1a0c', 'bg')
    Member = @('#f6f0c2', 'fg')
    Number = @('#ff9f1c', 'fg')
    Operator = @('#ff003c', 'fg')
    Parameter = @('#fff7b0', 'fg')
    Selection = @('#3d3a0a', 'bg')
    String = @('#ff5f6d', 'fg')
    Type = @('#5ef2c8', 'fg')
    Variable = @('#e9e3a6', 'fg')
  }
  blue = @{
    # Neon Netrunner: Ice Blue
    Default = @('#8fdcf5', 'fg')
    Command = @('#ff2a6d', 'fg')
    Comment = @('#35647b', 'fg')
    ContinuationPrompt = @('#35647b', 'fg')
    Emphasis = @('#19d3ff', 'fg')
    Error = @('#ff3355', 'fg')
    InlinePrediction = @('#35647b', 'fg')
    Keyword = @('#19d3ff', 'fg')
    ListPrediction = @('#19d3ff', 'fg')
    ListPredictionSelected = @('#0b1724', 'bg')
    Member = @('#b7ecff', 'fg')
    Number = @('#fcee0a', 'fg')
    Operator = @('#ff2a6d', 'fg')
    Parameter = @('#d1f7ff', 'fg')
    Selection = @('#0e3550', 'bg')
    String = @('#d1f7ff', 'fg')
    Type = @('#05ffa1', 'fg')
    Variable = @('#8fdcf5', 'fg')
  }
  dim = @{
    # Neon Netrunner: Dim
    Default = @('#cf6478', 'fg')
    Command = @('#5bc4c9', 'fg')
    Comment = @('#8f4f5c', 'fg')
    ContinuationPrompt = @('#8f4f5c', 'fg')
    Emphasis = @('#dc4d66', 'fg')
    Error = @('#ff3355', 'fg')
    InlinePrediction = @('#8f4f5c', 'fg')
    Keyword = @('#dc4d66', 'fg')
    ListPrediction = @('#dc4d66', 'fg')
    ListPredictionSelected = @('#1a0910', 'bg')
    Member = @('#e28c9e', 'fg')
    Number = @('#d5a157', 'fg')
    Operator = @('#dc7489', 'fg')
    Parameter = @('#e9a5b4', 'fg')
    Selection = @('#391620', 'bg')
    String = @('#67ceb1', 'fg')
    Type = @('#d98ac4', 'fg')
    Variable = @('#cf6478', 'fg')
  }
}

function Get-NeonNetrunnerAnsi([string]$Hex, [string]$Layer) {
  $r = [Convert]::ToInt32($Hex.Substring(1, 2), 16)
  $g = [Convert]::ToInt32($Hex.Substring(3, 2), 16)
  $b = [Convert]::ToInt32($Hex.Substring(5, 2), 16)
  $code = if ($Layer -eq 'bg') { 48 } else { 38 }
  "$([char]27)[$code;2;$r;$g;$($b)m"
}

$NeonNetrunnerVariant = if ($env:NETRUNNER_VARIANT -and $NeonNetrunnerVariants.ContainsKey($env:NETRUNNER_VARIANT)) { $env:NETRUNNER_VARIANT } else { 'red' }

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
