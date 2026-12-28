const RACE = new Date(2027, 2, 14, 8, 30);
const START = new Date(2026, 7, 31);
const pad = (n) => String(n).padStart(2, '0');
const MES = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
const parseL = (s) => { const [d, t = '00:00:00'] = String(s).split('T'); const [y, m, dd] = d.split('-').map(Number); const [hh, mi, ss] = t.split(':').map(Number); return new Date(y, m - 1, dd, hh || 0, mi || 0, ss || 0); };
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const monday = (d) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const label = (d) => `${d.getDate()} ${MES[d.getMonth()]}`;
const r1 = (x) => Math.round(x * 10) / 10;
const fmtPace = (s) => { if (s == null || !isFinite(s)) return '—'; const r = Math.round(s); return `${Math.floor(r / 60)}:${pad(r % 60)}`; };
const fmtTime = (s) => { if (s == null || !isFinite(s)) return '—'; s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return h ? `${h}:${pad(m)}:${pad(x)}` : `${m}:${pad(x)}`; };
const fmtHM = (s) => { s = Math.round(s / 60); return `${Math.floor(s / 60)}:${pad(s % 60)}`; };
const es1 = (x) => String(r1(x)).replace('.', ',');
window.NR = { RACE, START, MES, parseL, ymd, monday, addDays, label, r1, fmtPace, fmtTime, fmtHM };

dash.loader('acts', {
  description: 'Convierte la respuesta de Strava en una fila por actividad.',
  fn: ({ answer }) => {
    const list = answer && Array.isArray(answer.activities) ? answer.activities : [];
    const rows = list.map((a) => {
      const s = a.summary || {};
      return {
        id: String(a.id),
        fecha: a.start_local,
        nombre: a.name || '',
        deporte: a.sport_type || '',
        km: typeof s.distance === 'number' ? s.distance : 0,
        tiempo_s: s.moving_time || 0,
        ritmo_s: typeof s.avg_pace === 'number' ? s.avg_pace : null,
        desnivel_m: s.elevation_gain || 0,
        esfuerzo: s.relative_effort == null ? null : s.relative_effort,
        cadencia: s.avg_cadence == null ? null : s.avg_cadence
      };
    });
    return { columns: ['id','fecha','nombre','deporte','km','tiempo_s','ritmo_s','desnivel_m','esfuerzo','cadencia'], rows, truncated: !!(answer && answer.has_next_page) };
  }
});

dash.calc('semanas', {
  title: 'Semanas: real vs plan',
  description: 'Km corridos y en bici por semana (lunes a domingo) desde septiembre, con el objetivo del plan hasta la maratón ajustado a tu volumen real.',
  inputs: ['acts'],
  fn: (acts) => {
    // Plan base: [lunes, fase, km objetivo, tirada larga, hito]
    const PLAN = [
      ['2026-11-23', 'Base', 36, 20, ''],
      ['2026-11-30', 'Base', 40, 22, ''],
      ['2026-12-07', 'Base', 44, 24, ''],
      ['2026-12-14', 'Descarga', 34, 16, ''],
      ['2026-12-21', 'Desarrollo', 46, 26, ''],
      ['2026-12-28', 'Desarrollo', 49, 28, ''],
      ['2027-01-04', 'Desarrollo', 52, 30, ''],
      ['2027-01-11', 'Descarga', 40, 10, 'Test 10K'],
      ['2027-01-18', 'Específica', 54, 30, ''],
      ['2027-01-25', 'Específica', 58, 32, ''],
      ['2027-02-01', 'Específica', 60, 33, ''],
      ['2027-02-08', 'Descarga', 44, 21.1, 'Mitja Marató'],
      ['2027-02-15', 'Específica', 52, 28, ''],
      ['2027-02-22', 'Afinamiento', 46, 24, ''],
      ['2027-03-01', 'Afinamiento', 36, 16, ''],
      ['2027-03-08', 'Carrera', 64, 42.2, 'MARATÓN']
    ];
    const thisMon = ymd(monday(new Date()));
    const byWeek = new Map();
    for (const a of acts) {
      const k = ymd(monday(parseL(a.fecha)));
      const w = byWeek.get(k) || { run: 0, bike: 0, long: 0, n: 0 };
      const km = Number(a.km) || 0;
      if (/Run/.test(a.deporte)) { w.run += km; w.long = Math.max(w.long, km); w.n += 1; }
      else if (/Ride/.test(a.deporte)) w.bike += km;
      byWeek.set(k, w);
    }
    const plan = new Map(PLAN.map((p) => [p[0], p]));
    const rows = [];
    let ref = null;
    for (let d = new Date(START); d <= RACE; d = addDays(d, 7)) {
      const k = ymd(d);
      const w = byWeek.get(k) || { run: 0, bike: 0, long: 0, n: 0 };
      const estado = k < thisMon ? 'pasada' : k === thisMon ? 'actual' : 'futura';
      const p = plan.get(k);
      let obj = null, objL = null;
      if (p) {
        if (ref === null) {
          const prev = rows.filter((r) => r.estado === 'pasada').slice(-4);
          ref = prev.length ? Math.max(d3.mean(prev, (r) => r.km_carrera), prev[prev.length - 1].km_carrera) : p[2];
        }
        const fase = p[1], tpl = p[2], tplL = p[3], hito = p[4];
        if (fase === 'Afinamiento' || fase === 'Carrera') obj = tpl;
        else if (fase === 'Descarga') obj = Math.round(Math.max(tpl * 0.7, Math.min(tpl, ref * 0.8)));
        else obj = Math.round(Math.max(tpl * 0.7, Math.min(tpl, ref * 1.12)));
        objL = hito ? tplL : Math.min(tplL, Math.round(obj * 0.5));
        if (fase !== 'Descarga') ref = estado === 'pasada' ? Math.max(w.run, obj * 0.7) : obj;
      }
      rows.push({
        semana: k, etiqueta: label(d), fase: p ? p[1] : 'Previo', hito: p ? p[4] : '',
        km_carrera: r1(w.run), km_bici: r1(w.bike), tirada_larga: r1(w.long), salidas: w.n,
        objetivo_plan: p ? p[2] : null, objetivo_km: obj, objetivo_larga: objL, estado
      });
    }
    return rows;
  }
});

dash.calc('kpis', {
  title: 'Indicadores clave',
  description: 'Volumen, tirada larga, ritmos, cadencia y predicción de maratón calculados de tus actividades.',
  inputs: ['acts', 'semanas'],
  fn: (acts, semanas) => {
    const now = new Date();
    const runs = acts.filter((a) => /Run/.test(a.deporte) && Number(a.km) > 0)
      .map((a) => ({ nombre: a.nombre, d: parseL(a.fecha), km: Number(a.km), t: Number(a.tiempo_s) || 0, cad: Number(a.cadencia) || 0 }));
    const within = (days) => runs.filter((r) => now - r.d <= days * 864e5);
    const cur = semanas.find((s) => s.estado === 'actual') || {};
    const last4 = semanas.filter((s) => s.estado === 'pasada').slice(-4);
    const easy = within(28).filter((r) => r.km >= 4 && r.km < 16 && r.t > 0);
    const ritmo = easy.length ? d3.sum(easy, (r) => r.t) / d3.sum(easy, (r) => r.km) : null;
    // Riegel: T2 = T1 × (42,195 / D1)^1,06 con tu mejor esfuerzo ≥5 km de los últimos 150 días
    let best = null;
    for (const r of within(150)) {
      if (r.km < 5 || !r.t) continue;
      const p = r.t * Math.pow(42.195 / r.km, 1.06);
      if (!best || p < best.p) best = { p, r };
    }
    const pred = best ? best.p : null;
    const predR = pred ? pred * 1.06 : null; // +6 %: margen por volumen aún bajo
    const mp = predR ? predR / 42.195 : null;
    const cadR = within(28).filter((r) => r.cad > 0);
    const cad = cadR.length ? (d3.sum(cadR, (r) => r.cad * r.km) / d3.sum(cadR, (r) => r.km)) * 2 : null;
    const kmS = cur.km_carrera || 0, obj = cur.objetivo_km || null;
    const dias = Math.max(0, Math.ceil((RACE - now) / 864e5));
    const last = runs.length ? d3.max(runs, (r) => r.d) : null;
    return [{
      km_semana: r1(kmS),
      objetivo_semana: obj,
      pct_semana: obj ? Math.min(100, Math.round((kmS / obj) * 100)) : 0,
      restante_semana: obj ? r1(Math.max(0, obj - kmS)) : 0,
      fase: cur.fase || '—',
      larga_semana: cur.objetivo_larga || null,
      media4: last4.length ? r1(d3.mean(last4, (s) => s.km_carrera)) : 0,
      larga6: r1(d3.max(within(42), (r) => r.km) || 0),
      ritmo_rodaje_s: ritmo ? Math.round(ritmo) : null,
      ritmo_rodaje: fmtPace(ritmo),
      pred_s: pred ? Math.round(pred) : null,
      pred: pred ? fmtTime(pred) : '—',
      pred_real_s: predR ? Math.round(predR) : null,
      pred_real: predR ? fmtTime(predR) : '—',
      pred_rango: pred ? `${fmtHM(pred)}–${fmtHM(predR)}` : '—',
      ritmo_mp_s: mp ? Math.round(mp) : null,
      ritmo_mp: fmtPace(mp),
      ritmo_media: fmtPace(mp ? mp - 12 : null),
      ritmo_umbral: fmtPace(mp ? mp - 20 : null),
      ritmo_suave: mp ? `${fmtPace(mp + 45)}–${fmtPace(mp + 75)}` : '—',
      ref_nombre: best ? best.r.nombre : '—',
      ref_km: best ? r1(best.r.km) : null,
      ref_tiempo: best ? fmtTime(best.r.t) : '—',
      km_total: r1(d3.sum(runs, (r) => r.km)),
      cadencia_spm: cad ? Math.round(cad) : null,
      dias_sin_correr: last ? Math.floor((now - last) / 864e5) : null,
      dias_carrera: dias,
      semanas_carrera: Math.ceil(dias / 7)
    }];
  }
});

dash.calc('sesiones', {
  title: 'Sesiones día a día',
  description: 'Cada día desde el 23 nov hasta la maratón: sesión sugerida, km previstos y lo que registraste en Strava ese día.',
  inputs: ['semanas', 'acts', 'kpis'],
  fn: (semanas, acts, kpis) => {
    const k = (kpis && kpis[0]) || {};
    const mp = k.ritmo_mp_s || 330;
    const P = (s) => `${fmtPace(s)}/km`;
    const easy = `${fmtPace(mp + 45)}–${fmtPace(mp + 75)}/km`;
    const today = ymd(new Date());
    const real = new Map();
    for (const a of acts) {
      const key = ymd(parseL(a.fecha));
      const r = real.get(key) || { run: 0, bike: 0 };
      if (/Run/.test(a.deporte)) r.run += Number(a.km) || 0;
      else if (/Ride/.test(a.deporte)) r.bike += Number(a.km) || 0;
      real.set(key, r);
    }
    const DIAS = ['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'];
    const gymA = 'Gym: sentadilla, peso muerto rumano, gemelos y core (40′)';
    const gymB = 'Calistenia: dominadas, fondos, zancadas, plancha (35′)';
    const qual = (f, i) => f === 'Base' ? `Fartlek 10×200 m vivo (~${P(mp - 25)}) / 100 m suave`
      : f === 'Desarrollo' ? (i % 2 ? `Umbral 3×10′ a ${P(mp - 20)}, rec. 2′` : `Series 6×1 km a ${P(mp - 30)}, rec. 90″`)
      : f === 'Específica' ? (i % 2 ? `2×6 km a ritmo maratón ${P(mp)}, rec. 1 km suave` : `5×2 km a ritmo media ${P(mp - 12)}, rec. 2′`)
      : f === 'Descarga' ? 'Rodaje suave + 6 rectas de 100 m'
      : f === 'Afinamiento' ? `3×3 km a ritmo maratón ${P(mp)}` : 'Rodaje suave';
    const longTxt = (f, L) => f === 'Base' ? `Z2 conversacional a ${easy}`
      : f === 'Desarrollo' ? `Z2; últimos 3 km a ${P(mp + 15)}. Practica geles.`
      : f === 'Específica' ? `${Math.max(0, Math.round(L - 10))} km a ${easy} + 10 km a ${P(mp)}`
      : f === 'Afinamiento' ? `Z2 con 5 km a ${P(mp)} en la parte central` : `Suave a ${easy}`;
    const out = [];
    let i = 0;
    for (const s of semanas) {
      if (s.objetivo_km == null) continue;
      i += 1;
      const T = s.objetivo_km, L = s.objetivo_larga, f = s.fase, h = s.hito;
      const d0 = parseL(s.semana);
      const day = Array.from({ length: 7 }, () => ({ tipo: 'descanso', titulo: 'Descanso', detalle: 'Movilidad 10–15′ o descanso total', km: 0 }));
      if (h === 'MARATÓN') {
        day[1] = { tipo: 'suave', titulo: 'Rodaje suave', detalle: `8 km a ${easy} + 4 rectas. Sin gym.`, km: 8 };
        day[2] = { tipo: 'calidad', titulo: 'Recordatorio de ritmo', detalle: `2 km suaves + 3×1 km a ${P(mp)} + 1 km`, km: 6 };
        day[3] = { tipo: 'suave', titulo: 'Rodaje muy suave', detalle: '5 km relajados. Empieza la carga de hidratos.', km: 5 };
        day[4] = { tipo: 'descanso', titulo: 'Descanso', detalle: 'Recoger dorsal. Hidratos 8–10 g/kg de peso.', km: 0 };
        day[5] = { tipo: 'activacion', titulo: 'Activación', detalle: '3 km suaves + 3 rectas. Piernas en alto.', km: 3 };
        day[6] = { tipo: 'carrera', titulo: 'Zurich Marató Barcelona', detalle: `Salida 8:30. Hasta el km 10 a ${P(mp + 5)}, luego ${P(mp)}. Gel cada 30–40′.`, km: 42.2 };
      } else if (h === 'Mitja Marató') {
        const R = Math.max(0, T - 21.1 - 5);
        day[1] = { tipo: 'suave', titulo: 'Rodaje suave + calistenia ligera', detalle: `${easy} · 25′ de core`, km: r1(R * 0.4) };
        day[2] = { tipo: 'calidad', titulo: 'Afinar ritmo media', detalle: `Rodaje con 4×1 km a ${P(mp - 12)}`, km: r1(R * 0.35) };
        day[3] = { tipo: 'suave', titulo: 'Rodaje suave', detalle: `${easy}. Sin gym.`, km: r1(R * 0.25) };
        day[5] = { tipo: 'activacion', titulo: 'Activación', detalle: '5 km suaves + 4 rectas', km: 5 };
        day[6] = { tipo: 'carrera', titulo: 'Mitja Marató Barcelona', detalle: `Test real: objetivo ${P(mp - 12)} (≈ ${fmtTime((mp - 12) * 21.0975)})`, km: 21.1 };
      } else {
        const test = h === 'Test 10K';
        const Ls = test ? 15 : L;
        const R = Math.max(0, T - Ls);
        const light = f === 'Afinamiento';
        day[1] = { tipo: 'suave', titulo: light ? 'Rodaje suave + fuerza ligera' : 'Rodaje suave + gym', detalle: `${easy} · ${light ? 'Fuerza ligera 25′, sin cargas máximas' : gymA}`, km: r1(R * 0.35) };
        day[2] = { tipo: 'calidad', titulo: 'Calidad', detalle: qual(f, i), km: r1(R * 0.4) };
        day[3] = { tipo: 'suave', titulo: light ? 'Rodaje suave' : 'Rodaje suave + calistenia', detalle: light ? easy : `${easy} · ${gymB}`, km: r1(R * 0.25) };
        day[5] = test
          ? { tipo: 'test', titulo: 'Test 10K', detalle: '3 km de calentamiento + 10K a tope + 2 km suaves. Recalibra tus ritmos.', km: 15 }
          : { tipo: 'larga', titulo: 'Tirada larga', detalle: longTxt(f, L), km: L };
        day[6] = { tipo: 'bici', titulo: 'Bici de carretera', detalle: light ? 'Bici suave 60′ (Z1–Z2)' : 'Bici Z2 60–120′, cadencia alta. Si vas cargado, descanso.', km: 0 };
      }
      for (let j = 0; j < 7; j += 1) {
        const dt = addDays(d0, j);
        const key = ymd(dt);
        const r = real.get(key) || { run: 0, bike: 0 };
        const e = day[j];
        const hecho = e.tipo === 'bici' ? r.bike > 0 : e.tipo !== 'descanso' && r.run > 0;
        out.push({
          fecha: key, semana: s.semana, dia: DIAS[j], num: dt.getDate(), mes: MES[dt.getMonth()], fase: f, hito: h,
          objetivo:T, tipo: e.tipo, titulo: e.titulo, detalle: e.detalle, km_plan: e.km,
          km_real: r1(r.run), bici_real: r1(r.bike),
          estado: key < today ? (hecho ? 'hecho' : (e.tipo === 'descanso' ? 'descanso' : 'no')) : key === today ? 'hoy' : 'pendiente'
        });
      }
    }
    // Reduce pending mileage only. Never transfer missed miles to later days.
    for (const w of semanas.filter(w=>w.objetivo_km)) {
      const days=out.filter(d=>d.semana===w.semana);
      const pending=days.filter(d=>d.fecha>=today && !d.km_real && d.km_plan>0);
      const flexible=pending.filter(d=>!['test','carrera'].includes(d.tipo));
      const total=d3.sum(flexible,d=>d.km_plan);
      const left=Math.max(0,w.objetivo_km-w.km_carrera-d3.sum(pending.filter(d=>!flexible.includes(d)),d=>d.km_plan));
      let budget=Math.round(left*10);
      for(const d of flexible){
        if(w.estado==='actual' && total>left){
          const units=Math.min(budget,Math.round(10*d.km_plan*left/total));
          budget-=units;
          d.km_plan=units/10;
          if(d.km_plan<2) Object.assign(d,{tipo:'descanso',titulo:'Descanso',detalle:'Carga ya cubierta. Sin kilómetros adicionales.',km_plan:0});
          else if(d.tipo==='larga' && d.km_plan>=10) d.detalle=longTxt(d.fase,d.km_plan);
          else Object.assign(d,{tipo:'suave',titulo:'Rodaje suave ajustado',detalle:easy+' · Según sensaciones.'});
        }
        if(d.tipo==='calidad' && !/Fartlek|rectas/.test(d.detalle)){
          const n=Math.min(6,Math.floor((d.km_plan-3)/1.25));
          if(n<2) Object.assign(d,{tipo:'suave',titulo:'Rodaje suave',detalle:easy});
          else {
            const pace=/Umbral/.test(d.detalle)?mp-20:/6×1 km/.test(d.detalle)?mp-30:/media/.test(d.detalle)?mp-12:mp;
            const rest=Math.round((d.km_plan-2-n*1.25)*100)/100;
            d.detalle='2 km suaves + '+n+'× (1 km a '+P(pace)+' + 250 m suaves) + '+String(rest).replace('.',',')+' km suaves';
            d.blocks={n,pace,rest};
          }
        }
      }
      if(w.estado==='actual') k.larga_semana=days.find(d=>d.tipo==='larga')?.km_plan ?? (w.hito?w.objetivo_larga:null);
    }
    return out;
  }
});

dash.calc('alertas', {
  title: 'Alertas y avisos',
  description: 'Reglas sencillas de entrenamiento aplicadas a tus semanas y salidas recientes.',
  inputs: ['acts', 'semanas', 'kpis'],
  fn: (acts, semanas, kpis) => {
    const k = (kpis && kpis[0]) || {};
    const now = new Date();
    const past = semanas.filter((s) => s.estado === 'pasada' && s.km_carrera > 0);
    const lw = past[past.length - 1], pw = past[past.length - 2];
    const cur = semanas.find((s) => s.estado === 'actual');
    const out = [];
    if(!acts.some(a=>/Run/.test(a.deporte)&&a.km>0)) return [{nivel:'alta',titulo:'Sin historial de carrera',texto:'Comprueba Strava antes de usar el plan.'}];
    if(cur && k.media4 && cur.objetivo_km>k.media4*1.3) out.push({nivel:'alta',titulo:'Revisa la carga prevista',texto:'Objetivo de '+cur.objetivo_km+' km frente a '+es1(k.media4)+' km de media. No fuerces el objetivo.'});
    const prevMon = ymd(addDays(monday(now), -7));
    const cuando = (s) => s.semana === prevMon ? 'La semana pasada' : `La semana del ${s.etiqueta}`;
    if (lw && lw.tirada_larga / lw.km_carrera > 0.5) {
      out.push({ nivel: 'alta', titulo: 'Tirada larga desproporcionada', texto: `${cuando(lw)} la larga (${es1(lw.tirada_larga)} km) fue el ${Math.round((lw.tirada_larga / lw.km_carrera) * 100)} % del total (${es1(lw.km_carrera)} km). Lo sano es 30–50 %: sube los rodajes entre semana antes de alargar más la tirada.` });
    }
    if (lw && pw && lw.km_carrera / pw.km_carrera > 1.3) {
      out.push({ nivel: 'alta', titulo: 'Salto de volumen', texto: `Pasaste de ${es1(pw.km_carrera)} a ${es1(lw.km_carrera)} km (+${Math.round((lw.km_carrera / pw.km_carrera - 1) * 100)} %). Intenta no subir más de un 10–15 % por semana para evitar lesiones (cintilla, periostitis, Aquiles).` });
    }
    const six = semanas.filter((s) => s.estado === 'pasada').slice(-6).map((s) => s.km_carrera);
    if (six.length >= 4) {
      const m = d3.mean(six), sd = d3.deviation(six) || 0;
      if (m > 0 && sd / m > 0.35) out.push({ nivel: 'media', titulo: 'Volumen irregular', texto: `Tus últimas ${six.length} semanas van de ${es1(d3.min(six))} a ${es1(d3.max(six))} km. La constancia (mar-mié-jue-sáb fijos) rinde más que semanas sueltas muy grandes.` });
    }
    if (k.dias_sin_correr != null && k.dias_sin_correr >= 4) {
      out.push({ nivel: 'media', titulo: 'Varios días sin correr', texto: `Llevas ${k.dias_sin_correr} días sin registrar una carrera. Retoma con un rodaje suave, sin intentar recuperar los km perdidos de golpe.` });
    }
    if (cur && cur.objetivo_km) {
      const dow = (now.getDay() + 6) % 7;
      if (cur.km_carrera >= cur.objetivo_km) out.push({ nivel: 'ok', titulo: 'Objetivo semanal cumplido', texto: `Llevas ${es1(cur.km_carrera)} de ${cur.objetivo_km} km. Lo que quede de semana, suave o bici.` });
      else if (dow >= 5 && cur.km_carrera < cur.objetivo_km * 0.5) out.push({ nivel: 'media', titulo: 'Semana por debajo del plan', texto: `Vas por ${es1(cur.km_carrera)} de ${cur.objetivo_km} km. No lo compenses todo en la larga: el plan de las próximas semanas se reajusta solo a tu volumen real.` });
      if (cur.objetivo_larga && k.larga6 && cur.objetivo_larga > k.larga6 + 5 && !cur.hito) out.push({ nivel: 'media', titulo: 'Progresión de la tirada larga', texto: `La larga prevista (${es1(cur.objetivo_larga)} km) supera en más de 5 km tu máximo reciente (${es1(k.larga6)} km). Si no te sientes fresco, quédate en ${es1(k.larga6 + 3)} km.` });
    }
    if (k.ritmo_mp_s) {
      const recent = acts.filter((a) => /Run/.test(a.deporte) && now - parseL(a.fecha) <= 14 * 864e5 && Number(a.km) >= 5 && Number(a.km) < 16 && a.ritmo_s);
      const fast = recent.filter((a) => a.ritmo_s < k.ritmo_mp_s + 20);
      if (recent.length >= 3 && fast.length / recent.length > 0.4) out.push({ nivel: 'media', titulo: 'Rodajes demasiado rápidos', texto: `${fast.length} de tus ${recent.length} rodajes de las últimas 2 semanas fueron casi a ritmo maratón. Los suaves deberían ir a ${k.ritmo_suave}/km: el 80 % de tus km, fáciles.` });
    }
    if (k.cadencia_spm && k.cadencia_spm < 166) {
      out.push({ nivel: 'info', titulo: 'Cadencia mejorable', texto: `Tu cadencia media es de ${k.cadencia_spm} pasos/min. Subirla un 5 % (≈ ${Math.round(k.cadencia_spm * 1.05)}) acorta la zancada y reduce impacto en rodilla.` });
    }
    out.push({ nivel: 'info', titulo: `Quedan ${k.semanas_carrera} semanas`, texto: `Fase actual: ${k.fase}. Predicción hoy: ${k.pred_rango} (ritmo maratón ≈ ${k.ritmo_mp}/km). Se actualiza con cada carrera que registres.` });
    if (!out.some((a) => a.nivel === 'alta' || a.nivel === 'media')) out.unshift({ nivel: 'ok', titulo: 'Todo en orden', texto: 'Sin avisos de carga esta semana. Sigue el plan y prioriza el sueño.' });
    const order = { alta: 0, media: 1, ok: 2, info: 3 };
    return out.sort((a, b) => order[a.nivel] - order[b.nivel]);
  }
});

dash.calc('zonas', {
  title: 'Km por zona de ritmo (28 días)',
  description: 'Tus km de las últimas 4 semanas repartidos según el ritmo medio de cada salida, comparado con tu ritmo maratón estimado.',
  inputs: ['acts', 'kpis'],
  fn: (acts, kpis) => {
    const mp = (kpis && kpis[0] && kpis[0].ritmo_mp_s) || 330;
    const now = new Date();
    // Suave: más lento que MP+30″ · Moderado: MP+10″ a MP+30″ · Maratón: ±10″ · Rápido: más rápido que MP−10″
    const Z = [
      { zona: 'Suave', min: mp + 30, max: Infinity },
      { zona: 'Moderado', min: mp + 10, max: mp + 30 },
      { zona: 'Ritmo maratón', min: mp - 10, max: mp + 10 },
      { zona: 'Rápido', min: 0, max: mp - 10 }
    ];
    const km = Z.map(() => 0);
    for (const a of acts) {
      if (!/Run/.test(a.deporte) || !a.ritmo_s || now - parseL(a.fecha) > 28 * 864e5) continue;
      const i = Z.findIndex((z) => a.ritmo_s >= z.min && a.ritmo_s < z.max);
      if (i >= 0) km[i] += Number(a.km) || 0;
    }
    const tot = d3.sum(km) || 1;
    return Z.map((z, i) => ({ zona: z.zona, km: r1(km[i]), pct: Math.round((km[i] / tot) * 100) }));
  }
});

dash.calc('workouts', {
  title: 'Entrenos en formato intervals.icu',
  description: 'Cada sesión del plan escrita en el formato de texto de intervals.icu, con tus ritmos actuales, lista para pegar y sincronizar con Garmin.',
  inputs: ['sesiones', 'kpis'],
  fn: (sesiones, kpis) => {
    const mp = (kpis && kpis[0] && kpis[0].ritmo_mp_s) || 330;
    const rg = (slow, fast) => `${fmtPace(slow)}-${fmtPace(fast)}/km Pace`;
    const at = (c, w = 5) => rg(c + w, c - w);
    const EASY = rg(mp + 75, mp + 45);
    const km = (x) => `${Math.max(0.1, r1(x))}km`;
    const ek = (p) => 60 / p; // km recorridos en 1 minuto a ese ritmo
    const wrap = (main, total, used) => `Calentamiento\n- ${km(2)} ${EASY}\n\n${main}\n\nVuelta a la calma\n- ${km(Math.max(1, total - 2 - used))} ${EASY}`;
    const out = [];
    for (const s of sesiones) {
      if (s.tipo === 'descanso') continue;
      const K = s.km_plan, d = s.detalle || '';
      let sport = 'Run', txt = '';
      if (s.tipo === 'bici') { sport = 'Ride'; txt = `- Bici zona 2 ${/120/.test(d) ? '90m' : '60m'} Z2 HR`; }
      else if (s.tipo === 'suave') txt = `- Rodaje suave ${km(K)} ${EASY}`;
      else if (s.tipo === 'activacion') {
        const repeats=d.includes('4 rectas')?4:3;
        txt=['- '+km(K-repeats*.2)+' '+EASY,'','Rectas '+repeats+'x','- 100m '+at(mp-60,10),'- 100m '+EASY].join('\n');
      }
      else if (s.tipo === 'larga') {
        if (s.fase === 'Desarrollo') txt = `- ${km(K - 3)} ${EASY}\n- Final vivo ${km(3)} ${at(mp + 15)}`;
        else if (s.fase === 'Específica') txt = `- ${km(K - 10)} ${EASY}\n- Ritmo maratón ${km(10)} ${at(mp)}`;
        else if (s.fase === 'Afinamiento') { const a = Math.max(1, (K - 5) / 2); txt = `- ${km(a)} ${EASY}\n- Ritmo maratón ${km(5)} ${at(mp)}\n- ${km(K - 5 - a)} ${EASY}`; }
        else txt = `- Tirada larga ${km(K)} ${EASY}`;
      }
      else if (s.tipo === 'test') txt = `Calentamiento\n- ${km(3)} ${EASY}\n\nTest\n- Test 10K a tope 10km ${rg(mp - 25, mp - 45)}\n\nVuelta a la calma\n- ${km(2)} ${EASY}`;
      else if (s.tipo === 'carrera') txt = K > 30 ? `- Salida controlada 10km ${at(mp + 5)}\n- Ritmo maratón 32.2km ${at(mp)}` : `- Media a ritmo 21.1km ${at(mp - 12)}`;
      else if(s.blocks) {
        const {n,pace,rest}=s.blocks;
        txt=['- 2km '+EASY,'','Series '+n+'x','- 1km '+at(pace),'- 250m '+EASY,'','Vuelta a la calma','- '+Math.round(rest*1000)+'m '+EASY].join('\n');
      }
      else if(s.tipo==='calidad' && /rectas|Fartlek/.test(d)){
        const fart=d.includes('Fartlek'), reps=fart?10:6;
        txt=['- '+km(K-reps*(fart?.3:.2))+' '+EASY,'',(fart?'Fartlek ':'Rectas ')+reps+'x','- '+(fart?'200m ':'100m ')+at(mp-(fart?25:60),10),'- 100m '+EASY].join('\n');
      }
      else if (s.tipo === 'calidad') {
        const E = mp + 60;
        let main, used;
        if (/Fartlek/.test(d)) { main = `Fartlek 10x\n- Vivo 1m ${at(mp - 25)}\n- Suave 1m ${EASY}`; used = 10 * (ek(mp - 25) + ek(E)); }
        else if (/Umbral/.test(d)) { main = `Umbral 3x\n- 10m ${at(mp - 20)}\n- 2m ${EASY}`; used = 3 * (10 * ek(mp - 20) + 2 * ek(E)); }
        else if (/6×1 km/.test(d)) { main = `Series 6x\n- 1km ${at(mp - 30)}\n- 1m30 ${EASY}`; used = 6 * (1 + 1.5 * ek(E)); }
        else if (/2×6 km/.test(d)) { main = `Ritmo maratón 2x\n- 6km ${at(mp)}\n- 1km ${EASY}`; used = 14; }
        else if (/5×2 km/.test(d)) { main = `Ritmo media 5x\n- 2km ${at(mp - 12)}\n- 2m ${EASY}`; used = 5 * (2 + 2 * ek(E)); }
        else if (/3×3 km/.test(d)) { main = `Ritmo maratón 3x\n- 3km ${at(mp)}\n- 3m ${EASY}`; used = 3 * (3 + 3 * ek(E)); }
        else if (/4×1 km/.test(d)) { main = `Ritmo media 4x\n- 1km ${at(mp - 12)}\n- 2m ${EASY}`; used = 4 * (1 + 2 * ek(E)); }
        else if (/3×1 km/.test(d)) { main = `Ritmo maratón 3x\n- 1km ${at(mp)}\n- 2m ${EASY}`; used = 3 * (1 + 2 * ek(E)); }
        else { main = `Rectas 6x\n- 20s ${at(mp - 60, 10)}\n- 1m ${EASY}`; used = 6 * (ek(mp - 60) / 3 + ek(E)); }
        txt = wrap(main, K, used);
      }
      out.push({ fecha: s.fecha, deporte: sport, nombre: `NextRun · ${s.titulo}`, km: K, texto: txt });
    }
    return out;
  }
});
