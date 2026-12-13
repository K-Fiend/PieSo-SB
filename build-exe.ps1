#Requires -Version 5.1
<#
  Builds the portable app:

    dist\PieSo SB\PieSo SB.exe   single executable (Node + web UI embedded)
    dist\PieSo SB\Sounds\        uploaded audio
    dist\PieSo SB\data\          pads/settings
    dist\PieSo SB\config\ui.json default UI configuration
    dist\PieSo SB\docs\          UI-JSON.md
    dist\PieSo SB\README.md
    dist\PieSo SB\LICENSE

  Usage:
    npm install
    powershell -ExecutionPolicy Bypass -File .\build-exe.ps1
    powershell -ExecutionPolicy Bypass -File .\build-exe.ps1 -Zip

  Requirements:
    - Node.js 26+ (native --build-sea)
    - rcedit (installed by `npm install`) to embed the icon/version metadata
#>
[CmdletBinding()]
param(
  [switch]$Zip
)

$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot

$root = $PSScriptRoot
$appName = 'PieSo SB'
$distName = 'PieSo SB'
$exeName = 'PieSo SB.exe'
$dist = Join-Path $root "dist\$distName"
$exe = Join-Path $dist $exeName
$version = (Get-Content -LiteralPath (Join-Path $root 'package.json') -Raw | ConvertFrom-Json).version

function Step($text) { Write-Host "`n==> $text" -ForegroundColor Cyan }
function Ok($text) { Write-Host "    $text" -ForegroundColor DarkGray }

try {
  Step 'Checking Node.js'
  $nodeCmd = Get-Command node -ErrorAction SilentlyContinue
  $node = if ($nodeCmd) { $nodeCmd.Source } else { $null }
  if (-not $node) {
    foreach ($candidate in @(
      (Join-Path $env:ProgramFiles 'nodejs\node.exe'),
      (Join-Path ${env:ProgramFiles(x86)} 'nodejs\node.exe'),
      (Join-Path $env:LOCALAPPDATA 'Programs\nodejs\node.exe')
    )) {
      if ($candidate -and (Test-Path -LiteralPath $candidate)) { $node = $candidate; break }
    }
  }
  if (-not $node) { throw 'Node.js was not found. Install Node.js 26+ or add it to PATH.' }
  $env:PATH = (Split-Path -Parent $node) + ';' + $env:PATH
  $nodeVersion = & $node -p "process.versions.node"
  if ([int]($nodeVersion.Split('.')[0]) -lt 26) {
    throw "Node.js 26 or newer is required for --build-sea (found $nodeVersion)."
  }
  Ok "node $nodeVersion"
  Ok "node.exe $node"

  Step 'Checking icons'
  $ico = Join-Path $root 'assets\icon.ico'
  if (-not (Test-Path -LiteralPath $ico)) {
    & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $root 'tools\make-icons.ps1')
    if ($LASTEXITCODE -ne 0) { throw 'Could not generate assets\icon.ico.' }
  }
  Ok $ico

  $rcedit = Join-Path $root 'node_modules\rcedit\bin\rcedit-x64.exe'
  if (-not (Test-Path -LiteralPath $rcedit)) {
    $alt = Join-Path $root 'node_modules\rcedit\bin\rcedit.exe'
    if (Test-Path -LiteralPath $alt) { $rcedit = $alt } else { $rcedit = $null }
  }
  if (-not $rcedit) {
    throw "rcedit was not found. Run 'npm install' once, then build again."
  }
  Ok $rcedit

  Step 'Preparing output folders'
  if (Test-Path -LiteralPath $dist) {
    try {
      Remove-Item -LiteralPath $dist -Recurse -Force
    } catch {
      throw "Could not clear $dist. Close PieSo SB (and any Explorer window in that folder) and try again."
    }
  }
  foreach ($dir in @($dist, (Join-Path $dist 'Sounds'), (Join-Path $dist 'data'), (Join-Path $dist 'config'), (Join-Path $dist 'docs'), (Join-Path $dist 'assets'))) {
    New-Item -ItemType Directory -Path $dir -Force | Out-Null
  }
  Ok $dist

  Step 'Embedding server.js and the web UI'
  $public = Join-Path $root 'public'
  $assets = [ordered]@{}
  Get-ChildItem -LiteralPath $public -Recurse -File | ForEach-Object {
    $rel = $_.FullName.Substring($public.Length).TrimStart('\', '/').Replace('\', '/')
    $assets[$rel] = "public/$rel"
  }
  $config = [ordered]@{
    main                          = 'server.js'
    mainFormat                    = 'commonjs'
    output                        = 'dist/PieSo SB/PieSo SB.exe'
    disableExperimentalSEAWarning = $true
    useSnapshot                   = $false
    useCodeCache                  = $false
    assets                        = $assets
  }
  $configPath = Join-Path $root 'sea-config.json'
  $json = $config | ConvertTo-Json -Depth 8
  [IO.File]::WriteAllText($configPath, $json, (New-Object Text.UTF8Encoding($false)))
  try {
    & $node --build-sea $configPath
    if ($LASTEXITCODE -ne 0) { throw 'node --build-sea failed.' }
  } finally {
    Remove-Item $configPath -Force -ErrorAction SilentlyContinue
  }
  if (-not (Test-Path -LiteralPath $exe)) { throw "$exeName was not produced." }
  Ok ("{0} UI assets embedded" -f $assets.Count)
  Ok ("{0:N1} MB executable" -f ((Get-Item -LiteralPath $exe).Length / 1MB))

  Step 'Embedding the icon and version information'
  $repoUrl = 'https://github.com/K-Fiend/PieSo-SB'
  $rceditArgs = @(
    $exe,
    '--set-icon', $ico,
    '--set-file-version', $version,
    '--set-product-version', $version,
    '--set-version-string', 'ProductName', $appName,
    '--set-version-string', 'FileDescription', "$appName - LAN soundboard",
    '--set-version-string', 'CompanyName', 'PieSo SB',
    '--set-version-string', 'LegalCopyright', 'Copyright (c) 2026 PieSo SB contributors',
    '--set-version-string', 'OriginalFilename', $exeName,
    '--set-version-string', 'InternalName', 'PieSoSB',
    '--set-version-string', 'Comments', $repoUrl
  )
  & $rcedit @rceditArgs
  if ($LASTEXITCODE -ne 0) { throw 'rcedit could not embed the icon or version information.' }
  Add-Type -AssemblyName System.Drawing
  $iconCheck = [System.Drawing.Icon]::ExtractAssociatedIcon($exe)
  if (-not $iconCheck) { throw 'The executable has no icon after embedding.' }
  $iconSize = "$($iconCheck.Width)x$($iconCheck.Height)"
  $iconCheck.Dispose()
  $exeInfo = (Get-Item -LiteralPath $exe).VersionInfo
  Ok "icon $iconSize"
  Ok "file version $($exeInfo.FileVersion.Trim()) - product $($exeInfo.ProductName)"

  Step 'Writing the default config/ui.json'
  $defaultUi = & $node server.js --print-default-ui
  if ($LASTEXITCODE -ne 0 -or -not $defaultUi) { throw 'Could not generate the default UI config.' }
  $uiPath = Join-Path $dist 'config\ui.json'
  [IO.File]::WriteAllText($uiPath, (($defaultUi -join "`n") + "`n"), (New-Object Text.UTF8Encoding($false)))
  Ok $uiPath

  Step 'Copying docs and license'
  Copy-Item -LiteralPath (Join-Path $root 'docs\UI-JSON.md') -Destination (Join-Path $dist 'docs\UI-JSON.md') -Force
  if (Test-Path -LiteralPath (Join-Path $root 'docs\screenshot.jpg')) {
    Copy-Item -LiteralPath (Join-Path $root 'docs\screenshot.jpg') -Destination (Join-Path $dist 'docs\screenshot.jpg') -Force
  }
  Copy-Item -LiteralPath (Join-Path $root 'assets\icon-source.png') -Destination (Join-Path $dist 'assets\icon-source.png') -Force
  Copy-Item -LiteralPath (Join-Path $root 'README.md') -Destination (Join-Path $dist 'README.md') -Force
  Copy-Item -LiteralPath (Join-Path $root 'LICENSE') -Destination (Join-Path $dist 'LICENSE') -Force
  Copy-Item -LiteralPath (Join-Path $root 'SECURITY.md') -Destination (Join-Path $dist 'SECURITY.md') -Force
  Ok 'README.md + LICENSE + SECURITY.md + docs\ + assets\icon-source.png'

  # Keep the empty runtime folders visible in file managers that hide empty dirs.
  foreach ($dir in @('Sounds', 'data')) {
    $keep = Join-Path $dist "$dir\.keep"
    [IO.File]::WriteAllText($keep, "PieSo SB stores its files here.`n", (New-Object Text.UTF8Encoding($false)))
  }

  if ($Zip) {
    Step 'Creating the portable zip'
    $zipPath = Join-Path $root 'dist\PieSo-SB-win64.zip'
    Remove-Item $zipPath -Force -ErrorAction SilentlyContinue
    Compress-Archive -Path (Join-Path $dist '*') -DestinationPath $zipPath -CompressionLevel Optimal
    Ok ("{0:N1} MB - {1}" -f ((Get-Item $zipPath).Length / 1MB), $zipPath)
  }

  Step 'Done'
  Write-Host @"
    Folder:  $dist
    Run:     $exe

    Ship the whole folder - $exeName plus Sounds\, data\, config\ and docs\.
    Next: npm run build:installer   (or npm run dist for everything)
    The exe is unsigned, so Windows SmartScreen may warn on first run.
"@ -ForegroundColor Green
} catch {
  Write-Host "`nBuild failed: $($_.Exception.Message)" -ForegroundColor Red
  exit 1
}
