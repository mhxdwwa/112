var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker.js
var __defProp2 = Object.defineProperty;
var __name2 = /* @__PURE__ */ __name((target, value) => __defProp2(target, "name", { value, configurable: true }), "__name");
var wsConnections = /* @__PURE__ */ new Map();
var worker_default = {
  async fetch(request, env) {
    const url = new URL(request.url);
    let path = url.pathname.replace("/api/image-relay", "");
    if (!path || path === "")
      path = "/";
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    };
    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }
    try {
      if (path === "/ws" && request.headers.get("Upgrade") === "websocket") {
        const id = env.IMAGE_ROOM.idFromName("global");
        return env.IMAGE_ROOM.get(id).fetch(request);
      }
      if (path === "/version" && request.method === "GET") {
        return new Response(JSON.stringify({ version: 5, feature: "do-ws-direct", codeRe: "^\\d{6,8}$" }), {
          headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" }
        });
      }
      if (path === "/pair" && request.method === "POST") {
        const supplied = url.searchParams.get("code");
        let code;
        if (supplied && /^\d{6,8}$/.test(String(supplied).trim())) {
          code = String(supplied).trim();
        } else if (supplied) {
          return new Response(JSON.stringify({ error: "Invalid code: 6-8 digits required" }), {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" }
          });
        } else {
          code = generateCode();
        }
        await env.IMAGE_KV.put(`pair:${code}`, "", { expirationTtl: 1800 });
        return new Response(JSON.stringify({ code }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }
      if (path === "/upload" && request.method === "POST") {
        const code = url.searchParams.get("code");
        if (!code) {
          return new Response(JSON.stringify({ error: "Missing code parameter" }), {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" }
          });
        }
        let existing = await env.IMAGE_KV.get(`pair:${code}`, { type: "text" });
        if (existing === null && /^\d{8}$/.test(code)) {
          await env.IMAGE_KV.put(`pair:${code}`, "", { expirationTtl: 1800 });
          existing = "";
        }
        if (existing === null) {
          return new Response(JSON.stringify({ error: "Invalid or expired pairing code" }), {
            status: 404,
            headers: { ...corsHeaders, "Content-Type": "application/json" }
          });
        }
        const contentType = request.headers.get("Content-Type") || "image/jpeg";
        const imageBuffer = await request.arrayBuffer();
        const flag = JSON.stringify({
          ready: true,
          size: imageBuffer.byteLength,
          type: contentType,
          ts: Date.now()
        });
        /* v5 提速：KV 写入（兜底）与 WS 直推并行执行，总耗时取两者较长的，
           而不是串行相加。旧版电脑端 / WS 不可用时仍可从 KV 下载。 */
        const kvWrites = Promise.all([
          env.IMAGE_KV.put(`img:${code}`, imageBuffer, { expirationTtl: 1800, metadata: { contentType } }),
          env.IMAGE_KV.put(`flag:${code}`, flag, { expirationTtl: 1800 })
        ]);
        let pushed = 0;
        try {
          const CHUNK = 256 * 1024;
          const bytes = new Uint8Array(imageBuffer);
          const tid = String(Date.now()) + "_" + Math.random().toString(16).slice(2, 8);
          const total = Math.ceil(bytes.byteLength / CHUNK);
          // 一次性组装所有帧，只发一次 DO 请求（原来是每片一次往返，太慢）
          const frames = [];
          frames.push({ type: "image_start", code, id: tid, size: bytes.byteLength, mime: contentType, chunks: total });
          for (let i = 0; i < total; i++) {
            const slice = bytes.slice(i * CHUNK, Math.min((i + 1) * CHUNK, bytes.byteLength));
            let bin = "";
            const STEP = 0x8000;
            for (let j = 0; j < slice.length; j += STEP) {
              bin += String.fromCharCode.apply(null, slice.subarray(j, Math.min(j + STEP, slice.length)));
            }
            frames.push({ type: "image_chunk", code, id: tid, i: i, data: btoa(bin) });
          }
          frames.push({ type: "image_end", code, id: tid });
          // 旧通知也带上：旧版电脑端（只认 image_ready）走下载兜底
          frames.push({ type: "image_ready", code, size: imageBuffer.byteLength, contentType });
          try {
            const doId = env.IMAGE_ROOM.idFromName("global");
            const stub = env.IMAGE_ROOM.get(doId);
            const r = await stub.fetch("https://room/push", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ code, frames })
            });
            const d = await r.json().catch(() => ({}));
            pushed = d.sent || 0;
          } catch (e) {}
        } catch (err) {
        }
        try { await kvWrites; } catch (e) {}
        return new Response(JSON.stringify({ success: true, size: imageBuffer.byteLength, pushed }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }
      if (path.startsWith("/check/") && request.method === "GET") {
        const code = path.split("/check/")[1];
        if (!code) {
          return new Response(JSON.stringify({ error: "Missing code" }), {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" }
          });
        }
        const flag = await env.IMAGE_KV.get(`flag:${code}`, { type: "text" });
        if (!flag) {
          return new Response(null, { status: 204, headers: corsHeaders });
        }
        return new Response(flag, {
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
            "Cache-Control": "no-cache"
          }
        });
      }
      if (path.startsWith("/download/") && request.method === "GET") {
        const code = path.split("/download/")[1];
        if (!code) {
          return new Response(JSON.stringify({ error: "Missing code" }), {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" }
          });
        }
        const { value, metadata } = await env.IMAGE_KV.getWithMetadata(`img:${code}`, { type: "arrayBuffer" });
        if (!value || value.byteLength === 0) {
          return new Response(null, { status: 204, headers: corsHeaders });
        }
        const contentType = metadata?.contentType || "image/jpeg";
        return new Response(value, {
          headers: {
            ...corsHeaders,
            "Content-Type": contentType,
            "Content-Length": value.byteLength.toString(),
            "Cache-Control": "no-cache"
          }
        });
      }
      if (path.startsWith("/clear/") && request.method === "DELETE") {
        const code = path.split("/clear/")[1];
        if (!code) {
          return new Response(JSON.stringify({ error: "Missing code" }), {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" }
          });
        }
        await Promise.all([
          env.IMAGE_KV.delete(`img:${code}`),
          env.IMAGE_KV.delete(`flag:${code}`)
        ]);
        return new Response(JSON.stringify({ success: true }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }
      if (path === "/vod-proxy" && request.method === "GET") {
        const targetUrl = url.searchParams.get("url");
        if (!targetUrl) {
          return new Response(JSON.stringify({ error: "Missing url parameter" }), {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" }
          });
        }
        const allowedDomains = [
          "api.juliang.live",
          "api.zuidapi.com",
          "caiji.xgzyapi.com",
          "mujiziyuan00.com",
          "ffzy5.tv",
          "cj.lziapi.com",
          "cj.ffzyapi.com",
          "www.hongniuzy2.com",
          "bfzyapi.com",
          "okzyapi.com",
          "subocaiji.com",
          "hhzyapi.com",
          "jszyapi.com",
          "jyzyapi.com",
          "duanjutiantang.com"
        ];
        let targetHost;
        try {
          targetHost = new URL(targetUrl).host;
        } catch (e) {
          return new Response(JSON.stringify({ error: "Invalid URL" }), {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" }
          });
        }
        const isAllowed = allowedDomains.some((domain) => targetHost === domain || targetHost.endsWith("." + domain));
        if (!isAllowed) {
          return new Response(JSON.stringify({ error: "Domain not allowed" }), {
            status: 403,
            headers: { ...corsHeaders, "Content-Type": "application/json" }
          });
        }
        try {
          const response = await fetch(targetUrl, {
            headers: {
              "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
              "Accept": "application/json"
            }
          });
          const data = await response.text();
          return new Response(data, {
            headers: {
              ...corsHeaders,
              "Content-Type": "application/json; charset=utf-8",
              "Cache-Control": "public, max-age=300"
            }
          });
        } catch (err) {
          return new Response(JSON.stringify({ error: "Fetch failed: " + err.message }), {
            status: 502,
            headers: { ...corsHeaders, "Content-Type": "application/json" }
          });
        }
      }
      if (path === "/img" && request.method === "GET") {
        const imgUrl = url.searchParams.get("url") || url.searchParams.get("u");
        if (!imgUrl) {
          return new Response("missing url", { status: 400, headers: corsHeaders });
        }
        let iu;
        try {
          iu = new URL(imgUrl);
        } catch (e) {
          return new Response("bad url", { status: 400, headers: corsHeaders });
        }
        if (iu.protocol !== "http:" && iu.protocol !== "https:") {
          return new Response("protocol not allowed", { status: 400, headers: corsHeaders });
        }
        const rw = Math.min(Math.max(parseInt(url.searchParams.get("w") || "280", 10) || 280, 40), 1600);
        const rh = Math.min(Math.max(parseInt(url.searchParams.get("h") || "0", 10) || 0, 0), 2400);
        const variant = "/img/" + rw + "x" + rh;
        const cache = caches.default;
        const ckey = new Request(
          url.origin + "/api/image-relay" + variant + "?url=" + encodeURIComponent(imgUrl),
          { method: "GET" }
        );
        const hit = await cache.match(ckey);
        if (hit)
          return hit;
        const isDouban = /(^|\.)doubanio\.com$|(^|\.)douban\.com$/.test(iu.hostname);
        const headers = {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
          "Accept": "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
          "Accept-Language": "zh-CN,zh;q=0.9"
        };
        headers.Referer = isDouban ? "https://movie.douban.com/" : iu.origin + "/";
        async function pull(hs) {
          const r = await fetch(iu.href, { headers: hs, redirect: "follow" });
          return r;
        }
        __name(pull, "pull");
        __name2(pull, "pull");
        try {
          let up = await pull(headers);
          if (!up.ok && (up.status === 403 || up.status === 418 || up.status === 404)) {
            const bare = { ...headers };
            delete bare.Referer;
            up = await pull(bare);
          }
          if (!up.ok) {
            return new Response("upstream " + up.status, { status: 502, headers: corsHeaders });
          }
          const ct = up.headers.get("content-type") || "image/jpeg";
          if (!/^image\//i.test(ct)) {
            return new Response("not an image", { status: 502, headers: corsHeaders });
          }
          const buf = await up.arrayBuffer();
          if (buf.byteLength > 4 * 1024 * 1024) {
            return new Response("too large", { status: 502, headers: corsHeaders });
          }
          const res = new Response(buf, {
            headers: {
              ...corsHeaders,
              "Content-Type": ct,
              "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800"
            }
          });
          await cache.put(ckey, res.clone());
          return res;
        } catch (err) {
          return new Response("fetch failed: " + err.message, { status: 502, headers: corsHeaders });
        }
      }
      if (path === "/resolve" && request.method === "GET") {
        const pageUrl = url.searchParams.get("url") || url.searchParams.get("u");
        if (!pageUrl)
          return new Response("missing url", { status: 400, headers: corsHeaders });
        let pu;
        try {
          pu = new URL(pageUrl);
        } catch (e) {
          return new Response("bad url", { status: 400, headers: corsHeaders });
        }
        if (pu.protocol !== "http:" && pu.protocol !== "https:") {
          return new Response("protocol not allowed", { status: 400, headers: corsHeaders });
        }
        const cache = caches.default;
        const ckey = new Request(url.origin + "/api/image-relay/resolve?url=" + encodeURIComponent(pageUrl), { method: "GET" });
        const hit = await cache.match(ckey);
        if (hit)
          return hit;
        try {
          const up = await fetch(pu.href, {
            headers: {
              "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
              "Accept": "text/html,application/xhtml+xml,*/*;q=0.8",
              "Accept-Language": "zh-CN,zh;q=0.9",
              "Referer": pu.origin + "/"
            },
            redirect: "follow"
          });
          if (!up.ok) {
            return new Response(JSON.stringify({ ok: false, err: "page " + up.status }), {
              status: 200,
              headers: { ...corsHeaders, "Content-Type": "application/json" }
            });
          }
          const html = await up.text();
          const isM3u8Direct = /^#EXTM3U/.test(html.trim().slice(0, 40));
          let m3u8 = "";
          if (isM3u8Direct) {
            m3u8 = pu.href;
          } else {
            const pats = [
              /var\s+main\s*=\s*["']([^"']*?\.m3u8[^"']*)["']/i,
              /\bmain\s*[:=]\s*["']([^"']*?\.m3u8[^"']*)["']/i,
              /\burl\s*[:=]\s*["']([^"']*?\.m3u8[^"']*)["']/i,
              /["'](\/[^"']{2,200}\.m3u8[^"']*)["']/i,
              /["'](https?:\/\/[^"']*?\.m3u8[^"']*)["']/i
            ];
            for (const p of pats) {
              const m = p.exec(html);
              if (m && m[1]) {
                m3u8 = m[1];
                break;
              }
            }
          }
          if (!m3u8) {
            const body2 = JSON.stringify({ ok: false, err: "no m3u8", size: html.length });
            return new Response(body2, { headers: { ...corsHeaders, "Content-Type": "application/json" } });
          }
          if (m3u8.indexOf("//") === 0)
            m3u8 = pu.protocol + m3u8;
          else if (m3u8.charAt(0) === "/")
            m3u8 = pu.origin + m3u8;
          else if (!/^https?:/i.test(m3u8)) {
            const base = pu.href.replace(/[?#].*$/, "").replace(/\/[^/]*$/, "/");
            m3u8 = base + m3u8;
          }
          const body = JSON.stringify({ ok: true, m3u8, from: pu.origin, ts: Date.now() });
          const res = new Response(body, {
            headers: {
              ...corsHeaders,
              "Content-Type": "application/json",
              "Cache-Control": "public, max-age=3600"
            }
          });
          await cache.put(ckey, res.clone());
          return res;
        } catch (err) {
          return new Response(JSON.stringify({ ok: false, err: String(err && err.message || err) }), {
            status: 200,
            headers: { ...corsHeaders, "Content-Type": "application/json" }
          });
        }
      }
      if (path === "/m3u8-proxy" && request.method === "GET") {
        const targetUrl = url.searchParams.get("url");
        const origin = url.searchParams.get("origin") || "";
        if (!targetUrl) {
          return new Response(JSON.stringify({ error: "Missing url parameter" }), {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" }
          });
        }
        try {
          const m3u8Response = await fetch(targetUrl, {
            headers: {
              "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
              "Referer": origin || new URL(targetUrl).origin
            }
          });
          let m3u8Content = await m3u8Response.text();
          if (m3u8Content.includes("#EXT-X-STREAM-INF")) {
            const baseUrl = new URL(targetUrl);
            m3u8Content = m3u8Content.replace(/^(https?:\/\/[^\r\n]+|[^#\r\n][^\r\n]*\.m3u8[^\r\n]*)/gm, (match) => {
              let absoluteUrl;
              if (match.startsWith("http")) {
                absoluteUrl = match;
              } else {
                absoluteUrl = new URL(match, baseUrl).href;
              }
              return `/api/image-relay/m3u8-proxy?url=${encodeURIComponent(absoluteUrl)}&origin=${encodeURIComponent(origin || baseUrl.origin)}`;
            });
            return new Response(m3u8Content, {
              headers: {
                ...corsHeaders,
                "Content-Type": "application/vnd.apple.mpegurl",
                "Cache-Control": "public, max-age=3600"
              }
            });
          }
          m3u8Content = filterM3u8Ads(m3u8Content, targetUrl, origin);
          return new Response(m3u8Content, {
            headers: {
              ...corsHeaders,
              "Content-Type": "application/vnd.apple.mpegurl",
              "Cache-Control": "public, max-age=60"
            }
          });
        } catch (err) {
          return new Response(JSON.stringify({ error: "Fetch failed: " + err.message }), {
            status: 502,
            headers: { ...corsHeaders, "Content-Type": "application/json" }
          });
        }
      }
      if (path === "/ts-proxy" && request.method === "GET") {
        const targetUrl = url.searchParams.get("url");
        const origin = url.searchParams.get("origin") || "";
        if (!targetUrl) {
          return new Response(JSON.stringify({ error: "Missing url parameter" }), {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" }
          });
        }
        try {
          const tsResponse = await fetch(targetUrl, {
            headers: {
              "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
              "Referer": origin || new URL(targetUrl).origin,
              "Range": request.headers.get("Range") || ""
            }
          });
          return new Response(tsResponse.body, {
            headers: {
              ...corsHeaders,
              "Content-Type": "video/mp2t",
              "Cache-Control": "public, max-age=86400",
              "Accept-Ranges": "bytes"
            }
          });
        } catch (err) {
          return new Response(JSON.stringify({ error: "Fetch failed: " + err.message }), {
            status: 502,
            headers: { ...corsHeaders, "Content-Type": "application/json" }
          });
        }
      }
      return new Response("Not Found", { status: 404, headers: corsHeaders });
    } catch (err) {
      return new Response(JSON.stringify({ error: err.message }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }
  }
};
function handleWebSocket(request) {
  const pair = new WebSocketPair();
  const [client, server] = [pair[0], pair[1]];
  server.accept();
  let pairCode = null;
  server.addEventListener("message", async (event) => {
    try {
      const msg = JSON.parse(event.data);
      if (msg.type === "register" && msg.code) {
        pairCode = msg.code;
        wsConnections.set(pairCode, { ws: server });
        server.send(JSON.stringify({ type: "registered", code: pairCode }));
      }
    } catch (err) {
    }
  });
  server.addEventListener("close", () => {
    if (pairCode)
      wsConnections.delete(pairCode);
  });
  server.addEventListener("error", () => {
    if (pairCode)
      wsConnections.delete(pairCode);
  });
  return new Response(null, {
    status: 101,
    webSocket: client
  });
}
__name(handleWebSocket, "handleWebSocket");
__name2(handleWebSocket, "handleWebSocket");
function generateCode() {
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += Math.floor(Math.random() * 10);
  }
  return code;
}
__name(generateCode, "generateCode");
__name2(generateCode, "generateCode");
function filterM3u8Ads(m3u8Content, baseUrl, origin) {
  const lines = m3u8Content.split("\n");
  const output = [];
  const base = new URL(baseUrl);
  const AD_DURATIONS = [5, 10, 15, 20, 30];
  let inAdBlock = false;
  let skipUntilNextSegment = false;
  let lastDuration = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (line === "#EXT-X-DISCONTINUITY") {
      let nextDuration = 0;
      let nextUrl = "";
      for (let j = i + 1; j < lines.length && j < i + 5; j++) {
        if (lines[j].startsWith("#EXTINF:")) {
          nextDuration = parseFloat(lines[j].split(":")[1]);
        } else if (!lines[j].startsWith("#") && lines[j].length > 0) {
          nextUrl = lines[j];
          break;
        }
      }
      if (AD_DURATIONS.includes(Math.round(nextDuration)) || nextDuration < 3) {
        inAdBlock = true;
        continue;
      }
    }
    if (inAdBlock && line === "#EXT-X-DISCONTINUITY") {
      inAdBlock = false;
      continue;
    }
    if (inAdBlock) {
      continue;
    }
    if (line.startsWith("#EXTINF:")) {
      const duration = parseFloat(line.split(":")[1]);
      lastDuration = duration;
      if (duration < 3 || AD_DURATIONS.includes(Math.round(duration))) {
        skipUntilNextSegment = true;
        continue;
      }
    }
    if (skipUntilNextSegment) {
      if (!line.startsWith("#") && line.length > 0) {
        skipUntilNextSegment = false;
        continue;
      }
    }
    if (!line.startsWith("#") && line.length > 0 && (line.includes(".ts") || line.includes(".m3u8"))) {
      let absoluteUrl;
      if (line.startsWith("http")) {
        absoluteUrl = line;
      } else {
        absoluteUrl = new URL(line, base).href;
      }
      const proxyUrl = `/api/image-relay/ts-proxy?url=${encodeURIComponent(absoluteUrl)}&origin=${encodeURIComponent(origin || base.origin)}`;
      output.push(proxyUrl);
      continue;
    }
    if (line.startsWith("#EXT-X-MAP:")) {
      const uriMatch = line.match(/URI="([^"]+)"/);
      if (uriMatch) {
        const uri = uriMatch[1];
        let absoluteUrl;
        if (uri.startsWith("http")) {
          absoluteUrl = uri;
        } else {
          absoluteUrl = new URL(uri, base).href;
        }
        const proxyUrl = `/api/image-relay/ts-proxy?url=${encodeURIComponent(absoluteUrl)}&origin=${encodeURIComponent(origin || base.origin)}`;
        output.push(line.replace(uri, proxyUrl));
        continue;
      }
    }
    output.push(line);
  }
  return output.join("\n");
}
__name(filterM3u8Ads, "filterM3u8Ads");
__name2(filterM3u8Ads, "filterM3u8Ads");
/* ============ v5 Durable Object：全局房间，按教室码匹配 WS 连接 ============
   用 Hibernation API；每个连接用 serializeAttachment 记住它注册的 code。
   upload 经 /push 进来时带 code，只推给 code 匹配的连接。 */
export class ImageRoom {
  constructor(state) {
    this.state = state;
    try { state.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong")); } catch (e) {}
  }
  async fetch(request) {
    const url = new URL(request.url);
    if ((request.headers.get("Upgrade") || "").toLowerCase() === "websocket") {
      const pair = new WebSocketPair();
      const client = pair[0], server = pair[1];
      this.state.acceptWebSocket(server);
      return new Response(null, { status: 101, webSocket: client });
    }
    if (request.method === "POST" && url.pathname.endsWith("/push")) {
      try {
        const body = await request.json();
        const code = String(body.code || "");
        const frames = Array.isArray(body.frames) ? body.frames : (body.payload ? [body.payload] : []);
        let sent = 0;
        for (const ws of this.state.getWebSockets()) {
          try {
            let a = {};
            try { a = ws.deserializeAttachment() || {}; } catch (e) {}
            if (a.code && a.code !== code) continue;   // 只推给该教室码的连接
            for (const frame of frames) ws.send(JSON.stringify(frame));
            sent++;
          } catch (e) {}
        }
        return new Response(JSON.stringify({ ok: true, sent }), {
          headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" }
        });
      } catch (e) {
        return new Response(JSON.stringify({ ok: false }), { status: 400 });
      }
    }
    return new Response("image-room alive", { status: 200 });
  }
  async webSocketMessage(ws, message) {
    if (message === "ping") return;
    try {
      const msg = JSON.parse(message);
      if (msg.type === "register" && msg.code) {
        try { ws.serializeAttachment({ code: msg.code }); } catch (e) {}
        try { ws.send(JSON.stringify({ type: "registered", code: msg.code })); } catch (e) {}
      }
    } catch (e) {}
  }
  webSocketClose(ws) { try { ws.close(); } catch (e) {} }
  webSocketError(ws) { try { ws.close(); } catch (e) {} }
}

export {
  worker_default as default
};
//# sourceMappingURL=worker.js.map
