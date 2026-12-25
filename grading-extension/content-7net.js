/* 七天网络阅卷页内容脚本：只在 yj.7net.cc / yj5.7net.cc 的同源页面里工作。
 * 所有请求都走当前教师已登录页面的 Cookie，不读取账号密码，也不处理验证码。
 */
(() => {
  if (window.__xqSevenNetBridgeLoaded) return;
  window.__xqSevenNetBridgeLoaded = true;

  const DROP_KEYS = new Set(['tz', 't', 'multiple']);

  function collectRouteParams() {
    const out = new URLSearchParams();
    const sources = [window.location.search, window.location.hash];
    for (const src of sources) {
      const qi = src.indexOf('?');
      if (qi < 0) continue;
      try {
        const sp = new URLSearchParams(src.slice(qi + 1));
        sp.forEach((v, k) => {
          if (v !== '' && !out.has(k)) out.set(k, v);
        });
      } catch (e) { /* ignore malformed hash query */ }
    }
    return out;
  }

  function baseQuery() {
    const p = collectRouteParams();
    for (const k of DROP_KEYS) p.delete(k);
    return p.toString();
  }

  function getCookie(name) {
    const parts = (document.cookie || '').split(';');
    for (const part of parts) {
      const idx = part.indexOf('=');
      if (idx < 0) continue;
      if (part.slice(0, idx).trim() === name) {
        const raw = part.slice(idx + 1).trim();
        try { return decodeURIComponent(raw); } catch (e) { return raw; }
      }
    }
    return '';
  }

  async function request(path, params, options = {}) {
    const base = baseQuery();
    const extra = new URLSearchParams();
    Object.entries(params || {}).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') extra.set(k, v);
    });
    const qs = [base, extra.toString()].filter(Boolean).join('&');
    if (!base) {
      throw new Error('当前地址缺少考试参数（ru/examGuid 等），请先从七天网络阅卷入口进入具体题组页再试');
    }
    const url = window.location.origin + path + (qs ? '?' + qs : '');
    const headers = {};
    const init = { method: options.method || 'GET', credentials: 'include', headers };
    if (options.body) {
      headers['Content-Type'] = 'application/json';
      const token = getCookie('7netticket');
      if (token) headers['token'] = token;
      init.body = JSON.stringify(options.body);
    }
    const resp = await fetch(url, init);
    let data = null;
    try { data = await resp.json(); } catch (e) { data = null; }
    if (!resp.ok) {
      throw new Error('七天网络接口 HTTP ' + resp.status + (data && data.message ? '：' + data.message : ''));
    }
    if (data && typeof data.status === 'number' && data.status !== 200) {
      throw new Error(data.message || ('七天网络接口返回 status=' + data.status));
    }
    return data;
  }

  function absoluteUrl(u) {
    if (!u) return '';
    try { return new URL(u, window.location.origin).href; } catch (e) { return u; }
  }

  async function handle(type, params) {
    if (type === 'XQ_SCAN') {
      const tz = params.tz;
      if (!tz) throw new Error('缺少题组编号 tz');
      const res = await request('/yj-api/Review/ReviewConfig', { tz });
      return { config: res.data || {}, origin: window.location.origin, href: window.location.href };
    }
    if (type === 'XQ_NEXT') {
      const res = await request('/yj-api/Review/ReviewData', { tz: params.tz, start: 0, length: 1 });
      const list = (res.data && res.data.list) || [];
      const item = list[0] || null;
      if (item) {
        if (item.image) {
          item.image.url = absoluteUrl(item.image.url);
          item.image.url2 = absoluteUrl(item.image.url2);
        }
      }
      return { item };
    }
    if (type === 'XQ_PAPER') {
      const res = await request('/yj-api/Paper/PaperImg', { responseGuid: params.responseGuid, tz: params.tz });
      const d = res.data || {};
      const abs = absoluteUrl(d.imgUrl);
      let imgDataUrl = '';
      if (abs) {
        try {
          const blobResp = await fetch(abs, { credentials: 'include' });
          if (blobResp.ok) {
            const buf = new Uint8Array(await blobResp.arrayBuffer());
            let bin = '';
            for (let i = 0; i < buf.length; i += 0x8000) {
              bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
            }
            imgDataUrl = 'data:' + (blobResp.headers.get('content-type') || 'image/jpeg') + ';base64,' + btoa(bin);
          }
        } catch (e) { /* 取不到二进制时退回图片地址，由页面直接加载 */ }
      }
      return { imgUrl: abs, imgDataUrl, rect: d.rect || '' };
    }
    if (type === 'XQ_SAVE') {
      const body = { regions: [{ regionGuid: params.regionGuid, scores: params.scores || {}, errType: '' }] };
      const res = await request('/yj-api/Review/BatchSaveReview', { tz: params.tz }, { method: 'POST', body });
      return { response: res };
    }
    throw new Error('未知操作：' + type);
  }

  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (!msg || typeof msg.type !== 'string' || !msg.type.startsWith('XQ_')) return;
    handle(msg.type, msg.params || {})
      .then((data) => sendResponse({ ok: true, data }))
      .catch((e) => sendResponse({ ok: false, error: (e && e.message) || String(e) }));
    return true;
  });
})();
