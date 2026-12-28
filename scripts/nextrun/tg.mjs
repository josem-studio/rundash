// NextRun · utilidades de Telegram y de control de duplicados.
export const n1 = (x) => (x == null ? "—" : String(Math.round(x * 10) / 10).replace(".", ","));
export const esc = (s) => String(s ?? "").replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
export const ritmo = (s) => (s ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}` : "—");
export const duracion = (s) => {
  const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60);
  return h ? `${h} h ${String(m).padStart(2, "0")} min` : `${m} min`;
};

export async function enviar(text) {
  const { TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID, DRY_RUN } = process.env;
  if (DRY_RUN) { console.log(text + "\n-----"); return; }
  if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) throw new Error("Faltan los secretos TELEGRAM_BOT_TOKEN o TELEGRAM_CHAT_ID.");
  const r = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: TELEGRAM_CHAT_ID, text, parse_mode: "HTML", disable_web_page_preview: true }),
  });
  if (!r.ok) throw new Error("Telegram respondió HTTP " + r.status);
}

// Hora local de Madrid (el runner usa TZ=Europe/Madrid).
export const horaLocal = () => new Date().getHours() + new Date().getMinutes() / 60;
export const hoyLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

// ¿Ya salió hoy un mensaje de este tipo? (evita duplicados si lo lanzan a la vez el Redmi y GitHub)
export async function yaEnviadoHoy(titulo) {
  const { GITHUB_TOKEN, GITHUB_REPOSITORY, GITHUB_RUN_ID } = process.env;
  if (!GITHUB_TOKEN || !GITHUB_REPOSITORY) return false;
  const desde = new Date(Date.now() - 20 * 3600e3).toISOString().slice(0, 10);
  const url = `https://api.github.com/repos/${GITHUB_REPOSITORY}/actions/workflows/nextrun-telegram.yml/runs?per_page=30&created=%3E%3D${desde}`;
  try {
    const r = await fetch(url, { headers: { Authorization: `Bearer ${GITHUB_TOKEN}`, Accept: "application/vnd.github+json" } });
    if (!r.ok) return false;
    const hoy = hoyLocal();
    const candidates=(await r.json()).workflow_runs.filter((w) =>
      String(w.id) !== String(GITHUB_RUN_ID) && w.display_title === titulo && w.conclusion === "success" &&
      new Date(w.created_at).toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" }) === hoy);
    for(const run of candidates){
      const jobs=await fetch(run.jobs_url,{headers:{Authorization:'Bearer '+GITHUB_TOKEN}});
      if(jobs.ok && (await jobs.json()).jobs.some(j=>j.steps.some(s=>s.name==='Entrega confirmada' && s.conclusion==='success'))) return true;
    }
    return false;
  } catch { return false; }
}
