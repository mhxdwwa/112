/**
 * POST /api/grading-ai — 学校统一的视觉模型代理
 *
 * 教师端未配置模型密钥时把批改请求转发到这里，由服务端环境变量统一出账：
 *   - 默认/通义千问：DASHSCOPE_API_KEY（或 QWEN_API_KEY），模型 qwen3-vl-plus
 *   - 豆包（火山方舟）：请求体 provider="ark"，使用 ARK_API_KEY，模型取 ARK_MODEL
 *     （默认 doubao-1.5-vision-pro-32k-250115）
 */
const ALLOWED_DASHSCOPE_MODELS = new Set(['qwen3-vl-plus']);

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
  });
}

export async function onRequestGet() {
  return json({ error: '仅支持 POST' }, 405);
}

export async function onRequestPost({ request, env }) {
  let body;
  try {
    body = await request.json();
  } catch (e) {
    return json({ error: '请求不是合法 JSON' }, 400);
  }
  if (!body || !Array.isArray(body.messages) || !body.messages.length) {
    return json({ error: '缺少 messages' }, 400);
  }
  const isArk = body.provider === 'ark';
  let endpoint, keyName, key, model;
  if (isArk) {
    keyName = 'ARK_API_KEY';
    key = env.ARK_API_KEY || '';
    endpoint = (env.ARK_BASE_URL || 'https://ark.cn-beijing.volces.com/api/v3').replace(/\/+$/, '') + '/chat/completions';
    model = env.ARK_MODEL || 'doubao-1.5-vision-pro-32k-250115';
  } else {
    keyName = 'DASHSCOPE_API_KEY';
    key = env.DASHSCOPE_API_KEY || env.QWEN_API_KEY || '';
    endpoint = 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions';
    model = ALLOWED_DASHSCOPE_MODELS.has(body.model) ? body.model : 'qwen3-vl-plus';
  }
  if (!key) {
    return json({ error: '服务端未配置 ' + keyName + '（需在 Cloudflare Pages 环境变量中添加后重新部署）' }, 503);
  }
  let upstream;
  try {
    upstream = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, messages: body.messages, temperature: 0 })
    });
  } catch (e) {
    return json({ error: '视觉模型服务连接失败：' + (e && e.message ? e.message : String(e)) }, 502);
  }
  const text = await upstream.text();
  return new Response(text, {
    status: upstream.status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
  });
}
