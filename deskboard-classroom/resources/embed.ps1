#requires -version 5.1
<#
  DeskBoard - 桌面壁纸层挂载器
  ---------------------------------------------------------------------------
  目标：把看板窗口放到「壁纸层」——
    * 位于桌面图标之下，图标照常显示、可点击、可拖拽
    * 只在回到桌面时可见，任何窗口都会盖住它
    * 不阻挡桌面右键

  桌面窗口结构（Windows 10 / 11）有两种形态：
    A) Progman
         ├─ SHELLDLL_DefView  (桌面图标)
         └─ WorkerW           (壁纸层)          <- Win11 常见
    B) Progman
         └─ SHELLDLL_DefView
       WorkerW (顶层、整屏)                      <- Win10 常见
  两种都会自动识别；都找不到时退化为 overlay 模式。

  用法:
    powershell -File embed.ps1 -Hwnd 123456 -X 1360 -Y 0 -WinW 560 -WinH 1032
  输出: 单行 JSON
#>

param(
  [string]$Hwnd = '',
  [int]$X = 0,
  [int]$Y = 0,
  [int]$WinW = 560,
  [int]$WinH = 1080,
  [int]$ClickThrough = 0,
  [string]$Mode = 'auto'
)

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

Add-Type -Namespace DB -Name W32 -MemberDefinition @'
[DllImport("user32.dll", SetLastError=true)] public static extern bool EnumWindows(EnumProc cb, IntPtr l);
[DllImport("user32.dll", SetLastError=true)] public static extern bool EnumChildWindows(IntPtr p, EnumProc cb, IntPtr l);
public delegate bool EnumProc(IntPtr h, IntPtr l);
[DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetClassNameW(IntPtr h, System.Text.StringBuilder s, int n);
[DllImport("user32.dll", SetLastError=true, CharSet=CharSet.Unicode)] public static extern IntPtr FindWindowEx(IntPtr p, IntPtr a, string c, string w);
[DllImport("user32.dll", SetLastError=true)] public static extern bool GetWindowRect(IntPtr h, out RECT r);
[DllImport("user32.dll", SetLastError=true)] public static extern bool GetClientRect(IntPtr h, out RECT r);
[DllImport("user32.dll", SetLastError=true)] public static extern bool ClientToScreen(IntPtr h, ref POINT p);
[DllImport("user32.dll", SetLastError=true)] public static extern IntPtr SetParent(IntPtr c, IntPtr p);
[DllImport("user32.dll", SetLastError=true)] public static extern IntPtr GetParent(IntPtr h);
[DllImport("user32.dll", SetLastError=true)] public static extern int GetWindowLong(IntPtr h, int i);
[DllImport("user32.dll", SetLastError=true)] public static extern int SetWindowLong(IntPtr h, int i, int v);
[DllImport("user32.dll", SetLastError=true)] public static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int cx, int cy, uint f);
[DllImport("user32.dll", SetLastError=true)] public static extern IntPtr SendMessageTimeout(IntPtr h, uint msg, IntPtr w, IntPtr l, uint f, uint t, out IntPtr r);
[DllImport("user32.dll", SetLastError=true)] public static extern bool SetLayeredWindowAttributes(IntPtr h, uint key, byte a, uint f);
[DllImport("user32.dll")] public static extern bool IsWindow(IntPtr h);
[DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
[DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
[DllImport("user32.dll")] public static extern int GetSystemMetrics(int i);
[DllImport("user32.dll", SetLastError=true)] public static extern bool SystemParametersInfo(uint act, uint ui, ref RECT rc, uint win);
[DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
[DllImport("user32.dll", SetLastError=true)] public static extern bool SetProcessDpiAwarenessContext(IntPtr ctx);
[DllImport("dwmapi.dll")] public static extern int DwmSetWindowAttribute(IntPtr h, int attr, ref int val, int size);
[StructLayout(LayoutKind.Sequential)] public struct RECT { public int L; public int T; public int R; public int B; }
[StructLayout(LayoutKind.Sequential)] public struct POINT { public int X; public int Y; }
'@

try { [void][DB.W32]::SetProcessDpiAwarenessContext([IntPtr](-4)) }
catch { try { [void][DB.W32]::SetProcessDPIAware() } catch { } }

$SW = [DB.W32]::GetSystemMetrics(0)
$SH = [DB.W32]::GetSystemMetrics(1)

function Get-Cls([IntPtr]$h) {
  $sb = New-Object System.Text.StringBuilder 256
  [void][DB.W32]::GetClassNameW($h, $sb, 256)
  return $sb.ToString()
}
function Get-WR([IntPtr]$h) {
  $r = New-Object DB.W32+RECT
  [void][DB.W32]::GetWindowRect($h, [ref]$r)
  return $r
}
function Out-Res($obj) { $obj | ConvertTo-Json -Compress; exit 0 }
function Get-TopWindows {
  $list = New-Object System.Collections.ArrayList
  $cb = [DB.W32+EnumProc]{ param($h, $l) [void]$list.Add($h); return $true }
  [void][DB.W32]::EnumWindows($cb, [IntPtr]::Zero)
  return $list
}
function Get-ChildWindows([IntPtr]$p) {
  $list = New-Object System.Collections.ArrayList
  $cb = [DB.W32+EnumProc]{ param($h, $l) [void]$list.Add($h); return $true }
  [void][DB.W32]::EnumChildWindows($p, $cb, [IntPtr]::Zero)
  # 只保留直接子窗口
  $out = New-Object System.Collections.ArrayList
  foreach ($h in $list) { if ([DB.W32]::GetParent($h) -eq $p) { [void]$out.Add($h) } }
  return $out
}
function Test-FullScreen([IntPtr]$h) {
  $r = Get-WR $h
  return (($r.R - $r.L) -ge ($SW * 0.9)) -and (($r.B - $r.T) -ge ($SH * 0.9))
}
function Test-IsWallpaper([IntPtr]$h) {
  if ((Get-Cls $h) -ne 'WorkerW') { return $false }
  if ([DB.W32]::FindWindowEx($h, [IntPtr]::Zero, 'SHELLDLL_DefView', $null) -ne [IntPtr]::Zero) { return $false }
  return (Test-FullScreen $h)
}

if ([string]::IsNullOrWhiteSpace($Hwnd)) { Out-Res @{ ok = $false; reason = 'no-hwnd' } }
$target = [IntPtr][int64]$Hwnd
if (-not [DB.W32]::IsWindow($target)) { Out-Res @{ ok = $false; reason = 'invalid-hwnd' } }

# 客户区相对窗口的偏移
$wr = Get-WR $target
$cr = New-Object DB.W32+RECT
[void][DB.W32]::GetClientRect($target, [ref]$cr)
$pt = New-Object DB.W32+POINT
$pt.X = 0; $pt.Y = 0
[void][DB.W32]::ClientToScreen($target, [ref]$pt)
$offX = $pt.X - $wr.L
$offY = $pt.Y - $wr.T
$frameW = ($wr.R - $wr.L) - ($cr.R - $cr.L)
$frameH = ($wr.B - $wr.T) - ($cr.B - $cr.T)
if ($frameW -lt 0 -or $frameW -gt 64) { $frameW = 0 }
if ($frameH -lt 0 -or $frameH -gt 64) { $frameH = 0 }
if ($offX -lt 0 -or $offX -gt 64) { $offX = 0 }
if ($offY -lt 0 -or $offY -gt 64) { $offY = 0 }

# ---------- 1. 定位桌面窗口 ----------
# 注意：资源管理器窗口里也有 SHELLDLL_DefView，所以必须优先认 Progman，
# 否则在开着文件夹的电脑上可能把看板挂到别的窗口里。
$tops = Get-TopWindows
$defHost = [IntPtr]::Zero
foreach ($h in $tops) {
  if ((Get-Cls $h) -eq 'Progman') { $defHost = $h; break }
}
if ($defHost -eq [IntPtr]::Zero) {
  foreach ($h in $tops) {
    $c = Get-Cls $h
    if ($c -ne 'Progman' -and $c -ne 'WorkerW') { continue }
    if (-not (Test-FullScreen $h)) { continue }
    if ([DB.W32]::FindWindowEx($h, [IntPtr]::Zero, 'SHELLDLL_DefView', $null) -ne [IntPtr]::Zero) { $defHost = $h; break }
  }
}
if ($defHost -eq [IntPtr]::Zero) { Out-Res @{ ok = $false; reason = 'no-desktop-window' } }

# ---------- 2. 找壁纸层 WorkerW ----------
# 先直接找；实在找不到才用 0x052C 要求系统生成一层。
# 注意：0x052C 是未公开消息，反复发送会扰动 Progman（桌面右键会失灵），
# 所以只有「找不到」时才发一次。
$wallpaper = [IntPtr]::Zero
$foundAt = ''

function Find-Wallpaper {
  foreach ($k in (Get-ChildWindows $defHost)) {
    if (Test-IsWallpaper $k) { return @($k, 'child-of-desktop') }
  }
  foreach ($h in (Get-TopWindows)) {
    if (Test-IsWallpaper $h) { return @($h, 'top-level') }
  }
  foreach ($k in (Get-ChildWindows $defHost)) {
    foreach ($kk in (Get-ChildWindows $k)) {
      if (Test-IsWallpaper $kk) { return @($kk, 'nested') }
    }
  }
  return @([IntPtr]::Zero, '')
}

# 最多等 12 秒：开机时 explorer 可能还没把壁纸层建好，宁可多等也不能
# 退化成整屏 overlay 盖住图标和任务栏。0x052C 整个流程只发一次，绝不反复发。
$hit = Find-Wallpaper
$wallpaper = $hit[0]; $foundAt = $hit[1]

if ($wallpaper -eq [IntPtr]::Zero) {
  $res = [IntPtr]::Zero
  [void][DB.W32]::SendMessageTimeout($defHost, 0x052C, [IntPtr]13, [IntPtr]1, 0, 800, [ref]$res)
  [void][DB.W32]::SendMessageTimeout($defHost, 0x052C, [IntPtr]13, [IntPtr]0, 0, 800, [ref]$res)

  $deadline = [DateTime]::UtcNow.AddSeconds(12)
  while ($wallpaper -eq [IntPtr]::Zero -and [DateTime]::UtcNow -lt $deadline) {
    Start-Sleep -Milliseconds 400
    $hit = Find-Wallpaper
    $wallpaper = $hit[0]; $foundAt = $hit[1]
  }
}

$useWallpaper = ($Mode -ne 'overlay') -and ($wallpaper -ne [IntPtr]::Zero)

# ---------- 3. 样式 ----------
$WS_CHILD = 0x40000000
$WS_POPUP = -2147483648
$WS_CAPTION = 0x00C00000
$WS_THICKFRAME = 0x00040000
$WS_SYSMENU = 0x00080000
$WS_MINIMIZEBOX = 0x00020000
$WS_MAXIMIZEBOX = 0x00010000
$GWL_STYLE = -16
$GWL_EXSTYLE = -20
$EX_TOOL = 0x00000080
$EX_NOACTIVATE = 0x08000000
$EX_TRANSPARENT = 0x00000020
$EX_LAYERED = 0x00080000
$SWP_NOACT = 0x0010
$SWP_SHOW = 0x0040
$SWP_FRAME = 0x0020
$HWND_TOP = [IntPtr]::Zero

$st = [DB.W32]::GetWindowLong($target, $GWL_STYLE)
$st = $st -band (-bnot $WS_CAPTION)
$st = $st -band (-bnot $WS_THICKFRAME)
$st = $st -band (-bnot $WS_SYSMENU)
$st = $st -band (-bnot $WS_MINIMIZEBOX)
$st = $st -band (-bnot $WS_MAXIMIZEBOX)

$ex = [DB.W32]::GetWindowLong($target, $GWL_EXSTYLE)
$ex = $ex -bor $EX_TOOL -bor $EX_NOACTIVATE

if ($useWallpaper) {
  $st = ($st -band (-bnot $WS_POPUP)) -bor $WS_CHILD
} else {
  $st = ($st -band (-bnot $WS_CHILD)) -bor $WS_POPUP
}
[void][DB.W32]::SetWindowLong($target, $GWL_STYLE, $st)
[void][DB.W32]::SetWindowLong($target, $GWL_EXSTYLE, $ex)

$v = 1
try { [void][DB.W32]::DwmSetWindowAttribute($target, 33, [ref]$v, 4) } catch { }

# ---------- 4. 挂载 + 定位 ----------
# overlay 兜底时绝不能盖住任务栏：把窗口高度裁到工作区（任务栏以上），
# 否则 Windows 会把它当成全屏应用、闲置后自动隐藏任务栏。
if (-not $useWallpaper) {
  $wa = New-Object DB.W32+RECT
  if ([DB.W32]::SystemParametersInfo(0x0030, 0, [ref]$wa, 0)) {
    $overH = [Math]::Min($WinH, $wa.B - $Y)
    if ($overH -gt 200) { $WinH = $overH }
    if ($Y -ge $wa.B) { $Y = $wa.B - [Math]::Min($WinH, $wa.B); if ($Y -lt 0) { $Y = 0 } }
  }
}

if ($useWallpaper) {
  [void][DB.W32]::SetParent($target, $wallpaper)
  $pr = Get-WR $wallpaper
  $winX = ($X - $offX) - $pr.L
  $winY = ($Y - $offY) - $pr.T
  # 沉到最底层：永远不压住图标层，也不和别的壁纸类工具抢层级
  $insertAfter = [IntPtr]1   # HWND_BOTTOM
} else {
  [void][DB.W32]::SetParent($target, [IntPtr]::Zero)
  $winX = $X - $offX
  $winY = $Y - $offY
  $insertAfter = $defHost
}

$winW = $WinW + $frameW
$winH = $WinH + $frameH
[void][DB.W32]::SetWindowPos($target, $insertAfter, $winX, $winY, $winW, $winH,
  ($SWP_NOACT -bor $SWP_SHOW -bor $SWP_FRAME))
[void][DB.W32]::ShowWindow($target, 5)

# ---------- 5. 鼠标穿透 ----------
# 壁纸层模式下看板是 WorkerW 的子窗口、且在图标层之下，本来就收不到点击；
# overlay 模式是整屏顶层窗口，必须强制穿透，否则桌面右键和图标全被挡住。
if ($ClickThrough -eq 1 -or -not $useWallpaper) {
  $ex2 = [DB.W32]::GetWindowLong($target, $GWL_EXSTYLE)
  [void][DB.W32]::SetWindowLong($target, $GWL_EXSTYLE, ($ex2 -bor $EX_TRANSPARENT -bor $EX_LAYERED))
  [void][DB.W32]::SetLayeredWindowAttributes($target, 0, 255, 2)
} else {
  $ex2 = [DB.W32]::GetWindowLong($target, $GWL_EXSTYLE)
  [void][DB.W32]::SetWindowLong($target, $GWL_EXSTYLE, ($ex2 -band (-bnot $EX_TRANSPARENT)))
}

$after = Get-WR $target
Out-Res @{
  ok        = $true
  mode      = $(if ($useWallpaper) { 'wallpaper' } else { 'overlay' })
  foundAt   = $foundAt
  parent    = [int64][DB.W32]::GetParent($target)
  desktop   = [int64]$defHost
  wallpaper = [int64]$wallpaper
  rect      = "$($after.L),$($after.T) $($after.R - $after.L)x$($after.B - $after.T)"
  expect    = "$winX,$winY ${winW}x${winH}"
  screen    = "${SW}x${SH}"
}
