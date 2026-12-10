param(
  [Parameter(Mandatory = $true)][string]$In,
  [Parameter(Mandatory = $true)][string]$Out,
  [string]$Pdf = "",
  [int]$W = 1600,
  [int]$H = 900
)

$ErrorActionPreference = 'Stop'
if (-not (Test-Path $Out)) { New-Item -ItemType Directory -Path $Out -Force | Out-Null }

$app = $null
$pres = $null
try {
  $app = New-Object -ComObject PowerPoint.Application
  $pres = $app.Presentations.Open($In, $true, $false, $false)
  $count = $pres.Slides.Count
  for ($i = 1; $i -le $count; $i++) {
    $file = Join-Path $Out ("slide-{0:D2}.png" -f $i)
    $pres.Slides.Item($i).Export($file, "PNG", $W, $H)
  }
  if ($Pdf -ne "") {
    $pres.SaveAs($Pdf, 32) | Out-Null
  }
  Write-Output "OK $count"
}
catch {
  Write-Error $_.Exception.Message
  exit 1
}
finally {
  if ($pres) { try { $pres.Close() } catch {} }
  if ($app) { try { $app.Quit() } catch {} }
}
