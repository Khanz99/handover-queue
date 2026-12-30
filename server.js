import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {extract} from "./organiser.js";

const root = fileURLToPath(new URL("./public/", import.meta.url));
const config = {
  provider: process.env.MODEL_PROVIDER || "ollama",
  url: process.env.MODEL_URL || "http://127.0.0.1:11434",
  model: process.env.MODEL_NAME || "qwen2.5:1.5b"
};
const files = {"/":"index.html","/app.js":"app.js","/style.css":"style.css"};
const mime = {".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8"};
export function createServer(cfg = config, run = extract) {
  return http.createServer(async (req,res) => {
    const send = (status,data,type="application/json; charset=utf-8") => {
      res.writeHead(status,{"Content-Type":type, "Cache-Control":"no-store", "X-Content-Type-Options":"nosniff",
        "Content-Security-Policy":"default-src 'self'; style-src 'self'; script-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"});
      res.end(type.startsWith("application/json") ? JSON.stringify(data) : data);
    };
    const pathname = new URL(req.url,"http://localhost").pathname;
    if (req.method === "GET" && files[pathname]) {
      return send(200,await fs.readFile(path.join(root, files[pathname])),mime[path.extname(files[pathname])]);
    }
    if (req.method === "GET" && pathname === "/api/info") return send(200,{model:cfg.model,provider:cfg.provider});
    if (req.method === "POST" && pathname === "/api/extract") {
      // No CORS and reject cross-origin form traffic to a loopback server.
      if (!req.headers["content-type"]?.startsWith("application/json") || req.headers["sec-fetch-site"] === "cross-site") return send(415,{error:"Send JSON from this app."});
      try {
        const chunks=[]; let bytes=0;
        for await (const chunk of req) {
          bytes += chunk.length;
          if (bytes > 90000) { send(413,{error:"Notes are too long."}); return; }
          chunks.push(chunk);
        }
        let body;
        try { body=JSON.parse(Buffer.concat(chunks).toString("utf8")); } catch { return send(400,{error:"Invalid JSON."}); }
        if (typeof body.note !== "string" || !body.note.trim() || body.note.length>12000)
          return send(400,{error:"Paste 1–12,000 characters."});
        return send(200,await run(body.note,cfg));
      } catch (err) { return send(502,{error:err.message || "Extraction failed."}); }
    }
    send(404,{error:"Not found."});
  });
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port=Number(process.env.PORT||3000);
  createServer().listen(port,"127.0.0.1",()=>console.log("Handover Queue at http://127.0.0.1:"+port+" · "+config.model));
}
