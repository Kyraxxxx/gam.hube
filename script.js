/* =========================================================
   gam.hube — 100% estático (GitHub Pages)
   - abre a página -> pega IP público e grava no jsonstorage
   - nick -> grava nome+ip -> site europeu aleatório
   - 6742 -> painel admin (leitura/escrita no mesmo bin)
   ========================================================= */

const $ = (s) => document.querySelector(s);

const BIN = "https://jsonstorage.com/Ai_YoVBT4VcXk3";
const BIN_KEY = "PyE_o7R0p3zaLa5L0e90uHQgsRcJ2U1d";
const ADMIN_KEY = "6742";
const MAX_RECORDS = 400;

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

/* ---------- storage remoto ---------- */

async function getBin() {
  try {
    const r = await fetch(BIN);
    if (!r.ok) return { records: [], bans: [] };
    const d = await r.json();
    d.records = d.records || [];
    d.bans = d.bans || [];
    return d;
  } catch {
    return { records: [], bans: [] };
  }
}

async function putBin(data) {
  try {
    await fetch(BIN, {
      method: "PUT",
      headers: { "Content-Type": "application/json", "X-Bin-Key": BIN_KEY },
      body: JSON.stringify(data),
    });
  } catch {}
}

/* ---------- ip real do visitante ---------- */

let myIp = null;
async function getMyIp() {
  if (myIp) return myIp;
  try {
    const r = await fetch("https://api.ipify.org?format=json");
    const d = await r.json();
    myIp = d.ip || "desconhecido";
  } catch {
    myIp = "desconhecido";
  }
  return myIp;
}

function isBanned(data, ip, name) {
  return (
    data.bans.includes(ip) ||
    (name && data.bans.includes("name:" + name.toLowerCase()))
  );
}

function showBlocked() {
  $("#screen-login").classList.add("hidden");
  $("#screen-blocked").classList.remove("hidden");
}

/* ---------- visita automática ---------- */

async function recordVisit() {
  const ip = await getMyIp();
  const data = await getBin();

  // já banido? bloqueia a tela na hora
  if (data.bans.includes(ip)) { showBlocked(); return data; }

  data.records.push({ ip, name: "", ua: navigator.userAgent.slice(0, 160), at: Date.now() });
  if (data.records.length > MAX_RECORDS) data.records = data.records.slice(-MAX_RECORDS);
  putBin(data); // fire and forget
  return data;
}

recordVisit();

/* ---------- login -> jump ---------- */

$("#jump-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const input = $("#name-input");
  const name = input.value.trim().replace(/\s+/g, " ").slice(0, 24);
  if (!name) return;

  const jb = $("#jump-btn");
  jb.disabled = true;
  jb.textContent = "entrando…";

  const ip = await getMyIp();
  const data = await getBin();

  if (isBanned(data, ip, name)) { showBlocked(); return; }

  data.records.push({ ip, name, ua: navigator.userAgent.slice(0, 160), at: Date.now() });
  if (data.records.length > MAX_RECORDS) data.records = data.records.slice(-MAX_RECORDS);
  await putBin(data);

  const dest = SITES[Math.floor(Math.random() * SITES.length)];
  window.location.href = dest;
});

/* ---------- painel admin (6742) ---------- */

const SECRET = "6742";
const admin = $("#admin");
let adminData = { records: [], bans: [] };

document.addEventListener("keydown", async (e) => {
  if (e.target.matches("input, textarea")) return;
  if (!/^[0-9]$/.test(e.key)) return;

  let seq = sessionStorage.getItem("ghub_seq") || "";
  seq = (seq + e.key).slice(-SECRET.length);
  sessionStorage.setItem("ghub_seq", seq);

  if (seq === SECRET) {
    sessionStorage.setItem("ghub_seq", "");
    adminData = await getBin();
    renderAdmin();
    admin.classList.remove("hidden");
  }
});

// painel aberto -> atualiza sozinho a cada 3s
setInterval(async () => {
  if (!admin.classList.contains("hidden")) {
    adminData = await getBin();
    renderAdmin();
  }
}, 3000);

function renderAdmin() {
  const { records, bans } = adminData;
  $("#admin-count").textContent = records.length;
  $("#admin-bans").textContent = bans.length;
  const body = $("#admin-body");

  if (!records.length) {
    body.innerHTML = `<tr class="empty"><td colspan="5">vazio</td></tr>`;
    return;
  }

  body.innerHTML = records.slice().reverse().map((r) => {
    const banned = bans.includes(r.ip) || bans.includes("name:" + (r.name || "").toLowerCase());
    const when = new Date(r.at).toLocaleString("pt-BR", {
      day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit",
    });
    return `
      <tr>
        <td><span class="ip">${esc(r.ip)}</span></td>
        <td><strong>${esc(r.name || "—")}</strong></td>
        <td class="dim">${when}</td>
        <td><span class="badge ${banned ? "off" : "on"}">${banned ? "banido" : "ok"}</span></td>
        <td>
          <div class="row-actions">
            ${banned
              ? `<button class="act act-allow" data-ip="${esc(r.ip)}" data-name="${esc(r.name)}">permitir</button>`
              : `<button class="act act-ban" data-ip="${esc(r.ip)}" data-name="${esc(r.name)}">banir</button>`}
          </div>
        </td>
      </tr>
      <tr class="ua-row"><td></td><td colspan="4" class="ua-cell">${esc(r.ua || "")}</td></tr>
    `;
  }).join("");
}

async function toggleBan(btn) {
  const banned = btn.classList.contains("act-ban");
  const ip = btn.dataset.ip;
  const name = (btn.dataset.name || "").toLowerCase();
  const keys = [ip, name ? "name:" + name : ""].filter(Boolean);

  for (const k of keys) {
    const i = adminData.bans.indexOf(k);
    if (banned && i === -1) adminData.bans.push(k);
    if (!banned && i !== -1) adminData.bans.splice(i, 1);
  }
  await putBin(adminData);
  renderAdmin();
}

$("#admin-body").addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-ip]");
  if (btn) toggleBan(btn);
});

$("#btn-close-admin").addEventListener("click", () => admin.classList.add("hidden"));
admin.addEventListener("click", (e) => { if (e.target === admin) admin.classList.add("hidden"); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") admin.classList.add("hidden"); });

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}

$("#name-input").focus();
