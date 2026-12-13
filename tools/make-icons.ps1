#Requires -Version 5.1
<#
  Generates the PieSo SB icon set from assets/icon-source.png:
    - assets/icon.ico            multi-size Windows icon (16-256 px)
    - public/favicon.ico         browser tab icon
    - public/assets/icon-180.png iOS home screen
    - public/assets/icon-192.png Android / PWA
    - public/assets/icon-512.png PWA
#>
[CmdletBinding()]
param(
  [string]$Source = ''
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$scriptDir = $PSScriptRoot
if (-not $scriptDir) { $scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path }
$root = Split-Path -Parent $scriptDir
if (-not $Source) { $Source = Join-Path $root 'assets\icon-source.png' }
$Source = [IO.Path]::GetFullPath($Source)
if (-not (Test-Path -LiteralPath $Source)) { throw "Icon source not found: $Source" }

$publicAssets = Join-Path $root 'public\assets'
New-Item -ItemType Directory -Path $publicAssets -Force | Out-Null

$sourceImage = [System.Drawing.Image]::FromFile($Source)
try {
  function New-ResizedBitmap([int]$size) {
    $bmp = New-Object System.Drawing.Bitmap($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    try {
      $g.Clear([System.Drawing.Color]::Transparent)
      $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
      $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
      $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
      $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
      $g.DrawImage($sourceImage, 0, 0, $size, $size)
    } finally {
      $g.Dispose()
    }
    return $bmp
  }

  # Individual PNGs used by the web UI / PWA.
  foreach ($size in @(180, 192, 512)) {
    $bmp = New-ResizedBitmap $size
    try {
      $path = Join-Path $publicAssets "icon-$size.png"
      $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
      Write-Host "  $path"
    } finally { $bmp.Dispose() }
  }

  # Multi-resolution .ico. Entries may hold PNG data (supported since Vista).
  $sizes = @(16, 24, 32, 48, 64, 128, 256)
  $images = New-Object System.Collections.ArrayList
  foreach ($size in $sizes) {
    $bmp = New-ResizedBitmap $size
    $ms = New-Object IO.MemoryStream
    try {
      $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
      [void]$images.Add($ms.ToArray())
    } finally {
      $ms.Dispose()
      $bmp.Dispose()
    }
  }

  $icoPath = Join-Path $root 'assets\icon.ico'
  $stream = [IO.File]::Open($icoPath, [IO.FileMode]::Create)
  $writer = New-Object IO.BinaryWriter($stream)
  try {
    $writer.Write([UInt16]0)                 # reserved
    $writer.Write([UInt16]1)                 # type: icon
    $writer.Write([UInt16]$sizes.Count)      # image count

    $offset = 6 + (16 * $sizes.Count)
    for ($i = 0; $i -lt $sizes.Count; $i++) {
      $size = $sizes[$i]
      $data = $images[$i]
      $dim = if ($size -ge 256) { 0 } else { $size }
      $writer.Write([byte]$dim)              # width
      $writer.Write([byte]$dim)              # height
      $writer.Write([byte]0)                 # palette colors
      $writer.Write([byte]0)                 # reserved
      $writer.Write([UInt16]1)               # color planes
      $writer.Write([UInt16]32)              # bits per pixel
      $writer.Write([UInt32]$data.Length)    # bytes in resource
      $writer.Write([UInt32]$offset)         # image offset
      $offset += $data.Length
    }
    foreach ($data in $images) { $writer.Write($data) }
  } finally {
    $writer.Dispose()
    $stream.Dispose()
  }
  Write-Host "  $icoPath ($([math]::Round((Get-Item $icoPath).Length / 1KB, 1)) KB)"

  Copy-Item -LiteralPath $icoPath -Destination (Join-Path $root 'public\favicon.ico') -Force
  Write-Host "  $(Join-Path $root 'public\favicon.ico')"
} finally {
  $sourceImage.Dispose()
}

Write-Host 'Icons generated.' -ForegroundColor Green
