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

## 配置项

- `grading/grading.js` 顶部 `EXTENSION_ID`：当前为 `manifest.json` 内固定 `key` 对应的未打包扩展 ID `jikddkclmepeedepncmenjemoacihhgd`。上架 Chrome 应用商店后改为商店分配的 ID（商店包通常不保留 `key` 字段）。
- `grading/grading.js` 顶部 `STORE_URL`：填入 Chrome 应用商店详情页地址后，未安装状态会出现「一键安装并开始阅卷」按钮；留空则只显示离线包安装。
- 修改扩展文件后需重新生成离线包：把 `grading-extension/` 下的文件打进 zip 的 `xq-grading-extension/` 目录。

## 已知限制（上线前需核对）

- 七天网络接口路径与参数来自本机历史逆向记录，尚未在真实教师登录态下逐项实测；接口改版或参数格式变化会导致读取/提交失败，页面日志会显示错误。
- 真实阅卷的 `scores` 字段结构需按实际七天网络题组核对（当前按评分细则的 `Q1/Q2/Q3` 键提交）。
- 扩展 `externally_connectable` 匹配正式站点 `https://wscls.cn/*` 与本地 `127.0.0.1` / `localhost`；如果以后更换域名，需要同步修改 `grading-extension/manifest.json` 并重新打包离线包。
- 账号登录、验证码与人机验证必须由教师本人完成；扩展不读取、不保存密码。
- 尚未接入 Supabase 规则保存与审计留痕接口。
