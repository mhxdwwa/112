# 学勤管家 · 自动阅卷（仓库页 + 本机扩展）

## 组成

- `grading/index.html`、`grading/grading.js`：同源自动阅卷页，入口在学勤管家左侧「教学 → 自动阅卷」。页面从 `localStorage.xq_session` 读取当前登录教师。
- `grading/rubric.json`：默认评分细则（八年级上册因式分解示例）。
- `grading/demo/`：6 份位图手写演示样张；访问 `/grading/?demo=1` 可自动跑演示，不依赖扩展和七天网络。
- `grading/grading-extension.zip`：本机浏览器扩展离线包（与根目录 `grading-extension/` 同源打包），解压后得到 `xq-grading-extension/`。
- `grading-extension/`：MV3 扩展源码。`content-7net.js` 只匹配 `https://yj.7net.cc/*` 与 `https://yj5.7net.cc/*`，用教师已登录页面的同源 Cookie 调用 `ReviewConfig / ReviewData / PaperImg / BatchSaveReview`；`background.js` 只做页面与七天网络标签页之间的 RPC 转发。

## 使用流程

1. 教师登录学勤管家，点击左侧「自动阅卷」，新标签打开 `/grading/`。
2. 页面检测扩展：已安装则显示「扩展已连接」；未安装则给出离线包下载与加载步骤（`chrome://extensions` → 开发者模式 → 加载已解压的扩展程序 → 选择 `xq-grading-extension`）。
3. 扩展加载后页面自动检测到连接；填写七天网络题组 `tz`，选择模式，点击「开始自动阅卷」。扩展会找到本机已登录的七天网络标签页并读取待阅清单与整卷原图。
4. 未填写「识别接口」时，每份会在待确认面板展示整卷原图，由教师按原图逐小问给分后提交；填写识别接口（POST JSON，返回 `{recognizedText:{Q1,Q2,Q3}, recognition?}`）后可自动判分。

## Edge 加载项上架（让老师不用手动加载）

`grading/store/` 是可直接提交 Microsoft Edge 加载项的整套材料：

- `xq-grading-extension-store.zip`：上传包（manifest 在 zip 根目录，去掉了开发 `key` 与本地来源，`externally_connectable` 只留 `https://wscls.cn/*`）；修改扩展后用 `python grading/store/build-store-package.py` 重新生成。
- `logo-300.png`（300×300 徽标）、`small-tile-440x280.png`（可选促销小图）、`screenshot-01-console.png` 与 `screenshot-02-review.png`（1280×800 截图）。
- `listing-zh-CN.md`：属性、隐私说明、商店文案、权限理由、认证测试说明与提交清单。
- 隐私说明页面：`/grading/privacy.html`（公网地址 `https://wscls.cn/grading/privacy.html`）。

上架通过后，把 Partner Center 概览里的加载项详情页 URL 与扩展 ID 分别填入 `grading/grading.js` 顶部 `STORE_URL`、`STORE_EXTENSION_ID`。页面会改为显示“一键安装并开始阅卷”：老师点它打开 Edge 加载项页，点“获取”并确认后，页面自动检测到扩展并直接开始阅卷。

## 配置项

- `grading/grading.js` 顶部 `EXTENSION_ID`：当前为 `manifest.json` 内固定 `key` 对应的未打包扩展 ID `jikddkclmepeedepncmenjemoacihhgd`。上架 Chrome 应用商店后改为商店分配的 ID（商店包通常不保留 `key` 字段）。
- `grading/grading.js` 顶部 `STORE_URL`：填入 Chrome 应用商店详情页地址后，未安装状态会出现「一键安装并开始阅卷」按钮；留空则只显示离线包安装。
- 修改扩展文件后需重新生成离线包：把 `grading-extension/` 下的文件打进 zip 的 `xq-grading-extension/` 目录。

## 桌面版本（独立安装包，与班级桌面管理分开）

- 独立桌面应用源码在仓库根目录 `grading-desktop/`（Electron 28 + electron-builder + electron-updater），产品名「学勤自动阅卷」，与 DeskBoard 班级桌面管理是两个完全独立的安装包和更新目录。
- 主窗口加载 `https://wscls.cn/grading/`；`src/preload.js` 在页面里模拟扩展的 `XQ_PING` 与 RPC 通道；`src/main.js` 负责内嵌七天网络窗口（`persist:xq-sevennet` 会话）并在登录后的同源页面里调用阅卷接口。
- 打包命令（复用 DeskBoard 的 Electron 离线目录与缓存）：在 `grading-desktop/` 执行 `../deskboard-classroom/node_modules/.bin/electron-builder --win --x64 -c.directories.output=dist --publish never`，产物为 `dist/XueqinGrading-Setup-<version>.exe`、`.blockmap`、`latest.yml`。
- 自动更新源：`https://mhxdwwa.oss-cn-shenzhen.aliyuncs.com/deskboard-updates/grading-app/`；每次发版把 exe、blockmap、latest.yml 上传到该 OSS 前缀。页面上的桌面安装包下载地址在 `grading/grading.js` 的 `DESKTOP_EXE_URL`。
- 班级桌面管理（DeskBoard）的自动更新独立配置在 `deskboard-classroom/package.json`：版本 1.4.36 起使用 `electron-updater`，更新源为 `https://mhxdwwa.oss-cn-shenzhen.aliyuncs.com/deskboard-updates/`，产物在 `deskboard-classroom/dist_v12/`。

## 已知限制（上线前需核对）

- 七天网络接口路径与参数来自本机历史逆向记录，尚未在真实教师登录态下逐项实测；接口改版或参数格式变化会导致读取/提交失败，页面日志会显示错误。
- 真实阅卷的 `scores` 字段结构需按实际七天网络题组核对（当前按评分细则的 `Q1/Q2/Q3` 键提交）。
- 扩展 `externally_connectable` 匹配正式站点 `https://wscls.cn/*` 与本地 `127.0.0.1` / `localhost`；如果以后更换域名，需要同步修改 `grading-extension/manifest.json` 并重新打包离线包。
- 账号登录、验证码与人机验证必须由教师本人完成；扩展不读取、不保存密码。
- 尚未接入 Supabase 规则保存与审计留痕接口。
