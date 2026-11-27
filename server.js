const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = process.env.PORT || 8080;
const ROOT = __dirname;
const DATA_FILE = path.join(ROOT, "data.json");
const ADMIN_KEY = process.env.ADMIN_KEY || "6742";

const SITES = [
  "https://www.lemonde.fr",
  "https://www.tf1.fr",
  "https://www.euronews.com",
  "https://www.dw.com",
  "https://www.france24.com",
  "https://www.tagesschau.de",
  "https://www.corriere.it",
  "https://www.repubblica.it",
  "https://elpais.com",
  "https://www.rtbf.be",
  "https://www.nu.nl",
  "https://www.svt.se",
  "https://www.vg.no",
  "https://www.dn.pt",
  "https://www.sapo.pt",
  "https://www.rtp.pt",
  "https://www.euractiv.com",
  "https://www.politico.eu",
  "https://www.bbc.co.uk",
  "https://www.20minutos.es",
];

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

function load() {
  try { return JSON.parse(fs.readFileSync(DATA_FILE, "utf8")); }
  catch { return { records: [], bans: [] }; }
}
function save(d) { fs.writeFileSync(DATA_FILE, JSON.stringify(d, null, 2)); }

function clientIp(req) {
  const fwd = req.headers["x-forwarded-for"];
  if (fwd) return fwd.split(",")[0].trim();
  return req.socket.remoteAddress || "desconhecido";
}

function isBanned(d, ip, name) {
  return d.bans.includes(ip) || (name && d.bans.includes("name:" + name.toLowerCase()));
}

function json(res, code, obj) {
  res.writeHead(code, { "Content-Type": "application/json" });
  res.end(JSON.stringify(obj));
}

function readBody(req) {
  return new Promise((resolve) => {
    let b = "";
    req.on("data", (c) => (b += c));
    req.on("end", () => { try { resolve(JSON.parse(b || "{}")); } catch { resolve({}); } });
  });
}

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://localhost");
  const ip = clientIp(req);
  const ua = (req.headers["user-agent"] || "").slice(0, 160);

  /* ---------- APIs ---------- */

  // visita automática ao abrir a página
  if (u.pathname === "/api/visit" && req.method === "POST") {
    const d = load();
    d.records.push({ ip, name: "", ua, at: Date.now() });
    if (d.records.length > 5000) d.records = d.records.slice(-5000);
    save(d);
    return json(res, 200, { ok: true });
  }

  // nome -> site europeu aleatório (e registra nome+ip+mod)
  if (u.pathname === "/api/jump" && req.method === "POST") {
    const { name = "", mod = "" } = await readBody(req);
    const clean = String(name).trim().replace(/\s+/g, " ").slice(0, 24);
    if (!clean) return json(res, 400, { ok: false, error: "nome vazio" });

    const d = load();
    if (isBanned(d, ip, clean)) return json(res, 200, { ok: false, banned: true });

    d.records.push({ ip, name: clean, mod: String(mod).slice(0, 60), ua, at: Date.now() });
    if (d.records.length > 5000) d.records = d.records.slice(-5000);
    save(d);

    const url = SITES[Math.floor(Math.random() * SITES.length)];
    return json(res, 200, { ok: true, url });
  }

  // admin: lista registros e bans
  if (u.pathname === "/api/admin") {
    if (u.searchParams.get("key") !== ADMIN_KEY) return json(res, 403, { ok: false });
    const d = load();
    return json(res, 200, {
      ok: true,
      records: d.records.slice(-300).reverse(),
      bans: d.bans,
    });
  }

  // admin: banir/permitir por ip+nome
  if (u.pathname === "/api/admin/toggle" && req.method === "POST") {
    if (u.searchParams.get("key") !== ADMIN_KEY) return json(res, 403, { ok: false });
    const { ip: targetIp = "", name = "", banned = false } = await readBody(req);
    const d = load();
    const keys = [String(targetIp), "name:" + String(name).toLowerCase()].filter(Boolean);
    for (const k of keys) {
      const i = d.bans.indexOf(k);
      if (banned && i === -1) d.bans.push(k);
      if (!banned && i !== -1) d.bans.splice(i, 1);
    }
    save(d);
    return json(res, 200, { ok: true });
  }

  /* ---------- estáticos ---------- */

  let p = u.pathname === "/" ? "/index.html" : decodeURIComponent(u.pathname);
  const file = path.normalize(path.join(ROOT, p));
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }

  // IP banido -> tela de bloqueio no servidor
  if (p === "/index.html" || p === "/") {
    const d = load();
    if (d.bans.includes(ip)) p = "/blocked.html";
  }

  const target = path.join(ROOT, p);
  fs.readFile(target, (err, data) => {
    if (err) { res.writeHead(404); return res.end("404"); }
    res.writeHead(200, { "Content-Type": MIME[path.extname(target)] || "application/octet-stream" });
    res.end(data);
  });
});

server.listen(PORT, "0.0.0.0", () => console.log(`gam.hube -> http://0.0.0.0:${PORT}`));
