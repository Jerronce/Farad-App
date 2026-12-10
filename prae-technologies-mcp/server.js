import http from "node:http";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mcpHandler from "./api/mcp.js";
import sseHandler from "./api/sse.js";
import healthHandler from "./api/health.js";
import statusHandler from "./api/status.js";
import toolsHandler from "./api/tools.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
loadDotEnv(path.join(__dirname, ".env"));

const PORT = Number(process.env.PORT || 8787);

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);
    // Never mount JerryAI routes
    if (/jerryai/i.test(url.pathname)) {
      res.writeHead(404, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Not found. JerryAI is private and not exposed here." }));
      return;
    }

    if (url.pathname === "/mcp") return mcpHandler(req, res);
    if (url.pathname === "/sse") return sseHandler(req, res);
    if (url.pathname === "/api/health" || url.pathname === "/health") return healthHandler(req, res);
    if (url.pathname === "/api/status" || url.pathname === "/status") return statusHandler(req, res);
    if (url.pathname === "/api/tools" || url.pathname === "/tools") return toolsHandler(req, res);

    if (url.pathname === "/" || url.pathname === "/docs" || url.pathname === "/index.html") {
      const html = readFileSync(path.join(__dirname, "public", "index.html"), "utf8");
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(html);
      return;
    }

    res.writeHead(404, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "Not found" }));
  } catch (error) {
    console.error(error);
    res.writeHead(500, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "Server error" }));
  }
});

server.listen(PORT, () => {
  console.log(`Prae Technologies MCP listening on http://localhost:${PORT}`);
  console.log(`MCP endpoint: http://localhost:${PORT}/mcp`);
  console.log(`SSE endpoint: http://localhost:${PORT}/sse`);
  console.log("JerryAI is NOT exposed on this server.");
});

function loadDotEnv(filePath) {
  try {
    const raw = readFileSync(filePath, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const match = line.match(/^\s*([\w.-]+)\s*=\s*(.*)\s*$/);
      if (!match) continue;
      const key = match[1];
      const value = match[2].replace(/^["']|["']$/g, "");
      if (!(key in process.env)) process.env[key] = value;
    }
  } catch {
    // optional
  }
}
