// NextRun · recordatorios por Telegram con los mismos cálculos que el dashboard.
// MODE=manana → qué toca hoy y cómo va la semana. MODE=noche → balance del día y avisos.
import { fetchAnswer } from "./strava.mjs";
import { compute, resumen } from "./engine.mjs";
import { enviar, n1, esc, horaLocal, yaEnviadoHoy } from "./tg.mjs";

const { MODE = "manana", FORZAR, DASH_URL = "" } = process.env;

// Solo dentro de su franja: si GitHub lanza el aviso con horas de retraso, mejor no mandarlo.
const FRANJA = { manana: [5, 11.5], noche: [20, 24] }[MODE];
if (FORZAR !== "true" && FRANJA) {
  const h = horaLocal();
  if (h < FRANJA[0] || h >= FRANJA[1]) { console.log(`Fuera de la franja de «${MODE}» (${h.toFixed(1)} h): no se envía.`); process.exit(0); }
  if (await yaEnviadoHoy(`Telegram ${MODE}`)) { console.log(`El aviso «${MODE}» ya salió hoy.`); process.exit(0); }
}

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

await enviar(L.join("\n"));
console.log("OK · mensaje enviado");

if(process.env.GITHUB_OUTPUT && !process.env.DRY_RUN) await (await import('node:fs/promises')).appendFile(process.env.GITHUB_OUTPUT,'sent=true\n');
