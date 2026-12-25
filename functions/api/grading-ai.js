/**
 * POST /api/grading-ai — 学校统一的视觉模型代理
 *
 * 桌面版/网页在教师本机没有配置模型密钥时，把视觉模型请求转发到这里，
 * 由服务端环境变量 DASHSCOPE_API_KEY（或 QWEN_API_KEY）统一出账，
 * 教师端无需填写任何密钥。
 */
const ALLOWED_MODELS = new Set(['qwen3-vl-plus']);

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
  const key = env.DASHSCOPE_API_KEY || env.QWEN_API_KEY;
  if (!key) {
    return json({ error: '服务端未配置 DASHSCOPE_API_KEY（需在 Cloudflare Pages 环境变量中添加后重新部署）' }, 503);
  }
  let body;
  try {
    body = await request.json();
  } catch (e) {
    return json({ error: '请求不是合法 JSON' }, 400);
  }
  if (!body || !Array.isArray(body.messages) || !body.messages.length) {
    return json({ error: '缺少 messages' }, 400);
  }
  const model = ALLOWED_MODELS.has(body.model) ? body.model : 'qwen3-vl-plus';
  let upstream;
  try {
    upstream = await fetch('https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions', {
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
