#Requires -Version 5.1
<#
  Builds the Windows installer with Inno Setup 6.

  Usage:
    powershell -ExecutionPolicy Bypass -File .\build-installer.ps1
    powershell -ExecutionPolicy Bypass -File .\build-installer.ps1 -SkipBuild

  Install Inno Setup once if needed:
    winget install -e --id JRSoftware.InnoSetup
#>
[CmdletBinding()]
param(
  [switch]$SkipBuild
)

$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot

$root = $PSScriptRoot
$version = (Get-Content -LiteralPath (Join-Path $root 'package.json') -Raw | ConvertFrom-Json).version
$repoUrl = 'https://github.com/K-Fiend/PieSo-SB'

function Step($text) { Write-Host "`n==> $text" -ForegroundColor Cyan }
function Ok($text) { Write-Host "    $text" -ForegroundColor DarkGray }

try {
  if (-not $SkipBuild) {
    Step 'Building the portable app'
    & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $root 'build-exe.ps1') -Zip
    if ($LASTEXITCODE -ne 0) { throw 'The portable build failed.' }
  }

  $exe = Join-Path $root 'dist\PieSo SB\PieSo SB.exe'
  if (-not (Test-Path -LiteralPath $exe)) {
    throw "Missing $exe. Run .\build-exe.ps1 first (or omit -SkipBuild)."
  }

  Step 'Finding Inno Setup'
  $iscc = $null
  $cmd = Get-Command iscc -ErrorAction SilentlyContinue
  if ($cmd) { $iscc = $cmd.Source }
  if (-not $iscc) {
    foreach ($candidate in @(
      (Join-Path $env:ProgramFiles 'Inno Setup 6\ISCC.exe'),
      (Join-Path ${env:ProgramFiles(x86)} 'Inno Setup 6\ISCC.exe'),
      (Join-Path $env:LOCALAPPDATA 'Programs\Inno Setup 6\ISCC.exe'),
      (Join-Path $env:LOCALAPPDATA 'Inno Setup 6\ISCC.exe')
    )) {
      if ($candidate -and (Test-Path -LiteralPath $candidate)) { $iscc = $candidate; break }
    }
  }
  if (-not $iscc) {
    throw "Inno Setup 6 was not found. Install it with:  winget install -e --id JRSoftware.InnoSetup"
  }
  Ok $iscc

  Step 'Compiling PieSo-SB-Setup'
  $iss = Join-Path $root 'installer\PieSoSB.iss'
  & $iscc "/DAppVersion=$version" "/DRootDir=$root" "/DRepoUrl=$repoUrl" $iss
  if ($LASTEXITCODE -ne 0) { throw 'Inno Setup failed to compile the installer.' }

  $setup = Join-Path $root "dist\PieSo-SB-Setup-$version.exe"
  if (-not (Test-Path -LiteralPath $setup)) { throw "Expected installer was not produced: $setup" }

  $hash = (Get-FileHash -LiteralPath $setup -Algorithm SHA256).Hash
  Ok ("{0:N1} MB - {1}" -f ((Get-Item -LiteralPath $setup).Length / 1MB), $setup)
  Ok "SHA256 $hash"

  Step 'Done'
  Write-Host @"
    Installer: $setup
    Portable:  $(Join-Path $root 'dist\PieSo-SB-win64.zip')

    Upload both files to a GitHub release.
    The installer is unsigned, so Windows SmartScreen may warn on first run.
"@ -ForegroundColor Green
} catch {
  Write-Host "`nInstaller build failed: $($_.Exception.Message)" -ForegroundColor Red
  exit 1
}
