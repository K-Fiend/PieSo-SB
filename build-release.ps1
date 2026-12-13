#Requires -Version 5.1
<#
  One command for a GitHub release:

    1. builds dist\PieSo SB\PieSo SB.exe with the embedded icon
    2. creates dist\PieSo-SB-win64.zip (portable)
    3. creates dist\PieSo-SB-Setup-<version>.exe (installer)
    4. writes dist\SHA256SUMS.txt for both downloads

  Usage:
    npm run dist
    powershell -ExecutionPolicy Bypass -File .\build-release.ps1
#>
[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot

$root = $PSScriptRoot
$version = (Get-Content -LiteralPath (Join-Path $root 'package.json') -Raw | ConvertFrom-Json).version
$zip = Join-Path $root 'dist\PieSo-SB-win64.zip'
$setup = Join-Path $root "dist\PieSo-SB-Setup-$version.exe"
$sums = Join-Path $root 'dist\SHA256SUMS.txt'

function Step($text) { Write-Host "`n==> $text" -ForegroundColor Cyan }

try {
  Step 'Building portable app and zip'
  & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $root 'build-exe.ps1') -Zip
  if ($LASTEXITCODE -ne 0) { throw 'The portable build failed.' }

  Step 'Building installer'
  & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $root 'build-installer.ps1') -SkipBuild
  if ($LASTEXITCODE -ne 0) { throw 'The installer build failed.' }

  Step 'Writing SHA256SUMS.txt'
  $lines = @()
  foreach ($file in @($zip, $setup)) {
    if (-not (Test-Path -LiteralPath $file)) { throw "Missing release file: $file" }
    $hash = (Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash.ToLowerInvariant()
    $lines += "$hash  $([IO.Path]::GetFileName($file))"
  }
  [IO.File]::WriteAllText($sums, ($lines -join "`n") + "`n", (New-Object Text.UTF8Encoding($false)))
  Write-Host ($lines -join "`n")

  Step 'Release files ready'
  Get-ChildItem -LiteralPath (Join-Path $root 'dist') -File | Select-Object Name, @{Name = 'MB'; Expression = { [math]::Round($_.Length / 1MB, 1) } } | Format-Table -AutoSize
  Write-Host @"
  Next: create a GitHub release tagged v$version and upload
        PieSo-SB-Setup-$version.exe
        PieSo-SB-win64.zip
        SHA256SUMS.txt
"@ -ForegroundColor Green
} catch {
  Write-Host "`nRelease build failed: $($_.Exception.Message)" -ForegroundColor Red
  exit 1
}
