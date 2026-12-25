/* 学勤管家 · 自动阅卷助手（MV3 service worker）
 * 职责：接收学勤管家自动阅卷页发来的 RPC，转发给已登录的七天网络标签页里的内容脚本。
 * 账号、验证码与人机验证始终由教师本人完成，本扩展不读取也不保存密码。
 */

const NET_URLS = ['https://yj.7net.cc/*', 'https://yj5.7net.cc/*'];
const TYPE_MAP = { SCAN: 'XQ_SCAN', NEXT: 'XQ_NEXT', PAPER: 'XQ_PAPER', SAVE: 'XQ_SAVE' };

function waitForComplete(tabId, timeoutMs = 15000) {
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      chrome.tabs.onUpdated.removeListener(onUpdated);
      clearTimeout(timer);
      resolve();
    };
    const onUpdated = (id, info) => {
      if (id === tabId && info.status === 'complete') finish();
    };
    const timer = setTimeout(finish, timeoutMs);
    chrome.tabs.onUpdated.addListener(onUpdated);
    chrome.tabs.get(tabId).then((tab) => {
      if (tab && tab.status === 'complete') finish();
    }).catch(finish);
  });
}

async function sendToContent(tabId, message) {
  try {
    return await chrome.tabs.sendMessage(tabId, message);
  } catch (e) {
    await chrome.scripting.executeScript({ target: { tabId }, files: ['content-7net.js'] });
    return await chrome.tabs.sendMessage(tabId, message);
  }
}

async function handleRpc(method, params) {
  const type = TYPE_MAP[method];
  if (!type) throw new Error('未知操作：' + method);
  let tabs = await chrome.tabs.query({ url: NET_URLS });
  tabs.sort((a, b) => (Number(b.active) - Number(a.active)) || ((b.lastAccessed || 0) - (a.lastAccessed || 0)));
  let tab = tabs[0];
  if (!tab) {
    tab = await chrome.tabs.create({ url: 'https://yj5.7net.cc/', active: true });
    await waitForComplete(tab.id, 15000);
    const err = new Error('已打开七天网络，请先完成登录并进入要批阅的题组页面，然后回到本页再次点击“开始自动阅卷”。');
    err.code = 'NEED_LOGIN';
    throw err;
  }
  await chrome.tabs.update(tab.id, { active: true });
  const res = await sendToContent(tab.id, { type, params: params || {} });
  if (!res || res.ok !== true) {
    throw new Error((res && res.error) || '七天网络页面没有返回可用数据');
  }
  return res.data;
}

chrome.runtime.onMessageExternal.addListener((msg, sender, sendResponse) => {
  if (!msg || typeof msg !== 'object') return;
  if (msg.type === 'XQ_PING') {
    const m = chrome.runtime.getManifest();
    sendResponse({ ok: true, version: m.version, name: m.name });
  }
});

chrome.runtime.onConnectExternal.addListener((port) => {
  if (port.name !== 'xq-grading') return;
  port.onMessage.addListener(async (msg) => {
    if (!msg || msg.type !== 'RPC') return;
    try {
      const data = await handleRpc(msg.method, msg.params);
      port.postMessage({ type: 'RPC_RESULT', id: msg.id, ok: true, data });
    } catch (e) {
      port.postMessage({
        type: 'RPC_RESULT',
        id: msg.id,
        ok: false,
        error: (e && e.message) || String(e),
        code: (e && e.code) || ''
      });
    }
  });
});
