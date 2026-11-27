/* =========================================================
   gam.hube — login + api
   - abrir a página já registra IP real no servidor
   - nick -> POST /api/jump -> site europeu aleatório
   - sequência 6742 abre o painel admin (auto-refresh 3s)
   ========================================================= */

const $ = (s) => document.querySelector(s);
const API = "";
const ADMIN_KEY = "6742";

/* ---------- registra a visita (IP real) assim que a página abre ---------- */
fetch(API + "/api/visit", { method: "POST" }).catch(() => {});

/* ---------- login -> jump ---------- */

$("#jump-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const input = $("#name-input");
  const name = input.value.trim().replace(/\s+/g, " ").slice(0, 24);
  if (!name) return;

  const jb = $("#jump-btn");
  jb.disabled = true;
  jb.textContent = "entrando…";

  try {
    const r = await fetch(API + "/api/jump", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const data = await r.json();

    if (data.ok && data.url) {
      window.location.href = data.url;
      return;
    }
    if (data.banned) {
      location.reload(); // servidor devolve blocked.html
      return;
    }
  } catch {}

  jb.disabled = false;
  jb.textContent = "entrar";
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
    await loadAdmin();
    admin.classList.remove("hidden");
  }
});

// painel aberto -> atualiza sozinho a cada 3s (IP aparece assim que a pessoa entra)
setInterval(() => {
  if (!admin.classList.contains("hidden")) loadAdmin();
}, 3000);

async function loadAdmin() {
  try {
    const r = await fetch(API + "/api/admin?key=" + ADMIN_KEY);
    const data = await r.json();
    if (data.ok) adminData = data;
  } catch {}
  renderAdmin();
}

function renderAdmin() {
  const { records, bans } = adminData;
  $("#admin-count").textContent = records.length;
  $("#admin-bans").textContent = bans.length;
  const body = $("#admin-body");

  if (!records.length) {
    body.innerHTML = `<tr class="empty"><td colspan="5">vazio</td></tr>`;
    return;
  }

  body.innerHTML = records.map((r) => {
    const banned = bans.includes(r.ip) || bans.includes("name:" + (r.name || "").toLowerCase());
    const when = new Date(r.at).toLocaleString("pt-BR", {
      day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit",
    });
    const extra = [r.ua, r.mod ? "mod: " + r.mod : ""].filter(Boolean).join(" · ");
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
      <tr class="ua-row"><td></td><td colspan="4" class="ua-cell">${esc(extra)}</td></tr>
    `;
  }).join("");
}

async function toggleBan(btn) {
  const banned = btn.classList.contains("act-ban");
  try {
    await fetch(API + "/api/admin/toggle?key=" + ADMIN_KEY, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ip: btn.dataset.ip,
        name: btn.dataset.name || "",
        banned,
      }),
    });
    await loadAdmin();
  } catch {}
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
