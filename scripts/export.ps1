param(
  [Parameter(Mandatory = $true)][string]$In,
  [Parameter(Mandatory = $true)][string]$Out,
  [string]$Pdf = "",
  [int]$W = 1600,
  [int]$H = 900
)

$ErrorActionPreference = 'Stop'
# 输出固定 UTF-8：Node 侧按 UTF-8 解码，避免中文错误信息变成乱码
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
if (-not (Test-Path $Out)) { New-Item -ItemType Directory -Path $Out -Force | Out-Null }

# COM 前先探测 ProgID：没装 Office 时直接给人话，而不是 CLSID 全零的 REGDB_E_CLASSNOTREG
if (-not [type]::GetTypeFromProgID('PowerPoint.Application')) {
  [Console]::Error.WriteLine('本机没有注册 PowerPoint（PowerPoint.Application），无法用 COM 导出预览。请走无 Office 的浏览器渲染路径，或安装 Office。')
  exit 2
}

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
