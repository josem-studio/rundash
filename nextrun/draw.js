const ES = d3.formatLocale({ decimal: ',', thousands: '.', grouping: [3], currency: ['', '€'] });
const F = { n0: ES.format(',.0f'), n1: ES.format(',.1f') };
const C = { acc: '#c6f36b', ink: '#0b0b0c', long: '#b48cff', bike: '#7da7ff', q: '#ff9f5a', easy: '#62d2c3', race: '#ff6fa0', mod: '#a5adba', grey: '#2a2a30', muted: '#8b8b92', line: 'rgba(255,255,255,0.07)' };
const PHASE = { Base: '#62d2c3', Desarrollo: '#7da7ff', Descarga: '#4a4a54', 'Específica': '#ff9f5a', Afinamiento: '#a1a1aa', Carrera: '#ff6fa0' };
const TYPE = { suave: 'Rodaje suave', calidad: 'Calidad', larga: 'Tirada larga', bici: 'Bici', test: 'Test', carrera: 'Carrera', activacion: 'Activación', descanso: 'Descanso' };
const TCOL = { suave: C.easy, calidad: C.q, larga: C.long, bici: C.bike, test: C.race, carrera: C.race, activacion: '#bfc2c8', descanso: '#3a3a40' };
const ZC = { Suave: C.easy, Moderado: C.mod, 'Ritmo maratón': C.bike, 'Rápido': C.q };
const DL = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const el$ = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const mark = (e, src, field, row) => { e.dataset.source = src; if (field) e.dataset.field = field; if (row != null) e.dataset.row = String(row); return e; };
const failMsg = (el, q, what) => { el.replaceChildren(); el.textContent = q.status === 'error' ? `No se pudo cargar ${what}.` : '—'; };
const reduce = !window.matchMedia('(prefers-reduced-motion: no-preference)').matches;
const firstTime = (el) => { if (reduce || el.dataset.anim === 'done') return false; el.dataset.anim = 'done'; return true; };
const hitoLbl = (h) => h === 'MARATÓN' ? '42K' : h === 'Mitja Marató' ? '21K' : '10K';
const curWeek = (rows) => { const t = window.NR.ymd(new Date()); const r = rows.find((o) => o.fecha === t); return r ? r.semana : (t < rows[0].fecha ? rows[0].semana : rows[rows.length - 1].semana); };

function tipBox(host) {
  const t = el$('div', 'nr-tip'); t.hidden = true; host.appendChild(t);
  return {
    show(lines, x, y) {
      t.replaceChildren(...lines.map((l, i) => el$('div', i ? '' : 'nr-tip-h', l)));
      t.hidden = false;
      const W = host.clientWidth, tw = t.offsetWidth;
      t.style.left = Math.max(0, Math.min(W - tw, x - tw / 2)) + 'px';
      t.style.top = Math.max(0, y - t.offsetHeight - 12) + 'px';
    },
    hide() { t.hidden = true; }
  };
}

/* ---------- Preparar para Garmin vía intervals.icu ---------- */
// Qué días has copiado ya: se recuerda solo en este dispositivo.
const SENT_KEY = 'nr-icu-sent';
const getSent = () => { try { return new Set(JSON.parse(localStorage.getItem(SENT_KEY) || '[]')); } catch (e) { return new Set(); } };
const setSent = (fecha, on) => { try { const s = getSent(); if (on) s.add(fecha); else s.delete(fecha); localStorage.setItem(SENT_KEY, JSON.stringify(Array.from(s).slice(-200))); } catch (e) { /* sin almacenamiento */ } };
const redrawIcu = () => { dash.draw('hoy'); dash.draw('semana'); dash.draw('cal'); };
async function copyText(text) {
  try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(text); return true; } } catch (e) { /* bloqueado */ }
  return false;
}
const icuLink = () => { const a = el$('a', 'nr-btn ghost', 'Abrir intervals.icu ↗'); a.href = 'https://intervals.icu'; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; };
function icuPanel(w, wi, opts) {
  const o = opts || {};
  const sent = getSent().has(w.fecha);
  const box = mark(el$('div', 'nr-icup' + (o.compact ? ' compact' : '')), 'workouts', null, wi);
  const row = el$('div', 'nr-icurow');
  const b = el$('button', 'nr-btn ' + (sent ? 'soft' : 'primary'), sent ? '✓ Enviado · copiar otra vez' : (o.label || '⌚ Copiar entreno'));
  b.type = 'button';
  const prev = el$('details', 'nr-icuprev'); prev.open = !!o.open;
  prev.append(el$('summary', '', 'Ver entreno'), el$('pre', '', w.texto));
  const ta = el$('textarea', 'nr-icuta'); ta.value = w.texto; ta.readOnly = true; ta.hidden = true; ta.rows = Math.min(12, w.texto.split('\n').length + 1);
  ta.setAttribute('aria-label', 'Texto del entreno para intervals.icu');
  const manual = el$('button', 'nr-link', sent ? 'Marcar como no enviado' : 'Ya lo he enviado'); manual.type = 'button';
  manual.onclick = (ev) => { ev.stopPropagation(); setSent(w.fecha, !sent); redrawIcu(); };
  b.onclick = async (ev) => {
    ev.stopPropagation();
    if (await copyText(w.texto)) {
      // Only explicit confirmation marks a workout sent.
      b.textContent = '✓ Copiado · pégalo en intervals.icu'; b.classList.add('done');
      setTimeout(redrawIcu, 1800);
    } else {
      ta.hidden = false; prev.hidden = true; ta.focus(); ta.select();
      b.textContent = 'Selecciona el texto y cópialo';
    }
  };
  row.append(b, icuLink());
  box.append(row, prev, ta, manual);
  return box;
}

/* ---------- Números ---------- */
dash.draw('kv', (el) => {
  const q = dash.data(el.dataset.source);
  el.classList.toggle('dash-skeleton', q.status === 'loading');
  const row = q.status === 'ok' && Array.isArray(q.data) ? q.data[Number(el.dataset.row || 0)] : null;
  const v = row ? row[el.dataset.field] : null;
  const f = el.dataset.fmt;
  const fmt = (x) => f === 'n0' ? F.n0(x) : f === 'n1' ? F.n1(x) : String(x);
  if (v == null || v === '') { el.textContent = '—'; return; }
  if (el.dataset.v === String(v) && el.dataset.c === 'done') return;
  el.dataset.v = String(v);
  if (el.hasAttribute('data-count') && typeof v === 'number' && !reduce && el.dataset.c !== 'done') {
    el.dataset.c = 'done';
    d3.select(el).transition().duration(1200).ease(d3.easeCubicOut)
      .tween('text', () => { const i = d3.interpolateNumber(0, v); return (t) => { el.textContent = fmt(t < 1 ? i(t) : v); }; });
  } else {
    el.dataset.c = 'done';
    d3.select(el).interrupt();
    el.textContent = fmt(v);
  }
});

/* ---------- Barra y anillo del objetivo semanal ---------- */
dash.draw('bar', (el) => {
  const q = dash.data('kpis');
  const r = q.status === 'ok' && q.data ? q.data[0] : null;
  el.textContent = '';
  el.style.width = (r ? Math.min(100, r.pct_semana || 0) : 0) + '%';
});

dash.draw('ring', (el) => {
  const q = dash.data('kpis');
  const r = q.status === 'ok' && q.data ? q.data[0] : null;
  const pct = r ? Math.min(100, r.pct_semana || 0) : 0;
  const R = 48, L = 2 * Math.PI * R;
  let svg = el.querySelector('svg');
  if (!svg) {
    el.replaceChildren();
    const s = d3.select(el).append('svg').attr('viewBox', '0 0 120 120').attr('role', 'img');
    s.append('circle').attr('class', 'trk').attr('cx', 60).attr('cy', 60).attr('r', R).attr('fill', 'none').attr('stroke-width', 12);
    s.append('circle').attr('class', 'arc').attr('cx', 60).attr('cy', 60).attr('r', R).attr('fill', 'none').attr('stroke-width', 12).attr('stroke-linecap', 'round').attr('transform', 'rotate(-90 60 60)').attr('stroke-dasharray', L).attr('stroke-dashoffset', L);
    svg = s.node();
  }
  svg.setAttribute('aria-label', `Semana completada al ${pct} %`);
  const arc = d3.select(svg).select('.arc');
  const off = pct > 0 ? L * (1 - pct / 100) : L;
  if (reduce) arc.attr('stroke-dashoffset', off);
  else arc.transition().duration(1300).ease(d3.easeCubicOut).attr('stroke-dashoffset', off);
});

/* ---------- Lunes a domingo (tarjeta lima) ---------- */
dash.draw('semdias', (el) => {
  const q = dash.data('sesiones');
  el.classList.toggle('dash-skeleton', q.status === 'loading');
  if (q.status !== 'ok' || !q.data.length) return failMsg(el, q, 'la semana');
  const today = window.NR.ymd(new Date());
  const wk = curWeek(q.data);
  const days = q.data.map((r, i) => ({ r, i })).filter((o) => o.r.semana === wk);
  const W = el.clientWidth || 320, H = 168, top = 22, bot = 34;
  el.replaceChildren();
  const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H).attr('role', 'img').attr('aria-label', 'Kilómetros previstos y hechos de lunes a domingo');
  const x = d3.scaleBand().domain(days.map((o) => o.r.fecha)).range([0, W]).padding(0.3);
  const ymax = Math.max(8, d3.max(days, (o) => Math.max(o.r.km_plan, o.r.km_real)));
  const y = d3.scaleLinear().domain([0, ymax]).range([H - bot, top]);
  const bw = x.bandwidth(), rr = Math.min(bw / 2, 14);
  const anim = firstTime(el);
  days.forEach(({ r, i }, j) => {
    const cx = x(r.fecha), mid = cx + bw / 2;
    const ph = r.km_plan > 0 ? Math.max(bw, y(0) - y(r.km_plan)) : bw;
    svg.append('rect').attr('class', r.km_plan > 0 ? 'trk' : 'trk rest').attr('x', cx).attr('width', bw).attr('y', y(0) - ph).attr('height', ph).attr('rx', rr);
    if (r.km_real > 0) {
      const h = Math.max(bw, y(0) - y(r.km_real));
      const b = svg.append('rect').attr('class', 'fill').attr('x', cx).attr('width', bw).attr('rx', rr);
      if (anim) b.attr('y', y(0)).attr('height', 0).transition().delay(250 + j * 70).duration(700).ease(d3.easeCubicOut).attr('y', y(0) - h).attr('height', h);
      else b.attr('y', y(0) - h).attr('height', h);
      svg.append('text').attr('class', 'v').attr('x', mid).attr('y', y(0) - Math.max(h, ph) - 6).attr('text-anchor', 'middle').attr('data-source', 'sesiones').attr('data-field', 'km_real').attr('data-row', i).text(F.n1(r.km_real));
    } else if (r.km_plan > 0) {
      svg.append('text').attr('class', 'vp').attr('x', mid).attr('y', y(0) - ph - 6).attr('text-anchor', 'middle').attr('data-source', 'sesiones').attr('data-field', 'km_plan').attr('data-row', i).text(F.n0(r.km_plan));
    } else if (r.tipo === 'bici') {
      svg.append('text').attr('class', 'vp').attr('x', mid).attr('y', y(0) - bw / 2 + 4).attr('text-anchor', 'middle').text(r.bici_real > 0 ? '✓' : 'bici');
    }
    const isT = r.fecha === today;
    svg.append('rect').attr('class', isT ? 'dp on' : 'dp').attr('x', mid - 13).attr('y', H - 26).attr('width', 26).attr('height', 22).attr('rx', 11);
    svg.append('text').attr('class', isT ? 'dl on' : 'dl').attr('x', mid).attr('y', H - 11).attr('text-anchor', 'middle').text(DL[j]);
  });
});

/* ---------- Sesión de hoy ---------- */
dash.draw('hoy', (el) => {
  const q = dash.data('sesiones');
  el.classList.toggle('dash-skeleton', q.status === 'loading');
  if (q.status !== 'ok' || !q.data.length) return failMsg(el, q, 'la sesión de hoy');
  const today = window.NR.ymd(new Date());
  const i = q.data.findIndex((r) => r.fecha === today);
  el.replaceChildren();
  if (i < 0) { el.append(el$('div', 'nr-hoy-t', today < q.data[0].fecha ? 'El plan empieza el 23 de noviembre' : 'Plan completado')); return; }
  const r = q.data[i];
  const top = el$('div', 'nr-hoy-top');
  top.append(el$('span', `nr-badge ty-${r.tipo}`, TYPE[r.tipo] || r.tipo), el$('span', 'nr-hoy-d', `${r.dia} ${r.num} ${r.mes}`));
  const body = el$('div', 'nr-hoy-body');
  const txt = el$('div', 'nr-hoy-txt');
  txt.append(el$('div', 'nr-hoy-t', r.titulo), el$('div', 'nr-hoy-x', r.detalle));
  const km = el$('div', 'nr-hoy-km');
  if (r.km_plan > 0) { km.append(mark(el$('b', '', F.n1(r.km_plan)), 'sesiones', 'km_plan', i), el$('span', '', 'km previstos')); }
  else km.append(el$('b', 'sm', r.tipo === 'bici' ? '60–120′' : 'Off'), el$('span', '', r.tipo === 'bici' ? 'zona 2' : 'recupera'));
  body.append(txt, km);
  el.append(top, body);
  if (r.km_real > 0) {
    const d = el$('div', 'nr-done');
    d.append(el$('span', 'ck', '✓'), document.createTextNode('Hecho hoy · '), mark(el$('b', '', F.n1(r.km_real)), 'sesiones', 'km_real', i), document.createTextNode(' km'));
    el.append(d);
  }
  const wq = dash.data('workouts');
  const wi = wq.status === 'ok' ? wq.data.findIndex((w) => w.fecha === r.fecha) : -1;
  if (wi >= 0 && !(r.km_real > 0)) el.append(icuPanel(wq.data[wi], wi, { label: '⌚ Copiar para intervals.icu' }));
  const n = q.data.slice(i + 1).findIndex((o) => o.tipo !== 'descanso');
  if (n >= 0) {
    const nx = q.data[i + 1 + n];
    const nl = el$('div', 'nr-next');
    nl.append(el$('span', 'k', 'Siguiente'), el$('span', `nr-dot ty-${nx.tipo}`), el$('span', '', `${nx.dia} ${nx.num} · ${nx.titulo}${nx.km_plan > 0 ? ' · ' + F.n1(nx.km_plan) + ' km' : ''}`));
    el.append(nl);
  }
});

/* ---------- Camino a la meta (fases) ---------- */
dash.draw('fases', (el) => {
  const q = dash.data('semanas');
  el.classList.toggle('dash-skeleton', q.status === 'loading');
  if (q.status !== 'ok') return failMsg(el, q, 'las fases');
  const plan = q.data.filter((d) => d.objetivo_km != null);
  if (!plan.length) { el.textContent = '—'; return; }
  const W = el.clientWidth || 340, H = 100, m = { l: 2, r: 2 };
  el.replaceChildren();
  const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H).attr('role', 'img').attr('aria-label', 'Fases del plan hasta la maratón y posición actual');
  const x = d3.scaleLinear().domain([0, plan.length]).range([m.l, W - m.r]);
  const y0 = 34, h = 22;
  const anim = firstTime(el);
  const segs = svg.selectAll('rect.s').data(plan).join('rect').attr('class', 's').attr('x', (d, i) => x(i) + 1.5).attr('width', (d, i) => Math.max(1, x(i + 1) - x(i) - 3)).attr('y', y0).attr('height', h).attr('rx', 7)
    .attr('fill', (d) => PHASE[d.fase] || C.grey).attr('opacity', (d) => d.estado === 'pasada' ? 0.3 : 1);
  if (anim) segs.attr('opacity', 0).transition().delay((d, i) => i * 45).duration(300).attr('opacity', (d) => d.estado === 'pasada' ? 0.3 : 1);
  const groups = [];
  plan.forEach((d, i) => { const g = groups[groups.length - 1]; if (g && g.fase === d.fase) g.n += 1; else groups.push({ fase: d.fase, i, n: 1 }); });
  groups.filter((g) => x(g.i + g.n) - x(g.i) > 56).forEach((g) => {
    svg.append('text').attr('class', 'ph').attr('x', (x(g.i) + x(g.i + g.n)) / 2).attr('y', y0 + h + 16).attr('text-anchor', 'middle').text(g.fase);
  });
  plan.forEach((d, i) => {
    if (!d.hito) return;
    svg.append('text').attr('class', 'hit').attr('x', (x(i) + x(i + 1)) / 2).attr('y', y0 - 9).attr('text-anchor', 'middle').text(hitoLbl(d.hito));
  });
  const idx = plan.findIndex((d) => d.estado === 'actual');
  if (idx >= 0) {
    const dow = (new Date().getDay() + 6) % 7;
    const px = x(idx + (dow + 0.5) / 7);
    const mk = svg.append('g').attr('class', 'mk');
    mk.append('line').attr('x1', 0).attr('x2', 0).attr('y1', y0 - 5).attr('y2', y0 + h + 5).attr('stroke', '#fff').attr('stroke-width', 3).attr('stroke-linecap', 'round');
    mk.append('circle').attr('cx', 0).attr('cy', y0 + h + 31).attr('r', 3.5).attr('fill', C.acc);
    mk.append('text').attr('class', 'here').attr('x', 0).attr('y', y0 + h + 35).attr('dx', px > W - 90 ? -9 : 9).attr('text-anchor', px > W - 90 ? 'end' : 'start').text(`Estás aquí · semana ${idx + 1}/${plan.length}`);
    if (anim) mk.attr('transform', `translate(${x(0)},0)`).transition().delay(350).duration(1000).ease(d3.easeCubicOut).attr('transform', `translate(${px},0)`);
    else mk.attr('transform', `translate(${px},0)`);
  }
});

/* ---------- Escalera de la tirada larga ---------- */
dash.draw('escalera', (el) => {
  const k = dash.data('kpis');
  el.classList.toggle('dash-skeleton', k.status === 'loading');
  if (k.status !== 'ok' || !k.data) return failMsg(el, k, 'la tirada larga');
  const r = k.data[0];
  const W = el.clientWidth || 320, H = 86, m = { l: 6, r: 16 };
  el.replaceChildren();
  const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H).attr('role', 'img').attr('aria-label', `Tirada más larga reciente ${F.n1(r.larga6)} km de 42,2`);
  const x = d3.scaleLinear().domain([0, 42.195]).range([m.l, W - m.r]);
  const y = 28, h = 18;
  svg.append('rect').attr('x', x(0)).attr('width', x(42.195) - x(0)).attr('y', y).attr('height', h).attr('rx', 9).attr('fill', '#1c1c20');
  const fill = svg.append('rect').attr('x', x(0)).attr('y', y).attr('height', h).attr('rx', 9).attr('fill', C.long);
  if (firstTime(el)) fill.attr('width', 0).transition().duration(1200).ease(d3.easeCubicOut).attr('width', x(r.larga6) - x(0));
  else fill.attr('width', x(r.larga6) - x(0));
  [10, 21.1, 30, 42.195].forEach((v) => {
    svg.append('line').attr('x1', x(v)).attr('x2', x(v)).attr('y1', y - 4).attr('y2', y + h + 4).attr('stroke', v === 42.195 ? C.race : 'rgba(255,255,255,.18)').attr('stroke-width', v === 42.195 ? 2 : 1);
    svg.append('text').attr('class', 'tk').attr('x', x(v)).attr('y', y + h + 20).attr('text-anchor', v === 42.195 ? 'end' : 'middle').text(v === 42.195 ? 'Meta 42,2' : v === 21.1 ? '21,1' : String(v));
  });
  if (r.larga_semana) svg.append('path').attr('d', `M${x(r.larga_semana)},${y - 6} l-6,-9 h12 z`).attr('fill', '#fff');
  svg.append('path').attr('d', `M${x(33)},${y - 6} l-6,-9 h12 z`).attr('fill', C.q);
});

/* ---------- Zonas de ritmo ---------- */
dash.draw('zonas', (el) => {
  const q = dash.data('zonas');
  el.classList.toggle('dash-skeleton', q.status === 'loading');
  if (q.status !== 'ok') return failMsg(el, q, 'las zonas');
  const data = q.data;
  const W = el.clientWidth || 320, H = 50;
  el.replaceChildren();
  const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H).attr('role', 'img').attr('aria-label', 'Reparto de km por zona de ritmo en las últimas 4 semanas');
  const x = d3.scaleLinear().domain([0, 100]).range([0, W]);
  let acc = 0;
  const segs = data.map((d) => { const s = { ...d, x0: acc }; acc += d.pct; return s; }).filter((d) => d.pct > 0);
  const anim = firstTime(el);
  const rects = svg.selectAll('rect').data(segs).join('rect').attr('y', 4).attr('height', 26).attr('rx', 8).attr('fill', (d) => ZC[d.zona]);
  if (anim) rects.attr('x', 0).attr('width', 0).transition().duration(900).ease(d3.easeCubicOut).attr('x', (d) => x(d.x0) + 2).attr('width', (d) => Math.max(0, x(d.pct) - 4));
  else rects.attr('x', (d) => x(d.x0) + 2).attr('width', (d) => Math.max(0, x(d.pct) - 4));
  svg.append('line').attr('x1', x(80)).attr('x2', x(80)).attr('y1', 0).attr('y2', 34).attr('stroke', '#fff').attr('stroke-width', 1.5).attr('stroke-dasharray', '3 2');
  svg.append('text').attr('class', 'tk').attr('x', x(80)).attr('y', 47).attr('text-anchor', 'middle').text('meta: 80 % suave');
  const lg = el$('div', 'nr-zl');
  data.forEach((d, i) => {
    const it = el$('div', 'nr-zi');
    const dot = el$('i'); dot.style.background = ZC[d.zona];
    const name = el$('span', 'n'); name.append(dot, document.createTextNode(d.zona));
    const km = el$('span', 'k'); km.append(mark(el$('span', '', F.n1(d.km)), 'zonas', 'km', i), document.createTextNode(' km'));
    const pc = el$('span', 'p'); pc.append(mark(el$('b', '', String(d.pct)), 'zonas', 'pct', i), document.createTextNode('%'));
    it.append(name, km, pc);
    lg.append(it);
  });
  el.append(lg);
});

/* ---------- Alertas ---------- */
dash.draw('alertas', (el) => {
  const q = dash.data('alertas');
  el.classList.toggle('dash-skeleton', q.status === 'loading');
  if (q.status !== 'ok') return failMsg(el, q, 'las alertas');
  const card = ({ a, i }) => {
    const box = mark(el$('div', 'nr-alert'), 'alertas', null, i); box.dataset.n = a.nivel;
    const ic = el$('span', 'nr-alert-ic', a.nivel === 'alta' ? '!' : a.nivel === 'media' ? '▲' : a.nivel === 'ok' ? '✓' : 'i');
    const body = el$('div');
    body.append(el$('div', 'nr-alert-t', a.titulo), el$('div', 'nr-alert-x', a.texto));
    box.append(ic, body);
    return box;
  };
  const all = q.data.map((a, i) => ({ a, i }));
  // Primero lo que va bien, luego como máximo 2 avisos que piden acción; lo informativo, plegado.
  const good = all.filter((o) => o.a.nivel === 'ok');
  const act = all.filter((o) => o.a.nivel === 'alta' || o.a.nivel === 'media');
  const main = good.concat(act).slice(0, 3);
  const rest = all.filter((o) => !main.includes(o));
  const list = el$('div', 'nr-alist'); list.append(...main.map(card));
  el.replaceChildren(list);
  if (rest.length) {
    const more = el$('details', 'nr-more');
    more.append(el$('summary', '', `Más avisos e información (${rest.length})`));
    const inner = el$('div', 'nr-alist'); inner.append(...rest.map(card));
    more.append(inner);
    el.append(more);
  }
});

/* ---------- Plan semanal ---------- */
function dayRow(r, i, w, wi, st) {
  const row = el$('div', `nr-day ty-${r.tipo} st-${r.estado}`);
  row.style.setProperty('--tc', TCOL[r.tipo] || '#3a3a40');
  const d = el$('div', 'd'); d.append(el$('span', '', r.dia), el$('b', '', String(r.num)));
  const body = el$('div', 'b');
  const t = el$('div', 't'); t.append(el$('i', `nr-dot ty-${r.tipo}`), document.createTextNode(r.titulo));
  body.append(t, el$('div', 'x', r.detalle));
  if (w && r.estado !== 'hecho' && r.estado !== 'no') {
    const sent = getSent().has(r.fecha);
    const open = st.open === r.fecha;
    const tg = el$('button', 'nr-btn chip' + (sent ? ' sent' : '') + (open ? ' open' : ''), sent ? '⌚ Enviado' : '⌚ Preparar para Garmin');
    tg.type = 'button'; tg.setAttribute('aria-expanded', open ? 'true' : 'false');
    tg.onclick = () => { st.open = open ? null : r.fecha; dash.draw('semana'); };
    body.append(tg);
    if (open) body.append(icuPanel(w, wi, { open: true, compact: true }));
  }
  const km = el$('div', 'km');
  if (r.km_plan > 0) { km.append(mark(el$('b', '', F.n1(r.km_plan)), 'sesiones', 'km_plan', i), el$('span', 'u', ' km')); }
  else km.append(el$('span', 'mut', r.tipo === 'bici' ? 'bici' : ''));
  if (r.km_real > 0) { const s = el$('small', 'ok'); s.append(document.createTextNode('✓ '), mark(el$('span', '', F.n1(r.km_real)), 'sesiones', 'km_real', i), document.createTextNode(' km')); km.append(s); }
  else if (r.bici_real > 0) { const s = el$('small', 'bk'); s.append(document.createTextNode('✓ bici '), mark(el$('span', '', F.n0(r.bici_real)), 'sesiones', 'bici_real', i), document.createTextNode(' km')); km.append(s); }
  else if (r.estado === 'no') km.append(el$('small', 'bad', 'no hecho'));
  row.append(d, body, km);
  return row;
}

function weekBars(host, days, anim) {
  const W = Math.max(260, host.clientWidth || 320), H = 150, m = { t: 20, b: 30 };
  const wrap = el$('div', 'nr-chart nr-wkchart');
  const svg = d3.select(wrap).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H).attr('role', 'img').attr('aria-label', 'Km previstos y hechos cada día de la semana');
  const x = d3.scaleBand().domain(days.map((o) => o.r.fecha)).range([0, W]).padding(0.3);
  const ymax = Math.max(10, d3.max(days, (o) => Math.max(o.r.km_plan, o.r.km_real)));
  const y = d3.scaleLinear().domain([0, ymax]).range([H - m.b, m.t]);
  const bw = x.bandwidth(), rr = Math.min(bw / 2, 12);
  days.forEach(({ r }, j) => {
    const cx = x(r.fecha), col = TCOL[r.tipo];
    const ph = r.km_plan > 0 ? Math.max(bw, y(0) - y(r.km_plan)) : bw;
    svg.append('rect').attr('x', cx).attr('width', bw).attr('y', y(0) - ph).attr('height', ph).attr('rx', rr).attr('fill', r.km_plan > 0 ? col : '#ffffff').attr('fill-opacity', r.km_plan > 0 ? 0.16 : 0.04);
    if (r.tipo === 'bici') svg.append('circle').attr('cx', cx + bw / 2).attr('cy', y(0) - bw / 2).attr('r', Math.min(6, bw / 3)).attr('fill', r.bici_real > 0 ? C.bike : 'none').attr('stroke', C.bike).attr('stroke-width', 1.5);
    if (r.km_real > 0) {
      const h = Math.max(bw, y(0) - y(r.km_real));
      const b = svg.append('rect').attr('x', cx).attr('width', bw).attr('rx', rr).attr('fill', col);
      if (anim) b.attr('y', y(0)).attr('height', 0).transition().delay(j * 60).duration(600).ease(d3.easeCubicOut).attr('y', y(0) - h).attr('height', h);
      else b.attr('y', y(0) - h).attr('height', h);
    }
    const top = Math.max(r.km_plan, r.km_real);
    if (top > 0) svg.append('text').attr('class', r.km_real > 0 ? 'vl' : 'tk').attr('x', cx + bw / 2).attr('y', y(0) - Math.max(ph, r.km_real > 0 ? Math.max(bw, y(0) - y(r.km_real)) : 0) - 6).attr('text-anchor', 'middle').text(r.km_real > 0 ? F.n1(r.km_real) : F.n0(r.km_plan));
    svg.append('text').attr('class', r.estado === 'hoy' ? 'here' : 'tk').attr('x', cx + bw / 2).attr('y', H - 8).attr('text-anchor', 'middle').text(r.dia);
  });
  return wrap;
}

dash.draw('semana', {
  mount: () => ({ off: 0, open: null }),
  update: (el, st) => {
    const q = dash.data('sesiones');
    el.classList.toggle('dash-skeleton', q.status === 'loading');
    if (q.status !== 'ok' || !q.data.length) return failMsg(el, q, 'el plan');
    const weeks = Array.from(new Set(q.data.map((r) => r.semana)));
    let base = weeks.indexOf(curWeek(q.data));
    if (base < 0) base = 0;
    const idx = Math.max(0, Math.min(weeks.length - 1, base + st.off));
    st.off = idx - base;
    const days = q.data.map((r, i) => ({ r, i })).filter((o) => o.r.semana === weeks[idx]);
    const f = days[0].r;
    const plan = days[0].r.objetivo, real = d3.sum(days, (o) => o.r.km_real);
    const head = el$('div', 'nr-wkhead');
    const prev = el$('button', 'nr-ib', '‹'); prev.type = 'button'; prev.setAttribute('aria-label', 'Semana anterior'); prev.disabled = idx === 0;
    const next = el$('button', 'nr-ib', '›'); next.type = 'button'; next.setAttribute('aria-label', 'Semana siguiente'); next.disabled = idx === weeks.length - 1;
    prev.onclick = () => { st.off -= 1; st.open = null; dash.draw('semana'); };
    next.onclick = () => { st.off += 1; st.open = null; dash.draw('semana'); };
    const mid = el$('div', 'nr-wkt');
    const tag = el$('span', 'nr-phase', f.fase); tag.style.setProperty('--pc', PHASE[f.fase] || C.grey);
    mid.append(el$('small', '', `Semana ${idx + 1} de ${weeks.length}`), el$('b', '', `${f.num} ${f.mes}${f.hito ? ' · ' + f.hito : ''}`), tag);
    head.append(prev, mid, next);
    const sum = el$('div', 'nr-wksum');
    const big = el$('div', 'a');
    big.append(el$('span', 'nr-display sm', F.n1(real)), el$('span', 'u', ` / ${F.n0(plan)} km`));
    sum.append(big);
    if (st.off !== 0) { const back = el$('button', 'nr-btn chip', '↺ Volver a esta semana'); back.type = 'button'; back.onclick = () => { st.off = 0; st.open = null; dash.draw('semana'); }; sum.append(back); }
    const bars = weekBars(el, days, firstTime(el));
    const list = el$('div', 'nr-days');
    const wq = dash.data('workouts');
    const wl = wq.status === 'ok' ? wq.data : [];
    list.append(...days.map((o) => { const wi = wl.findIndex((w) => w.fecha === o.r.fecha); return dayRow(o.r, o.i, wi >= 0 ? wl[wi] : null, wi, st); }));
    el.replaceChildren(head, sum, bars, list);
  }
});

/* ---------- Calendario ---------- */
dash.draw('cal', {
  mount: () => ({ sel: null }),
  update: (el, st) => {
    const q = dash.data('sesiones');
    el.classList.toggle('dash-skeleton', q.status === 'loading');
    if (q.status !== 'ok' || !q.data.length) return failMsg(el, q, 'el calendario');
    const today = window.NR.ymd(new Date());
    if (!st.sel) st.sel = q.data.some((r) => r.fecha === today) ? today : q.data[0].fecha;
    const sentSet = getSent();
    const NR = window.NR;
    const SHORT = { suave: 'Suave', calidad: 'Calidad', larga: 'Larga', bici: 'Bici', test: 'Test 10K', carrera: 'Carrera', activacion: 'Activación', descanso: 'Descanso' };
    const MESL = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
    const STATE = { hecho: 'hecho', no: 'no hecho', hoy: 'hoy', pendiente: 'pendiente', descanso: 'descanso' };
    const grid = el$('div', 'nr-cal2');
    const head = el$('div', 'nr-c2row nr-c2head');
    head.append(...['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((d) => el$('span', '', d)), el$('span', 'tot', 'Semana'));
    grid.append(head);
    let lastM = -1, detRow = null;
    for (const [wk, days] of d3.groups(q.data.map((r, i) => ({ r, i })), (o) => o.r.semana)) {
      const d0 = NR.parseL(wk);
      if (d0.getMonth() !== lastM) { lastM = d0.getMonth(); grid.append(el$('div', 'nr-c2month', `${MESL[lastM]} ${d0.getFullYear()}`)); }
      const f = days[0].r;
      const cur = days.some((o) => o.r.fecha === today);
      const row = el$('div', 'nr-c2row' + (cur ? ' cur' : ''));
      row.style.setProperty('--pc', PHASE[f.fase] || C.grey);
      for (const { r, i } of days) {
        const done = r.estado === 'hecho';
        const c = mark(el$('button', `nr-c2 ty-${r.tipo} st-${r.estado}${r.fecha === st.sel ? ' sel' : ''}${r.fecha === today ? ' today' : ''}`), 'sesiones', null, i);
        c.type = 'button';
        c.style.setProperty('--tc', TCOL[r.tipo] || '#3a3a40');
        c.setAttribute('aria-label', `${r.dia} ${r.num} ${r.mes}: ${r.titulo}, ${STATE[r.estado] || r.estado}${r.km_plan > 0 ? ', ' + F.n1(r.km_plan) + ' km' : ''}`);
        c.setAttribute('aria-pressed', r.fecha === st.sel ? 'true' : 'false');
        if(r.km_real || r.bici_real) c.setAttribute('aria-label',c.getAttribute('aria-label')+', carrera '+F.n1(r.km_real)+' km, bici '+F.n1(r.bici_real)+' km');
        const n = el$('span', 'n', String(r.num));
        if (r.fecha === today) n.append(el$('em', '', 'Hoy'));
        c.append(n);
        const main = r.tipo === 'carrera' ? (r.km_plan > 30 ? '42K' : '21K') : r.km_real > 0 ? F.n0(r.km_real) : r.km_plan > 0 ? F.n0(r.km_plan) : '';
        if (main) c.append(el$('span', 'k', main));
        c.append(el$('span', 'w', SHORT[r.tipo] || r.tipo));
        if (done) c.append(el$('i', 'ck', '✓'));
        else if (sentSet.has(r.fecha)) c.append(el$('i', 'snt', '⌚'));
        c.onclick = () => { st.sel = st.sel === r.fecha ? null : r.fecha; if (!st.sel) st.sel = 'none'; dash.draw('cal'); };
        row.append(c);
      }
      const plan = days[0].r.objetivo, real = d3.sum(days, (o) => o.r.km_real);
      const tot = el$('div', 'tot');
      tot.append(el$('b', '', F.n0(plan)), el$('small', '', f.hito || f.fase));
      const pb = el$('i', 'pb'); pb.style.setProperty('--p', (plan ? Math.min(100, (real / plan) * 100) : 0) + '%'); tot.append(pb);
      row.append(tot);
      grid.append(row);
      if (days.some((o) => o.r.fecha === st.sel)) detRow = row;
    }
    const s = q.data.find((r) => r.fecha === st.sel);
    const det = el$('div', 'nr-caldet');
    if (s) {
      det.style.setProperty('--tc', TCOL[s.tipo] || '#3a3a40');
      const top = el$('div', 'h'); top.append(el$('span', `nr-badge ty-${s.tipo}`, TYPE[s.tipo] || s.tipo), el$('span', 'd', `${s.dia} ${s.num} ${s.mes}`));
      det.append(top, el$('div', 't', s.titulo), el$('div', 'x', s.detalle));
      const parts = [];
      if (s.km_plan > 0) parts.push(`Previsto ${F.n1(s.km_plan)} km`);
      if (s.km_real > 0) parts.push(`Hecho ${F.n1(s.km_real)} km`);
      if (s.bici_real > 0) parts.push(`Bici ${F.n0(s.bici_real)} km`);
      if (parts.length) det.append(el$('div', 'm', parts.join(' · ')));
      const wq = dash.data('workouts');
      const wi = wq.status === 'ok' ? wq.data.findIndex((w) => w.fecha === s.fecha) : -1;
      if (wi >= 0 && s.estado !== 'hecho' && s.estado !== 'no') det.append(icuPanel(wq.data[wi], wi, { compact: true, label: '⌚ Preparar para Garmin' }));
      if (detRow) detRow.after(det);
    }
    el.replaceChildren(grid);
    if (s && detRow) detRow.after(det);
  }
});

/* ---------- Volumen semanal: cápsulas con transición entre periodos ---------- */
dash.draw('vol', (el) => {
  const q = dash.data('semanas');
  el.classList.toggle('dash-skeleton', q.status === 'loading');
  if (q.status !== 'ok') return failMsg(el, q, 'el volumen');
  const NR = window.NR, all = q.data;
  const range = window.NR_volRange || 'reciente';
  const ci = Math.max(0, all.findIndex((d) => d.estado === 'actual'));
  const data = range === 'reciente' ? all.slice(Math.max(0, ci - 7), ci + 1) : all;
  const W = el.clientWidth || 340, H = 250, m = { t: 26, r: 4, b: 26, l: 28 };
  let svg = d3.select(el).select('svg.nr-vol');
  if (svg.empty()) {
    el.replaceChildren();
    svg = d3.select(el).append('svg').attr('class', 'nr-vol').attr('role', 'img').attr('aria-label', 'Kilómetros corridos por semana frente al objetivo del plan');
    ['grid', 'tg', 'rb', 'lb', 'hi', 'ax', 'hit'].forEach((c) => svg.append('g').attr('class', c));
    el._tip = tipBox(el);
  }
  svg.attr('viewBox', `0 0 ${W} ${H}`).attr('height', H);
  const x = d3.scaleBand().domain(data.map((d) => d.semana)).range([m.l, W - m.r]).padding(range === 'reciente' ? 0.3 : 0.22);
  const ymax = d3.max(data, (d) => Math.max(d.km_carrera, d.objetivo_km || 0)) || 10;
  const y = d3.scaleLinear().domain([0, ymax * 1.12]).nice().range([H - m.b, m.t]);
  const bw = x.bandwidth(), rr = Math.min(bw / 2, 10);
  const T = (sel) => reduce ? sel : sel.transition().duration(650).ease(d3.easeCubicInOut);
  const ticks = y.ticks(4);
  svg.select('g.grid').selectAll('line').data(ticks).join('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', (d) => y(d)).attr('y2', (d) => y(d)).attr('stroke', C.line);
  svg.select('g.grid').selectAll('text').data(ticks).join('text').attr('class', 'tk').attr('x', m.l - 6).attr('y', (d) => y(d) + 4).attr('text-anchor', 'end').text((d) => d);
  const tg = svg.select('g.tg').selectAll('rect').data(data.filter((d) => d.objetivo_km), (d) => d.semana)
    .join((en) => en.append('rect').attr('x', (d) => x(d.semana)).attr('width', bw).attr('y', y(0)).attr('height', 0).attr('rx', rr));
  tg.attr('fill', (d) => PHASE[d.fase] || C.grey).attr('fill-opacity', 0.2);
  T(tg).attr('x', (d) => x(d.semana)).attr('width', bw).attr('y', (d) => y(d.objetivo_km)).attr('height', (d) => y(0) - y(d.objetivo_km)).attr('rx', rr);
  const real = data.filter((d) => d.estado !== 'futura' && d.km_carrera > 0);
  const rb = svg.select('g.rb').selectAll('rect').data(real, (d) => d.semana)
    .join((en) => en.append('rect').attr('x', (d) => x(d.semana)).attr('width', bw).attr('y', y(0)).attr('height', 0).attr('rx', rr));
  rb.attr('fill', (d) => d.estado === 'actual' ? '#ffffff' : C.acc);
  T(rb).attr('x', (d) => x(d.semana)).attr('width', bw).attr('y', (d) => y(d.km_carrera)).attr('height', (d) => Math.max(2, y(0) - y(d.km_carrera))).attr('rx', rr);
  const showAll = bw >= 20;
  const lab = svg.select('g.lb').selectAll('text').data(real.filter((d) => showAll || d.estado === 'actual'), (d) => d.semana)
    .join((en) => en.append('text').attr('class', 'vl').attr('text-anchor', 'middle').attr('x', (d) => x(d.semana) + bw / 2).attr('y', y(0) - 6));
  lab.text((d) => Math.round(d.km_carrera));
  T(lab).attr('x', (d) => x(d.semana) + bw / 2).attr('y', (d) => y(d.km_carrera) - 6);
  const hi = svg.select('g.hi').selectAll('text').data(data.filter((d) => d.hito), (d) => d.semana)
    .join((en) => en.append('text').attr('class', 'hit').attr('text-anchor', 'middle').attr('x', (d) => x(d.semana) + bw / 2).attr('y', y(0)));
  hi.text((d) => hitoLbl(d.hito));
  T(hi).attr('x', (d) => x(d.semana) + bw / 2).attr('y', (d) => y(d.objetivo_km) - 6);
  const ax = svg.select('g.ax'); ax.selectAll('*').remove();
  if (range === 'reciente') data.forEach((d) => { ax.append('text').attr('class', d.estado === 'actual' ? 'here' : 'tk').attr('x', x(d.semana) + bw / 2).attr('y', H - 6).attr('text-anchor', 'middle').text(d.estado === 'actual' ? 'Esta' : d.etiqueta); });
  else { let lastM = -1; data.forEach((d) => { const dt = NR.parseL(d.semana); if (dt.getMonth() !== lastM) { lastM = dt.getMonth(); ax.append('text').attr('class', 'tk').attr('x', x(d.semana)).attr('y', H - 6).text(NR.MES[lastM]); } }); }
  const tip = el._tip;
  svg.select('g.hit').selectAll('rect').data(data, (d) => d.semana).join('rect')
    .attr('x', (d) => x(d.semana) - (x.step() - bw) / 2).attr('width', x.step()).attr('y', m.t).attr('height', H - m.b - m.t).attr('fill', 'transparent')
    .on('pointerenter pointermove', (ev, d) => {
      const lines = [`Semana del ${d.etiqueta} · ${d.fase}${d.hito ? ' · ' + d.hito : ''}`];
      if (d.estado !== 'futura') lines.push(`Corrido: ${F.n1(d.km_carrera)} km · ${d.salidas} salidas`);
      if (d.objetivo_km) lines.push(`Objetivo: ${F.n0(d.objetivo_km)} km`);
      if (d.tirada_larga) lines.push(`Más larga: ${F.n1(d.tirada_larga)} km`);
      if (d.objetivo_larga) lines.push(`Larga prevista: ${F.n1(d.objetivo_larga)} km`);
      if (d.km_bici) lines.push(`Bici: ${F.n0(d.km_bici)} km`);
      tip.show(lines, x(d.semana) + bw / 2, y(Math.max(d.km_carrera, d.objetivo_km || 0)));
    })
    .on('pointerleave', () => tip.hide());
});

/* ---------- Constancia: días corridos en 12 semanas ---------- */
dash.draw('constancia', (el) => {
  const q = dash.data('acts');
  el.classList.toggle('dash-skeleton', q.status === 'loading');
  if (q.status !== 'ok') return failMsg(el, q, 'la constancia');
  const NR = window.NR, now = new Date();
  const start = NR.addDays(NR.monday(now), -7 * 11);
  const km = new Map();
  for (const a of q.data) { if (!/Run/.test(a.deporte)) continue; const k = NR.ymd(NR.parseL(a.fecha)); km.set(k, (km.get(k) || 0) + (Number(a.km) || 0)); }
  const W = el.clientWidth || 320, lab = 16, gap = 4;
  const cell = Math.max(10, Math.min(24, (W - lab - gap * 12) / 12));
  const H = 7 * (cell + gap) + 18;
  el.replaceChildren();
  const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H).attr('role', 'img').attr('aria-label', 'Días en los que has corrido en las últimas 12 semanas');
  const op = d3.scaleLinear().domain([0, 25]).range([0.35, 1]).clamp(true);
  ['L', 'X', 'V', 'D'].forEach((t, i) => svg.append('text').attr('class', 'tk').attr('x', 0).attr('y', [0, 2, 4, 6][i] * (cell + gap) + cell * 0.72).text(t));
  const cells = [];
  for (let w = 0; w < 12; w += 1) for (let d = 0; d < 7; d += 1) { const dt = NR.addDays(start, w * 7 + d); cells.push({ w, d, dt, k: NR.ymd(dt), v: km.get(NR.ymd(dt)) || 0, fut: dt > now }); }
  const anim = firstTime(el);
  const rs = svg.selectAll('rect').data(cells).join('rect').attr('x', (c) => lab + c.w * (cell + gap)).attr('y', (c) => c.d * (cell + gap)).attr('width', cell).attr('height', cell).attr('rx', cell / 3)
    .attr('fill', (c) => c.fut ? 'none' : c.v > 0 ? C.acc : '#1c1c20').attr('fill-opacity', (c) => c.v > 0 ? op(c.v) : 1).attr('stroke', (c) => c.fut ? 'rgba(255,255,255,.08)' : 'none');
  if (anim) rs.attr('opacity', 0).transition().delay((c) => c.w * 40).duration(300).attr('opacity', 1);
  let lastM = -1;
  for (let w = 0; w < 12; w += 1) { const dt = NR.addDays(start, w * 7); if (dt.getMonth() !== lastM) { lastM = dt.getMonth(); svg.append('text').attr('class', 'tk').attr('x', lab + w * (cell + gap)).attr('y', H - 3).text(NR.MES[lastM]); } }
  const tip = tipBox(el);
  rs.on('pointerenter', (ev, c) => tip.show([`${c.dt.getDate()} ${NR.MES[c.dt.getMonth()]}`, c.fut ? 'Por llegar' : c.v > 0 ? `${F.n1(c.v)} km corridos` : 'Sin carrera'], lab + c.w * (cell + gap) + cell / 2, c.d * (cell + gap)))
    .on('pointerleave', () => tip.hide());
});

/* ---------- Ritmos ---------- */
dash.draw('ritmo', (el) => {
  const q = dash.data('acts'), k = dash.data('kpis');
  el.classList.toggle('dash-skeleton', q.status === 'loading');
  if (q.status !== 'ok') return failMsg(el, q, 'los ritmos');
  const kp = k.status === 'ok' && k.data ? k.data[0] : {};
  const mp = kp.ritmo_mp_s, NR = window.NR;
  const runs = q.data.filter((a) => /Run/.test(a.deporte) && a.ritmo_s && Number(a.km) >= 3).map((a) => ({ ...a, d: NR.parseL(a.fecha), km: Number(a.km) }));
  el.replaceChildren();
  if (!runs.length) { el.textContent = 'Sin carreras en el periodo.'; return; }
  const W = el.clientWidth || 320, H = 230, m = { t: 14, r: 8, b: 24, l: 38 };
  const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H).attr('role', 'img').attr('aria-label', 'Ritmo medio de cada carrera desde septiembre, con tu zona suave y tu ritmo maratón');
  const x = d3.scaleTime().domain(d3.extent(runs, (r) => r.d)).range([m.l + 8, W - m.r - 8]);
  const ext = d3.extent(runs.map((r) => r.ritmo_s).concat(mp ? [mp - 15, mp + 75] : []));
  const y = d3.scaleLinear().domain([ext[1] + 10, ext[0] - 10]).range([H - m.b, m.t]);
  const yt = y.ticks(4);
  svg.selectAll('line.g').data(yt).join('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', (d) => y(d)).attr('y2', (d) => y(d)).attr('stroke', C.line);
  if (mp) {
    svg.append('rect').attr('x', m.l).attr('width', W - m.l - m.r).attr('y', y(mp + 45)).attr('height', y(mp + 75) - y(mp + 45)).attr('rx', 8).attr('fill', 'rgba(98,210,195,0.12)');
    svg.append('text').attr('class', 'tk').attr('x', W - m.r - 6).attr('y', y(mp + 75) - 6).attr('text-anchor', 'end').style('fill', C.easy).text('zona suave');
    svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(mp)).attr('y2', y(mp)).attr('stroke', C.bike).attr('stroke-width', 1.5).attr('stroke-dasharray', '5 4');
    svg.append('text').attr('class', 'tk').attr('x', W - m.r - 6).attr('y', y(mp) - 6).attr('text-anchor', 'end').style('fill', C.bike).text(`ritmo maratón ${NR.fmtPace(mp)}`);
  }
  svg.selectAll('text.yt').data(yt).join('text').attr('class', 'tk').attr('x', m.l - 6).attr('y', (d) => y(d) + 4).attr('text-anchor', 'end').text((d) => NR.fmtPace(d));
  svg.selectAll('text.xt').data(x.ticks(Math.max(2, Math.floor(W / 90)))).join('text').attr('class', 'tk').attr('x', (d) => x(d)).attr('y', H - 5).attr('text-anchor', 'middle').text((d) => `${d.getDate()} ${NR.MES[d.getMonth()]}`);
  const rs = d3.scaleSqrt().domain([0, 32]).range([3, 11]);
  const col = (r) => r.km >= 18 ? C.long : mp && r.ritmo_s < mp + 20 ? C.q : C.easy;
  const dots = svg.selectAll('circle').data(runs).join('circle').attr('cx', (r) => x(r.d)).attr('cy', (r) => y(r.ritmo_s)).attr('fill', col).attr('fill-opacity', 0.9).attr('stroke', '#000').attr('stroke-width', 1.5);
  if (firstTime(el)) dots.attr('r', 0).transition().delay((d, i) => i * 18).duration(400).attr('r', (r) => rs(r.km));
  else dots.attr('r', (r) => rs(r.km));
  const tip = tipBox(el);
  const dl = d3.Delaunay.from(runs, (r) => x(r.d), (r) => y(r.ritmo_s));
  svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b).attr('fill', 'transparent')
    .on('pointermove pointerenter', (ev) => {
      const [px, py] = d3.pointer(ev);
      const r = runs[dl.find(px, py)];
      tip.show([r.nombre, `${r.d.getDate()} ${NR.MES[r.d.getMonth()]} · ${F.n1(r.km)} km`, `Ritmo ${NR.fmtPace(r.ritmo_s)}/km${r.esfuerzo != null ? ' · esfuerzo ' + r.esfuerzo : ''}`], x(r.d), y(r.ritmo_s));
    })
    .on('pointerleave', () => tip.hide());
});

/* ---------- Tabla ---------- */
dash.draw('tabla', (el) => {
  const q = dash.data('acts');
  if (q.status !== 'ok') { el.replaceChildren(); return; }
  const NR = window.NR;
  el.replaceChildren(...q.data.slice(0, 10).map((a) => {
    const tr = el$('tr'); tr.dataset.key = a.id;
    const d = NR.parseL(a.fecha);
    const run = /Run/.test(a.deporte);
    const n = el$('td', 'nm'); n.append(el$('i', `nr-dot ty-${run ? (a.km >= 18 ? 'larga' : 'suave') : 'bici'}`), document.createTextNode(a.nombre));
    tr.append(el$('td', 'mut', `${d.getDate()} ${NR.MES[d.getMonth()]}`), n, el$('td', 'num', F.n1(a.km)), el$('td', 'num', run && a.ritmo_s ? NR.fmtPace(a.ritmo_s) : '—'), el$('td', 'num mut', a.esfuerzo == null ? '—' : String(a.esfuerzo)));
    return tr;
  }));
});

/* ---------- Estado de la conexión con Strava ---------- */
dash.draw('estado', (el) => {
  const q = dash.data('acts');
  let msg = '', cls = 'nr-status';
  if (q.status === 'loading') { msg = 'Cargando tus actividades de Strava…'; cls += ' on'; }
  else if (q.status === 'ok' && q.refreshing) { msg = 'Actualizando con Strava…'; cls += ' on soft'; }
  else if (q.status === 'error') { msg = 'No se pudieron cargar los datos de Strava. Vuelve a intentarlo en unos minutos.'; cls += ' on err'; }
  el.className = cls;
  el.textContent = msg;
});

/* ---------- Selector de periodo del volumen ---------- */
document.querySelectorAll('.nr-seg [data-range]').forEach((b) => {
  b.addEventListener('click', () => {
    window.NR_volRange = b.dataset.range;
    document.querySelectorAll('.nr-seg [data-range]').forEach((o) => { const on = o === b; o.classList.toggle('on', on); o.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    dash.draw('vol');
  });
});

/* ---------- Pestañas ---------- */
const tabs = document.querySelectorAll('.nr-tab[data-tab]');
const panels = document.querySelectorAll('.nr-panel[data-panel]');
function openTab(id, link) {
  tabs.forEach((t) => { const on = t.dataset.tab === id; t.classList.toggle('on', on); t.setAttribute('aria-selected', on ? 'true' : 'false'); t.tabIndex = on ? 0 : -1; });
  panels.forEach((p) => { p.hidden = p.dataset.panel !== id; });
  if (link) dash.setLink(id);
  dash.redrawAll();
}
tabs.forEach((t) => t.addEventListener('click', () => {
  openTab(t.dataset.tab, true);
  const bar = document.getElementById('nr-tabs');
  if (bar && bar.getBoundingClientRect().top < 0) bar.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
}));
const h0 = (location.hash || '').slice(1);
if (h0 && Array.from(panels).some((p) => p.dataset.panel === h0)) openTab(h0, false);
let saved = null;
window.addEventListener('beforeprint', () => { if (saved) return; saved = Array.from(panels).map((p) => p.hidden); panels.forEach((p) => { p.hidden = false; }); });
window.addEventListener('afterprint', () => { if (!saved) return; panels.forEach((p, i) => { p.hidden = saved[i]; }); saved = null; });
