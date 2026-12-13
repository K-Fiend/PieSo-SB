#Requires -Version 5.1
<#
  Replaces the K-Fiend/PieSo-SB placeholder with your real GitHub
  owner/repo in source files, docs and the installer.

  Usage:
    powershell -ExecutionPolicy Bypass -File .\tools\set-repo.ps1 -Repo "yourname/pieso-sb"
    powershell -ExecutionPolicy Bypass -File .\tools\set-repo.ps1 -Repo "yourname/pieso-sb" -DryRun
#>
[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)]
  [ValidatePattern('^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$')]
  [string]$Repo,

  [switch]$DryRun
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$placeholder = 'K-Fiend/PieSo-SB'
$extensions = @('.md', '.json', '.yml', '.yaml', '.ps1', '.iss', '.txt', '.js', '.html')
$utf8 = New-Object Text.UTF8Encoding($false)
$changed = @()

Get-ChildItem -LiteralPath $root -Recurse -File | Where-Object {
  $_.FullName -notmatch '\\node_modules\\|\\dist\\|\\.git\\' -and
  $extensions -contains $_.Extension.ToLowerInvariant()
} | ForEach-Object {
  $text = [IO.File]::ReadAllText($_.FullName)
  if ($text.Contains($placeholder)) {
    $updated = $text.Replace($placeholder, $Repo)
    if (-not $DryRun) {
      [IO.File]::WriteAllText($_.FullName, $updated, $utf8)
    }
    $changed += $_.FullName.Substring($root.Length + 1)
  }
}

if ($changed.Count -eq 0) {
  Write-Host "No placeholder found (already set to $Repo?)." -ForegroundColor Yellow
} else {
  $verb = if ($DryRun) { 'Would update' } else { 'Updated' }
  Write-Host "$verb $($changed.Count) file(s) to ${Repo}:" -ForegroundColor Green
  $changed | ForEach-Object { Write-Host "  $_" }
  if (-not $DryRun) {
    Write-Host "`nNow build: npm run dist" -ForegroundColor Cyan
  }
}
