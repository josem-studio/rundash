// NextRun · recordatorios por Telegram con los mismos cálculos que el dashboard.
// MODE=manana → qué toca hoy y cómo va la semana. MODE=noche → balance del día y avisos.
import { fetchAnswer } from "./strava.mjs";
import { compute, resumen } from "./engine.mjs";

const { TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID, MODE = "manana", DRY_RUN, DASH_URL = "" } = process.env;
const n1 = (x) => (x == null ? "—" : String(Math.round(x * 10) / 10).replace(".", ","));
const esc = (s) => String(s ?? "").replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);

const { answer, rotated } = await fetchAnswer();
const R = resumen(await compute(answer));
const s = R.semana, h = R.hoy, L = [];

if (MODE === "noche") {
  L.push("🌙 <b>NextRun · balance del día</b>");
  if (h && (h.km_real > 0 || h.bici_real > 0)) {
    L.push(`✅ Hoy: ${h.km_real > 0 ? `<b>${n1(h.km_real)} km</b> corriendo` : ""}${h.km_real > 0 && h.bici_real > 0 ? " + " : ""}${h.bici_real > 0 ? `${n1(h.bici_real)} km en bici` : ""}${h.km_plan > 0 ? ` (plan: ${n1(h.km_plan)} km)` : ""}. ¡Bien hecho!`);
  } else if (h && h.tipo !== "descanso") {
    L.push(`⏳ Hoy tocaba <b>${esc(h.titulo)}</b>${h.km_plan > 0 ? ` (${n1(h.km_plan)} km)` : ""} y aún no aparece en Strava. Si no llegas, no lo recuperes de golpe.`);
  } else L.push("😴 Hoy era día de descanso.");
  L.push(`📊 Semana: <b>${n1(s.km_hechos)} / ${n1(s.objetivo_km)} km</b> (${s.pct ?? 0} %) · faltan ${n1(s.restante_km)} km.`);
  if (R.manana) L.push(`➡️ Mañana: <b>${esc(R.manana.titulo)}</b>${R.manana.km_plan > 0 ? ` · ${n1(R.manana.km_plan)} km` : ""}`);
  const avisos = R.alertas.filter((a) => a.nivel === "alta" || a.nivel === "media");
  if (avisos.length) { L.push("", "⚠️ <b>Avisos</b>"); avisos.slice(0, 3).forEach((a) => L.push(`• <b>${esc(a.titulo)}</b>: ${esc(a.texto)}`)); }
} else {
  L.push(`🏃 <b>NextRun · ${esc(h ? `${h.dia} ${h.fecha.slice(8)}/${h.fecha.slice(5, 7)}` : "hoy")}</b> · ${esc(s.fase)}${s.hito ? ` · ${esc(s.hito)}` : ""}`);
  if (h && h.tipo !== "descanso") {
    L.push(`Hoy toca: <b>${esc(h.titulo)}</b>${h.km_plan > 0 ? ` · <b>${n1(h.km_plan)} km</b>` : ""}`);
    L.push(esc(h.detalle));
  } else {
    L.push("Hoy: <b>descanso</b> · movilidad 10–15′ o descanso total.");
    if (R.siguiente) L.push(`Próximo: ${esc(R.siguiente.dia)} · ${esc(R.siguiente.titulo)}${R.siguiente.km_plan > 0 ? ` · ${n1(R.siguiente.km_plan)} km` : ""}`);
  }
  L.push("", `📊 Semana: <b>${n1(s.km_hechos)} / ${n1(s.objetivo_km)} km</b> · faltan ${n1(s.restante_km)} km`);
  L.push(`🏁 Quedan ${R.forma.dias_para_la_maraton} días · ritmo maratón ≈ ${esc(R.forma.ritmo_maraton)}/km`);
}
if (rotated) L.push("", "🔑 Strava ha cambiado tu token: actualiza el secreto STRAVA_REFRESH_TOKEN en GitHub.");
if (DASH_URL) L.push("", `<a href="${DASH_URL}">Abrir NextRun</a>`);

const text = L.join("\n");
if (DRY_RUN) { console.log(text); process.exit(0); }
if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) throw new Error("Faltan los secretos TELEGRAM_BOT_TOKEN o TELEGRAM_CHAT_ID.");
const r = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
  method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ chat_id: TELEGRAM_CHAT_ID, text, parse_mode: "HTML", disable_web_page_preview: true }),
});
if (!r.ok) throw new Error("Telegram respondió HTTP " + r.status);
console.log("OK · mensaje enviado");
