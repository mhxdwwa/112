/**
 * Image Relay API for MathLab Photo Upload
 * Cloudflare Pages Function - runs on wscls.cn domain
 * 
 * Two-key design for fast polling:
 * - pair:{code} = pairing code existence (empty string)
 * - img:{code} = image binary data
 * - flag:{code} = tiny notification flag (JSON with size+type)
 * 
 * Polling only reads the tiny flag (~50 bytes), not the image.
 * 
 * Endpoints:
 * POST /api/image-relay/pair - Generate a random 6-digit pairing code
 * POST /api/image-relay/pair?code=XXXXXXXX - Register a custom code (e.g. classroom code)
 * POST /api/image-relay/upload?code=X - Upload image binary
 * GET /api/image-relay/check/:code - Check flag only (fast!)
 * GET /api/image-relay/download/:code - Download image binary
 * DELETE /api/image-relay/clear/:code - Clear image + flag
 *
 * v2: 支持教室连接码直连——教室端打开作图工具时用本机固定的 8 位教室码
 *     注册配对码，手机端连着同一教室码拍照即传，不再需要输入临时 6 位码。
 */

// 单张图片最大体积（KV 单值上限 25MiB，这里留足余量）
const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;

// 配对码允许 6~8 位数字（6 位=原临时配对码，8 位=教室连接码）
const CODE_RE = /^\d{6,8}$/;

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const path = url.pathname.replace('/api/image-relay', '');
  
  // CORS headers
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };

  // Handle preflight
  if (request.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // 版本探针：用于确认部署的 Functions 是否为新版（v3 支持教室码直连）
    if (path === '/version' && request.method === 'GET') {
      return new Response(JSON.stringify({ version: 3, feature: 'classcode-direct', codeRe: CODE_RE.source }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
      });
    }

    // Register pairing code — random 6-digit, or a caller-supplied code (classroom code).
    // 教室端打开作图工具时带 ?code=12345678 注册本机教室码，供手机端直连上传。
    if (path === '/pair' && request.method === 'POST') {
      const supplied = url.searchParams.get('code');
      let code;
      if (supplied) {
        code = String(supplied).trim();
        if (!CODE_RE.test(code)) {
          return new Response(JSON.stringify({ error: 'Invalid code: 6-8 digits required' }), {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
          });
        }
      } else {
        code = generateCode();
      }
      await env.IMAGE_KV.put(`pair:${code}`, '', { expirationTtl: 1800 });
      return new Response(JSON.stringify({ code }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Upload image (binary) + set flag
    if (path === '/upload' && request.method === 'POST') {
      let code = url.searchParams.get('code');
      
      if (!code) {
        return new Response(JSON.stringify({ error: 'Missing code parameter' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }
      code = String(code).trim();
      if (!CODE_RE.test(code)) {
        return new Response(JSON.stringify({ error: 'Invalid code: 6-8 digits required' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      let existing = await env.IMAGE_KV.get(`pair:${code}`, { type: 'text' });
      // ★教室码直连双保险：8 位教室码即使没预注册（教室端晚开/码续期失败），
      //   也允许上传时自动注册，手机拍照照常成功，教室端打开后就能收到。
      //   6 位临时码仍严格需先 /pair 注册，保持原有安全边界。
      if (existing === null && /^\d{8}$/.test(code)) {
        await env.IMAGE_KV.put(`pair:${code}`, '', { expirationTtl: 1800 });
        existing = '';
      }
      if (existing === null) {
        return new Response(JSON.stringify({ error: 'Invalid or expired pairing code' }), {
          status: 404,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      const contentType = request.headers.get('Content-Type') || 'image/jpeg';

      // 体积兜底：KV 单值上限 25MiB，这里留足余量，防止异常大会话撑爆 KV
      const declared = parseInt(request.headers.get('Content-Length') || '0', 10);
      if (declared > MAX_UPLOAD_BYTES) {
        return new Response(JSON.stringify({ error: 'Image too large', max: MAX_UPLOAD_BYTES }), {
          status: 413,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      // ★关键★ request body 读出来的 ArrayBuffer 是绑定当前请求 IoContext 的
      // native 对象（错误里的 I/O type: Native 就是指它）。直接交给 KV.put 时，
      // 大体积下 workerd 会在另一个执行上下文里触碰这块内存，于是抛：
      //   Cannot perform I/O on behalf of a different request
      // 所以必须显式复制成纯 JS 内存的 Uint8Array，彻底脱离 native 引用。
      const raw = await request.arrayBuffer();
      const imageBuffer = new Uint8Array(raw.byteLength);
      imageBuffer.set(new Uint8Array(raw));

      if (imageBuffer.byteLength === 0) {
        return new Response(JSON.stringify({ error: 'Empty image body' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }
      if (imageBuffer.byteLength > MAX_UPLOAD_BYTES) {
        return new Response(JSON.stringify({ error: 'Image too large', max: MAX_UPLOAD_BYTES }), {
          status: 413,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      // Store image binary（用复制后的纯 JS ArrayBuffer，不用 native 的那块）
      await env.IMAGE_KV.put(`img:${code}`, imageBuffer.buffer, { 
        expirationTtl: 1800,
        metadata: { contentType }
      });
      
      // Set tiny flag (just a few bytes) - polling reads this, NOT the image
      const flag = JSON.stringify({ 
        ready: true, 
        size: imageBuffer.byteLength, 
        type: contentType,
        ts: Date.now()
      });
      await env.IMAGE_KV.put(`flag:${code}`, flag, { expirationTtl: 1800 });
      
      return new Response(JSON.stringify({ success: true, size: imageBuffer.byteLength }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Check flag only (FAST - reads ~50 bytes, not the image)
    if (path.startsWith('/check/') && request.method === 'GET') {
      const code = path.split('/check/')[1];
      
      if (!code) {
        return new Response(JSON.stringify({ error: 'Missing code' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      // Read only the tiny flag
      const flag = await env.IMAGE_KV.get(`flag:${code}`, { type: 'text' });
      
      if (!flag) {
        return new Response(null, { status: 204, headers: corsHeaders });
      }

      // Return flag info (small JSON, very fast)
      return new Response(flag, {
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
          'Cache-Control': 'no-cache'
        }
      });
    }

    // Download image binary (called once after check detects new image)
    if (path.startsWith('/download/') && request.method === 'GET') {
      const code = path.split('/download/')[1];
      
      if (!code) {
        return new Response(JSON.stringify({ error: 'Missing code' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      const { value, metadata } = await env.IMAGE_KV.getWithMetadata(`img:${code}`, { type: 'arrayBuffer' });
      
      if (!value || value.byteLength === 0) {
        return new Response(null, { status: 204, headers: corsHeaders });
      }

      const contentType = metadata?.contentType || 'image/jpeg';

      return new Response(value, {
        headers: {
          ...corsHeaders,
          'Content-Type': contentType,
          'Content-Length': value.byteLength.toString(),
          'Cache-Control': 'no-cache'
        }
      });
    }

    // Clear image + flag
    if (path.startsWith('/clear/') && request.method === 'DELETE') {
      const code = path.split('/clear/')[1];
      
      if (!code) {
        return new Response(JSON.stringify({ error: 'Missing code' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      // Delete both image and flag
      await Promise.all([
        env.IMAGE_KV.delete(`img:${code}`),
        env.IMAGE_KV.delete(`flag:${code}`)
      ]);
      
      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    return new Response('Not Found', { 
      status: 404, 
      headers: corsHeaders 
    });

  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
}

// Generate 6-digit numeric pairing code
function generateCode() {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += Math.floor(Math.random() * 10);
  }
  return code;
}
