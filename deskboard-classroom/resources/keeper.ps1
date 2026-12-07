#requires -version 5.1
<#
  DeskBoard - 桌面层级守护
  overlay 模式下，看板窗口位于「紧贴桌面之上」的位置。按下 Win+D / 显示桌面时，
  系统会把桌面窗口抬到最上面，看板就会被压到桌面下面而消失。
  这个守护进程每 400ms 检查一次 z 序，一旦发现看板不在桌面之上，就把它重新提回来。
  窗口被销毁（看板退出/重建）时自动结束。
#>

param(
  [string]$Hwnd = '',
  [string]$Desktop = ''
)

$ErrorActionPreference = 'Continue'

Add-Type -Namespace KB -Name W -MemberDefinition @'
[DllImport("user32.dll", SetLastError=true)] public static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int cx, int cy, uint f);
[DllImport("user32.dll", SetLastError=true)] public static extern IntPtr GetWindow(IntPtr h, uint cmd);
[DllImport("user32.dll")] public static extern bool IsWindow(IntPtr h);
'@

if ([string]::IsNullOrWhiteSpace($Hwnd) -or [string]::IsNullOrWhiteSpace($Desktop)) { exit 1 }

$hwnd = [IntPtr][int64]$Hwnd
$desk = [IntPtr][int64]$Desktop
$GW_HWNDPREV = 3
$SWP_NOMOVE = 0x0002
$SWP_NOSIZE = 0x0001
$SWP_NOACTIVATE = 0x0010
$flags = $SWP_NOMOVE -bor $SWP_NOSIZE -bor $SWP_NOACTIVATE

$idle = 0
while ($true) {
  Start-Sleep -Milliseconds 400
  if (-not [KB.W]::IsWindow($hwnd)) { break }

  # 从桌面窗口向上遍历 z 序，看能否找到自己（说明仍在桌面之上）
  $found = $false
  $w = [KB.W]::GetWindow($desk, $GW_HWNDPREV)
  $n = 0
  while ($w -ne [IntPtr]::Zero -and $n -lt 60) {
    if ($w -eq $hwnd) { $found = $true; break }
    $w = [KB.W]::GetWindow($w, $GW_HWNDPREV)
    $n++
  }

  if (-not $found) {
    [void][KB.W]::SetWindowPos($hwnd, $desk, 0, 0, 0, 0, $flags)
  }
}
