<#
.SYNOPSIS
  Run the Neon Netrunner build loop: one headless Claude Code iteration per todo feature.
.EXAMPLE
  pwsh scripts/loop.ps1 -Max 5
.NOTES
  Stops when features.json has no "todo" items left, when an iteration makes
  no new commit, or after -Max iterations. Each iteration's output goes to logs/.
#>
param(
  [int]$Max = 10
)

$ErrorActionPreference = 'Stop'
$root = Resolve-Path (Join-Path $PSScriptRoot '..')
Set-Location $root
$logDir = Join-Path $root 'logs'
New-Item -ItemType Directory -Force $logDir | Out-Null
$runLog = Join-Path $logDir ("loop-{0:yyyyMMdd-HHmmss}.log" -f (Get-Date))

function Write-Log([string]$msg) {
  $line = "[{0:HH:mm:ss}] {1}" -f (Get-Date), $msg
  Write-Host $line
  Add-Content -Path $runLog -Value $line
}

# Done when features.json has no `todo` left, so adding a new `todo` restarts the loop.
function Test-AllDone {
  -not @((Get-Content features.json -Raw | ConvertFrom-Json) | Where-Object { $_.status -eq 'todo' }).Count
}

Write-Log "loop start (max $Max) in $root"

# Claude Code ignores .claude/settings.json (allow-list + Stop hook) in untrusted folders, which makes
# every headless iteration fail at `npm run build`. Check up front instead of wasting an iteration.
$claudeJson = Join-Path $HOME '.claude.json'
$trusted = $false
if (Test-Path $claudeJson) {
  $projects = (Get-Content $claudeJson -Raw | ConvertFrom-Json -AsHashtable).projects
  $key = ($root.Path -replace '\\', '/')
  if ($projects -and $projects[$key]) { $trusted = [bool]$projects[$key].hasTrustDialogAccepted }
}
if (-not (Test-Path PROMPT.md)) {
  Write-Log "No PROMPT.md: the loop needs a per-iteration prompt (it isn't published with the repo)."
  exit 1
}
if (-not (Test-Path .claude/settings.json)) {
  Write-Log "No .claude/settings.json: the loop needs its allow-list and Stop hook."
  Write-Log "It isn't published with the repo: add one (allow-list for npm/tsx/vitest/git, plus a Stop hook), then rerun this script."
  exit 1
}
if (-not $trusted) {
  Write-Log "This folder isn't trusted by Claude Code yet, so the project permissions and Stop hook would be ignored."
  Write-Log "Run 'claude' here once, accept the trust dialog, exit, then rerun this script."
  exit 1
}
for ($i = 1; $i -le $Max; $i++) {
  if (Test-AllDone) { Write-Log 'features.json has no todo items left; stopping.'; break }

  $before = (git rev-parse HEAD).Trim()
  $iterLog = Join-Path $logDir ("iter-{0:yyyyMMdd-HHmmss}-{1:d2}.log" -f (Get-Date), $i)
  Write-Log "iteration $i/$Max (HEAD $($before.Substring(0,7))) -> $(Split-Path $iterLog -Leaf)"

  claude -p (Get-Content PROMPT.md -Raw) --permission-mode acceptEdits 2>&1 | Tee-Object -FilePath $iterLog
  $code = $LASTEXITCODE

  $after = (git rev-parse HEAD).Trim()
  if ($after -eq $before) {
    Write-Log "iteration $i made no new commit (claude exit $code); stopping. See $iterLog"
    break
  }
  $subject = (git log -1 --pretty=%s).Trim()
  Write-Log "iteration $i committed $($after.Substring(0,7)): $subject"

  if (Test-AllDone) { Write-Log 'features.json has no todo items left; stopping.'; break }
}
Write-Log 'loop end'
