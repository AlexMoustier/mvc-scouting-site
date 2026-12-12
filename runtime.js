// Standalone runtime for the MVC scouting site.
// It replaces the Claude artifact runtime with the same small API that calcs.js and app.js use:
//   dash.calc(key, {inputs, fn})  derived sources, computed once the datasets are loaded
//   dash.draw(key, fn)            register a renderer for every [data-draw="key"] element
//   dash.draw(key)                re-run that renderer everywhere (sorting, season switch...)
//   dash.data(key)                {status: 'ok' | 'loading' | 'error', data: rows}
//   dash.setLink(id)              remember the open tab in the address (#bel, #mur...)
//   dash.colors                   two neutral chart colors
// Datasets are static JSON files in data/, rebuilt every morning by the pipeline.
(function () {
  const DATASETS = ['totals', 'players', 'games', 'kenpom', 'instat_games', 'instat_plays', 'instat_poss', 'instat_players', 'photos'];
  const RAW = {}, META = {}, CALCS = {}, ORDER = [], DRAWS = {};
  const FAILED = new Set();
  let ready = false;

  function runDraw(key, el) {
    try { DRAWS[key](el); } catch (e) { console.error('draw ' + key, e); }
  }

  window.dash = {
    colors: ['#333333', '#999999'],
    calc(key, def) { CALCS[key] = def; ORDER.push(key); },
    draw(key, fn) {
      if (fn) { DRAWS[key] = fn; return; }
      if (!ready || !DRAWS[key]) return;
      for (const el of document.querySelectorAll('[data-draw="' + key + '"]')) runDraw(key, el);
    },
    data(key) {
      if (!ready) return { status: 'loading', data: null };
      if (FAILED.has(key) || !(key in RAW)) return { status: 'error', data: null };
      return { status: 'ok', data: RAW[key] };
    },
    setLink(id) { try { history.replaceState(null, '', '#' + id); } catch (e) { location.hash = id; } },
  };

  // Redraw everything inside one element (a page that just became visible, or the page being printed).
  function redrawWithin(root) {
    if (!ready) return;
    for (const el of root.querySelectorAll('[data-draw]')) {
      const key = el.dataset.draw;
      if (DRAWS[key]) runDraw(key, el);
    }
  }
  function redrawAll() { redrawWithin(document); }
  const visiblePage = () => document.querySelector('.sr-page:not([hidden])');

  async function getJSON(url) {
    const r = await fetch(url, { cache: 'no-cache' });
    if (!r.ok) throw new Error(url + ' ' + r.status);
    return r.json();
  }

  async function boot() {
    let manifest = {};
    try { manifest = await getJSON('data/manifest.json'); } catch (e) { console.warn('no manifest', e); }
    const v = encodeURIComponent(manifest.version || Date.now());
    await Promise.all(DATASETS.map(async (name) => {
      try {
        const j = await getJSON('data/' + name + '.json?v=' + v);
        RAW[name] = Array.isArray(j) ? j : j.rows;
        META[name] = Array.isArray(j) ? null : j.meta;
      } catch (e) { console.error('dataset ' + name, e); FAILED.add(name); }
    }));
    for (const key of ORDER) {
      const def = CALCS[key];
      if (def.inputs.some((i) => FAILED.has(i) || !(i in RAW))) { FAILED.add(key); continue; }
      try { RAW[key] = def.fn(...def.inputs.map((i) => RAW[i])); }
      catch (e) { console.error('calc ' + key, e); FAILED.add(key); }
    }
    ready = true;
    redrawAll();
    SITE.manifest = manifest;
    SITE.meta = META;
    const upd = document.getElementById('site-updated');
    if (upd) upd.textContent = SITE.updatedLine();
    // Charts size themselves to their box, and a hidden page has no width: redraw a page when it opens,
    // and the open page when the window width changes.
    const mo = new MutationObserver((list) => {
      for (const m of list) if (m.target.classList.contains('sr-page') && !m.target.hidden) redrawWithin(m.target);
    });
    for (const p of document.querySelectorAll('.sr-page')) mo.observe(p, { attributes: true, attributeFilter: ['hidden'] });
    let lastW = window.innerWidth, t = null;
    window.addEventListener('resize', () => {
      clearTimeout(t);
      t = setTimeout(() => {
        if (Math.abs(window.innerWidth - lastW) < 8 || document.documentElement.classList.contains('sr-printing')) return;
        lastW = window.innerWidth;
        const p = visiblePage(); if (p) redrawWithin(p);
      }, 200);
    });
    const p = visiblePage(); if (p) redrawWithin(p);
    document.documentElement.dataset.ready = '1';
    window.dispatchEvent(new Event('site-ready'));
  }

  const fmtDate = (iso) => {
    const d = new Date(iso);
    if (isNaN(d)) return '';
    return d.toLocaleString('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' CT';
  };

  window.SITE = {
    boot,
    redrawWithin,
    redrawAll,
    visiblePage,
    isReady: () => ready,
    manifest: {},
    meta: {},
    fmtDate,
    updatedLine() {
      const m = SITE.manifest || {};
      const parts = [];
      if (m.built_at) parts.push('Updated ' + fmtDate(m.built_at));
      if (m.kenpom && m.kenpom.data_through) parts.push('KenPom through ' + m.kenpom.data_through);
      if (m.instat && m.instat.games) parts.push(m.instat.games + ' InStat games');
      return parts.join(' · ') || 'Data loaded';
    },
  };
})();
