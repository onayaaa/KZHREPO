# 本地预览：双击本文件即可（或右键「使用 PowerShell 运行」）。
# 会启动一个只监听 127.0.0.1 的静态服务器并自动打开浏览器。
#
#   .\serve.ps1                  # 默认 8000 端口
#   .\serve.ps1 -Port 9000       # 指定端口
#   .\serve.ps1 -NoBrowser       # 不自动开浏览器
param(
  [int]$Port = 8000,
  [switch]$NoBrowser
)

$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$root = Split-Path -Parent $here
$site = Join-Path $root 'site'

if (-not (Test-Path (Join-Path $site 'index.html'))) {
  Write-Host "找不到 site/index.html，确认脚本放在 <repo>/tools/ 下。" -ForegroundColor Red
  Read-Host "按回车退出"
  exit 1
}

function Find-Node {
  $cmd = Get-Command node -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  $candidates = @(
    (Join-Path $env:ProgramFiles 'nodejs\node.exe'),
    (Join-Path ${env:ProgramFiles(x86)} 'nodejs\node.exe'),
    (Join-Path $env:LOCALAPPDATA 'Programs\nodejs\node.exe'),
    $env:DSH_NODE_EXECUTABLE
  )
  foreach ($c in $candidates) {
    if ($c -and (Test-Path $c)) { return $c }
  }
  return $null
}

function Find-Python {
  foreach ($name in @('python', 'py')) {
    $cmd = Get-Command $name -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
  }
  return $null
}

function Test-PortBusy([int]$p) {
  try {
    $l = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $p)
    $l.Start()
    $l.Stop()
    return $false
  } catch {
    return $true
  }
}

$port = $Port
$tries = 0
while ((Test-PortBusy $port) -and $tries -lt 20) { $port++; $tries++ }
if ($tries -ge 20) {
  Write-Host "8000 起 20 个端口都被占用了，用 -Port 指定一个空闲端口。" -ForegroundColor Red
  Read-Host "按回车退出"
  exit 1
}
if ($port -ne $Port) { Write-Host "端口 $Port 被占用，改用 $port。" -ForegroundColor Yellow }

$url = "http://127.0.0.1:$port/"
$node = Find-Node
$nodeScript = Join-Path $here 'serve.mjs'

if ($node -and (Test-Path $nodeScript)) {
  # node 版：自带 MIME 表（woff2 等）和 404 页
  $argv = @($nodeScript, '--port', "$port", '--dir', $site)
  if ($NoBrowser) { $argv += '--no-open' }
  & $node @argv
  exit $LASTEXITCODE
}

$python = Find-Python
if ($python) {
  Write-Host "没有找到 Node，改用 python -m http.server（字体的 content-type 会不标准，但不影响显示）。" -ForegroundColor Yellow
  if (-not $NoBrowser) {
    Start-Job { Start-Sleep -Milliseconds 1500; Start-Process $using:url } | Out-Null
  }
  Push-Location $site
  try {
    & $python -m http.server $port --bind 127.0.0.1
  } finally {
    Pop-Location
  }
  exit $LASTEXITCODE
}

Write-Host "找不到 Node 或 Python，没法起本地服务器。" -ForegroundColor Red
Write-Host "装一个 Node.js（https://nodejs.org/）或 Python 3，再跑一次。"
Read-Host "按回车退出"
exit 1
