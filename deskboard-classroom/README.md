# 班级桌面管理 · 教室端（含弹窗网址传输）

这是装在教室电脑上、常驻运行的桌面程序。它和学勤管家网页控制端通过同一条
Supabase Realtime 通道（房间 `dbx-<8位连接码>`）通信，控制端不用改地址即可连上。

## 相比旧版新增的能力

1. **网址弹窗打开**：控制端「传输网址」发来的链接，弹成一个独立窗口（有标题栏、
   可最小化/关闭），不再丢进默认浏览器当普通标签页。
2. **传输网页状态列表**：控制端可实时看到这台电脑上开着哪些传输网页（网址、
   打开时间），每个都能单独远程关闭。
3. **一键全部关闭**：控制端点一下，所有传输网页窗口全部关闭。
4. **本地状态页**：程序主窗口就是一块看板，显示连接码、连接状态、当前打开的
   网页列表，也能在本地关闭/改码。

## 环境要求

- Windows 10 / 11（64 位）
- Node.js 18+（仅打包时需要，装机运行不需要）

## 开发运行

```bash
npm install
npm start
```

## 打包成安装包（exe）

```bash
npm install
npm run dist
```

产物在 `dist/` 目录：`班级桌面管理教室端 Setup 1.2.16.exe`，双击安装即可。
安装后程序常驻系统托盘，主窗口显示连接码。

## 使用步骤

1. 教室电脑安装并打开本程序，记下窗口上显示的 **8 位连接码**（可在程序里改成
   这台电脑固定的码）。
2. 老师手机打开学勤管家 → 班级桌面管理 → 右上角连上这个连接码。
3. 在「传输网址」分栏发送网址：程序会弹窗打开，并在状态面板里列出。
4. 需要关闭时，在手机状态面板点单个「关闭」或「全部关闭」；教室电脑本地
   状态页也能操作。

## 连接码存哪

配置保存在 `%APPDATA%/deskboard-classroom/config.json`，首次启动自动生成 8 位码。
要固定成某台电脑的码，直接在程序界面「更换连接码」里改。

## 目录结构

- `main.js` — Electron 主进程：通道连接、RPC 分发、弹窗管理、考试计时器、语音、壁纸
- `preload.js` — 给本地状态页暴露 `window.deskboardLocal`
- `renderer/index.html` + `index.js` — 本地状态页（连接码 + 网页列表 + 关闭）
- `package.json` — 依赖与打包配置

## 通信协议速查

- WebSocket：`wss://xbygooadskfqllnhwmet.supabase.co/realtime/v1/websocket?apikey=...&vsn=1.0.0`
- Topic：`realtime:dbx-<8位码>`
- 控制端 → 教室端：`hello`、`rpc`（`{id, op, from:'control-page', ...}`）
- 教室端 → 控制端：`state`、`cfg`、`rep`（`{id, ok, data}`）、`popupList`
- 新增 RPC：`openUrl`（弹窗）、`popupList`、`popupClose`、`popupCloseAll`
