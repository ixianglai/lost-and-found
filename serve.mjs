/**
 * 生产静态服务：把 next build 生成的 out/ 目录挂在 $PORT 上（0.0.0.0）。
 * 用于 WorkBuddy 应用发布 / 任意需要单端口 HTTP 服务的托管环境。
 */
import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "out");
const PORT = Number(process.env.PORT || 3000);
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".woff2": "font/woff2",
  ".map": "application/json",
};

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", "http://localhost");
    let rel = decodeURIComponent(url.pathname);
    if (rel.endsWith("/")) rel += "index.html";
    let file = path.join(ROOT, rel);
    if (!file.startsWith(ROOT)) {
      res.writeHead(403);
      res.end("forbidden");
      return;
    }
    let info = await stat(file).catch(() => null);
    if (info && info.isDirectory()) {
      file = path.join(file, "index.html");
      info = await stat(file).catch(() => null);
    }
    if (!info) {
      /* 无扩展名的路径尝试补 .html / 目录 index.html（静态导出常见形态） */
      const candidates = [`${file}.html`, path.join(file, "index.html")];
      /* Next.js 静态导出的 RSC 预取文件：/game/__next.game.__PAGE__.txt 实际在 out/game/__next.game/__PAGE__.txt */
      const base = path.basename(file);
      if (base.startsWith("__next.") && base.endsWith(".txt")) {
        const parts = base.split(".");
        if (parts.length >= 4) {
          candidates.push(path.join(path.dirname(file), `${parts[0]}.${parts[1]}`, parts.slice(2).join(".")));
        }
      }
      for (const c of candidates) {
        const s = await stat(c).catch(() => null);
        if (s && s.isFile()) {
          file = c;
          info = s;
          break;
        }
      }
    }
    if (!info) {
      const notFound = path.join(ROOT, "404.html");
      const body = await readFile(notFound).catch(() => Buffer.from("not found"));
      res.writeHead(404, { "content-type": "text/html; charset=utf-8" });
      res.end(body);
      return;
    }
    const buf = await readFile(file);
    const ext = path.extname(file).toLowerCase();
    const immutable = file.includes(`${path.sep}_next${path.sep}static${path.sep}`);
    res.writeHead(200, {
      "content-type": MIME[ext] || "application/octet-stream",
      "cache-control": immutable ? "public, max-age=31536000, immutable" : "no-cache",
    });
    res.end(buf);
  } catch {
    res.writeHead(500);
    res.end("server error");
  }
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`lost-and-found serving ${ROOT} on http://0.0.0.0:${PORT}`);
});
