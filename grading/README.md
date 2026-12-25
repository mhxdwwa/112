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

## 本地作业批改（桌面版 / 网页版）

流程固定为四步，不再导入即自动批改：

1. **设置题目与分值**：在「本地作业导入与自动批改 → ① 设置本次批改的题目与分值」里按实际作业编辑评分标题、题号/名称、题目内容、满分与评分要求（可增删题）；点「保存评分设置」后保存在本机 `localStorage.xq_rubric_v1`；「恢复默认示例」可回到内置因式分解 3 题示例。
2. **导入照片**：点「导入作业照片（可多选）」，文件名（如 `张三.jpg`）自动作为姓名，可手动修改；导入后只进入队列，状态为「待批改」。
3. **开始批改**：点「开始批改（N 张）」，桌面版逐张把图片与当前评分设置发给视觉模型，模型按题逐题返回 `score / reason / confidence`，页面直接采用模型按评分要求给出的分数并自动记入成绩列表；低置信度或看不清标「待复核」，可手动改分。
4. **成绩列表与导出**：表头按当前评分的题目自动生成，显示姓名、各题得分、总分、批改方式，并给出人数/平均/最高/最低；点「导出成绩 CSV」按当前题目导出。

批改方式（`#localAiMode`，桌面版 0.1.3 起三选一）：

- **通义千问 API（本机密钥 / 学校代理）**：桌面主进程读取 `ai-config.json` 或环境变量 `DASHSCOPE_API_KEY` / `QWEN_API_KEY`，默认模型 `qwen3-vl-plus`；本机没有密钥时自动改走学校统一代理 `POST https://wscls.cn/api/grading-ai`（`functions/api/grading-ai.js`），代理使用服务端 `DASHSCOPE_API_KEY`，教师端零配置。
- **豆包（火山方舟 API，需密钥）**：走火山方舟 OpenAI 兼容接口 `https://ark.cn-beijing.volces.com/api/v3/chat/completions`，本机读 `ARK_API_KEY` / `DOUBAO_API_KEY` 或 `ai-config.json` 的 `arkApiKey`、`arkModel`、`arkBaseUrl`；本机无密钥时走学校代理的 `provider: "ark"` 分支，服务端需配置 `ARK_API_KEY`（可选 `ARK_MODEL`、`ARK_BASE_URL`）。豆包桌面客户端没有公开的静默调用接口，所以此项调用的是豆包模型 API，不是桌面客户端本身。
- **本机 WorkBuddy CLI（需已登录）**：调用本机 WorkBuddy 自带命令行 `codebuddy`，以 `CODEBUDDY_FORCE_LITE_WB_BUNDLE=1` + `--output-format json` 静默运行视觉模型 `glm-5v-turbo`。WorkBuddy 桌面端登录态不会同步给命令行，命令行未登录时会明确提示；修复了此前缺少该环境变量导致 `Cannot find module '../dist/codebuddy'` 的报错。

学校统一代理需在 Cloudflare Pages 项目环境变量中配置 `DASHSCOPE_API_KEY`（通义）或 `ARK_API_KEY`（豆包）并重新部署；当前线上 `/api/grading-ai` 对 POST 返回 503 表示尚未配置。

提交给模型的 JSON 约定：`{"items":{"<id>":{"text":"学生作答转写","score":0,"reason":"判分依据","confidence":0.9}}}`；桌面主进程 `normalizeModelGrade()` 负责校验分值范围、汇总总分与低置信度标记。
## 题目自动识别与评分建议（0.1.4）

- 导入照片时（勾选“导入照片时自动识别题目”，默认开启，每批仅在首次导入触发一次）或点“从已导入照片识别题目与评分建议”，桌面主进程 `detectQuestions()` 用通义视觉模型读取照片，返回 `{"title","questions":[{"label","prompt","max","gradingSuggestion"}]}`。
- “识别按总分”（默认 100）会写进提示词并把各题 `max` 按比例归一化到该总分，保证单题即 100 分。
- 提示词强制“作对即满分、不计较书写与细小格式（等号/括号/步骤/字迹）”原则；`gradingSuggestion` 作为每题的评分要求自动填入编辑器（可修改后保存），随后点“开始批改”按此逐张判分。
- 识别期间禁用导入/开始批改按钮，避免旧评分设置被并发使用；`window.__xqDesktopDetect` 对应主进程 IPC `xq-ai-detect`。
## 批改方式自动回退（页面更新）

- 选择“本机 WorkBuddy CLI”或“豆包（火山方舟 API）”但本机不可用（CLI 未登录 / 缺 `ARK_API_KEY`）时，页面在 `requestAiGrade` 中捕获错误，自动改用通义千问 API 重批本张，并在日志写出原因与“已从不可用方式自动改用通义 API”；批改完成提示会显示回退张数，不再把照片标为“批改失败”。
- 实测：选 WorkBuddy CLI（未登录）+ 三哥.png，自动识别 1 题 100 分后开始批改，回退通义成功，三哥 0/100 自动记入列表。
## WorkBuddy 技能接口模式（0.1.5）

- `批改方式` 新增 `workbuddy`（“本机 WorkBuddy 技能接口（需从 WorkBuddy 启动本软件）”）。桌面主进程 `callWorkBuddySkill` 调用环境变量 `WORKBUDDY_VLM_CHAT_URL / AUTH_TOKEN / CONTEXT` 指向的 `http://127.0.0.1:1204/skills/vlm/chat`（模型 `kinfra-office-agent`，流式 SSE），并用 `parseLooseJson` / `extractKeyObjects` 容错解析本地模型偶发不规范 JSON。
- 该凭据只在 WorkBuddy 会话启动的技能/命令子进程中注入；从 WorkBuddy 启动本软件或用 WorkBuddy 技能拉起软件时可用；直接双击软件时该选项报“未启用”，页面会自动回退通义 API。
- 实测：在具备 WorkBuddy 会话环境变量时启动桌面 0.1.5，`mode:workbuddy` 批改 hand_01.png（3 题各 2 分）耗时约 1.3 秒，返回 6/6 分。
