// NextRun · ejecuta en Node los mismos cálculos que la web (nextrun/calcs.js).
// Así los recordatorios de Telegram y resumen.json dicen exactamente lo mismo que el dashboard.
import { readFile } from "node:fs/promises";

const num = (v) => (v == null || Number.isNaN(+v) ? null : +v);
const vals = (a, f) => (f ? a.map(f) : a).map(num).filter((v) => v != null);
const d3 = {
  sum: (a, f) => vals(a, f).reduce((s, v) => s + v, 0),
  mean: (a, f) => { const v = vals(a, f); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : undefined; },
  max: (a, f) => { const v = (f ? a.map(f) : a).filter((x) => x != null); return v.length ? v.reduce((m, x) => (x > m ? x : m)) : undefined; },
  min: (a, f) => { const v = (f ? a.map(f) : a).filter((x) => x != null); return v.length ? v.reduce((m, x) => (x < m ? x : m)) : undefined; },
  deviation: (a, f) => {
    const v = vals(a, f); if (v.length < 2) return undefined;
    const m = v.reduce((s, x) => s + x, 0) / v.length;
    return Math.sqrt(v.reduce((s, x) => s + (x - m) ** 2, 0) / (v.length - 1));
  },
};

export async function compute(answer) {
  const code = await readFile(new URL("../../nextrun/calcs.js", import.meta.url), "utf8");
  const loaders = {}, calcs = [], window = {};
  const dash = { loader: (id, o) => { loaders[id] = o.fn; }, calc: (id, o) => calcs.push({ id, ...o }) };
  new Function("window", "dash", "d3", code)(window, dash, d3);
  const store = { acts: loaders.acts({ answer }).rows };
  for (const c of calcs) store[c.id] = c.fn(...c.inputs.map((i) => store[i]));
  return { ...store, NR: window.NR };
}

// Resumen compacto para Telegram y para Hermes.
export function resumen(store) {
  const { NR, sesiones, kpis, alertas, semanas } = store;
  const k = kpis[0] || {};
  const today = NR.ymd(new Date());
  const i = sesiones.findIndex((s) => s.fecha === today);
  const hoy = i >= 0 ? sesiones[i] : null;
  const next = sesiones.slice(i + 1).find((s) => s.tipo !== "descanso") || null;
  const manana = i >= 0 ? sesiones[i + 1] || null : null;
  const semana = hoy ? sesiones.filter((s) => s.semana === hoy.semana) : [];
  const pick = (s) => s && { fecha: s.fecha, dia: s.dia, tipo: s.tipo, titulo: s.titulo, detalle: s.detalle, km_plan: s.km_plan, km_real: s.km_real, bici_real: s.bici_real, estado: s.estado };
  const cur = semanas.find((s) => s.estado === "actual") || null;
  const pace = (x) => (x ? `${Math.floor(x / 60)}:${String(Math.round(x % 60)).padStart(2, "0")}` : null);
  const ultimas = [...(store.acts || [])].sort((a, b) => String(b.fecha).localeCompare(String(a.fecha))).slice(0, 6).map((a) => ({
    fecha: String(a.fecha).slice(0, 10), deporte: /Ride/.test(a.deporte) ? "bici" : /Run/.test(a.deporte) ? "carrera" : a.deporte,
    km: Math.round(a.km * 10) / 10, tiempo_min: Math.round(a.tiempo_s / 60), ritmo: pace(a.ritmo_s), esfuerzo: a.esfuerzo,
  }));
  return {
    generado: new Date().toISOString(),
    generado_local: new Date().toLocaleString("es-ES", { timeZone: "Europe/Madrid" }),
    ultima_actividad: ultimas[0] || null,
    ultimas_actividades: ultimas,
    hoy: pick(hoy),
    manana: pick(manana),
    siguiente: pick(next),
    semana: {
      fase: k.fase, hito: cur ? cur.hito : "", km_hechos: k.km_semana, objetivo_km: k.objetivo_semana,
      restante_km: k.restante_semana, pct: k.pct_semana, larga_prevista_km: k.larga_semana,
      dias: semana.map(pick),
    },
    forma: {
      media_4_semanas_km: k.media4, tirada_max_6_semanas_km: k.larga6, ritmo_rodajes: k.ritmo_rodaje,
      ritmo_maraton: k.ritmo_mp, ritmo_media: k.ritmo_media, ritmo_umbral: k.ritmo_umbral, ritmo_suave: k.ritmo_suave,
      prediccion: k.pred_real, prediccion_rango: k.pred_rango, cadencia_ppm: k.cadencia_spm,
      dias_sin_correr: k.dias_sin_correr, dias_para_la_maraton: k.dias_carrera, semanas_para_la_maraton: k.semanas_carrera,
    },
    alertas: alertas.map((a) => ({ nivel: a.nivel, titulo: a.titulo, texto: a.texto })),
  };
}
