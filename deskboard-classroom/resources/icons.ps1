#requires -version 5.1
<#
  DeskBoard - 桌面图标识别器
  ---------------------------------------------------------------------------
  读出桌面（Progman / SHELLDLL_DefView / SysListView32）上每个图标的实际坐标，
  算出「图标没占用的最大空白区域」，供看板把内容排进去。

  所有 Win32 调用都放在 C# 静态方法里：PowerShell 只负责算几何、输出 JSON。
  这样不会出现跨进程 ref 结构、委托被回收之类的坑，重复调用也稳。

  用法:
    powershell -File icons.ps1            # 一次性，输出一行 JSON
    powershell -File icons.ps1 -Serve     # 常驻：stdin 收到 scan 就回一行 JSON
#>

param([switch]$Serve)

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

Add-Type -Namespace DB -Name Native -MemberDefinition @'
[DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, IntPtr l);
[DllImport("user32.dll")] public static extern bool EnumChildWindows(IntPtr p, EnumProc cb, IntPtr l);
public delegate bool EnumProc(IntPtr h, IntPtr l);
[DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetClassNameW(IntPtr h, System.Text.StringBuilder s, int n);
[DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern IntPtr FindWindowEx(IntPtr p, IntPtr a, string c, string w);
[DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
[DllImport("user32.dll")] public static extern bool ClientToScreen(IntPtr h, ref POINT p);
[DllImport("user32.dll")] public static extern IntPtr GetParent(IntPtr h);
[DllImport("user32.dll")] public static extern int GetSystemMetrics(int i);
[DllImport("user32.dll")] public static extern bool SystemParametersInfo(uint action, uint p1, ref RECT r, uint p2);
[DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
[DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(IntPtr ctx);
[DllImport("user32.dll")] public static extern IntPtr SendMessage(IntPtr h, uint msg, IntPtr w, IntPtr l);
[DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
[DllImport("kernel32.dll", SetLastError=true)] public static extern IntPtr OpenProcess(uint access, bool inherit, int pid);
[DllImport("kernel32.dll", SetLastError=true)] public static extern bool CloseHandle(IntPtr h);
[DllImport("kernel32.dll", SetLastError=true)] public static extern IntPtr VirtualAllocEx(IntPtr hp, IntPtr addr, System.UIntPtr size, uint type, uint protect);
[DllImport("kernel32.dll", SetLastError=true)] public static extern bool VirtualFreeEx(IntPtr hp, IntPtr addr, System.UIntPtr size, uint type);
[DllImport("kernel32.dll", SetLastError=true)] public static extern bool ReadProcessMemory(IntPtr hp, IntPtr addr, out POINT buf, System.UIntPtr size, out System.UIntPtr read);
[StructLayout(LayoutKind.Sequential)] public struct RECT { public int L; public int T; public int R; public int B; }
[StructLayout(LayoutKind.Sequential)] public struct POINT { public int X; public int Y; }

public static void MakeDpiAware() {
  try { if (!SetProcessDpiAwarenessContext(new IntPtr(-4))) SetProcessDPIAware(); }
  catch { try { SetProcessDPIAware(); } catch { } }
}

public static IntPtr[] Tops() {
  var list = new System.Collections.Generic.List<IntPtr>(600);
  EnumWindows(delegate(IntPtr h, IntPtr l) { list.Add(h); return true; }, IntPtr.Zero);
  return list.ToArray();
}

public static IntPtr[] Children(IntPtr parent) {
  var raw = new System.Collections.Generic.List<IntPtr>(64);
  EnumChildWindows(parent, delegate(IntPtr h, IntPtr l) { raw.Add(h); return true; }, IntPtr.Zero);
  var direct = new System.Collections.Generic.List<IntPtr>(raw.Count);
  foreach (var h in raw) if (GetParent(h) == parent) direct.Add(h);
  return direct.ToArray();
}

public static string ClassOf(IntPtr h) {
  var sb = new System.Text.StringBuilder(256);
  GetClassNameW(h, sb, 256);
  return sb.ToString();
}

public static bool IsFullScreen(IntPtr h) {
  RECT r; if (!GetWindowRect(h, out r)) return false;
  int sw = GetSystemMetrics(0), sh = GetSystemMetrics(1);
  return ((r.R - r.L) >= sw * 0.9) && ((r.B - r.T) >= sh * 0.9);
}

public static IntPtr FindDescendant(IntPtr root, string prefix, int maxDepth) {
  if (root == IntPtr.Zero || maxDepth < 0) return IntPtr.Zero;
  IntPtr direct = FindWindowEx(root, IntPtr.Zero, prefix, null);
  if (direct != IntPtr.Zero) return direct;
  var kids = Children(root);
  foreach (var k in kids) { if (ClassOf(k).StartsWith(prefix)) return k; }
  foreach (var k in kids) {
    IntPtr r = FindDescendant(k, prefix, maxDepth - 1);
    if (r != IntPtr.Zero) return r;
  }
  return IntPtr.Zero;
}

// 一次把 ListView 里所有图标坐标读出来：lv 属于 explorer.exe，必须跨进程读
public static bool ReadItemPositions(IntPtr lv, int count, out int[] xs, out int[] ys) {
  xs = new int[count];
  ys = new int[count];
  if (count <= 0) return true;

  uint pid;
  GetWindowThreadProcessId(lv, out pid);
  IntPtr hp = OpenProcess(0x0438, false, (int)pid);
  if (hp == IntPtr.Zero) return false;

  bool ok = false;
  IntPtr remote = VirtualAllocEx(hp, IntPtr.Zero, new System.UIntPtr(16), 0x3000, 0x04);
  if (remote != IntPtr.Zero) {
    ok = true;
    for (int i = 0; i < count; i++) {
      SendMessage(lv, 0x1010 /* LVM_GETITEMPOSITION */, new IntPtr(i), remote);
      POINT raw;
      System.UIntPtr read;
      if (!ReadProcessMemory(hp, remote, out raw, new System.UIntPtr(16), out read)) { ok = false; break; }
      POINT p = new POINT();
      p.X = raw.X; p.Y = raw.Y;
      ClientToScreen(lv, ref p);
      xs[i] = p.X; ys[i] = p.Y;
    }
    VirtualFreeEx(hp, remote, System.UIntPtr.Zero, 0x8000);
  }
  CloseHandle(hp);
  return ok;
}
'@

[void][DB.Native]::MakeDpiAware()

$LVM_GETITEMCOUNT   = 0x1004
$LVM_GETITEMSPACING = 0x1033
$LVM_SETITEMPOSITION = 0x100F

function Get-DesktopWindow {
  $tops = [DB.Native]::Tops()
  foreach ($h in $tops) { if ([DB.Native]::ClassOf($h) -eq 'Progman') { return $h } }
  foreach ($h in $tops) {
    $c = [DB.Native]::ClassOf($h)
    if ($c -ne 'WorkerW' -and $c -ne 'Progman') { continue }
    if (-not [DB.Native]::IsFullScreen($h)) { continue }
    if ([DB.Native]::FindWindowEx($h, [IntPtr]::Zero, 'SHELLDLL_DefView', $null) -ne [IntPtr]::Zero) { return $h }
  }
  return [IntPtr]::Zero
}

function Get-DesktopListView {
  $desk = Get-DesktopWindow
  if ($desk -eq [IntPtr]::Zero) { return [IntPtr]::Zero }
  $defView = [DB.Native]::FindWindowEx($desk, [IntPtr]::Zero, 'SHELLDLL_DefView', $null)
  if ($defView -ne [IntPtr]::Zero) {
    $lv = [DB.Native]::FindWindowEx($defView, [IntPtr]::Zero, 'SysListView32', $null)
    if ($lv -eq [IntPtr]::Zero) { $lv = [DB.Native]::FindDescendant($defView, 'SysListView32', 3) }
    if ($lv -ne [IntPtr]::Zero) { return $lv }
  }
  return [DB.Native]::FindDescendant($desk, 'SysListView32', 3)
}

# 把所有图标整理到屏幕左侧（从上往下按列排）。
# 整理前把当前位置备份到 icons-backup.json，「还原图标位置」可一键还原。
function Invoke-Arrange {
  $sw = [DB.Native]::GetSystemMetrics(0)
  $sh = [DB.Native]::GetSystemMetrics(1)
  $lv = Get-DesktopListView
  if ($lv -eq [IntPtr]::Zero) { return @{ ok = $false; error = 'no-listview' } }

  $count = [int][DB.Native]::SendMessage($lv, $LVM_GETITEMCOUNT, [IntPtr]::Zero, [IntPtr]::Zero)
  if ($count -le 0 -or $count -ge 3000) { return @{ ok = $false; error = 'bad-count'; count = $count } }
  $sp = [int64][DB.Native]::SendMessage($lv, $LVM_GETITEMSPACING, [IntPtr]::Zero, [IntPtr]::Zero)
  $cx = [int]($sp -band 0xFFFF); $cy = [int](($sp -shr 16) -band 0xFFFF)
  if ($cx -le 4 -or $cx -gt 400) { $cx = 96 }
  if ($cy -le 4 -or $cy -gt 400) { $cy = 102 }

  $refX = $null; $refY = $null
  $have = [DB.Native]::ReadItemPositions($lv, $count, [ref]$refX, [ref]$refY)

  # 备份当前位置（「还原图标位置」用）
  try {
    $dir = Join-Path $env:APPDATA 'DeskBoard'
    if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
    $backup = @{ savedAt = (Get-Date).ToString('s'); count = $count; xs = @(); ys = @() }
    if ($have) { $backup.xs = @($refX); $backup.ys = @($refY) }
    $backup | ConvertTo-Json -Compress -Depth 4 | Set-Content -Path (Join-Path $dir 'icons-backup.json') -Encoding UTF8
  } catch { }

  # 任务栏以下的可用高度
  $useBottom = $sh
  $wa = New-Object DB.Native+RECT
  if ([DB.Native]::SystemParametersInfo(0x0030, 0, [ref]$wa, 0)) {
    if ($wa.B -gt 0 -and $wa.B -le $sh) { $useBottom = [int]$wa.B }
  }

  # ListView 的客户区原点（SETITEMPOSITION 用客户坐标，读出来的是屏幕坐标）
  $o = New-Object DB.Native+POINT
  [void][DB.Native]::ClientToScreen($lv, [ref]$o)

  $rows = [Math]::Max(1, [int][Math]::Floor(($useBottom - 20) / $cy))
  $moved = 0
  for ($i = 0; $i -lt $count; $i++) {
    $col = [int][Math]::Floor($i / $rows)
    $row = $i % $rows
    $x = [int](6 + $col * $cx - $o.X)
    $y = [int](6 + $row * $cy - $o.Y)
    if ($x -lt 0) { $x = 0 }
    if ($y -lt 0) { $y = 0 }
    $lp = [IntPtr](([long]$y * 65536) + [long]$x)
    [void][DB.Native]::SendMessage($lv, $LVM_SETITEMPOSITION, [IntPtr]$i, $lp)
    $moved++
  }
  return @{ ok = $true; arranged = $moved; backedUp = $have }
}

function Invoke-Restore {
  $f = Join-Path (Join-Path $env:APPDATA 'DeskBoard') 'icons-backup.json'
  if (-not (Test-Path $f)) { return @{ ok = $false; error = 'no-backup' } }
  try { $b = Get-Content $f -Raw -Encoding UTF8 | ConvertFrom-Json } catch { return @{ ok = $false; error = 'bad-backup' } }
  $lv = Get-DesktopListView
  if ($lv -eq [IntPtr]::Zero) { return @{ ok = $false; error = 'no-listview' } }
  $n = [int]$b.count
  if ($n -le 0 -or $n -ge 3000) { return @{ ok = $false; error = 'bad-backup-count' } }
  $o = New-Object DB.Native+POINT
  [void][DB.Native]::ClientToScreen($lv, [ref]$o)
  for ($i = 0; $i -lt $n; $i++) {
    if ($i -ge $b.xs.Count -or $i -ge $b.ys.Count) { break }
    $x = [int]$b.xs[$i] - $o.X
    $y = [int]$b.ys[$i] - $o.Y
    if ($x -lt 0) { $x = 0 }
    if ($y -lt 0) { $y = 0 }
    $lp = [IntPtr](([long]$y * 65536) + [long]$x)
    [void][DB.Native]::SendMessage($lv, $LVM_SETITEMPOSITION, [IntPtr]$i, $lp)
  }
  Remove-Item $f -ErrorAction SilentlyContinue
  return @{ ok = $true; restored = $n }
}

function Get-IconLayout {
  $sw = [DB.Native]::GetSystemMetrics(0)
  $sh = [DB.Native]::GetSystemMetrics(1)
  $watch = [System.Diagnostics.Stopwatch]::StartNew()

  $desk = Get-DesktopWindow
  $lv = [IntPtr]::Zero
  if ($desk -ne [IntPtr]::Zero) {
    $defView = [DB.Native]::FindWindowEx($desk, [IntPtr]::Zero, 'SHELLDLL_DefView', $null)
    if ($defView -ne [IntPtr]::Zero) {
      $lv = [DB.Native]::FindWindowEx($defView, [IntPtr]::Zero, 'SysListView32', $null)
      if ($lv -eq [IntPtr]::Zero) { $lv = [DB.Native]::FindDescendant($defView, 'SysListView32', 3) }
    }
    if ($lv -eq [IntPtr]::Zero) { $lv = [DB.Native]::FindDescendant($desk, 'SysListView32', 3) }
  }

  if ($lv -eq [IntPtr]::Zero) {
    $watch.Stop()
    return @{
      ok = $true; count = 0; cell = @(96, 102); right = 0; gapX = 0; gapW = $sw
      padL = 0; padT = 0; padR = 0; padB = 0; area = @(0, 0, $sw, $sh); kind = 'all'
      exact = $false; note = 'no-listview'; screen = @($sw, $sh); ms = [int]$watch.ElapsedMilliseconds
    }
  }

  $count = [int][DB.Native]::SendMessage($lv, $LVM_GETITEMCOUNT, [IntPtr]::Zero, [IntPtr]::Zero)
  $sp = [int64][DB.Native]::SendMessage($lv, $LVM_GETITEMSPACING, [IntPtr]::Zero, [IntPtr]::Zero)
  $cx = [int]($sp -band 0xFFFF)
  $cy = [int](($sp -shr 16) -band 0xFFFF)
  if ($cx -le 4 -or $cx -gt 400) { $cx = 96 }
  if ($cy -le 4 -or $cy -gt 400) { $cy = 102 }

  $xs = @()
  $ys = @()
  $exact = $false
  if ($count -gt 0 -and $count -lt 3000) {
    $refX = $null
    $refY = $null
    if ([DB.Native]::ReadItemPositions($lv, $count, [ref]$refX, [ref]$refY)) {
      $xs = @($refX)
      $ys = @($refY)
      $exact = $true
    }
  }

  # 读不到实际坐标（explorer 权限更高之类）时按网格推算，照样能用
  if (-not $exact -or $xs.Count -eq 0) {
    $xs = New-Object int[] $count
    $ys = New-Object int[] $count
    $rows = [Math]::Max(1, [int][Math]::Floor(($sh - 40) / $cy))
    for ($i = 0; $i -lt $count; $i++) {
      $xs[$i] = [int]([Math]::Floor($i / $rows) * $cx + 4)
      $ys[$i] = [int](($i % $rows) * $cy + 4)
    }
    $exact = $false
  }

  $visible = New-Object System.Collections.ArrayList
  for ($i = 0; $i -lt $xs.Count; $i++) {
    if ($xs[$i] -lt -20 -or $xs[$i] -gt ($sw - 8) -or $ys[$i] -lt -20) { continue }
    [void]$visible.Add(@([int]$xs[$i], [int]$ys[$i]))
  }

  $right = 0
  $maxBottom = 0
  $minTop = $sh
  foreach ($c in $visible) {
    if (($c[0] + $cx) -gt $right) { $right = [int]($c[0] + $cx) }
    if (($c[1] + $cy) -gt $maxBottom) { $maxBottom = [int]($c[1] + $cy) }
    if ($c[1] -lt $minTop) { $minTop = [int]$c[1] }
  }
  if ($visible.Count -eq 0) { $minTop = 0; $maxBottom = 0 }

  # 竖向空白带：把所有图标的横向区间合并，找最宽的一条空档
  $ivs = New-Object System.Collections.ArrayList
  foreach ($c in $visible) { [void]$ivs.Add(@([int]$c[0], [int]($c[0] + $cx))) }
  $merged = New-Object System.Collections.ArrayList
  foreach ($iv in @($ivs | Sort-Object { $_[0] })) {
    if ($merged.Count -eq 0) { [void]$merged.Add(@($iv[0], $iv[1])); continue }
    $last = $merged[$merged.Count - 1]
    if ($iv[0] -le ($last[1] + 6)) { if ($iv[1] -gt $last[1]) { $last[1] = $iv[1] } }
    else { [void]$merged.Add(@($iv[0], $iv[1])) }
  }
  $gaps = New-Object System.Collections.ArrayList
  $cursor = 0
  foreach ($m in $merged) {
    if ($m[0] -gt $cursor) { [void]$gaps.Add(@([int]$cursor, [int]($m[0] - $cursor))) }
    if ($m[1] -gt $cursor) { $cursor = [int]$m[1] }
  }
  if ($cursor -lt $sw) { [void]$gaps.Add(@([int]$cursor, [int]($sw - $cursor))) }
  $gapX = 0
  $gapW = $sw
  if ($gaps.Count -gt 0) {
    $g = $gaps[0]
    foreach ($x in $gaps) { if ($x[1] -gt $g[1]) { $g = $x } }
    $gapX = [int]$g[0]
    $gapW = [int]$g[1]
  }

  # 任务栏高度：内容不要压到任务栏底下
  $useBottom = $sh
  $wa = New-Object DB.Native+RECT
  if ([DB.Native]::SystemParametersInfo(0x0030, 0, [ref]$wa, 0)) {
    if ($wa.B -gt 0 -and $wa.B -le $sh) { $useBottom = [int]$wa.B }
  }

  $MINGAP = 24
  $best = $null

  if ($gapW -ge 360) { $best = @([int]$gapX, 0, [int]$gapW, [int]$useBottom, 'band') }

  $belowH = $useBottom - ($maxBottom + $MINGAP)
  if ($belowH -ge 300) {
    $cand = @(0, [int]($maxBottom + $MINGAP), [int]$sw, [int]$belowH, 'below')
    if ($null -eq $best -or ($cand[2] * $cand[3]) -gt ($best[2] * $best[3])) { $best = $cand }
  }

  $aboveH = $minTop - $MINGAP
  if ($aboveH -ge 300) {
    $cand = @(0, 0, [int]$sw, [int]$aboveH, 'above')
    if ($null -eq $best -or ($cand[2] * $cand[3]) -gt ($best[2] * $best[3])) { $best = $cand }
  }

  if ($count -eq 0) { $best = @(0, 0, [int]$sw, [int]$useBottom, 'all') }

  if ($null -eq $best) {
    $restW = $sw - ($right + $MINGAP)
    if ($restW -lt 360) { $restW = $sw }
    $best = @([int][Math]::Max(0, $sw - $restW), 0, [int]$restW, [int]$useBottom, 'fallback')
  }

  $areaX = [int]$best[0]; $areaY = [int]$best[1]
  $areaW = [int]$best[2]; $areaH = [int]$best[3]
  $kind = [string]$best[4]

  $padL = [Math]::Max(0, $areaX)
  $padT = [Math]::Max(0, $areaY)
  $padR = [Math]::Max(0, $sw - ($areaX + $areaW))
  $padB = [Math]::Max(0, $sh - ($areaY + $areaH))

  $watch.Stop()
  return @{
    ok = $true; count = $count; cell = @($cx, $cy); right = $right
    gapX = $gapX; gapW = $gapW
    padL = $padL; padT = $padT; padR = $padR; padB = $padB
    area = @($areaX, $areaY, $areaW, $areaH); kind = $kind
    exact = $exact; screen = @($sw, $sh); ms = [int]$watch.ElapsedMilliseconds
  }
}

function Out-Json {
  try {
    (Get-IconLayout) | ConvertTo-Json -Compress -Depth 5
  } catch {
    $line = ''
    try { $line = ($_.InvocationInfo.Line -replace '"', "'" -replace "`r|`n", ' ').Trim() } catch { }
    $msg = $_.Exception.Message -replace '"', "'" -replace "`r|`n", ' '
    if ($line) { $msg = $msg + ' @ ' + $line }
    @{ ok = $false; error = $msg; count = 0; gapX = 0; gapW = 0 } | ConvertTo-Json -Compress -Depth 5
  }
}

if ($Serve) {
  try { [Console]::Out.WriteLine('{"ready":true}'); [Console]::Out.Flush() } catch { }
  while ($true) {
    $line = $null
    try { $line = [Console]::In.ReadLine() } catch { break }
    if ($null -eq $line) { break }
    $cmd = $line.Trim()
    if ($cmd -eq 'quit') { break }
    if ($cmd -eq 'arrange') {
      [Console]::Out.WriteLine((Invoke-Arrange | ConvertTo-Json -Compress -Depth 5))
      [Console]::Out.Flush()
      continue
    }
    if ($cmd -eq 'restore') {
      [Console]::Out.WriteLine((Invoke-Restore | ConvertTo-Json -Compress -Depth 5))
      [Console]::Out.Flush()
      continue
    }
    if ($cmd -eq 'scan' -or $cmd -eq '') {
      [Console]::Out.WriteLine((Out-Json))
      [Console]::Out.Flush()
    }
  }
  exit 0
} else {
  [Console]::Out.WriteLine((Out-Json))
  [Console]::Out.Flush()
  exit 0
}
