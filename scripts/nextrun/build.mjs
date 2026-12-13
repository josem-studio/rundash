// NextRun · genera la web estática en _site/ (la publica GitHub Pages cada hora).
import { cp, mkdir, writeFile } from "node:fs/promises";
import { fetchAnswer } from "./strava.mjs";
import { compute, resumen } from "./engine.mjs";
import { enviar, n1, esc, ritmo, duracion } from "./tg.mjs";

const { answer } = await fetchAnswer();
const store = await compute(answer);
await mkdir("_site/nextrun/data", { recursive: true });
await cp("nextrun", "_site/nextrun", { recursive: true });
await writeFile("_site/nextrun/data/acts.json", JSON.stringify(answer));
await writeFile("_site/nextrun/data/resumen.json", JSON.stringify(resumen(store), null, 1));
await writeFile("_site/index.html", '<!DOCTYPE html><meta charset="utf-8"><meta http-equiv="refresh" content="0; url=nextrun/"><a href="nextrun/">NextRun</a>');
// Aviso por Telegram de cada actividad nueva (comparando con lo que ya estaba publicado)
try {
  await avisarNuevas(answer, store);
} catch (e) {
  console.warn("::warning::No se pudo avisar por Telegram: " + e.message);
}
console.log("OK · web generada");

async function avisarNuevas(answer, store) {
  const base = process.env.PAGES_URL;
  if (!base || !process.env.TELEGRAM_BOT_TOKEN) return;
  const r = await fetch(base + "data/acts.json", { cache: "no-store" }).catch(() => null);
  if (!r || !r.ok) return; // primera publicación: no hay con qué comparar
  const antes = new Set(((await r.json()).activities || []).map((a) => String(a.id)));
  const limite = Date.now() - 3 * 86400e3;
  const nuevas = answer.activities
    .filter((a) => !antes.has(String(a.id)) && Date.parse(a.start_local) > limite && /Run|Ride/.test(a.sport_type))
    .slice(0, 3).reverse();
  if (!nuevas.length) return;
  const R = resumen(store), s = R.semana;
  for (const a of nuevas) {
    const m = a.summary, run = /Run/.test(a.sport_type), dia = a.start_local.slice(0, 10);
    const ses = store.sesiones.find((x) => x.fecha === dia);
    const L = [run ? `🏃 <b>Nueva carrera · ${n1(m.distance)} km</b>` : `🚴 <b>Bici · ${n1(m.distance)} km</b>`];
    L.push([run && m.avg_pace ? `${ritmo(m.avg_pace)}/km` : "", duracion(m.moving_time), m.relative_effort != null ? `esfuerzo ${m.relative_effort}` : ""].filter(Boolean).join(" · "));
    if (ses && ses.tipo !== "descanso" && run && ses.km_plan > 0) {
      const pct = Math.round(m.distance / ses.km_plan * 100);
      L.push(`Tocaba: ${esc(ses.titulo)} (${n1(ses.km_plan)} km) → <b>${pct} %</b>${pct < 80 ? " · no pasa nada, no lo recuperes de golpe" : pct > 125 ? " · te has pasado: que lo siguiente sea suave de verdad" : ""}`);
    } else if (ses && ses.tipo === "descanso" && run) {
      L.push("Ese día tocaba descanso: tenlo en cuenta para no acumular fatiga.");
    }
    L.push("", `📊 Semana: <b>${n1(s.km_hechos)} / ${n1(s.objetivo_km)} km</b> (${s.pct ?? 0} %) · faltan ${n1(s.restante_km)} km`);
    if (R.siguiente) L.push(`➡️ Próximo: ${esc(R.siguiente.dia)} · ${esc(R.siguiente.titulo)}${R.siguiente.km_plan > 0 ? ` · ${n1(R.siguiente.km_plan)} km` : ""}`);
    await enviar(L.join("\n"));
  }
} // el registro de Actions es público: no imprimimos cifras
