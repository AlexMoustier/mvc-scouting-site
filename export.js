// PDF export: prints only the tab on screen, A4 portrait.
// The "Export PDF (A4)" button opens the browser's print dialog (choose "Save as PDF").
// Ctrl/Cmd+P does the same thing. scripts/make_pdfs.mjs calls SITE.preparePrint() / SITE.restorePrint()
// directly, because headless Chrome does not fire beforeprint.
(function () {
  const PRINT_W = 700; // px: A4 width 210 mm minus 2 x 10 mm margins = 718 px at 96 px/in, kept a little under
  const html = document.documentElement;
  let saved = null;

  const currentId = () => { const p = SITE.visiblePage(); return p ? p.id : 'overview'; };
  function pageName(id) {
    if (id === 'overview') return 'League overview';
    const h = document.getElementById(id + '-h');
    return h ? h.textContent.trim() : id;
  }
  const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Chicago' }); // YYYY-MM-DD

  // Tables wider than the page are scaled down to fit instead of being cut off.
  function fitTables(page) {
    for (const box of page.querySelectorAll('.sr-scroll')) {
      const t = box.firstElementChild;
      if (!t) continue;
      t.style.zoom = '';
      const need = t.scrollWidth, have = box.clientWidth;
      if (have > 0 && need > have + 1) t.style.zoom = Math.max(0.4, have / need).toFixed(3);
    }
  }

  // Player tables are too wide for portrait: their last two columns (role tags, background)
  // become a full-width line under each player while printing.
  function splitRoster(page) {
    for (const table of page.querySelectorAll('table.sr-roster')) {
      table.classList.add('sr-print-split');
      for (const tr of [...table.tBodies[0].rows]) {
        if (tr.classList.contains('sr-print-sub')) continue;
        const n = tr.cells.length;
        if (n < 4) continue;
        const tags = tr.cells[n - 2].textContent.trim(), note = tr.cells[n - 1].textContent.trim();
        const text = [tags && tags !== '—' ? 'Role: ' + tags : '', note && note !== '—' ? note : ''].filter(Boolean).join(' · ');
        if (!text) continue;
        const sub = document.createElement('tr');
        sub.className = 'sr-print-sub' + (tr.classList.contains('sr-dim') ? ' sr-dim' : '');
        const td = document.createElement('td');
        td.colSpan = n - 2;
        td.textContent = text;
        sub.append(td);
        tr.after(sub);
      }
    }
  }
  function unsplitRoster() {
    for (const r of document.querySelectorAll('tr.sr-print-sub')) r.remove();
    for (const t of document.querySelectorAll('.sr-print-split')) t.classList.remove('sr-print-split');
  }

  function prepare() {
    if (saved) return;
    const id = currentId();
    saved = { title: document.title, id };
    html.classList.add('sr-printing');
    html.classList.toggle('sr-printing-team', id !== 'overview');
    html.style.setProperty('--print-w', PRINT_W + 'px');
    const meta = document.getElementById('print-meta');
    if (meta) {
      const printed = new Date().toLocaleDateString('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric', year: 'numeric' });
      const season = id === 'overview' && window.SR && SR.season ? ` (season ${SR.season})` : '';
      meta.textContent = `MVC Opponent Scouting Report · Bradley MBB 2026-27 · ${pageName(id)}${season} · printed ${printed} · ${SITE.updatedLine()}`;
      meta.hidden = false;
    }
    const page = document.getElementById(id);
    if (page) {
      SITE.redrawWithin(page); // charts are drawn at the A4 width set by html.sr-printing
      splitRoster(page);
      fitTables(page);
    }
    // Chrome and Edge use the title as the PDF file name.
    document.title = `MVC scouting - ${pageName(id)} - ${today()}`;
  }

  function restore() {
    if (!saved) return;
    const { title, id } = saved;
    saved = null;
    html.classList.remove('sr-printing', 'sr-printing-team');
    const meta = document.getElementById('print-meta');
    if (meta) meta.hidden = true;
    unsplitRoster();
    for (const t of document.querySelectorAll('.sr-scroll > *')) t.style.zoom = '';
    document.title = title;
    const page = document.getElementById(id);
    if (page) SITE.redrawWithin(page);
  }

  window.addEventListener('beforeprint', prepare);
  window.addEventListener('afterprint', restore);
  const btn = document.getElementById('export-pdf');
  if (btn) btn.addEventListener('click', () => {
    if (!SITE.isReady()) return;
    prepare();
    // Let the browser lay out the A4-width page before the dialog takes its snapshot.
    requestAnimationFrame(() => requestAnimationFrame(() => window.print()));
  });

  // "Today's PDF": ready-made PDFs from scripts/make_pdfs.js, shown only when they match today's data.
  let pdfs = null;
  function updatePdfLink() {
    const a = document.getElementById('pdf-today');
    if (!a) return;
    const t = pdfs && pdfs.tabs && pdfs.tabs[currentId()];
    a.hidden = !t;
    if (t) { a.href = 'pdf/' + t.file + '?v=' + encodeURIComponent(pdfs.version || ''); a.download = `MVC scouting - ${t.title} - ${today()}.pdf`; }
  }
  window.addEventListener('site-ready', async () => {
    try {
      const r = await fetch('pdf/index.json', { cache: 'no-cache' });
      if (r.ok) { const j = await r.json(); if (j.version === (SITE.manifest || {}).version) pdfs = j; }
    } catch (e) { /* no ready-made PDFs: the button still works */ }
    updatePdfLink();
  });
  for (const t of document.querySelectorAll('.sr-tab')) t.addEventListener('click', () => setTimeout(updatePdfLink, 0));

  SITE.preparePrint = prepare;
  SITE.restorePrint = restore;
})();
