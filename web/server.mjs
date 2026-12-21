#!/usr/bin/env node
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.dirname(__dirname);
const PORT = Number(process.env.PORT || 4173);
const HOST = process.env.HOST || "127.0.0.1";

// Load .env.local from the project root (outside web/, never statically served).
function loadEnvFile(file) {
  try {
    const raw = fs.readFileSync(file, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) continue;
      const idx = trimmed.indexOf("=");
      const key = trimmed.slice(0, idx).trim();
      let val = trimmed.slice(idx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (key && process.env[key] === undefined) process.env[key] = val;
    }
  } catch {}
}
loadEnvFile(path.join(PROJECT_ROOT, ".env.local"));

const AITUNNEL_BASE = (process.env.AITUNNEL_BASE_URL || "https://api.aitunnel.ru/v1").replace(/\/+$/, "");
const AITUNNEL_KEY = (process.env.AITUNNEL_API_KEY || "").trim();
const AITUNNEL_MODEL = (process.env.AITUNNEL_MODEL || "deepseek-v4.1-flash-1214").trim();

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".avif": "image/avif",
  ".woff2": "font/woff2",
  ".ico": "image/x-icon",
};

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(body);
}

function readBody(req, limit = 2 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(new Error("Request body too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

// Local AITUNNEL proxy: keeps the API key out of the browser and browser storage,
// and avoids CORS issues. The game calls /api/llm/v1/chat/completions.
async function handleLlmProxy(req, res) {
  if (!AITUNNEL_KEY) {
    sendJson(res, 503, {
      error: { message: "AITUNNEL_API_KEY is not configured in .env.local — falling back to local AI." },
    });
    return;
  }
  let payload;
  try {
    payload = JSON.parse((await readBody(req)) || "{}");
  } catch (err) {
    sendJson(res, 400, { error: { message: `Invalid JSON request: ${err.message}` } });
    return;
  }
  if (!payload.model) payload.model = AITUNNEL_MODEL;
  if (!Array.isArray(payload.messages)) {
    sendJson(res, 400, { error: { message: "messages[] is required" } });
    return;
  }

  let upstream;
  try {
    upstream = await fetch(`${AITUNNEL_BASE}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${AITUNNEL_KEY}`,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(90_000),
    });
  } catch (err) {
    sendJson(res, 502, { error: { message: `AITUNNEL request failed: ${err.message}` } });
    return;
  }

  const text = await upstream.text();
  const contentType = upstream.headers.get("content-type") || "application/json; charset=utf-8";
  res.writeHead(upstream.status, { "Content-Type": contentType, "Cache-Control": "no-store" });
  res.end(text);
}

const server = http.createServer(async (req, res) => {
  const rawUrl = (req.url || "/").split("?")[0];

  if (rawUrl === "/api/llm/v1/health" && req.method === "GET") {
    sendJson(res, 200, {
      ok: Boolean(AITUNNEL_KEY),
      provider: "aitunnel",
      base: AITUNNEL_BASE,
      defaultModel: AITUNNEL_MODEL,
    });
    return;
  }
  if (rawUrl === "/api/llm/v1/chat/completions" && req.method === "POST") {
    await handleLlmProxy(req, res);
    return;
  }

  let relPath = rawUrl === "/" ? "/index.html" : rawUrl;
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(relPath);
  } catch {
    decodedPath = relPath;
  }
  relPath = path.normalize(decodedPath).replace(/^(\.\.[/\\])+/, "");
  const fullPath = path.join(__dirname, relPath);

  if (!fullPath.startsWith(__dirname) || !fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
    return;
  }

  const ext = path.extname(fullPath).toLowerCase();
  res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
  fs.createReadStream(fullPath).pipe(res);
});

server.listen(PORT, HOST, () => {
  console.log(`Kestrel Bay PhD VN running at http://${HOST}:${PORT}`);
  console.log(`AITUNNEL proxy: ${AITUNNEL_KEY ? "configured" : "MISSING .env.local key"} (model: ${AITUNNEL_MODEL})`);
});
