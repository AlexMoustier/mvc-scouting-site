// Team headers: current record (every game, non-Division I included) and KenPom national rank, with the team's place among the 11 MVC teams by that rank.
dash.calc('kph', {
  inputs: ['kenpom'],
  title: 'Record and KenPom rank for each team header',
  description: 'Each MVC team\'s record to date and KenPom national rank (of all Division I teams), with its place among the 11 MVC teams.',
  fn: (kp) => {
    const all = kp || [];
    const rows = all.filter((k) => k.team_id).map((k) => ({ team_id: k.team_id, team: k.team, record: k.w + '-' + k.l, rk_em: Number(k.rk_em), n: all.length, through: k.through }));
    const sorted = [...rows].sort((a, b) => a.rk_em - b.rk_em);
    const ord = (n) => n + ((n % 100 >= 11 && n % 100 <= 13) ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' })[n % 10] || 'th');
    for (const r of rows) { r.mvc_rk = 1 + sorted.findIndex((x) => x.team_id === r.team_id); r.mvc_place = ord(r.mvc_rk); }
    return rows;
  },
});

// Team metrics: possessions, pace, efficiency, four factors, MVC ranks and MVC averages.
dash.calc('tm', {
  inputs: ['totals'],
  title: 'Team metrics (possessions, pace, four factors, MVC ranks)',
  description: 'Worked out from the Sports-Reference team and opponent totals, separately for each season.',
  fn: (totals) => {
    const r1 = (x) => Math.round(x * 10) / 10;
    const r2 = (x) => Math.round(x * 100) / 100;
    const pct = (a, b) => (b ? r1((100 * a) / b) : null);
    const num = (v) => Number(v);
    // Tactical possessions (Alex's formula): FGA - OREB + TOV + 0.44 x FTA, averaged over both teams.
    const tact = (fga, orb, tov, fta) => fga - orb + tov + 0.44 * fta;
    // College-calibrated estimate (Sports-Reference CBB / KenPom): 0.475 x FTA, averaged over both teams.
    const ncaa = (fga, orb, tov, fta) => fga - orb + tov + 0.475 * fta;
    const rows = (totals || []).map((t) => {
      const v = {};
      for (const k of Object.keys(t)) v[k] = typeof t[k] === 'string' && /^-?\d+(\.\d+)?$/.test(t[k]) ? num(t[k]) : t[k];
      const possT = tact(v.fga, v.orb, v.tov, v.fta);
      const possO = tact(v.opp_fga, v.opp_orb, v.opp_tov, v.opp_fta);
      const poss = (possT + possO) / 2;
      const possN = 0.5 * (ncaa(v.fga, v.orb, v.tov, v.fta) + ncaa(v.opp_fga, v.opp_orb, v.opp_tov, v.opp_fta));
      const gameMin = v.mp / 5; // team minutes / 5 = game minutes (overtime included)
      return {
        key: v.key, team_id: v.team_id, team: v.team, season: v.season, record: v.record, conf_record: v.conf_record,
        coach: v.coach, through: v.through, g: v.g,
        poss_g: r1(poss / v.g),
        pace40: r1((40 * poss) / gameMin),
        pace40_ncaa: r1((40 * possN) / gameMin),
        ppg: r1(v.pts / v.g), opp_ppg: r1(v.opp_pts / v.g), margin: r1((v.pts - v.opp_pts) / v.g),
        ppp_o: r2(v.pts / poss), ppp_d: r2(v.opp_pts / poss), ppp_net: r2((v.pts - v.opp_pts) / poss),
        efg_o: pct(v.fg + 0.5 * v.fg3, v.fga), tov_o: pct(v.tov, poss), orb_o: pct(v.orb, v.orb + v.opp_drb), ftr_o: pct(v.fta, v.fga),
        efg_d: pct(v.opp_fg + 0.5 * v.opp_fg3, v.opp_fga), tov_d: pct(v.opp_tov, poss), orb_d: pct(v.opp_orb, v.opp_orb + v.drb), ftr_d: pct(v.opp_fta, v.opp_fga),
        fg3a_rate_o: pct(v.fg3a, v.fga), fg3_pct_o: pct(v.fg3, v.fg3a), fg2_pct_o: pct(v.fg - v.fg3, v.fga - v.fg3a), ft_pct_o: pct(v.ft, v.fta),
        ast_rate_o: pct(v.ast, v.fg),
        fg3a_rate_d: pct(v.opp_fg3a, v.opp_fga), fg3_pct_d: pct(v.opp_fg3, v.opp_fg3a), fg2_pct_d: pct(v.opp_fg - v.opp_fg3, v.opp_fga - v.opp_fg3a),
        stl_pct: pct(v.stl, poss), blk_pct: pct(v.blk, v.opp_fga - v.opp_fg3a), pf_g: r1(v.pf / v.g),
      };
    });
    // Rank 1 = best in the MVC that season (pace: 1 = fastest; 3PA rate: 1 = most threes).
    const better = {
      pace40: 'high', poss_g: 'high', ppp_o: 'high', ppp_d: 'low', ppp_net: 'high', ppg: 'high', opp_ppg: 'low',
      efg_o: 'high', tov_o: 'low', orb_o: 'high', ftr_o: 'high', efg_d: 'low', tov_d: 'high', orb_d: 'low', ftr_d: 'low',
      fg3a_rate_o: 'high', fg3_pct_o: 'high', fg2_pct_o: 'high', ft_pct_o: 'high', fg3_pct_d: 'low', fg2_pct_d: 'low', fg3a_rate_d: 'low',
      stl_pct: 'high', blk_pct: 'high', ast_rate_o: 'high',
    };
    const seasons = [...new Set(rows.map((r) => r.season))];
    const avgRows = [];
    for (const s of seasons) {
      const group = rows.filter((r) => r.season === s);
      for (const [m, dir] of Object.entries(better)) {
        const sorted = [...group].sort((a, b) => (dir === 'high' ? b[m] - a[m] : a[m] - b[m]));
        for (const r of group) r['rk_' + m] = 1 + sorted.findIndex((x) => x[m] === r[m]);
      }
      const avg = { key: 'mvc-' + s.replace('-', ''), team_id: 'mvc', team: 'MVC average', season: s };
      const avgOf = [...Object.keys(better), 'pace40_ncaa', 'pf_g', 'margin'];
      for (const m of avgOf) avg[m] = group.reduce((a, r) => a + r[m], 0) / group.length;
      for (const m of avgOf) avg[m] = m.startsWith('ppp') ? r2(avg[m]) : r1(avg[m]);
      avgRows.push(avg);
    }
    return rows.concat(avgRows);
  },
});

// Player metrics: shooting efficiency, usage and auto role tags (2026-27).
dash.calc('pm', {
  inputs: ['players', 'totals'],
  title: 'Player metrics (eFG%, TS%, usage, role tags)',
  description: 'Worked out from 2026-27 per-game stats; percentages from each player’s exact season totals when the file has them (t_ columns); usage uses each team’s 2026-27 totals.',
  fn: (players, totals) => {
    const r1 = (x) => Math.round(x * 10) / 10;
    const n = (v) => (v === null || v === undefined || v === '' ? 0 : Number(v));
    const team = {};
    for (const t of totals || []) if (t.season === '2026-27') team[t.team_id] = t;
    const out = (players || []).map((p) => {
      const T = team[p.team_id] || {};
      const g = n(p.g), mp = n(p.mp), fga = n(p.fga), fta = n(p.fta), tov = n(p.tov), pts = n(p.pts);
      const fg3a = n(p.fg3a), fg3 = n(p.fg3), ft = n(p.ft), fg = n(p.fg);
      const teamPlays = n(T.fga) + 0.44 * n(T.fta) + n(T.tov);
      // Exact season totals (t_<col>) when the file has them: percentages from these, not from rounded per-game averages.
      const tot = {};
      for (const c of ['mp', 'fg', 'fga', 'fg3', 'fg3a', 'ft', 'fta', 'orb', 'trb', 'ast', 'stl', 'blk', 'tov', 'pts']) {
        const v = p['t_' + c];
        tot['t_' + c] = v === null || v === undefined || v === '' ? null : Number(v);
      }
      const hasT = tot.t_fga !== null && tot.t_fta !== null && tot.t_pts !== null;
      const S = hasT ? { fg: tot.t_fg, fga: tot.t_fga, fg3: tot.t_fg3, fg3a: tot.t_fg3a, ft: tot.t_ft, fta: tot.t_fta, pts: tot.t_pts }
        : { fg, fga, fg3, fg3a, ft, fta, pts };
      // Usage: share of team plays (FGA + 0.44 FTA + TOV) a player uses while on the floor.
      const usg = mp > 0 && teamPlays > 0 ? r1((100 * (fga + 0.44 * fta + tov) * g * (n(T.mp) / 5)) / (mp * g * teamPlays)) : null;
      const row = {
        key: p.key, team_id: p.team_id, player: p.player, class: p.class, pos: p.pos, ht: p.ht, hometown: p.hometown, note: p.note,
        g, gs: n(p.gs), mp, pts, fga, fg3a, fta, trb: n(p.trb), orb: n(p.orb), ast: n(p.ast), stl: n(p.stl), blk: n(p.blk), tov,
        fgm_a: fg.toFixed(1) + '-' + fga.toFixed(1), fg3m_a: fg3.toFixed(1) + '-' + fg3a.toFixed(1), ftm_a: ft.toFixed(1) + '-' + fta.toFixed(1),
        fg_pct: S.fga ? r1((100 * S.fg) / S.fga) : null,
        fg3_pct: S.fg3a ? r1((100 * S.fg3) / S.fg3a) : null,
        ft_pct: S.fta ? r1((100 * S.ft) / S.fta) : null,
        efg: S.fga ? r1((100 * (S.fg + 0.5 * S.fg3)) / S.fga) : null,
        ts: S.fga + S.fta ? r1((100 * S.pts) / (2 * (S.fga + 0.44 * S.fta))) : null,
        usg,
        fg3a_rate: S.fga ? r1((100 * S.fg3a) / S.fga) : null,
        ftr: S.fga ? r1((100 * S.fta) / S.fga) : null,
        ...tot,
        small_sample: g <= 2 ? 'yes' : '',
      };
      return row;
    });
    // Role tags from the numbers (rules shown here so readers can check them).
    for (const tid of [...new Set(out.map((r) => r.team_id))]) {
      const grp = out.filter((r) => r.team_id === tid && r.g >= 3);
      const topPts = Math.max(...grp.map((r) => r.pts), 0);
      const topAst = Math.max(...grp.map((r) => r.ast), 0);
      for (const r of out.filter((x) => x.team_id === tid)) {
        const t = [];
        if (r.g >= 3 && (r.pts === topPts || (r.usg || 0) >= 27)) t.push('Primary scorer');
        if (r.g >= 3 && r.ast === topAst && r.ast >= 2.5) t.push('Lead playmaker');
        if (r.fg3a >= 5) t.push('Volume 3s');
        else if (r.fg3a >= 2 && (r.fg3_pct || 0) >= 38) t.push('Shooter');
        if (r.fta >= 4 && (r.ftr || 0) >= 45) t.push('Gets to the line');
        if (r.orb >= 2) t.push('Offensive glass');
        if (r.blk >= 1.2) t.push('Rim protector');
        if (r.stl >= 1.7) t.push('Ball pressure');
        if (r.mp >= 15 && r.fg3a <= 0.3) t.push('Non-shooter: sag off');
        if (r.tov >= 2.5 || (r.mp >= 15 && r.usg && r.tov / Math.max(r.fga + 0.44 * r.fta + r.tov, 0.1) >= 0.25)) t.push('Turnover risk');
        r.tags = t.join(' · ');
      }
    }
    return out;
  },
});

// KenPom (daily file from the Make scenario): each opponent's current national rank, blank for non-Division I teams.
// Sports-Reference names become KenPom names by turning "State" into "St."; the rest are listed here.
const KP_ALIAS = { 'college of charleston': 'charleston', 'nc st.': 'n.c. st.', 'ut martin': 'tennessee martin' };
const kpNorm = (s) => {
  const t = String(s || '').toLowerCase().replace(/&/g, 'and').replace(/\bstate\b/g, 'st.').replace(/[^a-z0-9. ]/g, '').replace(/\s+/g, ' ').trim();
  return KP_ALIAS[t] || t;
};
dash.calc('gk', {
  inputs: ['games', 'kenpom'],
  title: 'Results with opponent KenPom rank',
  description: 'Each completed game with the opponent\'s current KenPom national rank (of 365). Blank when the opponent is not a Division I team.',
  fn: (games, kp) => {
    const m = new Map((kp || []).map((k) => [kpNorm(k.team), Number(k.rk_em)]));
    return (games || []).map((g) => ({ ...g, kp_rk: m.get(kpNorm(g.opponent)) || null }));
  },
});

// Opponent quality of each team's results so far (share of points against non-D1 teams).
dash.calc('mix', {
  inputs: ['games'],
  title: 'Schedule mix so far',
  description: 'Games, wins and non-Division I games for each team in 2026-27.',
  fn: (games) => {
    const by = {};
    for (const g of games || []) {
      const b = (by[g.team_id] ||= { team_id: g.team_id, games: 0, wins: 0, non_d1: 0, d1_games: 0, d1_wins: 0, d1_margin_sum: 0 });
      const nd = g.non_d1 === true || g.non_d1 === 'true';
      b.games += 1; if (g.result === 'W') b.wins += 1;
      if (nd) b.non_d1 += 1; else { b.d1_games += 1; if (g.result === 'W') b.d1_wins += 1; b.d1_margin_sum += Number(g.pts) - Number(g.opp_pts); }
    }
    return Object.values(by).map((b) => ({ team_id: b.team_id, games: b.games, wins: b.wins, non_d1: b.non_d1,
      d1_record: b.d1_wins + '-' + (b.d1_games - b.d1_wins), d1_margin: b.d1_games ? Math.round((b.d1_margin_sum / b.d1_games) * 10) / 10 : null }));
  },
});

// Size by position group: listed heights (school rosters via Sports-Reference), simple and minutes-weighted.
dash.calc('size', {
  inputs: ['players'],
  title: 'Size by position group',
  description: 'Average listed height by position group for players who have played in 2026-27, simple and weighted by minutes played.',
  fn: (players) => {
    const inches = (ht) => { const m = /^(\d+)-(\d+)$/.exec(String(ht || '')); return m ? 12 * Number(m[1]) + Number(m[2]) : null; };
    const fmtHt = (x) => { if (x === null) return null; const t = Math.round(x * 10) / 10; const ft = Math.floor(t / 12); return ft + "'" + (Math.round((t - 12 * ft) * 10) / 10).toFixed(1) + '"'; };
    const group = (pos) => ({ G: 'Guards', 'G-F': 'Wings', 'F-G': 'Wings', F: 'Forwards', 'F-C': 'Bigs', 'C-F': 'Bigs', C: 'Bigs' })[pos] || 'Other';
    const order = ['Guards', 'Wings', 'Forwards', 'Bigs', 'All'];
    const by = {};
    for (const p of players || []) {
      const h = inches(p.ht), min = Number(p.mp) * Number(p.g);
      if (h === null || !(Number(p.g) > 0)) continue;
      for (const gname of [group(p.pos), 'All']) {
        const k = p.team_id + '|' + gname;
        const b = (by[k] ||= { team_id: p.team_id, group: gname, n: 0, sum: 0, wsum: 0, min: 0, tall: null, tallest: '' });
        b.n += 1; b.sum += h; b.wsum += h * min; b.min += min;
        if (b.tall === null || h > b.tall) { b.tall = h; b.tallest = p.player + ' (' + p.ht + ')'; }
      }
    }
    const teamMin = {};
    for (const b of Object.values(by)) if (b.group === 'All') teamMin[b.team_id] = b.min;
    const rows = Object.values(by).map((b) => {
      const avg = b.sum / b.n, mw = b.min ? b.wsum / b.min : null;
      return { key: b.team_id + '|' + b.group, team_id: b.team_id, group: b.group, order: order.indexOf(b.group), players: b.n,
        avg_in: Math.round(avg * 10) / 10, avg_ht: fmtHt(avg), mw_in: mw === null ? null : Math.round(mw * 10) / 10, mw_ht: fmtHt(mw),
        min_share: teamMin[b.team_id] ? Math.round((1000 * b.min) / teamMin[b.team_id]) / 10 : null, tallest: b.tallest };
    });
    // Difference with Bradley's same group (inches, minutes-weighted) and MVC rank of the whole rotation.
    const bra = {};
    for (const r of rows) if (r.team_id === 'bra') bra[r.group] = r.mw_in;
    for (const r of rows) r.vs_bra = bra[r.group] !== undefined && r.mw_in !== null ? Math.round((r.mw_in - bra[r.group]) * 10) / 10 : null;
    // Difference with the average of the other MVC teams' same group (inches, minutes-weighted).
    for (const r of rows) {
      const others = rows.filter((o) => o.group === r.group && o.team_id !== r.team_id && o.mw_in !== null);
      r.vs_mvc = others.length && r.mw_in !== null ? Math.round((r.mw_in - others.reduce((a, o) => a + o.mw_in, 0) / others.length) * 10) / 10 : null;
    }
    const all = rows.filter((r) => r.group === 'All').sort((a, b) => b.mw_in - a.mw_in);
    for (const r of all) r.rk_mw = 1 + all.findIndex((x) => x.mw_in === r.mw_in);
    return rows.sort((a, b) => a.team_id.localeCompare(b.team_id) || a.order - b.order);
  },
});

// Main weapons: each team's three leading scorers (players in at least half of the team's games). Each card shows minutes and
// points, then up to three stats in which the player ranks highest among MVC players with 3+ games and 10+ minutes a game:
// only stats where he is in the top 40% of those players, at most one per family (threes, free throws, rebounds, passing,
// steals, blocks, efficiency, usage).
const WPN_STATS = [
  { f: 'fg3', fam: 'three', label: 'threes made a game', ok: (p) => p.fg3a >= 1.5, sub: (p) => `${p.fg3_pct === null ? '–' : p.fg3_pct.toFixed(1)}% on ${p.fg3a.toFixed(1)} attempts a game` },
  { f: 'fg3_pct', fam: 'three', label: '% from three', ok: (p) => p.fg3a >= 2.5, sub: (p) => `${p.fg3.toFixed(1)} of ${p.fg3a.toFixed(1)} a game` },
  { f: 'fta', fam: 'line', label: 'free throws attempted a game', ok: (p) => p.fta >= 2, sub: (p) => (p.ft_pct === null ? '' : `makes ${p.ft_pct.toFixed(1)}%`) },
  { f: 'ft_pct', fam: 'line', label: '% at the line', ok: (p) => p.fta >= 2.5, sub: (p) => `on ${p.fta.toFixed(1)} attempts a game` },
  { f: 'trb', fam: 'glass', label: 'rebounds a game', ok: () => true, sub: (p) => `${p.orb.toFixed(1)} offensive` },
  { f: 'orb', fam: 'glass', label: 'offensive rebounds a game', ok: () => true, sub: (p) => `${p.trb.toFixed(1)} rebounds in all` },
  { f: 'ast', fam: 'pass', label: 'assists a game', ok: () => true, sub: (p) => `${p.tov.toFixed(1)} turnovers` },
  { f: 'stl', fam: 'stl', label: 'steals a game', ok: () => true, sub: () => '' },
  { f: 'blk', fam: 'blk', label: 'blocks a game', ok: () => true, sub: () => '' },
  { f: 'ts', fam: 'eff', label: 'true shooting %', ok: (p) => p.fga >= 5, sub: (p) => `points per shot, free throws included · eFG ${p.efg === null ? '–' : p.efg.toFixed(1)}%` },
  { f: 'usg', fam: 'usg', label: '% of team plays (usage)', ok: (p) => p.mp >= 15, sub: () => 'share of team plays while he is on the floor' },
];
dash.calc('wpn', {
  inputs: ['pm', 'instat_players', 'photos'],
  title: 'Main weapons (three leading scorers per team)',
  description: 'Each team\'s three leading scorers per game (players in at least half of the team\'s games), with minutes, points and up to three stats in which each ranks highest among MVC players (3+ games, 10+ minutes a game): top 40% only, one per family. Jersey number from the roster photos, otherwise the one InStat lists most often.',
  fn: (pm, inPlayers, photos) => {
    const norm = (s) => String(s || '').normalize('NFD').replace(/[^A-Za-z ]/g, '').toLowerCase().replace(/ +/g, ' ').trim();
    const ph = new Map((Array.isArray(photos) ? photos : []).map((r) => [r.key, r]));
    // Jersey number InStat lists most often for the player, when no roster photo gives it.
    const seen = new Map();
    for (const r of inPlayers || []) {
      const n = String(r.num === null || r.num === undefined ? '' : r.num);
      if (!/^[0-9]{1,2}$/.test(n)) continue;
      const k = r.team_id + '|' + norm(r.name || r.player);
      if (!seen.has(k)) seen.set(k, new Map());
      seen.get(k).set(n, (seen.get(k).get(n) || 0) + 1);
    }
    const numOf = (k) => { const m = seen.get(k); return m ? [...m.entries()].sort((a, b) => b[1] - a[1])[0][0] : null; };
    const rows = (pm || []).map((p) => ({ ...p, fg3: Number(String(p.fg3m_a || '0-0').split('-')[0]) || 0 }));
    const pool = rows.filter((p) => p.g >= 3 && p.mp >= 10);
    const has = (p, f) => p[f] !== null && p[f] !== undefined && p[f] !== '' && isFinite(p[f]);
    const rankOf = (st, p) => {
      if (!st.ok(p) || !has(p, st.f)) return null;
      const el = pool.filter((q) => st.ok(q) && has(q, st.f));
      return { rk: 1 + el.filter((q) => q[st.f] > p[st.f]).length, n: el.length };
    };
    const out = [];
    for (const tid of [...new Set(rows.map((p) => p.team_id))]) {
      const T = rows.filter((p) => p.team_id === tid);
      const gMax = Math.max(...T.map((p) => p.g));
      const top = T.filter((p) => p.g >= Math.max(2, Math.ceil(gMax / 2))).sort((a, b) => b.pts - a.pts || b.mp - a.mp).slice(0, 3);
      top.forEach((p, i) => {
        const k = tid + '|' + norm(p.player);
        const photo = ph.get(k);
        const sp = String(p.player).indexOf(' ');
        const row = {
          key: tid + '|' + (i + 1), team_id: tid, rank: i + 1, player: p.player,
          first: sp > 0 ? p.player.slice(0, sp) : '', last: sp > 0 ? p.player.slice(sp + 1) : p.player,
          num: photo ? String(photo.num) : numOf(k), photo: photo ? photo.card || photo.src : '',
          pos: p.pos, ht: p.ht, class: p.class, note: p.note || '',
          g: p.g, gs: p.gs, mp: p.mp, pts: p.pts, pts_rk: 1 + pool.filter((q) => q.pts > p.pts).length, pool: pool.length,
        };
        const cands = WPN_STATS.map((st, j) => ({ st, j, r: rankOf(st, p) })).filter((c) => c.r && (c.r.rk - 1) / c.r.n <= 0.4)
          .sort((a, b) => (a.r.rk - 1) / a.r.n - (b.r.rk - 1) / b.r.n || a.j - b.j);
        const fams = new Set();
        let s = 0;
        for (const c of cands) {
          if (s === 3) break;
          if (fams.has(c.st.fam)) continue;
          fams.add(c.st.fam); s += 1;
          row['s' + s + '_v'] = p[c.st.f]; row['s' + s + '_label'] = c.st.label; row['s' + s + '_sub'] = c.st.sub(p);
          row['s' + s + '_rk'] = c.r.rk; row['s' + s + '_n'] = c.r.n;
        }
        out.push(row);
      });
    }
    return out;
  },
});

// League leaders (League overview): for each stat, the five best MVC players and Bradley's best-placed player, with his rank.
// Same pool as the MVC ranks on the Main weapons cards: 3+ games and 10+ minutes a game. Percentages also need volume.
// Ties share a rank (rank = 1 + players strictly ahead).
const LDR_STATS = [
  { id: 'pts', label: 'Points', unit: 'per game', tot: 'pts', word: 'points' },
  { id: 'trb', label: 'Rebounds', unit: 'per game', tot: 'trb', word: 'rebounds' },
  { id: 'ast', label: 'Assists', unit: 'per game', tot: 'ast', word: 'assists' },
  { id: 'stl', label: 'Steals', unit: 'per game', tot: 'stl', word: 'steals' },
  { id: 'blk', label: 'Blocks', unit: 'per game', tot: 'blk', word: 'blocks' },
  { id: 'orb', label: 'Offensive rebounds', unit: 'per game', tot: 'orb', word: 'offensive rebounds' },
  { id: 'fg3', label: 'Threes made', unit: 'per game', tot: 'fg3', word: 'threes made' },
  { id: 'fg3_pct', label: '3-point %', unit: '2.5+ attempts a game', pct: true, ok: (p) => p.fg3a >= 2.5, made: 'fg3', att: 'fg3a', word: 'threes' },
  { id: 'fg_pct', label: 'Field goal %', unit: '5+ shots a game', pct: true, ok: (p) => p.fga >= 5, made: 'fg', att: 'fga', word: 'shots' },
  { id: 'ft_pct', label: 'Free throw %', unit: '2.5+ attempts a game', pct: true, ok: (p) => p.fta >= 2.5, made: 'ft', att: 'fta', word: 'free throws' },
  { id: 'ts', label: 'True shooting %', unit: '5+ shots a game', pct: true, ok: (p) => p.fga >= 5, ts: true },
  { id: 'fta', label: 'Free throws attempted', unit: 'per game', tot: 'fta', word: 'free throws attempted' },
];
// Season totals for the small line under each value (exact t_ columns of players.json; blank when the file has none).
function ldrTot(st, p) {
  const t = (c) => (p['t_' + c] === null || p['t_' + c] === undefined || !isFinite(p['t_' + c]) ? null : Number(p['t_' + c]));
  if (st.tot) {
    const v = t(st.tot);
    return v === null ? { total: null, att: null, tot: '' } : { total: v, att: null, tot: v + ' in ' + p.g + ' G', tot_tip: v + ' ' + st.word + ' in ' + p.g + ' games (season totals)' };
  }
  if (st.made) {
    const m = t(st.made), a = t(st.att);
    return m === null || a === null ? { total: null, att: null, tot: '' } : { total: m, att: a, tot: m + '-' + a, tot_tip: m + ' of ' + a + ' ' + st.word + ' (season totals)' };
  }
  if (st.ts) {
    const a = t('fga'), f = t('fta'), pts = t('pts');
    return a === null || f === null ? { total: null, att: null, tot: '' } : { total: pts, att: a, tot: a + ' FGA · ' + f + ' FTA', tot_tip: pts + ' points on ' + a + ' shots and ' + f + ' free throws (season totals)' };
  }
  return { total: null, att: null, tot: '' };
}
dash.calc('ldr', {
  inputs: ['pm'],
  title: 'League leaders (MVC players)',
  description: 'For each stat: the five best MVC players with 3+ games and 10+ minutes a game (percentages also need 2.5+ threes, 5+ shots or 2.5+ free throws a game), and Bradley\'s best-placed player with his rank. Ties share a rank. tot = the season totals shown in small type: total and games for a per-game stat, made-attempted for a percentage, attempts for true shooting.',
  fn: (pm) => {
    const rows = (pm || []).map((p) => ({ ...p, fg3: Number(String(p.fg3m_a || '0-0').split('-')[0]) || 0 }));
    const pool = rows.filter((p) => p.g >= 3 && p.mp >= 10);
    const has = (p, f) => p[f] !== null && p[f] !== undefined && p[f] !== '' && isFinite(p[f]);
    const out = [];
    LDR_STATS.forEach((st, order) => {
      const el = pool.filter((p) => (!st.ok || st.ok(p)) && has(p, st.id)).sort((a, b) => b[st.id] - a[st.id] || b.mp - a.mp);
      const mk = (p, slot) => ({
        key: st.id + '|' + slot, stat: st.id, order, label: st.label, unit: st.unit, pct: st.pct ? 'yes' : '', n: el.length,
        slot, rank: 1 + el.filter((q) => q[st.id] > p[st.id]).length, player: p.player, team_id: p.team_id,
        pos: p.pos, ht: p.ht, class: p.class, g: p.g, mp: p.mp, value: p[st.id], ...ldrTot(st, p),
      });
      el.slice(0, 5).forEach((p, i) => out.push(mk(p, i + 1)));
      const b = el.findIndex((p) => p.team_id === 'bra');
      if (b >= 0) out.push({ ...mk(el[b], 'bra'), in_top5: b < 5 ? 'yes' : '' });
    });
    return out;
  },
});

// ---------- InStat tracking (from Alex's XML exports) ----------
// Only MVC teams are scouted; the other side of each game feeds that team's defense.
// Every summary exists for two scopes: 'all' InStat games, and 'd1' = official games against Division I teams.
const IN_TEAMS = ['bel', 'drk', 'eva', 'ilst', 'inst', 'mur', 'uni', 'siu', 'uic', 'val', 'bra'];
const IN_PLAY = {
  'P&R Ball Handler': 'P&R ball handler', 'P&R Roll Man': 'P&R roll man', 'Pick and Pop': 'Pick & pop',
  'Catch and shoot': 'Catch & shoot', 'Catch and drive': 'Catch & drive', 'Hand Off': 'Handoff', 'ISO': 'Isolation',
  'Post-up': 'Post-up', 'Off Screen': 'Off screen', 'Cut': 'Cut', 'Transition': 'Transition', 'Putback': 'Putback',
  'Untagged': 'Untagged', 'Bonus FTs (non-shooting)': 'Bonus FTs (non-shooting)',
};
const IN_ZONES = ['Rim', 'Paint (non-rim)', 'Mid-range', 'Corner 3', 'Above-break 3'];
const inR1 = (x) => (x === null || x === undefined || !isFinite(x) ? null : Math.round(x * 10) / 10);
const inR2 = (x) => (x === null || x === undefined || !isFinite(x) ? null : Math.round(x * 100) / 100);
const inPct = (a, b) => (b ? inR1((100 * a) / b) : null);
const inNum = (v) => (v === null || v === undefined || v === '' ? 0 : Number(v));
// Level of a game for one team: from its official results when the date is there, otherwise the note sent with the file.
function inLevel(g, tid, sched) {
  const official = (sched || []).find((s) => s.team_id === tid && s.date === g.date);
  if (official) return official.non_d1 === true || official.non_d1 === 'true' ? 'Non-D-I' : 'D-I';
  return g.level_hint || 'Not in schedule';
}
// team|gid -> scopes the game belongs to
function inScopes(games, sched) {
  const m = new Map();
  for (const g of games || []) {
    for (const tid of [g.id_a, g.id_b]) m.set(tid + '|' + g.gid, inLevel(g, tid, sched) === 'D-I' ? ['all', 'd1'] : ['all']);
  }
  return m;
}
// For each scouted team: its offense (side 'off') and what its opponents did against it (side 'def'), once per scope.
function inSides(rows, scopes) {
  const out = [];
  for (const r of rows || []) {
    for (const [tid, side] of [[r.team_id, 'off'], [r.opp_id, 'def']]) {
      if (!IN_TEAMS.includes(tid)) continue;
      for (const scope of scopes.get(tid + '|' + r.gid) || ['all']) out.push({ team_id: tid, side, scope, r });
    }
  }
  return out;
}

dash.calc('ig', {
  inputs: ['instat_games', 'instat_poss', 'games'],
  title: 'InStat games: real possessions, pace and possession length',
  description: 'One row per scouted team per InStat game. Possessions are rebuilt from the event sequence of the Actions export; the level comes from the team\'s official results.',
  fn: (games, poss, sched) => {
    const out = [];
    for (const g of games || []) {
      for (const [me, op] of [['a', 'b'], ['b', 'a']]) {
        const tid = g['id_' + me];
        if (!IN_TEAMS.includes(tid)) continue;
        const pp = (poss || []).filter((p) => p.gid === g.gid);
        const mine = pp.filter((p) => p.team_id === tid), theirs = pp.filter((p) => p.team_id !== tid);
        const timed = (L) => L.filter((p) => inNum(p.timing_ok) === 1);
        const avg = (L, f) => (L.length ? L.reduce((a, p) => a + inNum(p[f]), 0) / L.length : null);
        const early = (L) => inPct(L.filter((p) => p.first_shot !== null && p.first_shot !== '' && Number(p.first_shot) <= 10).length, L.length);
        const pts = inNum(g['pts_' + me]), opp = inNum(g['pts_' + op]);
        const level = inLevel(g, tid, sched);
        out.push({
          key: tid + '|' + g.gid, team_id: tid, gid: g.gid, date: g.date, opp: g['team_' + op],
          score: pts + '-' + opp, result: pts > opp ? 'W' : 'L', level, in_d1: level === 'D-I' ? 1 : 0,
          poss: inNum(g['poss_' + me]), opp_poss: inNum(g['poss_' + op]), fposs: inR1(inNum(g['fpos_' + me])),
          clips: g['clips_' + me] === null || g['clips_' + me] === undefined ? null : inNum(g['clips_' + me]), pace40: inR1(inNum(g.pace40)),
          ppp_o: inR2(pts / inNum(g['poss_' + me])), ppp_d: inR2(opp / inNum(g['poss_' + op])),
          sec_o: inR1(avg(timed(mine), 'dur')), sec_d: inR1(avg(timed(theirs), 'dur')),
          early_o: early(mine), tov_o: inPct(inNum(g['tov_' + me]), inNum(g['poss_' + me])),
        });
      }
    }
    return out.sort((a, b) => a.team_id.localeCompare(b.team_id) || String(a.date).localeCompare(String(b.date)));
  },
});

dash.calc('it', {
  inputs: ['instat_games', 'instat_poss', 'instat_plays', 'games'],
  title: 'InStat team summary',
  description: 'Totals over the InStat games loaded for the team, for all games and for Division I games only: real possessions, pace, possession length and shot profile.',
  fn: (games, poss, plays, sched) => {
    const out = [];
    for (const tid of IN_TEAMS) {
      for (const scope of ['all', 'd1']) {
        const G = (games || []).filter((g) => (g.id_a === tid || g.id_b === tid) && (scope === 'all' || inLevel(g, tid, sched) === 'D-I'));
        if (!G.length) continue;
        const gids = new Set(G.map((g) => g.gid));
        const side = (g) => (g.id_a === tid ? ['a', 'b'] : ['b', 'a']);
        let po = 0, pd = 0, pts = 0, opp = 0, mins = 0, tov = 0;
        for (const g of G) { const [m, o] = side(g); po += inNum(g['poss_' + m]); pd += inNum(g['poss_' + o]); pts += inNum(g['pts_' + m]); opp += inNum(g['pts_' + o]); mins += inNum(g.minutes); tov += inNum(g['tov_' + m]); }
        const P = (poss || []).filter((p) => gids.has(p.gid));
        const mine = P.filter((p) => p.team_id === tid && inNum(p.timing_ok) === 1);
        const theirs = P.filter((p) => p.team_id !== tid && inNum(p.timing_ok) === 1);
        const avg = (L) => (L.length ? L.reduce((a, p) => a + inNum(p.dur), 0) / L.length : null);
        const allMine = P.filter((p) => p.team_id === tid);
        const S = (plays || []).filter((r) => gids.has(r.gid) && r.team_id === tid && r.kind === 'shot');
        const fga = S.filter((r) => inNum(r.fga) === 1);
        const tpa = fga.filter((r) => inNum(r.three) === 1);
        const makes = fga.filter((r) => inNum(r.fgm) === 1);
        out.push({
          key: scope + '|' + tid, scope, team_id: tid, games: G.length,
          poss_g: inR1(po / G.length), pace40: inR1((((po + pd) / 2) * 40) / mins),
          ppp_o: inR2(pts / po), ppp_d: inR2(opp / pd), tov_o: inPct(tov, po),
          sec_o: inR1(avg(mine)), sec_d: inR1(avg(theirs)),
          early_o: inPct(allMine.filter((p) => p.first_shot !== null && p.first_shot !== '' && Number(p.first_shot) <= 10).length, allMine.length),
          cs3: inPct(tpa.filter((r) => r.play === 'Catch and shoot').length, tpa.length),
          rim: inPct(fga.filter((r) => r.zone === 'Rim').length, fga.length),
          three_rate: inPct(tpa.length, fga.length),
          cont: inPct(fga.filter((r) => inNum(r.cont) === 1).length, fga.length),
          ast: inPct(makes.filter((r) => inNum(r.assisted) === 1).length, makes.length),
          trans: inPct(S.filter((r) => r.play === 'Transition').length, S.length),
        });
      }
    }
    return out;
  },
});

dash.calc('ipt', {
  inputs: ['instat_plays', 'instat_games', 'games'],
  title: 'InStat play types (offense and defense)',
  description: 'A play is a shot attempt, a shooting foul drawn or a bonus free-throw trip; its points include the free throws that followed. Turnovers carry no play type in the export, so they are not in these rows.',
  fn: (plays, games, sched) => {
    const scopes = inScopes(games, sched);
    const acc = new Map();
    const gamesBy = new Map();
    for (const { team_id, side, scope, r } of inSides(plays, scopes)) {
      const play = IN_PLAY[r.play] || r.play;
      const k = scope + '|' + team_id + '|' + side + '|' + play;
      if (!acc.has(k)) acc.set(k, { key: k, scope, team_id, side, play, plays: 0, pts: 0, fga: 0, fgm: 0, fg3m: 0, cont: 0 });
      const a = acc.get(k);
      a.plays += 1; a.pts += inNum(r.pts); a.fga += inNum(r.fga); a.fgm += inNum(r.fgm);
      a.fg3m += inNum(r.fgm) && inNum(r.three) ? 1 : 0; a.cont += inNum(r.fga) && inNum(r.cont) ? 1 : 0;
      const gk = scope + '|' + team_id + '|' + side; if (!gamesBy.has(gk)) gamesBy.set(gk, new Set()); gamesBy.get(gk).add(r.gid);
    }
    const tot = new Map();
    for (const a of acc.values()) { const t = a.scope + '|' + a.team_id + '|' + a.side; tot.set(t, (tot.get(t) || 0) + a.plays); }
    return [...acc.values()].map((a) => {
      const t = a.scope + '|' + a.team_id + '|' + a.side;
      return {
        key: a.key, scope: a.scope, team_id: a.team_id, side: a.side, play: a.play, plays: a.plays,
        plays_g: inR1(a.plays / gamesBy.get(t).size),
        freq: inPct(a.plays, tot.get(t)), pts: a.pts, ppp: inR2(a.pts / a.plays),
        fg: a.fga ? a.fgm + '/' + a.fga : '', efg: inPct(a.fgm + 0.5 * a.fg3m, a.fga), cont: inPct(a.cont, a.fga),
      };
    }).sort((x, y) => x.scope.localeCompare(y.scope) || x.team_id.localeCompare(y.team_id) || x.side.localeCompare(y.side) || y.plays - x.plays || x.play.localeCompare(y.play));
  },
});

dash.calc('iz', {
  inputs: ['instat_plays', 'instat_games', 'games'],
  title: 'InStat shot zones (offense and defense)',
  description: 'Field-goal attempts by zone, from the shot location InStat records. Points per shot counts field-goal points only.',
  fn: (plays, games, sched) => {
    const scopes = inScopes(games, sched);
    const acc = new Map();
    for (const { team_id, side, scope, r } of inSides(plays, scopes)) {
      if (inNum(r.fga) !== 1 || !r.zone) continue;
      const k = scope + '|' + team_id + '|' + side + '|' + r.zone;
      if (!acc.has(k)) acc.set(k, { key: k, scope, team_id, side, zone: r.zone, order: IN_ZONES.indexOf(r.zone), fga: 0, fgm: 0, pts: 0, cont: 0 });
      const a = acc.get(k);
      a.fga += 1; a.fgm += inNum(r.fgm); a.pts += inNum(r.fgm) ? (inNum(r.three) ? 3 : 2) : 0; a.cont += inNum(r.cont);
    }
    const tot = new Map();
    for (const a of acc.values()) { const t = a.scope + '|' + a.team_id + '|' + a.side; tot.set(t, (tot.get(t) || 0) + a.fga); }
    return [...acc.values()].map((a) => ({
      key: a.key, scope: a.scope, team_id: a.team_id, side: a.side, zone: a.zone, order: a.order, fga: a.fga,
      freq: inPct(a.fga, tot.get(a.scope + '|' + a.team_id + '|' + a.side)), fg: a.fgm + '/' + a.fga, fg_pct: inPct(a.fgm, a.fga),
      pps: inR2(a.pts / a.fga), cont: inPct(a.cont, a.fga),
    })).sort((x, y) => x.scope.localeCompare(y.scope) || x.team_id.localeCompare(y.team_id) || x.side.localeCompare(y.side) || x.order - y.order);
  },
});

dash.calc('ip', {
  inputs: ['instat_plays', 'instat_players', 'instat_games', 'games'],
  title: 'InStat player tendencies',
  description: 'Per player over the InStat games loaded (all games, and Division I games only): play-type mix, P&R and drive direction tags, catch-and-shoot share of threes, contested shots and assisted makes.',
  fn: (plays, players, games, sched) => {
    const scopes = inScopes(games, sched);
    const out = new Map();
    const get = (scope, tid, name) => {
      const k = scope + '|' + tid + '|' + name;
      if (!out.has(k)) out.set(k, { key: k, scope, team_id: tid, player: name, min: 0, games: new Set(), plays: 0, pts: 0, types: {}, prl: 0, prr: 0, drl: 0, drr: 0, pol: 0, por: 0, tpa: 0, cs3: 0, fga: 0, cont: 0, fgm: 0, astd: 0, ast: 0 });
      return out.get(k);
    };
    for (const p of players || []) {
      if (!IN_TEAMS.includes(p.team_id) || inNum(p.min) <= 0) continue;
      for (const scope of scopes.get(p.team_id + '|' + p.gid) || ['all']) {
        const a = get(scope, p.team_id, p.name || p.player); a.min += inNum(p.min); a.games.add(p.gid); a.ast += inNum(p.ast);
      }
    }
    for (const r of plays || []) {
      if (!IN_TEAMS.includes(r.team_id)) continue;
      for (const scope of scopes.get(r.team_id + '|' + r.gid) || ['all']) {
        const a = get(scope, r.team_id, r.name || r.player);
        const play = IN_PLAY[r.play] || r.play;
        a.plays += 1; a.pts += inNum(r.pts); a.types[play] = (a.types[play] || 0) + 1;
        if (r.play === 'P&R Ball Handler') { if (r.side === 'L') a.prl += 1; if (r.side === 'R') a.prr += 1; }
        if (r.play === 'Post-up') { if (r.side === 'L') a.pol += 1; if (r.side === 'R') a.por += 1; }
        if (r.drive === 'L') a.drl += 1; if (r.drive === 'R') a.drr += 1;
        if (inNum(r.fga) === 1) {
          a.fga += 1; a.cont += inNum(r.cont); a.fgm += inNum(r.fgm); a.astd += inNum(r.fgm) ? inNum(r.assisted) : 0;
          if (inNum(r.three) === 1) { a.tpa += 1; if (r.play === 'Catch and shoot') a.cs3 += 1; }
        }
      }
    }
    return [...out.values()].map((a) => {
      const top = Object.entries(a.types).filter(([k]) => k !== 'Bonus FTs (non-shooting)').sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0])).slice(0, 3);
      return {
        key: a.key, scope: a.scope, team_id: a.team_id, player: a.player, games: a.games.size, min: inR1(a.min), plays: a.plays, pts: a.pts,
        ppp: a.plays ? inR2(a.pts / a.plays) : null,
        plays40: a.min ? inR1((a.plays * 40) / a.min) : null,
        top: top.map(([k, n]) => k + ' ' + Math.round((100 * n) / a.plays) + '%').join(' · '),
        pr: a.prl + a.prr ? a.prl + '–' + a.prr : '', drive: a.drl + a.drr ? a.drl + '–' + a.drr : '', post: a.pol + a.por ? a.pol + '–' + a.por : '',
        cs3: a.tpa ? a.cs3 + '/' + a.tpa : '', cont: inPct(a.cont, a.fga), astd: inPct(a.astd, a.fgm), ast: a.ast,
      };
    }).sort((x, y) => x.scope.localeCompare(y.scope) || x.team_id.localeCompare(y.team_id) || y.min - x.min || y.plays - x.plays);
  },
});

// ---------- Scouting aids from InStat (rules in the method notes; every key is to check on video) ----------
// How to guard each player: short instructions from InStat tags, only above a minimum sample.
const IN_PULLUP = new Set(['P&R Ball Handler', 'ISO', 'Catch and drive']);
dash.calc('ikeys', {
  inputs: ['instat_plays', 'instat_players', 'instat_games', 'games'],
  title: 'InStat player keys (how to guard him)',
  description: 'Short defensive instructions for each player, worked out from InStat tags above a minimum sample: drive direction, pull-up and catch-and-shoot threes, threes per 40, transition, offensive rebounds, fouls, turnovers and free throws. To check on video.',
  fn: (plays, players, games, sched) => {
    const scopes = inScopes(games, sched);
    const acc = new Map();
    const get = (scope, tid, name) => {
      const k = scope + '|' + tid + '|' + name;
      if (!acc.has(k)) acc.set(k, { key: k, scope, team_id: tid, player: name, min: 0, pf: 0, tov: 0, oreb: 0, plays: 0, drl: 0, drr: 0, pu3a: 0, pu3m: 0, cs3a: 0, cs3m: 0, tpa: 0, fta: 0, ftm: 0, trans: 0 });
      return acc.get(k);
    };
    for (const p of players || []) {
      if (!IN_TEAMS.includes(p.team_id) || inNum(p.min) <= 0) continue;
      for (const scope of scopes.get(p.team_id + '|' + p.gid) || ['all']) {
        const a = get(scope, p.team_id, p.name || p.player);
        a.min += inNum(p.min); a.pf += inNum(p.pf); a.tov += inNum(p.tov); a.oreb += inNum(p.oreb);
      }
    }
    for (const r of plays || []) {
      if (!IN_TEAMS.includes(r.team_id)) continue;
      for (const scope of scopes.get(r.team_id + '|' + r.gid) || ['all']) {
        const a = get(scope, r.team_id, r.name || r.player);
        a.plays += 1;
        if (r.drive === 'L') a.drl += 1;
        if (r.drive === 'R') a.drr += 1;
        a.fta += inNum(r.fta); a.ftm += inNum(r.ftm);
        if (r.play === 'Transition') a.trans += 1;
        if (inNum(r.fga) === 1 && inNum(r.three) === 1) {
          a.tpa += 1;
          if (r.play === 'Catch and shoot') { a.cs3a += 1; a.cs3m += inNum(r.fgm); }
          if (IN_PULLUP.has(r.play)) { a.pu3a += 1; a.pu3m += inNum(r.fgm); }
        }
      }
    }
    const per40 = (n, min) => (min > 0 ? (40 * n) / min : 0);
    return [...acc.values()].map((a) => {
      const k = [];
      const drv = a.drl + a.drr;
      if (drv >= 8 && a.drl / drv >= 0.7) k.push(`Force right: ${a.drl} of ${drv} drives go left`);
      else if (drv >= 8 && a.drr / drv >= 0.7) k.push(`Force left: ${a.drr} of ${drv} drives go right`);
      if (a.pu3a >= 8 && a.pu3m / a.pu3a >= 0.35) k.push(`Go over screens: pull-up 3s ${a.pu3m}/${a.pu3a}`);
      else if (a.pu3a >= 8 && a.pu3m / a.pu3a <= 0.25) k.push(`Go under screens: pull-up 3s ${a.pu3m}/${a.pu3a}`);
      if (a.cs3a >= 8 && a.cs3m / a.cs3a >= 0.4) k.push(`Run him off the line: catch-and-shoot 3s ${a.cs3m}/${a.cs3a}`);
      else if (a.cs3a >= 10 && a.cs3m / a.cs3a <= 0.2) k.push(`Help off on the catch: catch-and-shoot 3s ${a.cs3m}/${a.cs3a}`);
      else if (a.min >= 60 && per40(a.tpa, a.min) < 0.6) k.push(`Sag off: ${a.tpa} three${a.tpa === 1 ? '' : 's'} in ${Math.round(a.min)} min`);
      if (a.plays >= 15 && a.trans / a.plays >= 0.3) k.push(`Sprint back: ${Math.round((100 * a.trans) / a.plays)}% of his plays in transition`);
      if (a.min >= 60 && per40(a.oreb, a.min) >= 4) k.push(`Box out: ${per40(a.oreb, a.min).toFixed(1)} offensive rebounds per 40`);
      if (a.min >= 60 && per40(a.pf, a.min) >= 5) k.push(`Attack him: ${per40(a.pf, a.min).toFixed(1)} fouls per 40`);
      if (a.min >= 60 && per40(a.tov, a.min) >= 4.5) k.push(`Pressure him: ${per40(a.tov, a.min).toFixed(1)} turnovers per 40`);
      if (a.fta >= 8 && a.ftm / a.fta < 0.6) k.push(`Foul him late: FT ${a.ftm}/${a.fta}`);
      else if (a.fta >= 10 && a.ftm / a.fta >= 0.85) k.push(`Don't foul: FT ${a.ftm}/${a.fta}`);
      return { key: a.key, scope: a.scope, team_id: a.team_id, player: a.player, keys: k.slice(0, 4).join(' · ') };
    });
  },
});

// When and how they score: points per possession by the time of the first shot (or turnover), by how the possession started,
// and second chances (points scored after an offensive rebound, per offensive rebound).
// Non-conference in brief (one row per MVC team). Non-conference = official games against non-MVC teams.
// Pace, possession length and scoring: Division I games coded by InStat. Rotation and absences: every official game coded by InStat.
const NC_MVC_NAMES = new Set(['Bradley', 'Belmont', 'Northern Iowa', 'Valparaiso', 'Murray State', 'Southern Illinois', 'Indiana State', 'Drake', 'Illinois-Chicago', 'UIC', 'Evansville', 'Illinois State']);
dash.calc('ncr', {
  inputs: ['games', 'instat_games', 'instat_poss', 'instat_plays', 'instat_players', 'kenpom'],
  title: 'Non-conference in brief',
  description: 'Non-conference record; pace (possessions per 40 minutes, MVC rank, national tempo rank), possession length, play type with the most points, best points per play (25+ plays) and share of points from threes in Division I games coded by InStat, with MVC averages; players used, players at 10+ minutes a game (minutes / games), the five players with the most minutes and the regulars (12+ minutes a game) who missed games (out lately or back), in every official game coded by InStat.',
  fn: (sched, games, poss, plays, players, kp) => {
    const ids = new Set(IN_TEAMS);
    const conf = new Set((games || []).filter((g) => ids.has(g.id_a) && ids.has(g.id_b)).map((g) => g.gid));
    const md = (d) => { const p = String(d).split('-'); return ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][Number(p[1]) - 1] + ' ' + Number(p[2]); };
    const rows = [];
    for (const tid of IN_TEAMS) {
      const res = (sched || []).filter((s) => s.team_id === tid && !NC_MVC_NAMES.has(s.opponent));
      const nd1 = (s) => s.non_d1 === true || s.non_d1 === 'true';
      const w = res.filter((s) => s.result === 'W').length, l = res.length - w;
      const r1 = res.filter((s) => !nd1(s)), w1 = r1.filter((s) => s.result === 'W').length, l1 = r1.length - w1;
      const off = (games || []).filter((g) => (g.id_a === tid || g.id_b === tid) && !conf.has(g.gid))
        .map((g) => ({ g, lvl: inLevel(g, tid, sched) })).filter((x) => x.lvl === 'D-I' || x.lvl === 'Non-D-I')
        .sort((a, b) => String(a.g.date).localeCompare(String(b.g.date)));
      const allG = new Set(off.map((x) => x.g.gid)), d1 = off.filter((x) => x.lvl === 'D-I').map((x) => x.g), d1G = new Set(d1.map((g) => g.gid));
      const pace = d1.length ? d1.reduce((a, g) => a + inNum(g.pace40), 0) / d1.length : null;
      const pp = (poss || []).filter((p) => p.team_id === tid && d1G.has(p.gid) && inNum(p.timing_ok) === 1 && inNum(p.dur) > 0);
      const sec = pp.length ? pp.reduce((a, p) => a + inNum(p.dur), 0) / pp.length : null;
      let pts = 0, p3 = 0;
      const by = new Map();
      for (const p of plays || []) {
        if (p.team_id !== tid || !d1G.has(p.gid)) continue;
        const v = inNum(p.pts); pts += v;
        if (inNum(p.three) === 1 && inNum(p.fga)) p3 += 3 * inNum(p.fgm);
        const k = p.play || 'Untagged', b = by.get(k) || { pts: 0, n: 0 };
        b.pts += v; b.n += 1; by.set(k, b);
      }
      const types = [...by].filter(([k]) => k !== 'Untagged' && k !== 'Bonus FTs (non-shooting)')
        .map(([k, b]) => ({ k, label: IN_PLAY[k] || k, pts: b.pts, n: b.n, ppp: b.pts / b.n }));
      const top = [...types].sort((a, b) => b.pts - a.pts)[0];
      const best = types.filter((t) => t.n >= 25).sort((a, b) => b.ppp - a.ppp)[0];
      const pm = new Map();
      for (const p of players || []) {
        if (p.team_id !== tid || !allG.has(p.gid) || !(inNum(p.min) > 0)) continue;
        const nm = p.name || p.player, o = pm.get(nm) || { min: 0, gids: new Set() };
        o.min += inNum(p.min); o.gids.add(p.gid); pm.set(nm, o);
      }
      const ng = off.length;
      const plist = [...pm].map(([nm, o]) => ({ nm, min: o.min, g: o.gids.size, mpg: o.min / o.gids.size, gids: o.gids }));
      const top5 = [...plist].sort((a, b) => b.min - a.min).slice(0, 5);
      // Regulars (12+ minutes a game) who missed games: out lately (no minutes in the last game or games) first, then those who are back.
      const abs = [];
      for (const p of plist.filter((x) => x.mpg >= 12)) {
        const missed = off.filter((x) => !p.gids.has(x.g.gid));
        if (!missed.length) continue;
        let tail = 0;
        for (let i = off.length - 1; i >= 0 && !p.gids.has(off[i].g.gid); i--) tail++;
        let txt;
        if (p.g === 1) txt = `has played 1 of ${ng} games`;
        else if (tail) txt = (tail === 1 ? 'missed the last game' : `out for the last ${tail} games`) + (tail < missed.length ? ` (${missed.length} missed in all)` : '');
        else if (missed.length <= 2) txt = 'missed ' + missed.map((x) => md(x.g.date)).join(' and ');
        else txt = `missed ${missed.length} games, back since ${md(off[off.indexOf(missed[missed.length - 1]) + 1].g.date)}`;
        abs.push({ nm: p.nm, txt, now: tail > 0 ? 1 : 0, mpg: p.mpg });
      }
      abs.sort((a, b) => b.now - a.now || b.mpg - a.mpg);
      const k = (kp || []).find((x) => x.team_id === tid);
      const row = {
        key: tid, team_id: tid, team: k ? k.team : tid, games: res.length, w, l, w_d1: w1, l_d1: l1, n_instat: ng, n_d1: d1.length,
        pace: inR1(pace), pace_raw: pace, sec: inR1(sec), tempo_rk: k ? Number(k.rk_tempo) : null,
        top_play: top ? top.label : null, top_pts: top ? top.pts : null, top_ppp: top ? inR2(top.ppp) : null,
        best_play: best ? best.label : null, best_ppp: best ? inR2(best.ppp) : null, best_n: best ? best.n : null,
        share3: inPct(p3, pts), used: plist.length, ten: plist.filter((p) => ng && p.min / ng >= 10).length,
        abs_n: abs.length, out_n: abs.filter((a) => a.now).length,
      };
      top5.forEach((p, i) => { row['m' + (i + 1) + '_name'] = p.nm; row['m' + (i + 1) + '_min'] = inR1(p.mpg); row['m' + (i + 1) + '_g'] = p.g; });
      abs.slice(0, 6).forEach((a, i) => { row['a' + (i + 1) + '_name'] = a.nm; row['a' + (i + 1) + '_txt'] = a.txt; row['a' + (i + 1) + '_now'] = a.now; });
      rows.push(row);
    }
    const byPace = rows.filter((r) => r.pace !== null).sort((a, b) => b.pace_raw - a.pace_raw);
    const avg = (f) => { const v = rows.map((r) => r[f]).filter((x) => x !== null && x !== undefined); return v.length ? inR1(v.reduce((a, b) => a + b, 0) / v.length) : null; };
    const share3Mvc = avg('share3'), secMvc = avg('sec');
    for (const r of rows) {
      r.pace_rk = r.pace === null ? null : 1 + byPace.indexOf(r);
      r.n_pace = byPace.length; r.share3_mvc = share3Mvc; r.sec_mvc = secMvc;
    }
    return rows;
  },
});

const IN_CLOCK = [['early', 'First 10 s'], ['mid', '10–20 s'], ['late', 'After 20 s']];
const IN_START = [['miss', 'Off a missed shot'], ['tov', 'Off a turnover'], ['make', 'After a made basket'], ['ft', 'After free throws']];
const IN_SECOND = [['oreb', 'After an offensive rebound']];
dash.calc('iclk', {
  inputs: ['instat_poss', 'instat_games', 'games', 'instat_plays'],
  title: 'InStat: scoring by shot clock, by how the possession started and after offensive rebounds',
  description: 'Points per possession by the time of the first shot or turnover (first 10 s, 10–20 s, after 20 s) and by how the previous possession ended; offensive rebounds per 100 possessions and points scored after them, per offensive rebound. For each scouted team (offense) and its opponents (defense), with all MVC teams combined for comparison.',
  fn: (poss, games, sched, plays) => {
    const scopes = inScopes(games, sched);
    const startOf = { 'Missed FG': 'miss', Turnover: 'tov', 'Made FG': 'make', 'Free throws': 'ft' };
    const acc = new Map();
    const add = (scope, tid, side, group, bucket, pts, n = 1) => {
      for (const t of [tid, 'mvc']) {
        const k = scope + '|' + t + '|' + side + '|' + group + '|' + bucket;
        if (!acc.has(k)) acc.set(k, { key: k, scope, team_id: t, side, group, bucket, poss: 0, pts: 0 });
        const a = acc.get(k); a.poss += n; a.pts += pts;
      }
    };
    // Plays carry the index of their possession in the game (0 = first possession, key ending -p1).
    const playsBy = new Map();
    for (const r of plays || []) { const k = r.gid + '|' + inNum(r.poss); if (!playsBy.has(k)) playsBy.set(k, []); playsBy.get(k).push(r); }
    // Points scored after the first offensive rebound of a possession: plays that come after its first miss.
    const secondPts = (p) => {
      const m = /-p(\d+)$/.exec(String(p.key || ''));
      const L = m ? (playsBy.get(p.gid + '|' + (Number(m[1]) - 1)) || []).slice().sort((a, b) => inNum(a.clock) - inNum(b.clock)) : [];
      let seen = false, pts = 0;
      for (const r of L) {
        if (seen) pts += inNum(r.pts);
        if ((inNum(r.fga) === 1 && inNum(r.fgm) === 0) || inNum(r.fta) > inNum(r.ftm)) seen = true;
      }
      return seen ? pts : inNum(p.pts);
    };
    const byGame = new Map();
    for (const p of poss || []) { if (!byGame.has(p.gid)) byGame.set(p.gid, []); byGame.get(p.gid).push(p); }
    for (const list of byGame.values()) {
      let prev = null;
      for (const p of list) {
        const pts = inNum(p.pts);
        const t = p.first_shot !== null && p.first_shot !== '' && p.first_shot !== undefined ? Number(p.first_shot) : inNum(p.dur);
        const clock = inNum(p.timing_ok) === 1 ? (t <= 10 ? 'early' : t <= 20 ? 'mid' : 'late') : null;
        const start = prev && prev.half === p.half && prev.team_id !== p.team_id ? startOf[prev.outcome] || null : null;
        const orb = inNum(p.oreb);
        const sp = orb > 0 ? secondPts(p) : 0;
        for (const [tid, side] of [[p.team_id, 'off'], [p.opp_id, 'def']]) {
          if (!IN_TEAMS.includes(tid)) continue;
          for (const scope of scopes.get(tid + '|' + p.gid) || ['all']) {
            add(scope, tid, side, 'all', 'all', pts);
            if (clock) add(scope, tid, side, 'clock', clock, pts);
            if (start) add(scope, tid, side, 'start', start, pts);
            if (orb > 0) add(scope, tid, side, 'second', 'oreb', sp, orb);
          }
        }
        prev = p;
      }
    }
    const rows = [...acc.values()];
    const tot = new Map();
    for (const a of rows) { const t = a.scope + '|' + a.team_id + '|' + a.side + '|' + a.group; tot.set(t, (tot.get(t) || 0) + a.poss); }
    const allPoss = (a) => tot.get(a.scope + '|' + a.team_id + '|' + a.side + '|all');
    // Second chances: share = offensive rebounds per 100 possessions; ppp = points per offensive rebound.
    const out = rows.filter((a) => a.group !== 'all').map((a) => ({ ...a,
      share: a.group === 'second' ? inPct(a.poss, allPoss(a)) : inPct(a.poss, tot.get(a.scope + '|' + a.team_id + '|' + a.side + '|' + a.group)),
      ppp: inR2(a.pts / a.poss) }));
    const mvc = new Map(out.filter((r) => r.team_id === 'mvc').map((r) => [r.scope + '|' + r.side + '|' + r.group + '|' + r.bucket, r]));
    const ALL = [...IN_CLOCK, ...IN_START, ...IN_SECOND];
    const order = Object.fromEntries(ALL.map(([b], i) => [b, i]));
    const labels = Object.fromEntries(ALL);
    for (const r of out) {
      const m = mvc.get(r.scope + '|' + r.side + '|' + r.group + '|' + r.bucket);
      r.label = labels[r.bucket];
      r.order = order[r.bucket];
      r.mvc_share = m ? m.share : null; r.mvc_ppp = m ? m.ppp : null;
    }
    return out.sort((x, y) => x.scope.localeCompare(y.scope) || x.team_id.localeCompare(y.team_id) || x.side.localeCompare(y.side) || x.group.localeCompare(y.group) || x.order - y.order);
  },
});

// Games to watch: each InStat game's profile against the team's average over the games in view.
// Wording: offense = what the team did ("took", "drew", "ran"), defense = what it allowed or forced.
const IN_FEAT = [
  ['pace', 'faster game than usual', 'slower game than usual'],
  ['early', 'more early offense', 'less early offense'],
  ['tov', 'committed more turnovers', 'committed fewer turnovers'],
  ['three', 'took more threes', 'took fewer threes'],
  ['rim', 'took more shots at the rim', 'took fewer shots at the rim'],
  ['ftr', 'drew more free throws', 'drew fewer free throws'],
  ['pnr', 'ran more ball screens', 'ran fewer ball screens'],
  ['trans', 'more transition offense', 'less transition offense'],
  ['post', 'more post-ups', 'fewer post-ups'],
  ['cs', 'more catch-and-shoot', 'less catch-and-shoot'],
  ['iso', 'more isolations', 'fewer isolations'],
  ['d_three', 'allowed more threes', 'allowed fewer threes'],
  ['d_rim', 'allowed more shots at the rim', 'allowed fewer shots at the rim'],
  ['d_tov', 'forced more turnovers', 'forced fewer turnovers'],
];
dash.calc('iwatch', {
  inputs: ['instat_games', 'instat_poss', 'instat_plays', 'games', 'kenpom'],
  title: 'InStat: games to watch',
  description: 'Ranks each InStat game by how close it is to the team\'s usual profile over the games in view (pace, early offense, turnovers, shot mix, main play types and what opponents got), with the opponent\'s KenPom rank and how close the opponent\'s style is to Bradley\'s.',
  fn: (games, poss, plays, sched, kp) => {
    const kpBy = new Map((kp || []).map((k) => [kpNorm(k.team), k]));
    // Style distance to Bradley (KenPom tempo, 3PA/FGA, height, in D-I standard deviations); High = the 20% of D-I teams closest to Bradley, Medium = the next 40%.
    const bra = (kp || []).find((k) => k.team_id === 'bra');
    const sdOf = (f) => { const v = (kp || []).map((k) => Number(k[f])).filter((x) => isFinite(x)); const m = v.reduce((a, b) => a + b, 0) / (v.length || 1); return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / (v.length || 1)) || 1; };
    const kpSd = { tempo: sdOf('tempo'), r3_o: sdOf('r3_o'), hgt: sdOf('hgt') };
    const braDist = (k) => {
      if (!bra || !k) return null;
      const zs = ['tempo', 'r3_o', 'hgt'].map((f) => (Number(k[f]) - Number(bra[f])) / kpSd[f]).filter((z) => isFinite(z));
      return zs.length ? Math.sqrt(zs.reduce((a, z) => a + z * z, 0) / zs.length) : null;
    };
    const allD = (kp || []).filter((k) => k.team_id !== 'bra').map(braDist).filter((x) => x !== null).sort((a, b) => a - b);
    const cut1 = allD[Math.floor(allD.length * 0.2)], cut2 = allD[Math.floor(allD.length * 0.6)];
    const PB = new Map(), PS = new Map();
    for (const r of plays || []) { if (!PB.has(r.gid)) PB.set(r.gid, []); PB.get(r.gid).push(r); }
    for (const p of poss || []) { if (!PS.has(p.gid)) PS.set(p.gid, []); PS.get(p.gid).push(p); }
    const shotMix = (L) => {
      const fga = L.filter((r) => inNum(r.fga) === 1);
      const nb = L.filter((r) => r.play !== 'Bonus FTs (non-shooting)');
      const share = (fn) => (nb.length ? (100 * nb.filter(fn).length) / nb.length : null);
      return {
        three: fga.length ? (100 * fga.filter((r) => inNum(r.three) === 1).length) / fga.length : null,
        rim: fga.length ? (100 * fga.filter((r) => r.zone === 'Rim').length) / fga.length : null,
        ftr: fga.length ? (100 * L.reduce((s, r) => s + inNum(r.fta), 0)) / fga.length : null,
        pnr: share((r) => ['P&R Ball Handler', 'P&R Roll Man', 'Pick and Pop'].includes(r.play)),
        trans: share((r) => r.play === 'Transition'), post: share((r) => r.play === 'Post-up'),
        cs: share((r) => r.play === 'Catch and shoot'), iso: share((r) => r.play === 'ISO'),
      };
    };
    const rows = [];
    for (const g of games || []) {
      for (const [me, op] of [['a', 'b'], ['b', 'a']]) {
        const tid = g['id_' + me];
        if (!IN_TEAMS.includes(tid)) continue;
        const P = PB.get(g.gid) || [], S = PS.get(g.gid) || [];
        const off = P.filter((r) => r.team_id === tid), def = P.filter((r) => r.team_id !== tid);
        const mine = S.filter((p) => p.team_id === tid);
        const o = shotMix(off), d = shotMix(def);
        const possMe = inNum(g['poss_' + me]), possOp = inNum(g['poss_' + op]);
        const f = {
          pace: inNum(g.pace40) || null,
          early: mine.length ? (100 * mine.filter((p) => p.first_shot !== null && p.first_shot !== '' && Number(p.first_shot) <= 10).length) / mine.length : null,
          tov: possMe ? (100 * inNum(g['tov_' + me])) / possMe : null,
          ...o, d_three: d.three, d_rim: d.rim, d_tov: possOp ? (100 * inNum(g['tov_' + op])) / possOp : null,
        };
        const level = inLevel(g, tid, sched);
        const off_sr = (sched || []).find((s) => s.team_id === tid && s.date === g.date);
        const oppKp = kpBy.get(kpNorm(off_sr ? off_sr.opponent : g['team_' + op])) || null;
        const bd = tid === 'bra' ? null : braDist(oppKp);
        const like = bd === null ? null : bd <= cut1 ? 'High' : bd <= cut2 ? 'Medium' : 'Low';
        const pts = inNum(g['pts_' + me]), opp = inNum(g['pts_' + op]);
        rows.push({ team_id: tid, gid: g.gid, date: g.date, opp: g['team_' + op], level, d1: level === 'D-I', f,
          score: (pts > opp ? 'W ' : 'L ') + pts + '-' + opp, margin: pts - opp, opp_kp: oppKp ? Number(oppKp.rk_em) : null, like });
      }
    }
    const out = [];
    for (const scope of ['all', 'd1']) {
      const inS = rows.filter((r) => scope === 'all' || r.d1);
      const sd = {};
      for (const [k] of IN_FEAT) {
        const v = inS.map((r) => r.f[k]).filter((x) => x !== null && isFinite(x));
        const m = v.reduce((a, b) => a + b, 0) / (v.length || 1);
        sd[k] = Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / (v.length || 1)) || null;
      }
      for (const tid of IN_TEAMS) {
        const G = inS.filter((r) => r.team_id === tid);
        if (!G.length) continue;
        const mean = {};
        for (const [k] of IN_FEAT) { const v = G.map((r) => r.f[k]).filter((x) => x !== null && isFinite(x)); mean[k] = v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; }
        const scored = G.map((r) => {
          const zs = IN_FEAT.map(([k, up, down]) => {
            const x = r.f[k];
            if (x === null || !isFinite(x) || mean[k] === null || !sd[k]) return null;
            return { z: (x - mean[k]) / sd[k], up, down };
          }).filter(Boolean);
          const dist = zs.length ? Math.sqrt(zs.reduce((a, z) => a + z.z * z.z, 0) / zs.length) : null;
          const stand = zs.filter((z) => Math.abs(z.z) >= 1).sort((a, b) => Math.abs(b.z) - Math.abs(a.z)).slice(0, 2).map((z) => (z.z > 0 ? z.up : z.down));
          const lopsided = Math.abs(r.margin) >= 20;
          if (lopsided) stand.push(`decided by ${Math.abs(r.margin)}`);
          return { ...r, dist, sortv: dist === null ? 99 : dist + (lopsided ? 0.25 : 0), stand };
        }).sort((a, b) => a.sortv - b.sortv || String(b.date).localeCompare(String(a.date)));
        scored.forEach((r, i) => {
          out.push({
            key: scope + '|' + tid + '|' + r.gid, scope, team_id: tid, gid: r.gid, rank: i + 1, pick: i < Math.min(3, Math.max(1, scored.length - 1)) ? 1 : 0,
            date: r.date, opp: r.opp, score: r.score, level: r.level, opp_kp: r.opp_kp, like: r.like,
            dist: r.dist === null ? null : inR2(r.dist),
            match: r.dist === null ? '' : r.dist < 0.75 ? 'Very typical' : r.dist < 1 ? 'Typical' : r.dist < 1.3 ? 'Less typical' : 'Unusual',
            stand: r.stand.length ? r.stand.join(' · ') : 'close to their usual game',
          });
        });
      }
    }
    return out;
  },
});
