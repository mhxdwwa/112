#requires -version 5.1
<#
  DeskBoard - 壁纸渲染器
  ---------------------------------------------------------------------------
  把看板渲染出的整屏 PNG 设为桌面壁纸。
  * 不创建任何窗口：图标天然在上层，可点击、可拖拽、右键正常、Win+D 正常
  * 首次运行会把用户原本的壁纸「复制」到程序目录再记录，避免原图被临时目录清掉
  * 退出时还原；原图确实找不到时退回 Windows 自带壁纸，而不是留一张黑屏

  用法：
    powershell -File wallpaper.ps1 -Path C:\...\board.png     # 设为看板
    powershell -File wallpaper.ps1 -Mode restore               # 还原用户壁纸
#>

param(
  [string]$Path = '',
  [string]$Mode = 'set',
  [string]$StateDir = '',
  [string]$IconText = ''
)

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

Add-Type -Namespace WP -Name N -MemberDefinition @'
[DllImport("user32.dll", CharSet=CharSet.Unicode, SetLastError=true)]
public static extern bool SystemParametersInfoW(uint act, uint param, string pv, uint win);
[DllImport("user32.dll", CharSet=CharSet.Auto, SetLastError=true)]
public static extern IntPtr SendMessageTimeout(IntPtr hWnd, uint Msg, UIntPtr wParam, string lParam, uint fuFlags, uint uTimeout, out UIntPtr lpdwResult);
'@

$WM_SETTINGCHANGE = 0x001A
$HWND_BROADCAST = [IntPtr]0xffff
$COLORS_KEY = 'HKCU:\Control Panel\Colors'

# 安全护栏：WindowText 同时也是「所有经典 Win32 窗口」的文字颜色（安装程序、MMC、
# 部分老软件、系统对话框）。一旦把它设成浅色，那些界面就成了白字白底、完全看不见。
# 所以这里只接受深色值，浅色一律忽略（宁可不改图标文字，也不能毁掉全系统可读性）。
function Test-ReadableRgb([string]$rgb) {
  if ($rgb -notmatch '^\d+ \d+ \d+$') { return $false }
  $p = $rgb -split ' '
  $lum = [double]$p[0] * 0.299 + [double]$p[1] * 0.587 + [double]$p[2] * 0.114
  return ($lum -le 140)
}
if ($IconText -and -not (Test-ReadableRgb $IconText)) { $IconText = '' }

function Send-SettingChange {
  $res = [UIntPtr]::Zero
  [void][WP.N]::SendMessageTimeout($HWND_BROADCAST, $WM_SETTINGCHANGE, [UIntPtr]::Zero, 'Environment', 0x0002, 5000, [ref]$res)
}

# 桌面图标文字颜色：HKCU\Control Panel\Colors\WindowText（"R G B" 空格分隔）
function Set-IconText([string]$rgb) {
  try {
    $cur = (Get-ItemProperty -Path $COLORS_KEY -Name 'WindowText' -ErrorAction SilentlyContinue).WindowText
    Set-ItemProperty -Path $COLORS_KEY -Name 'WindowText' -Value $rgb -ErrorAction SilentlyContinue
    Send-SettingChange
    return $cur
  } catch { return $null }
}

function Restore-IconText([string]$rgb) {
  if ([string]::IsNullOrWhiteSpace($rgb)) { return }
  try {
    Set-ItemProperty -Path $COLORS_KEY -Name 'WindowText' -Value $rgb -ErrorAction SilentlyContinue
    Send-SettingChange
  } catch { }
}

if ([string]::IsNullOrWhiteSpace($StateDir)) { $StateDir = Join-Path $env:APPDATA 'DeskBoard' }
$backupDir = Join-Path $StateDir 'wallpaper'
if (-not (Test-Path $backupDir)) { New-Item -ItemType Directory -Path $backupDir -Force | Out-Null }
$stateFile = Join-Path $StateDir 'wallpaper-original.json'

$DESK = 'HKCU:\Control Panel\Desktop'
$SPI_SETDESKWALLPAPER = 0x0014
$SPIF = 0x03

function Get-Cur {
  $item = Get-ItemProperty -Path $DESK -ErrorAction SilentlyContinue
  return @{ path = "$($item.WallPaper)"; style = "$($item.WallpaperStyle)"; tile = "$($item.TileWallpaper)" }
}

function Apply([string]$file, [string]$style = '10', [string]$tile = '0') {
  Set-ItemProperty -Path $DESK -Name 'WallpaperStyle' -Value $style
  Set-ItemProperty -Path $DESK -Name 'TileWallpaper' -Value $tile
  Set-ItemProperty -Path $DESK -Name 'WallPaper' -Value $file
  $ok = [WP.N]::SystemParametersInfoW($SPI_SETDESKWALLPAPER, 0, $file, $SPIF)
  if (-not $ok) { $ok = [WP.N]::SystemParametersInfoW($SPI_SETDESKWALLPAPER, 0, $file, 0) }
  return $ok
}

function Out-Obj($obj) { $obj | ConvertTo-Json -Compress | Write-Output }

$state = $null
if (Test-Path $stateFile) {
  try { $state = Get-Content $stateFile -Raw -Encoding UTF8 | ConvertFrom-Json } catch { $state = $null }
}

# ---------------- 还原 ----------------
if ($Mode -eq 'restore') {
  # 还原用户原本的桌面图标文字颜色（同样只还原深色，避免把全系统窗口文字改回白色）
  if ($state -and $state.iconText -and "$($state.iconText)" -ne '' -and (Test-ReadableRgb "$($state.iconText)")) {
    Restore-IconText "$($state.iconText)"
  }
  $file = if ($state) { "$($state.path)" } else { '' }
  $style = if ($state -and "$($state.style)" -ne '') { "$($state.style)" } else { '10' }
  $tile = if ($state -and "$($state.tile)" -ne '') { "$($state.tile)" } else { '0' }

  if ($file -and (Test-Path $file)) {
    [void](Apply $file $style $tile)
    Remove-Item $stateFile -ErrorAction SilentlyContinue
    Out-Obj @{ ok = $true; mode = 'restore'; file = $file; fallback = $false }
    exit 0
  }

  # 原图没了：用系统自带壁纸兜底，绝不把桌面清成黑屏
  $sys = Join-Path $env:SystemRoot 'Web\Wallpaper\Windows\img19.jpg'
  if (-not (Test-Path $sys)) { $sys = Join-Path $env:SystemRoot 'Web\Wallpaper\Windows\img0.jpg' }
  if (Test-Path $sys) {
    [void](Apply $sys '10' '0')
    Remove-Item $stateFile -ErrorAction SilentlyContinue
    Out-Obj @{ ok = $true; mode = 'restore'; file = $sys; fallback = $true }
    exit 0
  }

  [void](Apply '' '10' '0')
  Remove-Item $stateFile -ErrorAction SilentlyContinue
  Out-Obj @{ ok = $true; mode = 'restore'; file = ''; fallback = $true }
  exit 0
}

# ---------------- 设置 ----------------
if ([string]::IsNullOrWhiteSpace($Path) -or -not (Test-Path $Path)) {
  Out-Obj @{ ok = $false; reason = 'file-missing' }
  exit 0
}

$cur = Get-Cur
$curIsOurs = ($cur.path -eq $Path)          # 当前壁纸就是我们的看板图（可能状态文件丢了）
if ($state) { $curIsOurs = $curIsOurs -or (("$($cur.path)" -eq "$($state.generated)") -and "$($cur.path)" -ne '') }

$keepPath = ''
if ($curIsOurs -and $state.path -and (Test-Path "$($state.path)")) {
  # 当前壁纸就是我们上一版生成的图，原图备份继续沿用
  $keepPath = "$($state.path)"
} elseif (-not $curIsOurs -and $cur.path -and $cur.path -ne $Path -and (Test-Path $cur.path)) {
  # 用户自己的壁纸：复制一份到程序目录，避免原文件在临时目录里被清掉
  $ext = [IO.Path]::GetExtension($cur.path)
  if ([string]::IsNullOrWhiteSpace($ext)) { $ext = '.jpg' }
  $keepPath = Join-Path $backupDir ('original' + $ext)
  try {
    Copy-Item -LiteralPath $cur.path -Destination $keepPath -Force
  } catch {
    $keepPath = $cur.path
  }
} elseif ($state -and $state.path -and (Test-Path "$($state.path)")) {
  $keepPath = "$($state.path)"
}

# 以前存过备份副本就继续用它（防止记录里的路径失效）
if ([string]::IsNullOrWhiteSpace($keepPath)) {
  $cand = Get-ChildItem -Path $backupDir -Filter 'original.*' -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($cand) { $keepPath = $cand.FullName }
}

# 桌面图标文字颜色随主题明暗切换（仅在第一次记录用户原值，之后只覆盖当前值）。
# 注意：注册表+广播在部分 Win10/11 上不会立刻重绘图标文字，
#      所以「颜色真的发生变化」时顺手重启一次资源管理器，保证一定生效；
#      平常只是重新生成壁纸（颜色没变）时绝不会重启。
$origIconText = ''
$iconTextSaved = $false
$iconTextApplied = ''
if ($state) {
  if ($state.iconText -and "$($state.iconText)" -ne '') { $origIconText = "$($state.iconText)"; $iconTextSaved = $true }
  if ($state.iconTextApplied) { $iconTextApplied = "$($state.iconTextApplied)" }
}
if ($IconText -and $IconText -match '^\d+ \d+ \d+$') {
  if (-not $iconTextSaved) {
    $curWT = (Get-ItemProperty -Path $COLORS_KEY -Name 'WindowText' -ErrorAction SilentlyContinue).WindowText
    $origIconText = if ($curWT) { "$curWT" } else { '' }
    $iconTextSaved = $true
  }
  $curReg = "$((Get-ItemProperty -Path $COLORS_KEY -Name 'WindowText' -ErrorAction SilentlyContinue).WindowText)"
  if ("$curReg" -ne $IconText -or $iconTextApplied -ne $IconText) {
    Set-ItemProperty -Path $COLORS_KEY -Name 'WindowText' -Value $IconText -ErrorAction SilentlyContinue
    Send-SettingChange
    # 重启资源管理器（HKLM 的 AutoRestartShell=1 会自动把它拉起来，桌面图标文字立即换色）
    try {
      Stop-Process -Name explorer -Force -ErrorAction SilentlyContinue
      Start-Sleep -Milliseconds 800
      if (-not (Get-Process -Name explorer -ErrorAction SilentlyContinue)) { Start-Process explorer }
    } catch { }
  }
  $iconTextApplied = $IconText
}

$st = @{
  path      = $keepPath
  style     = $(if ($cur.style) { $cur.style } else { '10' })
  tile      = $(if ($cur.tile) { $cur.tile } else { '0' })
  generated = $Path
  savedAt   = (Get-Date).ToString('s')
  iconText  = $origIconText
  iconTextSaved = $iconTextSaved
  iconTextApplied = $iconTextApplied
}
$st | ConvertTo-Json -Compress | Set-Content -Path $stateFile -Encoding UTF8

$ok = Apply $Path '10' '0'
Out-Obj @{ ok = $ok; mode = 'set'; file = $Path; backup = $keepPath; prev = $cur.path }
