# DeskBoard 教室端 1.4.31（基于旧版 1.4.25 原样改造）

这一版**就是原来的 DeskBoard 1.4.25**，托盘菜单、桌面课表看板、值日/通知、壁纸模式、
联系班主任、考试计时器、固定机器码——全部原封不动。只改了一件事：

> 控制端「08 传输网址」发来的网址改为受控弹窗，并允许控制端查看状态 / 单个关闭 / 一键全部关闭。
> 渲染一律走系统已安装的浏览器（内置 Electron 内核写白板/跑游戏都卡）：
> **有 Edge** → Edge 应用窗口；**没有 Edge** → 解析本机默认浏览器（注册表 UserChoice，
> 查不到就扫描 Chrome/360/QQ/搜狗/Brave/Firefox 安装路径），用「独立配置 + 应用窗口」
> 启动成独立进程，同样能用手机关掉；**一台浏览器都没有** → 才回退内置 `BrowserWindow`。
> 三条路径都受远程关闭控制，**绝不使用 `shell.openExternal()`**（它开的标签页关不掉）。

## 保留的旧版行为（重点）

- **固定机器码**：`src/machine-code.js` 原样保留。码 = 计算机名 + 系统盘卷序列号
  HMAC-SHA256 派生，同一台电脑永远相同；首次算出后写进 `config.json` 的
  `sync.locked` 锁定，重装也不会变。学生电脑托盘菜单里依旧是
  「教室连接码：XXXXXXXX（点击复制）」+「联系班主任」，未读消息仍有红色角标。
- **考试模式关闭**：仍是手机 `set` 下发 `exam.enabled=false` → `applyConfig →
  syncExamWindow → closeExamWindow() → destroy()`。原样保留，未改动。
- 主窗口仍是原来的桌面看板，不是状态页；没有新增任何需要老师设置的开关。

## 本次改动（仅 3 处）

1. `src/main.js`：新增受控弹窗管理（`openPopup` / `closePopup` / `closeAllPopups`
   / `popupListData`），`startSync()` 里把 `openUrl` 指向弹窗实现，并注册
   `popupList` / `popupClose` / `popupCloseAll` 三个 RPC。其余代码未动。
2. `src/sync.js`：新增三个 RPC 分支和 `publishPopupList()` 广播；关窗一律 `destroy()`。
3. `resources/icon.ico` / `icon.png`：换成用户原来的「关雎阁」图标。

## 打包

```bash
npm install
npx electron-builder --win --x64 -c.directories.output=dist_v2
```

产物：`dist_v2/DeskBoard Setup 1.4.26.exe`。已用本地 Electron 二进制，避免联网下载失败。

## 协议

- Topic：`realtime:dbx-<8位固定码>`
- 控制端 → 教室端：`hello`、`rpc`（`{id, op, from:'control-page', ...}`）
- 教室端 → 控制端：`state`、`cfg`、`rep`、`popupList`
- 新增 RPC：`openUrl`（弹窗）、`popupList`、`popupClose`、`popupCloseAll`
