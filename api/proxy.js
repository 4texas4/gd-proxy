// Vercel Node serverless function: Geometry Dash API proxy.
// Node runtime (NOT edge) so egress isn't Cloudflare -> gets past GD's firewall.
// Path-based: /getGJLevels21.php -> boomlings.com/database/getGJLevels21.php
export const config = { api: { bodyParser: false } };

const GD_BASE = "https://www.boomlings.com/database/";

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "*");
  if (req.method === "OPTIONS") { res.status(204).end(); return; }

  const u = new URL(req.url, "http://localhost");
  let target = u.searchParams.get("url");
  if (!target) {
    const path = u.pathname.replace(/^\/+/, "");
    if (!path) { res.status(400).send("GD proxy up. POST /<endpoint>.php"); return; }
    target = GD_BASE + path + (u.search || "");
  }
  if (!/^https?:\/\//i.test(target)) { res.status(400).send("bad target"); return; }

  let body;
  if (req.method !== "GET" && req.method !== "HEAD") {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    body = Buffer.concat(chunks);
  }

  let r;
  try {
    r = await fetch(target, {
      method: req.method,
      headers: {
        "Content-Type": req.headers["content-type"] || "application/x-www-form-urlencoded",
        "User-Agent": " ",   // single space: GD requires a non-browser UA
        "Accept": "*/*",
      },
      body,
    });
  } catch (e) {
    res.status(502).send("proxy error: " + e); return;
  }

  const buf = Buffer.from(await r.arrayBuffer());
  res.status(r.status);
  const ct = r.headers.get("content-type");
  if (ct) res.setHeader("Content-Type", ct);
  res.send(buf);
}
