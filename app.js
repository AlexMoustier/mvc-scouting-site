(function () {
  const SR = (window.SR = window.SR || { season: '2026-27', sort: {} });
  const DASH = '—';
  const SHORT = { bel: 'Belmont', drk: 'Drake', eva: 'Evansville', ilst: 'Illinois St.', inst: 'Indiana St.', mur: 'Murray St.', uni: 'N. Iowa', siu: 'S. Illinois', uic: 'UIC', val: 'Valpo', bra: 'Bradley' };
  const ABBR = { bel: 'BEL', drk: 'DRKE', eva: 'EVAN', ilst: 'ILST', inst: 'INST', mur: 'MUR', uni: 'UNI', siu: 'SIU', uic: 'UIC', val: 'VALP', bra: 'BRAD' };
  const C0 = () => dash.colors[0];
  const C1 = () => dash.colors[1] || dash.colors[0];

  // Legend swatches follow the chart colors.
  for (const el of document.querySelectorAll('.sr')) {
    el.style.setProperty('--sr-c0', dash.colors[0]);
    el.style.setProperty('--sr-c1', dash.colors[1] || dash.colors[0]);
  }

  function fmt(v, dp, kind) {
    if (v === null || v === undefined || v === '' || (typeof v === 'number' && !isFinite(v))) return DASH;
    if (kind === 'rank') return '#' + v;
    if (dp === undefined || dp === null || dp === '' || isNaN(Number(v))) return String(v);
    const n = Number(v);
    const s = n.toFixed(Number(dp));
    return kind === 'sign' && n > 0 ? '+' + s : s;
  }
  function findRow(rows, where) {
    const i = where.indexOf('=');
    if (i < 0) return null;
    const col = decodeURIComponent(where.slice(0, i));
    const val = decodeURIComponent(where.slice(i + 1));
    return rows.find((r) => String(r[col]) === val) || null;
  }
  function statusMsg(el, status, cols) {
    const text = status === 'error' ? 'This part did not load.' : DASH;
    if (el.tagName === 'TBODY') {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = cols || 1;
      td.className = 'sr-msg';
      td.textContent = text;
      tr.append(td);
      el.replaceChildren(tr);
    } else {
      const p = document.createElement('p');
      p.className = 'sr-msg';
      p.textContent = text;
      el.replaceChildren(p);
    }
  }
  function tipBox(el) {
    const tip = document.createElement('div');
    tip.className = 'sr-tip';
    tip.hidden = true;
    el.append(tip);
    return {
      show(evt, lines) {
        tip.replaceChildren(...lines.map((l, i) => { const d = document.createElement('div'); if (i) d.className = 'sr-tip-sub'; d.textContent = l; return d; }));
        tip.hidden = false;
        const box = el.getBoundingClientRect();
        let x = evt.clientX - box.left + 12, y = evt.clientY - box.top + 12;
        const w = tip.offsetWidth, h = tip.offsetHeight;
        if (x + w > box.width) x = Math.max(0, evt.clientX - box.left - w - 12);
        if (y + h > box.height) y = Math.max(0, evt.clientY - box.top - h - 12);
        tip.style.left = x + 'px';
        tip.style.top = y + 'px';
      },
      hide() { tip.hidden = true; },
    };
  }
  const seasonRows = (rows, s) => rows.filter((r) => r.season === s && r.team_id !== 'mvc');
  const avgRow = (rows, s) => rows.find((r) => r.season === s && r.team_id === 'mvc');

  // Player photo and jersey number (dataset "photos": official roster headshots), found by team and name.
  // Same key rule as pipeline/photos/build_photos.py: accents and punctuation dropped, lower case.
  const phKey = (tid, name) => tid + '|' + String(name || '').normalize('NFD').replace(/[^A-Za-z ]/g, '').toLowerCase().replace(/ +/g, ' ').trim();
  function phMap() {
    const d = dash.data('photos');
    return new Map(d.status === 'ok' && Array.isArray(d.data) ? d.data.map((r) => [r.key, r]) : []);
  }
  const phSrcOk = (s) => /^[A-Za-z0-9_/.-]+$/.test(s) && !s.includes('..') && (s.startsWith('/_blob/') || s.startsWith('img/players/'));
  function phName(name, p) {
    const box = document.createElement('span');
    box.className = 'sr-pl';
    if (p && phSrcOk(String(p.src || ''))) {
      const img = document.createElement('img');
      img.className = 'sr-pl-img'; img.src = p.src; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async';
      box.append(img);
    }
    if (p && p.num !== null && p.num !== undefined && p.num !== '') {
      const n = document.createElement('span');
      n.className = 'sr-pl-num'; n.dataset.source = 'photos'; n.dataset.field = 'num'; n.dataset.where = 'key=' + p.key;
      n.textContent = '#' + p.num;
      box.append(n);
    }
    const t = document.createElement('span');
    t.className = 'sr-pl-name'; t.textContent = name === null || name === undefined ? '' : String(name);
    box.append(t);
    return box;
  }

  // A single marked value: number, rank or word.
  dash.draw('v', (el) => {
    const d = dash.data(el.dataset.source);
    if (d.status !== 'ok') {
      el.textContent = DASH;
      if (d.status !== 'loading') el.classList.remove('dash-skeleton');
      return;
    }
    el.classList.remove('dash-skeleton');
    const row = findRow(Array.isArray(d.data) ? d.data : [], el.dataset.where || '');
    el.textContent = fmt(row ? row[el.dataset.field] : null, el.dataset.dp ?? (el.dataset.field.startsWith('rk_') ? 0 : 1), el.dataset.fmt);
  });

  // Headline leaders (2026-27).
  dash.draw('leader', (el) => {
    const d = dash.data('tm');
    if (d.status !== 'ok') { el.textContent = DASH; if (d.status !== 'loading') el.classList.remove('dash-skeleton'); return; }
    el.classList.remove('dash-skeleton');
    const m = el.dataset.metric, dir = el.dataset.dir || 'high';
    const rows = seasonRows(d.data, '2026-27').slice().sort((a, b) => (dir === 'high' ? b[m] - a[m] : a[m] - b[m]));
    const best = rows[0];
    if (!best) { el.textContent = DASH; return; }
    const val = document.createElement('span');
    val.dataset.source = 'tm';
    val.dataset.field = m;
    val.dataset.where = 'key=' + best.key;
    val.textContent = fmt(best[m], m.startsWith('ppp') ? 2 : 1, m === 'ppp_net' ? 'sign' : null);
    el.replaceChildren(best.team + ' (', val, ')');
  });

  // Four factors and style strips for one team.
  const FF = [
    { g: 'Offense', m: 'efg_o', label: 'eFG%', better: 'high' },
    { g: 'Offense', m: 'tov_o', label: 'Turnover %', better: 'low' },
    { g: 'Offense', m: 'orb_o', label: 'Off. rebound %', better: 'high' },
    { g: 'Offense', m: 'ftr_o', label: 'FT rate', better: 'high' },
    { g: 'Defense', m: 'efg_d', label: 'Opp. eFG%', better: 'low' },
    { g: 'Defense', m: 'tov_d', label: 'Forced TO %', better: 'high' },
    { g: 'Defense', m: 'orb_d', label: 'Opp. off. reb. %', better: 'low' },
    { g: 'Defense', m: 'ftr_d', label: 'Opp. FT rate', better: 'low' },
    { g: 'Style', m: 'pace40', label: 'Pace (per 40)', better: null },
    { g: 'Style', m: 'fg3a_rate_o', label: '3PA rate', better: null },
    { g: 'Style', m: 'fg3a_rate_d', label: 'Opp. 3PA rate', better: null },
  ];
  dash.draw('ff', (el) => {
    const d = dash.data('tm');
    if (d.status !== 'ok') return statusMsg(el, d.status);
    const tid = el.dataset.team;
    const cur = seasonRows(d.data, '2026-27');
    const me = cur.find((r) => r.team_id === tid);
    const prev = d.data.find((r) => r.team_id === tid && r.season === '2025-26');
    const brad = cur.find((r) => r.team_id === 'bra');
    const avg = avgRow(d.data, '2026-27');
    if (!me) return statusMsg(el, 'empty');
    el.replaceChildren();
    const W = Math.max(280, el.clientWidth);
    const narrow = W < 560;
    const labelW = narrow ? 104 : 150, rightW = narrow ? 78 : 96, rowH = 30, groupH = 26;
    const x0 = labelW + 8, x1 = W - rightW - 10;
    let y = 0;
    const layout = [];
    let lastG = null;
    for (const f of FF) {
      if (f.g !== lastG) { layout.push({ head: f.g, y: y + 16 }); y += groupH; lastG = f.g; }
      layout.push({ f, y: y + rowH / 2 }); y += rowH;
    }
    const H = y + 4;
    const svg = d3.select(el).append('svg').attr('width', '100%').attr('height', H).attr('viewBox', `0 0 ${W} ${H}`)
      .attr('role', 'img').attr('aria-label', `${me.team}: four factors and style compared with the other MVC teams, 2026-27, with 2025-26 and Bradley for reference.`);
    const tip = tipBox(el);
    for (const item of layout) {
      if (item.head) {
        svg.append('text').attr('x', 0).attr('y', item.y).attr('font-size', 12).attr('font-weight', 600).text(item.head);
        svg.append('text').attr('class', 'sr-axis-l').attr('x', x1).attr('y', item.y).attr('text-anchor', 'end')
          .text(item.head === 'Style' ? 'lower ← → higher' : 'worse ← → better');
        continue;
      }
      const f = item.f, m = f.m, cy = item.y;
      const vals = cur.map((r) => r[m]).concat(prev ? [prev[m]] : []).filter((v) => isFinite(v));
      const [lo, hi] = d3.extent(vals);
      const pad = (hi - lo || 1) * 0.06;
      const sx = d3.scaleLinear().domain([lo - pad, hi + pad]).range(f.better === 'low' ? [x1, x0] : [x0, x1]);
      const g = svg.append('g');
      g.append('text').attr('x', 0).attr('y', cy + 4).attr('font-size', 12).text(f.label);
      g.append('line').attr('x1', x0).attr('x2', x1).attr('y1', cy).attr('y2', cy).style('stroke', 'var(--cds-chart-grid)').attr('stroke-width', 1);
      if (avg && isFinite(avg[m])) g.append('line').attr('x1', sx(avg[m])).attr('x2', sx(avg[m])).attr('y1', cy - 8).attr('y2', cy + 8).style('stroke', 'var(--cds-chart-reference)').attr('stroke-width', 2);
      const pts = cur.filter((r) => r.team_id !== tid && r.team_id !== 'bra');
      const hov = (sel, lines) => sel.style('cursor', 'default')
        .on('pointerenter pointermove', (e) => tip.show(e, lines()))
        .on('pointerleave', () => tip.hide());
      for (const r of pts) {
        hov(g.append('circle').attr('cx', sx(r[m])).attr('cy', cy).attr('r', 4).style('fill', 'var(--cds-chart-muted)'),
          () => [r.team + ' · ' + fmt(r[m], 1), `${f.label}, 2026-27 · MVC #${r['rk_' + m] || '–'}`]);
      }
      if (brad && tid !== 'bra') hov(g.append('path').attr('d', d3.symbol(d3.symbolDiamond, 80)()).attr('transform', `translate(${sx(brad[m])},${cy})`).style('fill', 'var(--bu-red)'),
        () => ['Bradley · ' + fmt(brad[m], 1), `${f.label}, 2026-27 · MVC #${brad['rk_' + m] || '–'}`]);
      if (prev && isFinite(prev[m])) hov(g.append('circle').attr('cx', sx(prev[m])).attr('cy', cy).attr('r', 6).style('fill', 'none').style('stroke', 'var(--color-fg-muted)').attr('stroke-width', 2).attr('stroke-dasharray', '3 2'),
        () => [me.team + ' 2025-26 · ' + fmt(prev[m], 1), `${f.label} · MVC #${prev['rk_' + m] || '–'} that season`]);
      hov(g.append('circle').attr('cx', sx(me[m])).attr('cy', cy).attr('r', 7).style('fill', 'var(--team-1)').style('stroke', 'var(--team-2)').attr('stroke-width', 2.5),
        () => [me.team + ' 2026-27 · ' + fmt(me[m], 1), `${f.label} · MVC #${me['rk_' + m]} · avg ${avg ? fmt(avg[m], 1) : '–'}`]);
      g.append('text').attr('x', W).attr('y', cy + 4).attr('text-anchor', 'end').attr('font-size', 12)
        .attr('font-weight', 600).text(`${fmt(me[m], 1)}  #${me['rk_' + m]}`);
    }
  });

  // Player table for one team.
  dash.draw('roster', (tb) => {
    const table = tb.closest('table');
    const fields = [...table.querySelectorAll('thead th')].map((th) => th.dataset.field);
    const d = dash.data('pm');
    if (d.status !== 'ok') return statusMsg(tb, d.status, fields.length);
    const tid = tb.dataset.team;
    const ph = phMap();
    const s = SR.sort[tid] || { f: 'mp', dir: -1 };
    const rows = d.data.filter((r) => r.team_id === tid).slice().sort((a, b) => {
      const av = a[s.f], bv = b[s.f];
      const an = typeof av === 'number' ? av : null, bn = typeof bv === 'number' ? bv : null;
      if (an !== null || bn !== null) return ((an ?? -Infinity) - (bn ?? -Infinity)) * s.dir;
      return String(av ?? '').localeCompare(String(bv ?? '')) * s.dir;
    });
    const dp0 = new Set(['g', 'gs']);
    const txt = new Set(['player', 'class', 'pos', 'ht', 'fgm_a', 'fg3m_a', 'ftm_a', 'tags', 'note']);
    tb.replaceChildren(...rows.map((r) => {
      const tr = document.createElement('tr');
      tr.dataset.key = encodeURIComponent(r.key);
      if (r.small_sample === 'yes') tr.className = 'sr-dim';
      for (const f of fields) {
        const td = document.createElement('td');
        if (f === 'player') td.append(phName(r.player, ph.get(phKey(tid, r.player))));
        else td.textContent = txt.has(f) ? (r[f] === null || r[f] === undefined || r[f] === '' ? '' : String(r[f])) : fmt(r[f], dp0.has(f) ? 0 : 1);
        tr.append(td);
      }
      return tr;
    }));
    for (const th of table.querySelectorAll('thead th')) th.setAttribute('aria-sort', th.dataset.field === s.f ? (s.dir < 0 ? 'descending' : 'ascending') : 'none');
  });

  // Main weapons: three player cards under the team identity (calc wpn), with How to guard him and main plays from InStat.
  // Non-conference in brief: the record, then four plain-English boxes (pace, scoring, rotation, availability),
  // each with a verdict in bold, the numbers in a sentence and a comparison with the MVC.
  const NC_PACE = [[50, 'Very fast pace'], [120, 'Fast pace'], [245, 'Average pace'], [315, 'Slow pace'], [Infinity, 'Very slow pace']];
  dash.draw('ncrecap', (el) => {
    const tid = el.dataset.team || (el.closest('.sr-page') || {}).id;
    const d = dash.data('ncr');
    if (d.status !== 'ok') return statusMsg(el, d.status);
    const rows = d.data, r = rows.find((x) => x.team_id === tid);
    if (!r) return statusMsg(el, 'empty');
    const mark = (e, field) => { e.dataset.source = 'ncr'; e.dataset.field = field; e.dataset.where = 'key=' + r.key; return e; };
    const b = (text, field) => mark(kpEl('b', null, text), field);
    const para = (cls, parts) => { const p = kpEl('p', cls); p.append(...parts.map((x) => (typeof x === 'string' ? document.createTextNode(x) : x))); return p; };
    const box = (label, verdict, field) => { const s = kpEl('section', 'sr-nc-box'); s.append(kpEl('div', 'sr-nc-lab', label), mark(kpEl('div', 'sr-nc-verdict', verdict), field)); return s; };
    const n2 = (v) => (v === null || v === undefined ? DASH : Number(v).toFixed(2));
    const vsMvc = (v, a, unit) => (v - a >= 3 ? 'above' : a - v >= 3 ? 'below' : 'close to') + ` the MVC average (${fmt(a, 0)}${unit})`;

    const rec = para('sr-nc-rec', [b(`${r.w}-${r.l}`, 'w'), ' non-conference record' + (r.w_d1 + r.l_d1 !== r.w + r.l ? ` · ${r.w_d1}-${r.l_d1} against Division I teams` : '')]);

    // Pace: verdict from the national tempo rank, a slow-to-fast line of the MVC teams, then the numbers.
    const pace = box('Pace', r.tempo_rk ? NC_PACE.find(([m]) => r.tempo_rk <= m)[1] : 'Pace', 'tempo_rk');
    const ranked = rows.filter((x) => x.pace !== null);
    if (r.pace !== null && ranked.length > 1) {
      const lo = Math.min(...ranked.map((x) => x.pace_raw)), hi = Math.max(...ranked.map((x) => x.pace_raw));
      const strip = kpEl('div', 'sr-nc-strip'), track = kpEl('div', 'sr-nc-track');
      for (const x of [...ranked].sort((a, c) => (a.team_id === tid) - (c.team_id === tid))) {
        const dot = kpEl('span', 'sr-nc-dot' + (x.team_id === tid ? ' sr-nc-me' : ''));
        dot.style.left = (hi > lo ? (100 * (x.pace_raw - lo)) / (hi - lo) : 50) + '%';
        dot.title = `${x.team}: ${fmt(x.pace, 1)} possessions per 40 min`;
        track.append(dot);
      }
      const ends = kpEl('div', 'sr-nc-ends');
      ends.append(kpEl('span', null, `Slowest MVC team · ${fmt(lo, 1)}`), kpEl('span', null, `${fmt(hi, 1)} · Fastest`));
      strip.append(track, ends);
      pace.append(strip);
    }
    const place = r.pace_rk === 1 ? 'the fastest' : r.pace_rk === r.n_pace ? 'the slowest' : `${kpOrd(r.pace_rk)} fastest of ${r.n_pace}`;
    pace.append(para('sr-nc-txt', [b(fmt(r.pace, 1), 'pace'), ` possessions per 40 minutes: ${place} in the MVC`,
      ...(r.tempo_rk ? [', ', b(kpOrd(r.tempo_rk), 'tempo_rk'), ' of 365 teams nationally'] : []),
      '. A possession lasts ', b(fmt(r.sec, 1) + ' s', 'sec'), ` (MVC average ${fmt(r.sec_mvc, 1)} s).`]));

    // Scoring: the play type that brought the most points, the most efficient one, the share of points from threes.
    const sc = box('Scoring', r.top_play ? `Main weapon: ${r.top_play}` : 'Scoring', 'top_play');
    const sp = [];
    if (r.top_play) sp.push('Most points: ', b(`${r.top_pts} pts`, 'top_pts'), ` at ${n2(r.top_ppp)} points per play.`);
    if (r.best_play && r.best_play !== r.top_play) sp.push(' Most efficient: ', b(r.best_play, 'best_play'), `, ${n2(r.best_ppp)} points per play.`);
    else if (r.best_play) sp.push(' It is also their most efficient play type.');
    if (r.share3 !== null) sp.push(' Threes: ', b(fmt(r.share3, 0) + '%', 'share3'), ` of their points, ${vsMvc(r.share3, r.share3_mvc, '%')}.`);
    sc.append(para('sr-nc-txt', sp));

    // Rotation: players used, players at 10+ minutes, then the five with the most minutes (minutes a game, bar out of 40).
    const rot = box('Rotation', `${r.ten}-man rotation`, 'ten');
    rot.append(para('sr-nc-txt', [b(String(r.used), 'used'), ' players have played; ', b(String(r.ten), 'ten'), ' average 10+ minutes a game.']));
    const ol = kpEl('ol', 'sr-nc-min');
    for (let i = 1; i <= 5; i++) {
      const nm = r['m' + i + '_name'];
      if (!nm) continue;
      const li = kpEl('li'), name = kpEl('span', 'sr-nc-name', nm), bar = kpEl('span', 'sr-nc-bar'), fill = kpEl('span');
      if (Number(r['m' + i + '_g']) < r.n_instat) name.append(kpEl('small', null, `${r['m' + i + '_g']} of ${r.n_instat} games`));
      fill.style.width = Math.min(100, (100 * Number(r['m' + i + '_min'])) / 40) + '%';
      bar.append(fill);
      li.append(name, bar, mark(kpEl('span', 'sr-nc-val', fmt(r['m' + i + '_min'], 1)), 'm' + i + '_min'));
      ol.append(li);
    }
    if (ol.children.length) rot.append(kpEl('div', 'sr-nc-sub', 'Most minutes a game'), ol);

    // Availability: regulars out lately (red dot), then regulars who missed games and are back.
    const verdict = !r.abs_n ? 'No regular has missed a game' : !r.out_n ? 'Full strength lately' : r.out_n === 1 ? '1 regular out lately' : `${r.out_n} regulars out lately`;
    const av = box('Availability', verdict, 'out_n');
    for (const [now, label] of [[1, 'Out lately'], [0, 'Missed games, now back']]) {
      const ul = kpEl('ul', 'sr-nc-abs' + (now ? ' sr-nc-now' : ''));
      for (let i = 1; i <= 6; i++) {
        if (!r['a' + i + '_name'] || Number(r['a' + i + '_now']) !== now) continue;
        const li = mark(kpEl('li'), 'a' + i + '_txt');
        li.append(kpEl('b', null, r['a' + i + '_name']), document.createTextNode(' ' + r['a' + i + '_txt']));
        ul.append(li);
      }
      if (ul.children.length) av.append(kpEl('div', 'sr-nc-sub', label), ul);
    }
    if (!r.abs_n) av.append(para('sr-nc-txt', ['Every regular has played every game coded by InStat.']));

    const grid = kpEl('div', 'sr-nc-grid');
    grid.append(pace, sc, rot, av);
    el.replaceChildren(rec, grid);
  });

  dash.draw('weapons', (el) => {
    const tid = el.dataset.team || (el.closest('.sr-page') || {}).id;
    const d = dash.data('wpn');
    if (d.status !== 'ok') return statusMsg(el, d.status);
    const rows = d.data.filter((r) => r.team_id === tid).sort((a, b) => a.rank - b.rank);
    if (!rows.length) return statusMsg(el, 'empty');
    const kd = dash.data('ikeys'), pd = dash.data('ip'), td = dash.data('it');
    const scope = td.status === 'ok' && td.data.some((r) => r.key === 'd1|' + tid) ? 'd1' : 'all';
    const mine = (dd) => (dd.status === 'ok' ? dd.data.filter((r) => r.scope === scope && r.team_id === tid) : []);
    const keysBy = new Map(mine(kd).map((r) => [phKey(tid, r.player), r.keys]));
    const playsBy = new Map(mine(pd).map((r) => [phKey(tid, r.player), r.top]));
    const mark = (tag, cls, field, r, text) => { const e = kpEl(tag, cls, text); e.dataset.source = 'wpn'; e.dataset.field = field; e.dataset.where = 'key=' + r.key; return e; };
    el.replaceChildren(...rows.map((r) => {
      const card = kpEl('div', 'sr-wpn');
      const top = kpEl('div', 'sr-wpn-top');
      if (r.photo && phSrcOk(String(r.photo))) {
        const img = document.createElement('img');
        img.className = 'sr-wpn-img'; img.src = r.photo; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async';
        top.append(img);
      } else top.append(kpEl('span', 'sr-wpn-img sr-wpn-ph', (String(r.first || '').charAt(0) + String(r.last || '').charAt(0)).toUpperCase()));
      const who = kpEl('div', 'sr-wpn-id');
      if (r.num !== null && r.num !== undefined && r.num !== '') who.append(mark('p', 'sr-wpn-num', 'num', r, '#' + r.num));
      who.append(kpEl('p', 'sr-wpn-first', r.first), mark('p', 'sr-wpn-last', 'last', r, r.last),
        kpEl('p', 'sr-wpn-meta', [r.pos, r.ht, r.class].filter(Boolean).join(' · ')));
      top.append(who);
      const big = (field, dp, label, sub) => { const b = kpEl('div', 'sr-wpn-big'); b.append(mark('b', null, field, r, fmt(r[field], dp)), kpEl('span', null, label), kpEl('small', null, sub)); return b; };
      const main = kpEl('div', 'sr-wpn-main');
      main.append(big('pts', 1, 'Points a game', `MVC #${r.pts_rk} of ${r.pool}`), big('mp', 1, 'Minutes a game', `${r.g} games · ${r.gs} starts`));
      card.append(top, main);
      const ul = kpEl('ul', 'sr-wpn-stats');
      for (const s of ['s1', 's2', 's3']) {
        if (!r[s + '_label']) continue;
        const li = kpEl('li');
        const v = kpEl('p', 'sr-wpn-sv');
        v.append(mark('b', null, s + '_v', r, fmt(r[s + '_v'], 1)), (String(r[s + '_label']).startsWith('%') ? '' : ' ') + r[s + '_label']);
        const rk = kpEl('span', 'sr-wpn-rk', 'MVC #' + r[s + '_rk']);
        rk.title = `#${r[s + '_rk']} of ${r[s + '_n']} MVC players (3+ games, 10+ minutes a game)`;
        li.append(v, rk);
        if (r[s + '_sub']) li.append(kpEl('p', 'sr-wpn-sub', r[s + '_sub']));
        ul.append(li);
      }
      if (ul.children.length) card.append(ul);
      const keys = keysBy.get(phKey(tid, r.player));
      if (keys) {
        const p = kpEl('p', 'sr-wpn-keys');
        for (const s of String(keys).split(' · ')) {
          const i = s.indexOf(': ');
          const act = i > 0 ? s.slice(0, i) : s;
          const chip = kpEl('span', 'sr-guard', act === 'Force right' ? 'Force right →' : act === 'Force left' ? '← Force left' : act);
          if (i > 0) chip.title = s.slice(i + 2) + ' (check on video)';
          p.append(chip);
        }
        card.append(p);
      }
      const plays = playsBy.get(phKey(tid, r.player));
      if (plays) card.append(kpEl('p', 'sr-wpn-plays', 'Main plays: ' + plays));
      if (r.note) card.append(kpEl('p', 'sr-wpn-note', r.note));
      return card;
    }));
  });

  // League leaders (League overview): one card per stat. The leader in his team's colors with photo and the stat in big,
  // the next four in a list, then Bradley's best-placed player with his rank.
  dash.draw('leaders', (el) => {
    const d = dash.data('ldr');
    if (d.status !== 'ok') return statusMsg(el, d.status);
    const rows = Array.isArray(d.data) ? d.data : [];
    if (!rows.length) return statusMsg(el, 'empty');
    const ph = phMap();
    const mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
    const val = (r) => {
      const b = mk('b');
      b.dataset.source = 'ldr'; b.dataset.field = 'value'; b.dataset.where = 'key=' + r.key;
      b.textContent = fmt(r.value, 1);
      return b;
    };
    // Season totals in small type (total in N games, or made-attempted for a percentage).
    const tot = (r, cls) => {
      const s = mk('small', cls || 'sr-ldr-tot', r.tot || '');
      s.dataset.source = 'ldr'; s.dataset.field = 'tot'; s.dataset.where = 'key=' + r.key;
      if (r.tot_tip) s.title = r.tot_tip;
      return s;
    };
    const valTot = (r) => {
      const w = mk('span', 'sr-ldr-val');
      w.append(val(r));
      if (r.tot) w.append(tot(r));
      return w;
    };
    const line = (r, cls) => {
      const li = mk('li', cls || (r.team_id === 'bra' ? 'is-bra' : ''));
      li.append(mk('span', 'sr-ldr-rk', String(r.rank)), phName(r.player, ph.get(phKey(r.team_id, r.player))), mk('span', 'sr-ldr-tm', ABBR[r.team_id] || r.team_id), valTot(r));
      return li;
    };
    const stats = [...new Set(rows.slice().sort((a, b) => a.order - b.order).map((r) => r.stat))];
    el.replaceChildren(...stats.map((sid) => {
      const R = rows.filter((r) => r.stat === sid);
      const top = R.find((r) => r.slot === 1);
      const card = mk('article', 'sr-ldr');
      if (!top) return card;
      card.dataset.team = top.team_id;
      const cat = mk('p', 'sr-ldr-cat', top.label);
      cat.append(mk('span', '', top.unit));
      const band = mk('div', 'sr-ldr-top');
      const p = ph.get(phKey(top.team_id, top.player));
      const src = p ? String(p.card || p.src || '') : '';
      const sp = String(top.player).indexOf(' ');
      const first = sp > 0 ? top.player.slice(0, sp) : '', last = sp > 0 ? top.player.slice(sp + 1) : top.player;
      if (src && phSrcOk(src)) {
        const img = mk('img', 'sr-ldr-img'); img.src = src; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async';
        band.append(img);
      } else band.append(mk('span', 'sr-ldr-img sr-ldr-ph', (first.charAt(0) + last.charAt(0)).toUpperCase()));
      const id = mk('div', 'sr-ldr-id');
      id.append(mk('p', 'sr-ldr-team', (p && p.num !== null && p.num !== undefined && p.num !== '' ? '#' + p.num + ' · ' : '') + (SHORT[top.team_id] || top.team_id)),
        mk('p', 'sr-ldr-first', first), mk('p', 'sr-ldr-last', last));
      const big = mk('p', 'sr-ldr-big');
      big.append(val(top));
      if (top.pct) big.append(mk('span', '', '%'));
      id.append(big);
      if (top.tot) id.append(tot(top, 'sr-ldr-tot-big'));
      band.append(id);
      const ol = mk('ol', 'sr-ldr-list');
      for (const r of R.filter((x) => typeof x.slot === 'number' && x.slot > 1).sort((a, b) => a.slot - b.slot)) ol.append(line(r));
      const b = R.find((r) => r.slot === 'bra');
      const foot = mk('div', 'sr-ldr-bra');
      const head = mk('p', 'sr-ldr-bra-head');
      head.append(mk('span', 'sr-ldr-bra-lbl', 'Bradley\'s best'));
      if (b) {
        const rk = mk('b', 'sr-ldr-bra-rk', '#' + b.rank);
        rk.dataset.source = 'ldr'; rk.dataset.field = 'rank'; rk.dataset.where = 'key=' + b.key;
        head.append(rk, mk('span', 'sr-ldr-bra-of', 'of ' + b.n));
        const row = mk('p', 'sr-ldr-bra-row');
        row.append(phName(b.player, ph.get(phKey('bra', b.player))), valTot(b));
        foot.append(head, row);
      } else {
        head.append(mk('span', 'sr-ldr-bra-of', 'no player qualifies yet'));
        foot.append(head);
      }
      card.append(cat, band, ol, foot);
      return card;
    }));
  });

  // ---------- KenPom national view ----------
  function kpEl(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }
  const kpOrd = (n) => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' })[n % 10] || 'th');
  // Plain place for style numbers: "48th highest" or "4th lowest", counted over all 365 teams.
  function kpPlace(all, f, v, hiWord, loWord) {
    if (v === null || v === undefined || v === '') return DASH;
    const vals = all.map((k) => k[f]).filter((x) => x !== null && x !== undefined && x !== '').map(Number);
    const hi = 1 + vals.filter((x) => x > Number(v)).length, lo = 1 + vals.filter((x) => x < Number(v)).length;
    return hi <= lo ? kpOrd(hi) + ' ' + hiWord : kpOrd(lo) + ' ' + loWord;
  }
  const kpFtIn = (inch) => (inch ? Math.floor(Number(inch) / 12) + '-' + (Number(inch) % 12).toFixed(1) : DASH);
  const kpRkCls = (rk) => (rk && rk <= 100 ? 'sr-good' : rk && rk >= 266 ? 'sr-bad' : '');
  const kpRk = (rk) => (rk ? '#' + rk : DASH);
  function kpTable(head, rows) {
    const t = kpEl('table', 'sr-table sr-kp-table');
    const tr = kpEl('tr');
    for (const h of head) tr.append(kpEl('th', '', h));
    t.append(kpEl('thead'), kpEl('tbody'));
    t.tHead.append(tr);
    for (const r of rows) {
      const row = kpEl('tr', r.cls || '');
      for (const c of r.cells) { const td = kpEl('td', c.cls || '', c.t); row.append(td); }
      t.tBodies[0].append(row);
    }
    const w = kpEl('div', 'sr-scroll'); w.append(t); return w;
  }
  function kpKpi(label, val, sub) {
    const k = kpEl('div', 'sr-kpi');
    k.append(kpEl('p', 'sr-kpi-label', label), kpEl('p', 'sr-kpi-val', val), kpEl('p', 'sr-kpi-sub', sub));
    return k;
  }

  // Scouting report table: the rows of the kenpom.com team page.
  const KP_REPORT = [
    { lab: 'Adj. efficiency (points per 100 poss.)', o: 'oe', d: 'de' },
    { lab: 'Adj. tempo (possessions per 40)', s: 'tempo', kind: 'style' },
    { lab: 'Avg. possession length (seconds)', o: 'apl_o', d: 'apl_d', kind: 'style' },
    { sec: 'Four factors' },
    { lab: 'Effective FG%', o: 'efg_o', d: 'efg_d' },
    { lab: 'Turnover %', o: 'tov_o', d: 'tov_d' },
    { lab: 'Off. rebound %', o: 'orb_o', d: 'orb_d' },
    { lab: 'FTA/FGA', o: 'ftr_o', d: 'ftr_d' },
    { sec: 'Shooting, blocks and steals' },
    { lab: '3P%', o: 'fg3_o', d: 'fg3_d' },
    { lab: '2P%', o: 'fg2_o', d: 'fg2_d' },
    { lab: 'FT%', o: 'ft_o', d: 'ft_d' },
    { lab: 'Block % (offense: own 2s blocked)', o: 'blk_o', d: 'blk_d' },
    { lab: 'Steal % (offense: possessions lost)', o: 'stl_o', d: 'stl_d' },
    { lab: 'Non-steal turnover %', o: 'nst_o', d: 'nst_d' },
    { lab: 'Avg. 2-point attempt distance (ft)', o: 'd2_o', d: 'd2_d' },
    { sec: 'Style' },
    { lab: '3PA/FGA', o: 'r3_o', d: 'r3_d', kind: 'style' },
    { lab: 'Assisted, % of made FG', o: 'ast_o', d: 'ast_d', kind: 'style' },
    { sec: 'Point distribution (% of total points)' },
    { lab: '3-pointers', o: 'pd3_o', d: 'pd3_d', kind: 'none' },
    { lab: '2-pointers', o: 'pd2_o', d: 'pd2_d', kind: 'none' },
    { lab: 'Free throws', o: 'pdft_o', d: 'pdft_d', kind: 'none' },
    { sec: 'Strength of schedule' },
    { lab: 'Opponents’ adj. offense | adj. defense', o: 'sos_o', d: 'sos_d', kind: 'none' },
    { lab: 'Overall (opponents’ margin per 100)', s: 'sos', dp: 2, kind: 'none' },
    { lab: 'Non-conference', s: 'ncsos', dp: 2, kind: 'none' },
    { sec: 'Personnel' },
    { lab: 'Bench minutes %', s: 'bench', kind: 'none' },
    { lab: 'D-I experience (years)', s: 'exp', dp: 2, kind: 'none' },
    { lab: 'Minutes continuity %', s: 'cont', kind: 'none' },
    { lab: 'Average height (inches)', s: 'hgt', kind: 'none' },
  ];
  function kpMean(all, f) {
    const v = all.map((r) => r[f]).filter((x) => x !== null && x !== undefined && x !== '' && isFinite(x)).map(Number);
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
  }
  function kpCell(k, f, n, kind, dp, span) {
    const td = kpEl('td', 'sr-kpr-cell');
    if (span) td.colSpan = span;
    const rk = k['rk_' + f];
    td.append(kpEl('span', 'sr-kpr-v', fmt(k[f], dp)), kpEl('span', 'sr-kpr-rk', rk ? String(rk) : ''));
    if (rk) td.title = `#${rk} of ${n}`;
    if (rk && kind !== 'none') {
      const t = (rk - 1) / Math.max(1, n - 1);
      td.classList.add(kind === 'style' ? 'sr-kpr-s' : t < 0.5 ? 'sr-kpr-g' : 'sr-kpr-b');
      td.style.setProperty('--kpr-a', (0.06 + Math.abs(t - 0.5) * 2 * 0.44).toFixed(2));
    }
    return td;
  }
  function kpReport(all, k) {
    const n = all.length;
    const t = kpEl('table', 'sr-table sr-kp-table sr-kpr');
    const hr = kpEl('tr');
    for (const h of ['Category', 'Offense', 'Defense', 'D-I avg']) hr.append(kpEl('th', '', h));
    t.append(kpEl('thead'), kpEl('tbody'));
    t.tHead.append(hr);
    for (const r of KP_REPORT) {
      const tr = kpEl('tr');
      if (r.sec) {
        tr.className = 'sr-kpr-sec';
        const td = kpEl('td', '', r.sec); td.colSpan = 4; tr.append(td);
      } else {
        const dp = r.dp === undefined ? 1 : r.dp, kind = r.kind || 'eff';
        tr.append(kpEl('td', '', r.lab));
        if (r.s) tr.append(kpCell(k, r.s, n, kind, dp, 2));
        else tr.append(kpCell(k, r.o, n, kind, dp), kpCell(k, r.d, n, kind, dp));
        tr.append(kpEl('td', 'sr-kpr-avg', fmt(kpMean(all, r.s || r.o), dp)));
      }
      t.tBodies[0].append(tr);
    }
    const w = kpEl('div', 'sr-scroll'); w.append(t); return w;
  }

  dash.draw('kp', (box) => {
    const d = dash.data('kenpom');
    if (d.status !== 'ok') return statusMsg(box, d.status);
    const all = d.data;
    const k = all.find((r) => r.team_id === box.dataset.team);
    if (!k) return statusMsg(box, 'error');
    const n = all.length;
    const kpis = kpEl('div', 'sr-kpis sr-kp-kpis');
    kpis.append(
      kpKpi('National rank', kpRk(k.rk_em), `of ${n} · ${fmt(k.em, 1, 'sign')} points per 100 possessions vs an average D-I team`),
      kpKpi('Offense, opponent-adjusted', kpRk(k.rk_oe), `${fmt(k.oe, 1)} points per 100 possessions`),
      kpKpi('Defense, opponent-adjusted', kpRk(k.rk_de), `${fmt(k.de, 1)} points allowed per 100 possessions`),
      kpKpi('Tempo, opponent-adjusted', fmt(k.tempo, 1), `possessions per 40 · ${kpPlace(all, 'tempo', k.tempo, 'fastest', 'slowest')}`),
      kpKpi('Schedule so far', kpRk(k.rk_sos), '1 = toughest opponents'),
      kpKpi('Experience', fmt(k.exp, 2) + ' yrs', `${kpPlace(all, 'exp', k.exp, 'most experienced', 'least experienced')} · ${fmt(k.cont, 0)}% of minutes returning`),
    );
    const left = kpEl('div', 'sr-kp-col');
    left.append(kpEl('h4', 'sr-h4', 'Scouting report · ' + n + ' Division I teams'),
      kpEl('p', 'sr-note', 'Each cell gives the value, then the national rank. Rank 1 = best; on the style rows (tempo, possession length, 3PA/FGA, assisted) 1 = highest or longest, and on point distribution 1 = biggest share. Green = better and red = worse, deeper toward the extremes; tan = style, neither good nor bad. Defense = what opponents did against them. D-I avg = average of the ' + n + ' teams.'),
      kpReport(all, k));
    const pos = [['Point guard', 'h1'], ['Shooting guard', 'h2'], ['Small forward', 'h3'], ['Power forward', 'h4'], ['Center', 'h5']];
    const size = [
      { cells: [{ t: 'Average height (minutes-weighted)' }, { t: kpFtIn(k.hgt) }, { t: kpRk(k.rk_hgt) }] },
      ...pos.map(([lab, f]) => ({ cells: [{ t: lab + ', vs D-I average' }, { t: fmt(k[f], 1, 'sign') + ' in' }, { t: kpRk(k['rk_' + f]) }] })),
    ];
    const right = kpEl('div', 'sr-kp-col');
    right.append(kpEl('h4', 'sr-h4', 'Height by position'),
      kpEl('p', 'sr-note', 'Minutes-weighted height at each position compared with the Division I average. Rank 1 = tallest.'),
      kpTable(['', 'Value', 'Rank'], size));
    const grid = kpEl('div', 'sr-kp-grid'); grid.append(left, right);
    const foot = kpEl('p', 'sr-note sr-kp-foot', `KenPom data through ${k.through}. Record ${k.w}-${k.l} counts every game; every other number leaves out games against non-Division I teams. Point distribution is worked out from the shooting rows (it matches kenpom.com to 0.1; a rank can differ by one). The D-I average on kenpom.com pools all games, so it can differ from this one by a few tenths. 2-foul participation is not in the KenPom data feed.`);
    box.replaceChildren(kpis, grid, foot);
  });

  // MVC teams on the national scale (overview).
  const KP_LABEL = { uic: 'UIC' };
  dash.draw('kpl', (tb) => {
    const fields = [...tb.closest('table').querySelectorAll('thead th')].map((th) => th.dataset.field);
    const d = dash.data('kenpom');
    if (d.status !== 'ok') return statusMsg(tb, d.status, fields.length);
    const rows = d.data.filter((r) => r.team_id).sort((a, b) => a.rk_em - b.rk_em);
    tb.replaceChildren(...rows.map((r) => {
      const tr = kpEl('tr', r.team_id === 'bra' ? 'sr-brad' : '');
      tr.dataset.key = encodeURIComponent(r.key);
      for (const f of fields) {
        let t, cls = '';
        if (f === 'team') t = KP_LABEL[r.team_id] || r.team;
        else if (f === 'record') t = r.w + '-' + r.l;
        else if (f === 'em') t = fmt(r.em, 1, 'sign');
        else if (f === 'tempo') t = fmt(r.tempo, 1);
        else { t = kpRk(r[f]); if (['rk_em', 'rk_oe', 'rk_de'].includes(f)) cls = kpRkCls(r[f]); }
        tr.append(kpEl('td', cls, t));
      }
      return tr;
    }));
  });

  // Results table for one team.
  dash.draw('games', (tb) => {
    const fields = [...tb.closest('table').querySelectorAll('thead th')].map((th) => th.dataset.field);
    let d = dash.data('gk');
    if (d.status !== 'ok') d = dash.data('games');
    if (d.status !== 'ok') return statusMsg(tb, d.status, fields.length);
    const site = { H: 'Home', A: 'Away', N: 'Neutral' };
    const day = d3.utcFormat('%b %-d');
    const rows = d.data.filter((r) => r.team_id === tb.dataset.team);
    tb.replaceChildren(...rows.map((r) => {
      const tr = document.createElement('tr');
      tr.dataset.key = encodeURIComponent(r.key);
      for (const f of fields) {
        const td = document.createElement('td');
        let v = r[f];
        if (f === 'date') v = day(new Date(String(r.date) + 'T00:00:00Z'));
        else if (f === 'site') v = site[r.site] || r.site;
        else if (f === 'kp_rk') v = r.kp_rk ? '#' + r.kp_rk : DASH;
        else if (f === 'non_d1') { const nd = r.non_d1 === true || r.non_d1 === 'true'; v = nd ? 'Non-D-I' : 'D-I'; if (nd) td.className = 'sr-flag-cell'; }
        if (f === 'non_d1' && (r.non_d1 === true || r.non_d1 === 'true')) { const sp = document.createElement('span'); sp.className = 'sr-flag'; sp.textContent = v; td.append(sp); }
        else td.textContent = v === null || v === undefined ? '' : String(v);
        if (f === 'result') td.className = r.result === 'W' ? 'sr-good' : 'sr-bad';
        tr.append(td);
      }
      return tr;
    }));
  });

  // League table.
  dash.draw('league', (tb) => {
    const fields = [...tb.closest('table').querySelectorAll('thead th')].map((th) => th.dataset.field);
    const d = dash.data('tm');
    if (d.status !== 'ok') return statusMsg(tb, d.status, fields.length);
    const rows = seasonRows(d.data, SR.season).slice().sort((a, b) => b.ppp_net - a.ppp_net);
    const avg = avgRow(d.data, SR.season);
    if (avg) rows.push(avg);
    tb.replaceChildren(...rows.map((r) => {
      const tr = document.createElement('tr');
      tr.dataset.key = encodeURIComponent(r.key);
      if (r.team_id === 'bra') tr.className = 'sr-brad';
      if (r.team_id === 'mvc') tr.className = 'sr-avg';
      for (const f of fields) {
        const td = document.createElement('td');
        if (f === 'team' || f === 'record') td.textContent = r[f] ?? '';
        else td.textContent = fmt(r[f], f.startsWith('ppp') ? 2 : 1, f === 'ppp_net' ? 'sign' : null);
        tr.append(td);
      }
      return tr;
    }));
  });

  // Offense vs defense scatter.
  dash.draw('eff', (el) => {
    const d = dash.data('tm');
    if (d.status !== 'ok') return statusMsg(el, d.status);
    const rows = seasonRows(d.data, SR.season);
    const avg = avgRow(d.data, SR.season);
    el.replaceChildren();
    const W = Math.max(280, el.clientWidth), H = Math.round(Math.max(260, Math.min(380, W * 0.7)));
    const m = { t: 14, r: 16, b: 40, l: 46 };
    const ex = d3.extent(rows, (r) => r.ppp_o), ey = d3.extent(rows, (r) => r.ppp_d);
    const px = (ex[1] - ex[0]) * 0.12 || 0.05, py = (ey[1] - ey[0]) * 0.12 || 0.05;
    const sx = d3.scaleLinear().domain([ex[0] - px, ex[1] + px]).range([m.l, W - m.r]);
    const sy = d3.scaleLinear().domain([ey[0] - py, ey[1] + py]).range([m.t, H - m.b]); // fewer allowed = higher
    const svg = d3.select(el).append('svg').attr('width', '100%').attr('height', H).attr('viewBox', `0 0 ${W} ${H}`)
      .attr('role', 'img').attr('aria-label', `Points per possession scored versus allowed for each MVC team, ${SR.season}.`);
    const tip = tipBox(el);
    const nt = W < 420 ? 4 : 6;
    for (const t of sx.ticks(nt)) {
      svg.append('line').attr('x1', sx(t)).attr('x2', sx(t)).attr('y1', m.t).attr('y2', H - m.b).style('stroke', 'var(--cds-chart-grid)');
      svg.append('text').attr('class', 'sr-tick').attr('x', sx(t)).attr('y', H - m.b + 16).attr('text-anchor', 'middle').text(t.toFixed(2));
    }
    for (const t of sy.ticks(nt)) {
      svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', sy(t)).attr('y2', sy(t)).style('stroke', 'var(--cds-chart-grid)');
      svg.append('text').attr('class', 'sr-tick').attr('x', m.l - 6).attr('y', sy(t) + 4).attr('text-anchor', 'end').text(t.toFixed(2));
    }
    svg.append('text').attr('class', 'sr-tick').attr('x', W - m.r).attr('y', H - 4).attr('text-anchor', 'end').text('Points scored per possession →');
    svg.append('text').attr('class', 'sr-tick').attr('x', m.l).attr('y', m.t - 2).attr('text-anchor', 'start').text('↑ fewer allowed');
    if (avg) {
      svg.append('line').attr('x1', sx(avg.ppp_o)).attr('x2', sx(avg.ppp_o)).attr('y1', m.t).attr('y2', H - m.b).style('stroke', 'var(--cds-chart-reference)').attr('stroke-dasharray', '4 3');
      svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', sy(avg.ppp_d)).attr('y2', sy(avg.ppp_d)).style('stroke', 'var(--cds-chart-reference)').attr('stroke-dasharray', '4 3');
    }
    const labels = [];
    for (const r of rows) {
      const isB = r.team_id === 'bra';
      const cx = sx(r.ppp_o), cy = sy(r.ppp_d);
      svg.append('circle').attr('cx', cx).attr('cy', cy).attr('r', isB ? 7 : 6).style('fill', isB ? 'var(--bu-red)' : 'var(--bu-gray)')
        .on('pointerenter pointermove', (e) => tip.show(e, [r.team, `Scored ${fmt(r.ppp_o, 2)} · allowed ${fmt(r.ppp_d, 2)} per possession`, `Net ${fmt(r.ppp_net, 2, 'sign')} · MVC #${r.rk_ppp_net}`]))
        .on('pointerleave', () => tip.hide());
      labels.push({ r, cx, cy, isB });
    }
    // Place each label beside its dot where it meets no other label or dot.
    const placed = labels.map((p) => ({ x: p.cx - 7, y: p.cy - 7, w: 14, h: 14 }));
    const hit = (a) => placed.some((b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y);
    for (const p of labels) {
      const t = svg.append('text').attr('font-size', 11).attr('font-weight', p.isB ? 700 : 400).style('pointer-events', 'none')
        .text((W < 520 ? ABBR[p.r.team_id] : SHORT[p.r.team_id]) || p.r.team);
      const w = t.node().getComputedTextLength() || 44, h = 13;
      const cands = [[p.cx + 10, p.cy + 4], [p.cx - 10 - w, p.cy + 4], [p.cx - w / 2, p.cy - 11], [p.cx - w / 2, p.cy + 20],
        [p.cx + 10, p.cy - 9], [p.cx + 10, p.cy + 17], [p.cx - 10 - w, p.cy - 9], [p.cx - 10 - w, p.cy + 17],
        [p.cx - w / 2, p.cy - 24], [p.cx - w / 2, p.cy + 33]];
      let best = null;
      for (const [x, y] of cands) {
        const box = { x, y: y - 10, w, h };
        if (x < 0 || x + w > W || box.y < 0 || y > H - m.b + 2) continue;
        if (!hit(box)) { best = { x, y, box }; break; }
      }
      if (!best) { t.remove(); continue; }
      t.attr('x', best.x).attr('y', best.y);
      placed.push(best.box);
    }
  });

  // Pace bars.
  dash.draw('pace', (el) => {
    const d = dash.data('tm');
    if (d.status !== 'ok') return statusMsg(el, d.status);
    const rows = seasonRows(d.data, SR.season).slice().sort((a, b) => b.pace40 - a.pace40);
    const avg = avgRow(d.data, SR.season);
    el.replaceChildren();
    const W = Math.max(280, el.clientWidth), barH = 22, gap = 6;
    const labelW = W < 420 ? 74 : 104, valW = 40;
    const H = rows.length * (barH + gap) + 22;
    const lo = Math.floor(d3.min(rows, (r) => r.pace40) - 3);
    const sx = d3.scaleLinear().domain([lo, d3.max(rows, (r) => r.pace40)]).range([labelW, W - valW]);
    const svg = d3.select(el).append('svg').attr('width', '100%').attr('height', H).attr('viewBox', `0 0 ${W} ${H}`)
      .attr('role', 'img').attr('aria-label', `Possessions per 40 minutes for each MVC team, ${SR.season}.`);
    const tip = tipBox(el);
    rows.forEach((r, i) => {
      const y = i * (barH + gap);
      const isB = r.team_id === 'bra';
      svg.append('text').attr('x', labelW - 8).attr('y', y + barH / 2 + 4).attr('text-anchor', 'end').attr('font-size', 12)
        .attr('font-weight', isB ? 700 : 400).text(W < 420 ? ABBR[r.team_id] : SHORT[r.team_id] || r.team);
      svg.append('rect').attr('x', labelW).attr('y', y).attr('height', barH).attr('rx', 3)
        .attr('width', Math.max(2, sx(r.pace40) - labelW)).style('fill', isB ? 'var(--bu-red)' : 'var(--bu-gray)')
        .on('pointerenter pointermove', (e) => tip.show(e, [r.team, `${fmt(r.pace40, 1)} possessions per 40 · MVC #${r.rk_pace40}`, `${fmt(r.poss_g, 1)} per game · 0.475 version ${fmt(r.pace40_ncaa, 1)}`]))
        .on('pointerleave', () => tip.hide());
      svg.append('text').attr('x', sx(r.pace40) + 6).attr('y', y + barH / 2 + 4).attr('font-size', 12).text(fmt(r.pace40, 1));
    });
    if (avg) {
      const ax = sx(avg.pace40);
      svg.append('line').attr('x1', ax).attr('x2', ax).attr('y1', -2).attr('y2', H - 18).style('stroke', 'var(--cds-chart-reference)').attr('stroke-dasharray', '4 3');
      svg.append('text').attr('class', 'sr-tick').attr('x', ax).attr('y', H - 4).attr('text-anchor', 'middle').text('MVC avg ' + fmt(avg.pace40, 1));
    }
  });

  // One rotation-size value for the team whose section holds it (or data-team).
  dash.draw('sz', (el) => {
    const d = dash.data('size');
    if (d.status !== 'ok') { el.textContent = DASH; return; }
    const tid = el.dataset.team || (el.closest('.sr-page') || {}).id;
    const col = el.dataset.col;
    const row = d.data.find((r) => r.key === tid + '|All');
    const span = document.createElement('span');
    span.dataset.source = 'size';
    span.dataset.field = col;
    span.dataset.where = 'key=' + tid + '|All';
    span.textContent = fmt(row ? row[col] : null, col.startsWith('rk_') ? 0 : null);
    el.replaceChildren(span);
  });

  // Team header: record to date, KenPom national rank and place in the MVC by KenPom.
  dash.draw('rec', (el) => {
    const d = dash.data('kph');
    const tid = el.dataset.team || (el.closest('.sr-page') || {}).id;
    const r = d.status === 'ok' ? d.data.find((x) => x.team_id === tid) : null;
    if (!r) { el.replaceChildren(); return; }
    const item = (label, field, text, after) => {
      const s = document.createElement('span');
      s.className = 'sr-team-rec-item';
      const b = document.createElement('b');
      b.dataset.source = 'kph';
      b.dataset.field = field;
      b.dataset.where = 'team_id=' + tid;
      b.textContent = text;
      s.append(label, b, after || '');
      return s;
    };
    el.replaceChildren(
      item('2026-27 record ', 'record', r.record),
      item('KenPom ', 'rk_em', '#' + r.rk_em, ' of ' + r.n),
      item('MVC ', 'mvc_place', r.mvc_place, ' of 11 by KenPom'),
    );
    el.title = 'KenPom data through ' + r.through + '. The record counts every game, non-Division I opponents included; the KenPom rank leaves those games out.';
  });

  // Size by position group for one team.
  dash.draw('size', (tb) => {
    const fields = [...tb.closest('table').querySelectorAll('thead th')].map((th) => th.dataset.field);
    const d = dash.data('size');
    if (d.status !== 'ok') return statusMsg(tb, d.status, fields.length);
    const tid = tb.dataset.team || (tb.closest('.sr-page') || {}).id;
    const rows = d.data.filter((r) => r.team_id === tid);
    tb.replaceChildren(...rows.map((r) => {
      const tr = document.createElement('tr');
      tr.dataset.key = encodeURIComponent(r.key);
      if (r.group === 'All') tr.className = 'sr-total';
      for (const f of fields) {
        const td = document.createElement('td');
        const v = r[f];
        if (f === 'group') td.textContent = v === 'All' ? 'All players' : v;
        else if (f === 'vs_bra' || f === 'vs_mvc') td.textContent = fmt(v, 1, 'sign');
        else if (f === 'players') td.textContent = fmt(v, 0);
        else if (f === 'min_share') td.textContent = fmt(v, 1);
        else td.textContent = v === null || v === undefined ? DASH : String(v);
        tr.append(td);
      }
      return tr;
    }));
  });

  // ---------- InStat tracking block (one per team section) ----------
  const IN_PLAY_LABEL = {
    'P&R Ball Handler': 'P&R ball handler', 'P&R Roll Man': 'P&R roll man', 'Pick and Pop': 'Pick & pop',
    'Catch and shoot': 'Catch & shoot', 'Catch and drive': 'Catch & drive', 'Hand Off': 'Handoff', 'ISO': 'Isolation', 'Off Screen': 'Off screen',
  };
  function inEl(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }
  function inMark(source, field, where) {
    const s = document.createElement('b');
    s.dataset.source = source; s.dataset.field = field; s.dataset.where = where;
    return s;
  }
  function inVal(rows, source, field, key, dp, kind) {
    const b = inMark(source, field, 'key=' + key);
    const r = rows.find((x) => x.key === key);
    b.textContent = fmt(r ? r[field] : null, dp, kind);
    return b;
  }
  function inTable(source, cols, rows, opts) {
    const wrap = inEl('div', 'sr-scroll');
    const t = inEl('table', 'sr-table sr-in-table' + (opts && opts.cls ? ' ' + opts.cls : ''));
    t.dataset.source = source; t.dataset.rowKey = 'key';
    const th = document.createElement('thead'); const hr = document.createElement('tr');
    for (const c of cols) { const h = inEl('th', c.text || c.fn || c.render ? 'sr-txt' : null, c.label); if (c.cls) h.classList.add(c.cls); h.dataset.field = c.f; hr.append(h); }
    th.append(hr); t.append(th);
    const tb = document.createElement('tbody');
    if (!rows.length) {
      const tr = document.createElement('tr'); const td = inEl('td', 'sr-msg', 'Nothing recorded yet.'); td.colSpan = cols.length; tr.append(td); tb.append(tr);
    }
    for (const r of rows) {
      const tr = document.createElement('tr');
      tr.dataset.key = encodeURIComponent(r.key);
      if (opts && opts.rowClass && opts.rowClass(r)) tr.className = opts.rowClass(r);
      if (opts && opts.onRow) opts.onRow(r, tr);
      for (const c of cols) {
        const td = document.createElement('td');
        const v = r[c.f];
        if (c.render) td.append(c.render(v, r));
        else td.textContent = c.fn ? c.fn(v) : c.text ? (v === null || v === undefined || v === '' ? DASH : String(v)) : fmt(v, c.dp === undefined ? 1 : c.dp, c.kind);
        if (c.text || c.fn || c.render) td.className = 'sr-txt';
        if (c.cls) td.classList.add(c.cls);
        tr.append(td);
      }
      tb.append(tr);
    }
    t.append(tb); wrap.append(t);
    return wrap;
  }
  function inCourt(svg, s) {
    const g = svg.append('g').attr('class', 'sr-court');
    const line = (x1, y1, x2, y2) => g.append('line').attr('x1', s(x1)).attr('y1', s(y1)).attr('x2', s(x2)).attr('y2', s(y2));
    g.append('rect').attr('x', s(0)).attr('y', s(0)).attr('width', s(15)).attr('height', s(9.4)).attr('fill', 'none');
    g.append('rect').attr('x', s(7.5 - 1.83)).attr('y', s(0)).attr('width', s(3.66)).attr('height', s(5.79)).attr('fill', 'none');
    g.append('path').attr('d', d3.arc()({ innerRadius: s(1.83), outerRadius: s(1.83), startAngle: Math.PI / 2, endAngle: 1.5 * Math.PI })).attr('transform', `translate(${s(7.5)},${s(5.79)})`);
    const yJoin = 1.6 + Math.sqrt(6.75 * 6.75 - 6.6 * 6.6);
    line(0.9, 0, 0.9, yJoin); line(14.1, 0, 14.1, yJoin);
    const a0 = Math.atan2(6.6, yJoin - 1.6);
    g.append('path').attr('d', d3.arc()({ innerRadius: s(6.75), outerRadius: s(6.75), startAngle: Math.PI - a0, endAngle: Math.PI + a0 })).attr('transform', `translate(${s(7.5)},${s(1.6)})`);
    g.append('path').attr('d', d3.arc()({ innerRadius: s(1.22), outerRadius: s(1.22), startAngle: Math.PI / 2, endAngle: 1.5 * Math.PI })).attr('transform', `translate(${s(7.5)},${s(1.6)})`);
    line(7.5 - 0.9, 1.2, 7.5 + 0.9, 1.2);
    g.append('circle').attr('cx', s(7.5)).attr('cy', s(1.6)).attr('r', s(0.23)).attr('fill', 'none');
  }
  function inShotChart(host, shots, side, label) {
    const box = inEl('div', 'sr-chart sr-shot');
    box.dataset.source = 'instat_plays';
    host.append(box);
    const pxPerM = 30, W = 15 * pxPerM, H = 9.4 * pxPerM;
    const s = (m) => m * pxPerM;
    const svg = d3.select(box).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img')
      .attr('aria-label', `${label}: ${shots.length} field-goal attempts, ${shots.filter((r) => Number(r.fgm) === 1).length} made`);
    inCourt(svg, s);
    const tip = tipBox(box);
    const off = side === 'off';
    const rad = shots.length > 150 ? 4 : shots.length > 80 ? 5 : 6;
    const sorted = shots.slice().sort((a, b) => Number(a.fgm) - Number(b.fgm));
    const marks = svg.append('g');
    for (const r of sorted) {
      if (r.cx === null || r.cx === undefined || r.cx === '') continue;
      const deep = Number(r.cy) > 9.1;
      const x = s(Math.min(14.8, Math.max(0.2, Number(r.cx)))), y = s(Math.min(9.1, Math.max(0.2, Number(r.cy))));
      let m;
      if (Number(r.fgm) === 1) {
        m = marks.append('circle').attr('cx', x).attr('cy', y).attr('r', rad)
          .attr('class', off ? 'sr-shot-made' : 'sr-shot-made-d');
      } else {
        const k = rad * 0.75;
        m = marks.append('path').attr('d', `M${x - k},${y - k}L${x + k},${y + k}M${x - k},${y + k}L${x + k},${y - k}`)
          .attr('class', 'sr-shot-miss');
      }
      const lines = [
        `${r.name || r.player}${off ? '' : ' (' + r.team + ')'} · ${Number(r.fgm) === 1 ? 'made' : 'missed'} ${r.three === 1 || r.three === '1' ? '3' : '2'}`,
        [IN_PLAY_LABEL[r.play] || r.play, r.stype, r.zone].filter(Boolean).join(' · '),
        [Number(r.cont) === 1 ? 'contested' : Number(r.uncont) === 1 ? 'uncontested' : '', Number(r.assisted) === 1 ? 'assisted' : '', r.drive ? 'drive ' + (r.drive === 'L' ? 'left' : 'right') : ''].filter(Boolean).join(' · '),
        deep ? `taken about ${Math.round(Number(r.cy))} m from the baseline (drawn at the edge)` : '',
      ].filter(Boolean);
      m.on('mousemove', (evt) => tip.show(evt, lines)).on('mouseleave', () => tip.hide());
    }
  }

  // ---------- Game detail: opens under the InStat summary when a game row is clicked ----------
  const gNum = (v) => (v === null || v === undefined || v === '' ? 0 : Number(v));
  const gOrd = { '1st half': 1, '2nd half': 2, '3rd half': 3, '4th half': 4 };
  // Points after the first offensive rebound of each possession (same rule as the second-chance table).
  function gSecond(S, P, id) {
    const by = new Map();
    for (const r of P) { const k = gNum(r.poss); if (!by.has(k)) by.set(k, []); by.get(k).push(r); }
    let pts = 0;
    S.forEach((p) => {
      if (p.team_id !== id || gNum(p.oreb) <= 0) return;
      const m = /-p(\d+)$/.exec(String(p.key || ''));
      const L = m ? (by.get(Number(m[1]) - 1) || []).slice().sort((a, b) => gNum(a.clock) - gNum(b.clock)) : [];
      let seen = false, sp = 0;
      for (const r of L) { if (seen) sp += gNum(r.pts); if ((gNum(r.fga) === 1 && gNum(r.fgm) === 0) || gNum(r.fta) > gNum(r.ftm)) seen = true; }
      pts += seen ? sp : gNum(p.pts);
    });
    return pts;
  }
  function gTeamRow(g, x, S, P) {
    const id = g['id_' + x];
    const L = P.filter((r) => r.team_id === id);
    const fga = L.filter((r) => gNum(r.fga) === 1);
    const fgm = fga.filter((r) => gNum(r.fgm) === 1).length;
    const tpa = fga.filter((r) => gNum(r.three) === 1);
    const tpm = tpa.filter((r) => gNum(r.fgm) === 1).length;
    const fta = L.reduce((a, r) => a + gNum(r.fta), 0), ftm = L.reduce((a, r) => a + gNum(r.ftm), 0);
    const half = (h) => L.filter((r) => (gOrd[r.half] || 9) === h).reduce((a, r) => a + gNum(r.pts), 0);
    const ot = L.filter((r) => (gOrd[r.half] || 9) > 2).reduce((a, r) => a + gNum(r.pts), 0);
    const mine = S.filter((p) => p.team_id === id);
    const poss = gNum(g['poss_' + x]), tov = gNum(g['tov_' + x]);
    const r1 = (v) => Math.round(v * 10) / 10;
    return {
      key: g.gid + '|' + id, team: g['team_' + x], h1: half(1), h2: half(2), ot, pts: gNum(g['pts_' + x]), poss,
      ppp: poss ? Math.round((100 * gNum(g['pts_' + x])) / poss) / 100 : null,
      efg: fga.length ? r1((100 * (fgm + 0.5 * tpm)) / fga.length) : null,
      fg: fgm + '-' + fga.length, tp: tpm + '-' + tpa.length, ft: ftm + '-' + fta,
      oreb: mine.reduce((a, p) => a + gNum(p.oreb), 0), scp: gSecond(S, P, id), tov, tovp: poss ? r1((100 * tov) / poss) : null,
      early: mine.length ? r1((100 * mine.filter((p) => p.first_shot !== null && p.first_shot !== '' && p.first_shot !== undefined && Number(p.first_shot) <= 10).length) / mine.length) : null,
    };
  }
  function gBox(id, gid, P, PL) {
    const by = new Map();
    const blank = (name, num) => ({ key: gid + '|' + id + '|' + name, player: name, num, min: 0, pts: 0, fga: 0, fgm: 0, tpa: 0, tpm: 0, fta: 0, ftm: 0, oreb: 0, dreb: 0, ast: 0, tov: 0, stl: 0, blk: 0, pf: 0 });
    for (const p of PL.filter((r) => r.team_id === id)) {
      const n = p.name || p.player; const b = blank(n, p.num);
      for (const f of ['min', 'oreb', 'dreb', 'ast', 'tov', 'stl', 'blk', 'pf']) b[f] = gNum(p[f]);
      by.set(n, b);
    }
    for (const r of P.filter((x) => x.team_id === id)) {
      const n = r.name || r.player;
      if (!by.has(n)) by.set(n, blank(n, r.num));
      const b = by.get(n);
      b.pts += gNum(r.pts); b.fga += gNum(r.fga); b.fgm += gNum(r.fgm); b.fta += gNum(r.fta); b.ftm += gNum(r.ftm);
      if (gNum(r.three) === 1) { b.tpa += gNum(r.fga); b.tpm += gNum(r.fgm); }
    }
    const rows = [...by.values()].filter((b) => b.min > 0 || b.fga || b.fta).sort((a, b) => b.min - a.min || b.pts - a.pts);
    const tot = blank('Team totals', '');
    tot.key = gid + '|' + id + '|total';
    for (const b of rows) for (const f of Object.keys(tot)) if (typeof tot[f] === 'number' && f !== 'num') tot[f] += b[f];
    for (const b of [...rows, tot]) { b.fg = b.fgm + '-' + b.fga; b.tp = b.tpm + '-' + b.tpa; b.ft = b.ftm + '-' + b.fta; b.min = Math.round(b.min * 10) / 10; }
    tot.total = 1;
    return [...rows, tot];
  }
  function gPlays(id, P) {
    const by = new Map();
    for (const r of P.filter((x) => x.team_id === id)) {
      const k = IN_PLAY_LABEL[r.play] || r.play;
      if (!by.has(k)) by.set(k, { key: id + '|' + k, play: k, plays: 0, pts: 0, fga: 0, fgm: 0 });
      const a = by.get(k); a.plays += 1; a.pts += gNum(r.pts); a.fga += gNum(r.fga); a.fgm += gNum(r.fgm);
    }
    const all = [...by.values()];
    const n = all.reduce((a, r) => a + r.plays, 0);
    return all.map((a) => ({ ...a, share: n ? Math.round((1000 * a.plays) / n) / 10 : null, ppp: Math.round((100 * a.pts) / a.plays) / 100, fg: a.fga ? a.fgm + '/' + a.fga : '' }))
      .sort((a, b) => b.plays - a.plays || a.play.localeCompare(b.play));
  }
  // Game flow: score margin after each possession, with the half breaks.
  function gFlow(host, S, tid, label) {
    const box = inEl('div', 'sr-chart sr-game-flow');
    host.append(box);
    const pts = [{ i: 0, m: 0, half: S.length ? S[0].half : '' }];
    let m = 0;
    S.forEach((p, i) => { m += (p.team_id === tid ? 1 : -1) * gNum(p.pts); pts.push({ i: i + 1, m, half: p.half, us: p.team_id === tid, pts: gNum(p.pts) }); });
    const draw = () => {
      box.replaceChildren();
      const W = Math.max(280, box.clientWidth || 640), H = 180, ml = 36, mr = 12, mt = 12, mb = 24;
      const sx = d3.scaleLinear().domain([0, Math.max(1, pts.length - 1)]).range([ml, W - mr]);
      const ext = Math.max(6, d3.max(pts, (d) => Math.abs(d.m)));
      const sy = d3.scaleLinear().domain([-ext, ext]).nice().range([H - mb, mt]);
      const svg = d3.select(box).append('svg').attr('width', '100%').attr('height', H).attr('viewBox', `0 0 ${W} ${H}`)
        .attr('role', 'img').attr('aria-label', `${label}: score margin after each possession; final margin ${m > 0 ? '+' : ''}${m}.`);
      for (const t of sy.ticks(4)) {
        svg.append('line').attr('x1', ml).attr('x2', W - mr).attr('y1', sy(t)).attr('y2', sy(t)).attr('class', t === 0 ? 'sr-flow-zero' : 'sr-flow-grid');
        svg.append('text').attr('class', 'sr-tick').attr('x', ml - 6).attr('y', sy(t) + 4).attr('text-anchor', 'end').text(t > 0 ? '+' + t : t);
      }
      for (let i = 1; i < pts.length; i++) {
        if (pts[i].half !== pts[i - 1].half && i > 1) {
          const x = sx(i - 1);
          svg.append('line').attr('x1', x).attr('x2', x).attr('y1', mt).attr('y2', H - mb).attr('class', 'sr-flow-half');
          svg.append('text').attr('class', 'sr-tick').attr('x', x + 4).attr('y', mt + 10).text((gOrd[pts[i].half] || 3) > 2 ? 'OT' : '2nd half');
        }
      }
      svg.append('path').datum(pts).attr('class', 'sr-flow-line').attr('d', d3.line().x((d) => sx(d.i)).y((d) => sy(d.m)).curve(d3.curveStepAfter));
      svg.append('text').attr('class', 'sr-tick').attr('x', W - mr).attr('y', H - 6).attr('text-anchor', 'end').text('Possessions →');
      svg.append('text').attr('class', 'sr-tick').attr('x', ml + 4).attr('y', mt + 10).text(`${label} ahead ↑`);
      const tip = tipBox(box);
      const dots = svg.append('g');
      pts.slice(1).forEach((d) => {
        if (!d.pts) return;
        dots.append('circle').attr('cx', sx(d.i)).attr('cy', sy(d.m)).attr('r', 6).attr('fill', 'transparent')
          .on('pointerenter pointermove', (e) => tip.show(e, [`Possession ${d.i}: ${d.us ? label : 'opponent'} +${d.pts}`, `Margin ${d.m > 0 ? '+' : ''}${d.m}`]))
          .on('pointerleave', () => tip.hide());
      });
    };
    requestAnimationFrame(draw);
  }
  function inGameDetail(tid, gid, o) {
    const g = o.G.find((x) => x.gid === gid);
    if (!g) return null;
    const me = g.id_a === tid ? 'a' : 'b', op = me === 'a' ? 'b' : 'a';
    const S = o.S.filter((p) => p.gid === gid), P = o.P.filter((r) => r.gid === gid), PL = o.PL.filter((r) => r.gid === gid);
    const us = g['team_' + me], them = g['team_' + op], oid = g['id_' + op];
    const card = inEl('article', 'sr-card sr-game');
    card.id = tid + '-game';
    const head = inEl('div', 'sr-game-head');
    const h = inEl('h3', 'sr-h3', `Game detail · ${o.day(new Date(String(g.date) + 'T00:00:00Z'))} · ${us} ${g['pts_' + me]}–${g['pts_' + op]} ${them}`);
    const btn = inEl('button', 'sr-game-close', 'Close ×'); btn.type = 'button';
    btn.addEventListener('click', o.close);
    head.append(h, btn);
    card.append(head);
    card.append(inEl('p', 'sr-note', `${o.row ? o.row.level + ' · ' : ''}From InStat's event log. Possessions are rebuilt from the events; second-chance points are scored after an offensive rebound in the same possession. Box-score turnovers are InStat's turnover tags; the team line also counts the opponent's steals, which InStat logs without a matching turnover.`));
    const rows = [gTeamRow(g, me, S, P), gTeamRow(g, op, S, P)];
    const hasOT = rows.some((r) => r.ot > 0);
    const cols = [{ f: 'team', label: 'Team', text: true }, { f: 'h1', label: '1st', dp: 0 }, { f: 'h2', label: '2nd', dp: 0 }];
    if (hasOT) cols.push({ f: 'ot', label: 'OT', dp: 0 });
    cols.push({ f: 'pts', label: 'Pts', dp: 0 }, { f: 'poss', label: 'Poss.', dp: 0 }, { f: 'ppp', label: 'PPP', dp: 2 }, { f: 'efg', label: 'eFG%', dp: 1 },
      { f: 'fg', label: 'FG', text: true }, { f: 'tp', label: '3P', text: true }, { f: 'ft', label: 'FT', text: true },
      { f: 'oreb', label: 'Off. reb.', dp: 0 }, { f: 'scp', label: '2nd-chance pts', dp: 0 }, { f: 'tov', label: 'TO', dp: 0 }, { f: 'tovp', label: 'TO %', dp: 1 },
      { f: 'early', label: 'Shot in first 10 s %', dp: 1 });
    card.append(inTable('instat_games', cols, rows, { cls: 'sr-game-teams' }));
    card.append(inEl('h4', 'sr-h4', 'Game flow'));
    gFlow(card, S, tid, o.team);
    const boxCols = [
      { f: 'player', label: 'Player', text: true }, { f: 'min', label: 'Min', dp: 1 }, { f: 'pts', label: 'Pts', dp: 0 },
      { f: 'fg', label: 'FG', text: true }, { f: 'tp', label: '3P', text: true }, { f: 'ft', label: 'FT', text: true },
      { f: 'oreb', label: 'OR', dp: 0 }, { f: 'dreb', label: 'DR', dp: 0 }, { f: 'ast', label: 'AST', dp: 0 }, { f: 'tov', label: 'TO', dp: 0 },
      { f: 'stl', label: 'STL', dp: 0 }, { f: 'blk', label: 'BLK', dp: 0 }, { f: 'pf', label: 'PF', dp: 0 },
    ];
    const ptCols = [{ f: 'play', label: 'Play type', text: true }, { f: 'plays', label: 'Plays', dp: 0 }, { f: 'share', label: 'Share %', dp: 1 }, { f: 'ppp', label: 'PPP', dp: 2 }, { f: 'fg', label: 'FG', text: true }];
    const side = (host, id, name, off) => {
      host.append(inEl('h4', 'sr-h4', `Box score · ${name}`));
      host.append(inTable('instat_players', boxCols, gBox(id, gid, P, PL), { cls: 'sr-game-box', rowClass: (r) => (r.total ? 'sr-total' : '') }));
      const grid = inEl('div', 'sr-grid2 sr-game-grid');
      const left = inEl('div'), right = inEl('div');
      left.append(inEl('h4', 'sr-h4', `Play types · ${name}`), inTable('instat_plays', ptCols, gPlays(id, P), { cls: 'sr-in-pt' }));
      right.append(inEl('h4', 'sr-h4', `Shots · ${name}`));
      inShotChart(right, P.filter((r) => r.team_id === id && gNum(r.fga) === 1), off ? 'off' : 'def', `Shots · ${name}`);
      grid.append(left, right);
      host.append(grid);
    };
    side(card, tid, us, true);
    const det = inEl('details', 'sr-game-opp');
    det.append(inEl('summary', null, `${them}: box score, play types and shots`));
    side(det, oid, them, false);
    card.append(det);
    return card;
  }

  // One or two plain sentences on the shot-clock and possession-start tables (only clear differences, 20+ possessions).
  function inClockRead(R, side) {
    const get = (b) => R.find((r) => r.bucket === b);
    const out = [];
    const e = get('early'), l = get('late');
    if (e && e.mvc_share !== null && e.share - e.mvc_share >= 6) out.push(`${side === 'off' ? 'Pushes the pace' : 'Opponents get out early'}: ${fmt(e.share, 0)}% of possessions end in the first 10 s (MVC ${fmt(e.mvc_share, 0)}%), at ${fmt(e.ppp, 2)} PPP.`);
    else if (l && l.mvc_share !== null && l.share - l.mvc_share >= 6) out.push(`${side === 'off' ? 'Patient offense' : 'Makes opponents play late'}: ${fmt(l.share, 0)}% of possessions go past 20 s (MVC ${fmt(l.mvc_share, 0)}%).`);
    if (side === 'off' && e && l && l.poss >= 20 && e.poss >= 20 && e.ppp - l.ppp >= 0.2) out.push(`Make them play late: ${fmt(l.ppp, 2)} PPP after 20 s, ${fmt(e.ppp, 2)} in the first 10 s.`);
    const PH = side === 'off'
      ? { miss: 'off defensive rebounds', tov: 'off turnovers', make: 'after the opponent scores', ft: 'after free throws' }
      : { miss: 'after their missed shots', tov: 'off their turnovers', make: 'after their made baskets', ft: 'after their free throws' };
    const st = R.filter((r) => r.group === 'start' && r.poss >= 20 && r.mvc_ppp !== null).sort((a, b) => (b.ppp - b.mvc_ppp) - (a.ppp - a.mvc_ppp))[0];
    if (st && st.ppp - st.mvc_ppp >= 0.12) out.push(side === 'off'
      ? `Most dangerous ${PH[st.bucket]}: ${fmt(st.ppp, 2)} PPP (MVC ${fmt(st.mvc_ppp, 2)}).`
      : `Opponents score ${fmt(st.ppp, 2)} PPP ${PH[st.bucket]} (MVC ${fmt(st.mvc_ppp, 2)}).`);
    const sc = get('oreb');
    if (sc && sc.mvc_share !== null && sc.share - sc.mvc_share >= 3) out.push(side === 'off'
      ? `Crashes the glass: ${fmt(sc.share, 0)} offensive rebounds per 100 possessions (MVC ${fmt(sc.mvc_share, 0)}).`
      : `Gives up the glass: opponents get ${fmt(sc.share, 0)} offensive rebounds per 100 possessions (MVC ${fmt(sc.mvc_share, 0)}).`);
    if (sc && sc.poss >= 15 && sc.mvc_ppp !== null && sc.ppp - sc.mvc_ppp >= 0.15) out.push(side === 'off'
      ? `Punishes second chances: ${fmt(sc.ppp, 2)} points per offensive rebound (MVC ${fmt(sc.mvc_ppp, 2)}).`
      : `Opponents score ${fmt(sc.ppp, 2)} points per offensive rebound against them (MVC ${fmt(sc.mvc_ppp, 2)}).`);
    return out.join(' ');
  }

  dash.draw('instat', (el) => {
    const tid = el.dataset.team || (el.closest('.sr-page') || {}).id;
    if (!tid || tid === 'overview') { el.replaceChildren(); return; }
    const srcs = ['it', 'ig', 'ipt', 'iz', 'ip', 'instat_plays', 'ikeys', 'iclk', 'iwatch', 'instat_games', 'instat_poss', 'instat_players'].map((k) => dash.data(k));
    const bad = srcs.find((d) => d.status !== 'ok');
    if (bad) return statusMsg(el, bad.status);
    const [dt, dg, dpt, dz, dp, dsh, dk, dc, dw, rG, rS, rPL] = srcs.map((d) => d.data || []);
    const team = SHORT[tid] || tid;
    const hasD1 = dt.some((r) => r.key === 'd1|' + tid);
    SR.inScope = SR.inScope || {};
    const scope = SR.inScope[tid] === 'all' || !hasD1 ? 'all' : 'd1';
    const skey = scope + '|' + tid;
    const summary = dt.find((r) => r.key === skey);
    const inScope = new Set(dg.filter((r) => r.team_id === tid && (scope === 'all' || r.level === 'D-I')).map((r) => r.gid));
    const parts = [];
    if (!summary) {
      const card = inEl('article', 'sr-card sr-in-empty');
      card.append(inEl('h3', 'sr-h3', 'InStat tracking'));
      card.append(inEl('p', 'sr-note', `No InStat game loaded for ${team} yet. Per game, export Actions (every category ticked, Group by Players, Both teams) and Possessions (Both teams), then send both XML files.`));
      el.replaceChildren(card);
      return;
    }
    // 1. Summary and games
    const c1 = inEl('article', 'sr-card');
    const h = inEl('h3', 'sr-h3', 'InStat tracking · ');
    h.append(inVal(dt, 'it', 'games', skey, 0), document.createTextNode((Number(summary.games) === 1 ? ' game' : ' games') + (scope === 'd1' ? ' vs Division I' : '')));
    c1.append(h);
    const ctl = inEl('div', 'sr-in-scope'); ctl.setAttribute('role', 'group'); ctl.setAttribute('aria-label', 'Games included');
    for (const [val, label] of [['d1', 'Division I games'], ['all', 'All InStat games']]) {
      const b = inEl('button', 'sr-in-scope-btn', label); b.type = 'button';
      b.setAttribute('aria-pressed', String(scope === val));
      if (val === 'd1' && !hasD1) { b.disabled = true; b.title = 'No Division I game loaded yet'; }
      b.addEventListener('click', () => { SR.inScope[tid] = val; dash.draw('instat'); });
      ctl.append(b);
    }
    c1.append(ctl);
    c1.append(inEl('p', 'sr-note', (Number(summary.games) < 3 ? 'Small sample: read these as tendencies to check on film, not as season rates. ' : '') +
      'Division I games = official games against Division I teams; exhibitions and non-Division I games are greyed out in the table below when that view is on. Possessions are counted from the event log, not estimated. A play is a shot, a shooting foul drawn or a bonus free-throw trip; its points include the free throws. Click a game in the table to open its detail: score by half, game flow, box scores, play types and shots.'));
    const k = inEl('div', 'sr-kpis sr-in-kpis');
    const tile = (label, field, dp, subParts) => {
      const t = inEl('div', 'sr-kpi');
      t.append(inEl('p', 'sr-kpi-label', label));
      const v = inEl('p', 'sr-kpi-val'); v.append(inVal(dt, 'it', field, skey, dp)); t.append(v);
      if (subParts) { const sub = inEl('p', 'sr-kpi-sub'); for (const p of subParts) sub.append(typeof p === 'string' ? document.createTextNode(p) : p); t.append(sub); }
      k.append(t);
    };
    tile('Real possessions / game', 'poss_g', 1, ['Pace ', inVal(dt, 'it', 'pace40', skey, 1), ' per 40']);
    tile('Points per possession', 'ppp_o', 2, ['Allowed ', inVal(dt, 'it', 'ppp_d', skey, 2)]);
    tile('Seconds per possession', 'sec_o', 1, ['Opponents ', inVal(dt, 'it', 'sec_d', skey, 1)]);
    tile('Shot in first 10 s (% of possessions)', 'early_o', 1, ['Transition plays ', inVal(dt, 'it', 'trans', skey, 1), '%']);
    tile('Turnovers (% of possessions)', 'tov_o', 1);
    tile('Threes caught and shot (% of 3PA)', 'cs3', 1, ['3PA rate ', inVal(dt, 'it', 'three_rate', skey, 1), '% · assisted makes ', inVal(dt, 'it', 'ast', skey, 1), '%']);
    c1.append(k);
    const games = dg.filter((r) => r.team_id === tid);
    const day = d3.utcFormat('%b %-d');
    // Click a game (here or in Games to watch) to open its detail under this card.
    SR.inGame = SR.inGame || {};
    const openGame = (gid) => {
      SR.inGame[tid] = gid;
      dash.draw('instat');
      setTimeout(() => { const d = document.getElementById(tid + '-game'); if (d) d.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 60);
    };
    const clickRow = (r, tr) => {
      tr.classList.add('sr-click'); tr.tabIndex = 0; tr.title = 'Open the game detail';
      if (SR.inGame[tid] === r.gid) tr.classList.add('sr-open');
      tr.addEventListener('click', () => openGame(r.gid));
      tr.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openGame(r.gid); } });
    };
    c1.append(inTable('ig', [
      { f: 'date', label: 'Date', fn: (v) => day(new Date(String(v) + 'T00:00:00Z')) }, { f: 'opp', label: 'Opponent', text: true }, { f: 'score', label: 'Score', text: true }, { f: 'level', label: 'Level', text: true },
      { f: 'poss', label: 'Possessions', dp: 0 }, { f: 'fposs', label: 'Formula estimate', dp: 1 }, { f: 'clips', label: 'InStat clips', dp: 0 },
      { f: 'pace40', label: 'Pace', dp: 1 }, { f: 'ppp_o', label: 'PPP', dp: 2 }, { f: 'ppp_d', label: 'Opp PPP', dp: 2 },
      { f: 'sec_o', label: 'Sec / poss', dp: 1 }, { f: 'sec_d', label: 'Opp sec / poss', dp: 1 },
    ], games, { rowClass: (r) => (inScope.has(r.gid) ? '' : 'sr-dim'), onRow: clickRow }));
    parts.push(c1);
    const openGid = SR.inGame[tid];
    if (openGid && games.some((r) => r.gid === openGid)) {
      const card = inGameDetail(tid, openGid, { G: rG, S: rS, P: dsh, PL: rPL, row: games.find((r) => r.gid === openGid), day, team, close: () => { SR.inGame[tid] = null; dash.draw('instat'); } });
      if (card) parts.push(card);
    }

    // Games to watch: closest to the team's usual game first.
    const cw = inEl('article', 'sr-card');
    cw.append(inEl('h3', 'sr-h3', `Games to watch · closest to ${team}'s identity`));
    const watch = dw.filter((r) => r.scope === scope && r.team_id === tid).sort((a, b) => a.rank - b.rank);
    const picks = watch.filter((r) => r.pick === 1);
    if (picks.length) {
      const p = inEl('p', 'sr-in-read');
      p.append(inEl('strong', null, 'Watch first: '));
      picks.forEach((r, i) => {
        if (i) p.append(document.createTextNode(' · '));
        const b = inMark('iwatch', 'opp', 'key=' + r.key);
        b.textContent = `${day(new Date(String(r.date) + 'T00:00:00Z'))} vs ${r.opp} (${r.score})`;
        p.append(b);
      });
      cw.append(p);
    }
    cw.append(inEl('p', 'sr-note', `Each InStat game in view is compared with ${team}'s average over those games: pace, early offense, turnovers, shot mix (threes, rim attempts, free throws), main play types (ball screens, transition, post-ups, catch-and-shoot, isolations) and what opponents got (threes, rim attempts, turnovers). Closest first; games decided by 20 points or more move down a little. "What stands out" names the biggest differences from the usual game. Click a game to open its detail.` + (tid === 'bra' ? '' : ` Opp. like Bradley = how close the opponent's tempo, three-point attempt rate and height (KenPom) are to Bradley's.`)));
    const wcols = [
      { f: 'rank', label: '#', dp: 0 }, { f: 'date', label: 'Date', fn: (v) => day(new Date(String(v) + 'T00:00:00Z')) },
      { f: 'opp', label: 'Opponent', text: true }, { f: 'score', label: 'Result', text: true },
      { f: 'opp_kp', label: 'Opp. KenPom', fn: (v) => (v ? '#' + v : DASH) }, { f: 'match', label: 'Match', text: true },
      { f: 'stand', label: 'What stands out', text: true, cls: 'sr-wrap' },
    ];
    if (tid !== 'bra') wcols.push({ f: 'like', label: 'Opp. like Bradley', text: true });
    cw.append(inTable('iwatch', wcols, watch, { cls: 'sr-in-watch', rowClass: (r) => (r.pick === 1 ? 'sr-pick' : ''), onRow: clickRow }));
    parts.push(cw);

    // 2. Play types, offense and defense
    const g2 = inEl('div', 'sr-grid2');
    for (const side of ['off', 'def']) {
      const c = inEl('article', 'sr-card');
      c.append(inEl('h3', 'sr-h3', side === 'off' ? `Play types · ${team} offense` : `Play types · opponents vs ${team}`));
      c.append(inEl('p', 'sr-note', side === 'off'
        ? 'How possessions finish. Share = % of plays; PPP = points per play. Turnovers carry no play type in the export.'
        : 'What opponents got against this defense, on the same basis.'));
      c.append(inTable('ipt', [
        { f: 'play', label: 'Play type', text: true }, { f: 'plays', label: 'Plays', dp: 0 }, { f: 'freq', label: 'Share %', dp: 1 },
        { f: 'ppp', label: 'PPP', dp: 2 }, { f: 'fg', label: 'FG', text: true },
      ], dpt.filter((r) => r.scope === scope && r.team_id === tid && r.side === side), { cls: 'sr-in-pt' }));
      g2.append(c);
    }
    parts.push(g2);

    // When and how they score: shot clock and how the possession started.
    const gc = inEl('div', 'sr-grid2');
    for (const side of ['off', 'def']) {
      const c = inEl('article', 'sr-card');
      c.append(inEl('h3', 'sr-h3', side === 'off' ? `When and how ${team} score` : `When and how opponents score vs ${team}`));
      const R = dc.filter((r) => r.scope === scope && r.team_id === tid && r.side === side);
      const read = inClockRead(R, side);
      if (read) c.append(inEl('p', 'sr-in-read', read));
      c.append(inEl('p', 'sr-note', 'PPP = points per possession. MVC = the 11 MVC teams combined (' + (side === 'off' ? 'their offenses' : 'their opponents') + ') over the same kind of games.'));
      for (const [group, title, note] of [
        ['clock', 'By shot clock', 'Seconds from the start of the possession to its first shot, or to the turnover.'],
        ['start', 'By how the possession started', 'How the previous possession ended. Possessions that open a half are left out.'],
        ['second', 'Second chances', side === 'off'
          ? 'Offensive rebounds per 100 possessions, and the points scored after them (per offensive rebound).'
          : 'Offensive rebounds opponents got per 100 possessions, and the points they scored after them (per offensive rebound).'],
      ]) {
        c.append(inEl('h4', 'sr-h4', title), inEl('p', 'sr-note', note));
        const two = group === 'second';
        c.append(inTable('iclk', [
          { f: 'label', label: group === 'clock' ? 'First shot' : two ? 'Situation' : 'Start', text: true }, { f: 'poss', label: two ? 'Off. reb.' : 'Poss.', dp: 0 },
          { f: 'share', label: two ? 'Per 100 poss.' : 'Share %', dp: 1 }, { f: 'mvc_share', label: two ? 'MVC' : 'MVC %', dp: 1 },
          { f: 'ppp', label: two ? 'Pts per off. reb.' : 'PPP', dp: 2 }, { f: 'mvc_ppp', label: two ? 'MVC' : 'MVC PPP', dp: 2 },
        ], R.filter((r) => r.group === group), { cls: 'sr-in-pt' }));
      }
      gc.append(c);
    }
    parts.push(gc);

    // 3. Shot charts and zones
    const g3 = inEl('div', 'sr-grid2');
    for (const side of ['off', 'def']) {
      const c = inEl('article', 'sr-card');
      const label = side === 'off' ? `Shots · ${team}` : `Shots · opponents vs ${team}`;
      c.append(inEl('h3', 'sr-h3', label));
      const lg = inEl('ul', 'sr-legend'); lg.setAttribute('aria-hidden', 'true');
      const li1 = inEl('li'); li1.append(inEl('span', 'sr-key ' + (side === 'off' ? 'sr-key-team' : 'sr-key-made-d')), document.createTextNode('Made'));
      const li2 = inEl('li'); li2.append(inEl('span', 'sr-key-miss', '×'), document.createTextNode('Missed'));
      lg.append(li1, li2); c.append(lg);
      const shots = dsh.filter((r) => Number(r.fga) === 1 && inScope.has(r.gid) && (side === 'off' ? r.team_id === tid : r.opp_id === tid));
      inShotChart(c, shots, side, label);
      c.append(inTable('iz', [
        { f: 'zone', label: 'Zone', text: true }, { f: 'fga', label: 'FGA', dp: 0 }, { f: 'freq', label: 'Share %', dp: 1 },
        { f: 'fg', label: 'FG', text: true }, { f: 'fg_pct', label: 'FG%', dp: 1 }, { f: 'pps', label: 'Pts / shot', dp: 2 },
      ], dz.filter((r) => r.scope === scope && r.team_id === tid && r.side === side), { cls: 'sr-in-pt' }));
      g3.append(c);
    }
    parts.push(g3);

    // 4. Player tendencies
    const c4 = inEl('article', 'sr-card');
    c4.append(inEl('h3', 'sr-h3', 'Player tendencies · InStat'));
    c4.append(inEl('p', 'sr-note', 'How to guard him = the defensive action the numbers point to (hover a key for the numbers behind it). Main play types = his three most frequent plays, with the share of his plays. Drives, P&R and post columns count InStat’s left–right tags (left first). C&S 3s = catch-and-shoot threes / all threes. Assisted = share of his made field goals that were assisted.'));
    const pRows = dp.filter((r) => r.scope === scope && r.team_id === tid);
    const PT_SHORT = { 'P&R ball handler': 'P&R handler', 'P&R roll man': 'P&R roll' };
    const keysBy = new Map(dk.filter((r) => r.scope === scope && r.team_id === tid).map((r) => [r.player, r.keys]));
    const keyCell = (v) => {
      const box = document.createDocumentFragment();
      if (!v) { box.append(DASH); return box; }
      for (const s of String(v).split(' · ')) {
        const i = s.indexOf(': ');
        const act = i > 0 ? s.slice(0, i) : s;
        const chip = inEl('span', 'sr-guard', act === 'Force right' ? 'Force right →' : act === 'Force left' ? '← Force left' : act);
        if (i > 0) chip.title = s.slice(i + 2) + ' (check on video)';
        box.append(chip);
      }
      return box;
    };
    const topCell = (v) => {
      const box = document.createDocumentFragment();
      const items = String(v || '').split(' · ').map((s) => /^(.*) (\d+)%$/.exec(s)).filter(Boolean);
      if (!items.length) { box.append(DASH); return box; }
      for (const m of items) {
        const it = inEl('span', 'sr-pt-chip', (PT_SHORT[m[1]] || m[1]) + ' ');
        it.title = `${m[1]}: ${m[2]}% of his plays`;
        it.append(inEl('b', null, m[2] + '%'));
        box.append(it);
      }
      return box;
    };
    const ph = phMap();
    c4.append(inTable('ip', [
      { f: 'player', label: 'Player', render: (v) => phName(v, ph.get(phKey(tid, v))) }, { f: 'keys', label: 'How to guard him*', render: keyCell, cls: 'sr-in-keys' },
      { f: 'top', label: 'Main play types', render: topCell, cls: 'sr-pt-cell' },
      { f: 'min', label: 'Min', dp: 1 }, { f: 'plays', label: 'Plays', dp: 0 }, { f: 'plays40', label: 'Plays / 40', dp: 1 },
      { f: 'pts', label: 'Pts', dp: 0 }, { f: 'ppp', label: 'PPP', dp: 2 },
      { f: 'drive', label: 'Drives L–R', text: true }, { f: 'pr', label: 'P&R L–R', text: true }, { f: 'post', label: 'Post L–R', text: true },
      { f: 'cs3', label: 'C&S 3s', text: true }, { f: 'astd', label: 'Assisted %', dp: 1 },
    ], pRows.map((r) => ({ ...r, keys: keysBy.get(r.player) || '' })), { cls: 'sr-in-players' }));
    c4.append(inEl('p', 'sr-note sr-in-foot', '* To check on video. These keys come from InStat’s tags over a few games, and only when a tendency is strong enough (rules in the method notes). A dash means no clear tendency yet.'));
    parts.push(c4);
    el.replaceChildren(...parts);
  });


  // Tabs.
  const pages = () => [...document.querySelectorAll('.sr-page')];
  const tabs = () => [...document.querySelectorAll('.sr-tab')];
  function openPage(id, link) {
    if (!pages().some((p) => p.id === id)) return;
    for (const p of pages()) p.hidden = p.id !== id;
    for (const t of tabs()) t.setAttribute('aria-selected', String(t.dataset.target === id));
    SR.open = id;
    if (link) dash.setLink(id);
  }
  for (const t of tabs()) t.addEventListener('click', () => { openPage(t.dataset.target, true); });
  const start = (location.hash || '').replace('#', '');
  if (start) openPage(start, false);

  // Roster sorting.
  for (const table of document.querySelectorAll('.sr-roster')) {
    const tid = table.dataset.team;
    for (const th of table.querySelectorAll('thead th')) {
      const go = () => {
        const cur = SR.sort[tid] || { f: 'mp', dir: -1 };
        const f = th.dataset.field;
        const textCol = ['player', 'class', 'pos', 'ht', 'tags', 'note'].includes(f);
        SR.sort[tid] = cur.f === f ? { f, dir: -cur.dir } : { f, dir: textCol ? 1 : -1 };
        dash.draw('roster');
      };
      th.addEventListener('click', go);
      th.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    }
  }

  // Season switch for the overview.
  for (const sel of document.querySelectorAll('#season-select')) {
    sel.addEventListener('change', () => {
      SR.season = sel.value;
      dash.draw('league'); dash.draw('eff'); dash.draw('pace');
    });
  }

  // Printing and PDF export: see export.js (prints only the tab on screen, A4 portrait).
  SR.openPage = openPage;
})();
