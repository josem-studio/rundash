// NextRun · descarga tus actividades de Strava y las deja en el mismo formato que usaba el artefacto.
// PRIVACIDAD: la web es pública. Solo se guardan fecha, deporte, km, tiempo, ritmo, desnivel,
// esfuerzo y cadencia. Nunca nombres de actividad, horas, ubicaciones ni rutas GPS.
const SINCE = "2026-08-31";

export async function fetchAnswer() {
  if (process.env.TEST_ANSWER) { // solo para pruebas locales
    const { readFile } = await import("node:fs/promises");
    return { answer: JSON.parse(await readFile(process.env.TEST_ANSWER, "utf8")), rotated: false };
  }
  // Limpia espacios, comillas o un "NOMBRE=" pegado por error delante del valor.
  const clean = (v, k) => String(v || "").trim().replace(new RegExp("^" + k + "\\s*="), "").trim().replace(/^["']|["']$/g, "");
  const STRAVA_CLIENT_ID = clean(process.env.STRAVA_CLIENT_ID, "STRAVA_CLIENT_ID");
  const STRAVA_CLIENT_SECRET = clean(process.env.STRAVA_CLIENT_SECRET, "STRAVA_CLIENT_SECRET");
  const STRAVA_REFRESH_TOKEN = clean(process.env.STRAVA_REFRESH_TOKEN, "STRAVA_REFRESH_TOKEN");
  if (!STRAVA_CLIENT_ID || !STRAVA_CLIENT_SECRET || !STRAVA_REFRESH_TOKEN) {
    throw new Error("Faltan los secretos STRAVA_CLIENT_ID, STRAVA_CLIENT_SECRET o STRAVA_REFRESH_TOKEN.");
  }
  const tok = await fetch("https://www.strava.com/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: STRAVA_CLIENT_ID, client_secret: STRAVA_CLIENT_SECRET, grant_type: "refresh_token", refresh_token: STRAVA_REFRESH_TOKEN }),
  });
  const t = await tok.json().catch(() => ({}));
  if (!tok.ok || !t.access_token) {
    const why = (t.errors || []).map((e) => `${e.resource}.${e.field}: ${e.code}`).join(", ") || t.message || "";
    throw new Error("Strava rechazó la renovación (HTTP " + tok.status + ") " + why);
  }
  const rotated = !!(t.refresh_token && t.refresh_token !== STRAVA_REFRESH_TOKEN);
  if (rotated) console.warn("::warning::Strava ha cambiado el refresh token: actualiza el secreto STRAVA_REFRESH_TOKEN.");

  const after = Math.floor(new Date(SINCE + "T00:00:00Z").getTime() / 1000);
  const all = [];
  for (let page = 1; page <= 10; page++) {
    const r = await fetch(`https://www.strava.com/api/v3/athlete/activities?after=${after}&per_page=200&page=${page}`, { headers: { Authorization: "Bearer " + t.access_token } });
    if (!r.ok) throw new Error("Error pidiendo actividades a Strava: HTTP " + r.status);
    const batch = await r.json();
    if (!Array.isArray(batch) || !batch.length) break;
    all.push(...batch);
    if (batch.length < 200) break;
  }

  const r2 = (x) => Math.round(x * 100) / 100;
  const activities = all
    .map((a) => {
      const sport = a.sport_type || a.type || "";
      const km = (a.distance || 0) / 1000;
      const run = /Run/.test(sport);
      const name = run ? (km >= 18 ? "Tirada larga" : "Rodaje") : /Ride/.test(sport) ? "Bici" : sport;
      return {
        id: String(a.id),
        name: `${name} · ${String(r2(km)).replace(".", ",")} km`,
        sport_type: sport,
        start_local: (a.start_date_local || a.start_date || "").slice(0, 10) + "T12:00:00",
        summary: {
          distance: r2(km),
          moving_time: a.moving_time || 0,
          avg_pace: run && km > 0 ? Math.round((a.moving_time || 0) / km * 10) / 10 : null,
          elevation_gain: Math.round(a.total_elevation_gain || 0),
          relative_effort: typeof a.suffer_score === "number" ? a.suffer_score : null,
          avg_cadence: typeof a.average_cadence === "number" ? a.average_cadence : null,
        },
      };
    })
    .sort((a, b) => b.start_local.localeCompare(a.start_local));
  return { answer: { generated_at: new Date().toISOString(), activities, has_next_page: false }, rotated };
}
