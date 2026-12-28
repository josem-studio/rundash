/* NextRun · motor mínimo que sustituye al de los artefactos de Claude.
   Carga data/acts.json (generado cada hora por GitHub Actions desde la API de Strava),
   ejecuta los cálculos de calcs.js y pinta con draw.js. */
(function () {
  'use strict';
  const loaders = {}, calcs = [], draws = {}, store = {}, states = new WeakMap();
  const calcIds = new Set();
  let status = 'loading', message = '';

  function drawOne(name) {
    const def = draws[name];
    if (!def) return;
    document.querySelectorAll('[data-draw="' + name + '"]').forEach((el) => {
      if (el.offsetParent === null && el.closest('.nr-panel[hidden]')) return; // pestaña oculta: se pinta al abrirla
      try {
        if (typeof def === 'function') def(el);
        else {
          let st = states.get(el);
          if (!st) { st = def.mount ? def.mount(el) || {} : {}; states.set(el, st); }
          def.update(el, st);
        }
      } catch (e) { console.error('[NextRun] fallo al pintar', name, e); }
    });
  }
  function redrawAll() { Object.keys(draws).forEach(drawOne); }

  const dash = {
    loader(id, o) { loaders[id] = o.fn; },
    calc(id, o) { calcs.push(Object.assign({ id }, o)); calcIds.add(id); },
    data(id) {
      const s = store[id];
      if (s) return { status: 'ok', data: s.rows, columns: s.columns || [], refreshing: false, truncated: !!s.truncated, message: '', meta: null };
      return { status, data: calcIds.has(id) ? null : [], columns: [], refreshing: false, truncated: false, message, meta: null };
    },
    draw(name, def) { if (def === undefined) drawOne(name); else draws[name] = def; },
    redrawAll,
    setLink(id) { try { history.replaceState(null, '', '#' + id); } catch (e) { /* sin historial */ } },
    refresh() { load(); },
    params() { return {}; }, setParams() {}, resetParams() {},
    onData(fn) { try { fn(); } catch (e) { console.error(e); } },
    colors: []
  };
  window.dash = dash;

  async function load() {
    try {
      document.getElementById('fresh').textContent='Consultando última publicación…';
      const res = await fetch('data/acts.json?t=' + Date.now(), { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const answer = await res.json();
      if(!Array.isArray(answer.activities)) throw Error('Formato inválido');
      document.getElementById('fresh').textContent=(res.headers.get('X-Offline')?'Sin conexión · copia guardada':!(Date.now()-Date.parse(answer.generated_at)<10800000)?'Datos antiguos · comprueba la sincronización':'');
      const out = loaders.acts ? loaders.acts({ answer }) : { rows: [] };
      store.acts = { rows: out.rows || [], columns: out.columns, truncated: out.truncated };
      for (const c of calcs) {
        const args = (c.inputs || []).map((i) => (store[i] ? store[i].rows : []));
        store[c.id] = { rows: c.fn(...args) };
      }
      status = 'ok';
      const sync = document.getElementById('nr-sync');
      if (sync && answer.generated_at) {
        sync.textContent = 'Datos de Strava actualizados ' + new Date(answer.generated_at).toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' });
      }
    } catch (e) {
      console.error('[NextRun] no se pudieron cargar los datos', e);
      document.getElementById('fresh').textContent='No se pudo actualizar. Comprueba tu conexión.';
      if (!store.acts) { status = 'error'; message = String(e.message || e); }
    }
    redrawAll();
  }

  let rt = null;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(redrawAll, 200); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
  setInterval(load, 30 * 60e3);

  // draw.js y calcs.js se cargan después de este archivo; arrancamos cuando la página está lista.
  window.addEventListener('DOMContentLoaded', () => { redrawAll(); load(); });
})();
