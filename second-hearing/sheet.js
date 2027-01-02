'use strict';
/* Reads a link-shared Google Sheet. Every tab with a Piece column and a Composer column is a list. */
const SHEET = 'https://docs.google.com/spreadsheets/d/1v2NpimaB8Yh-CG_u9pzzaj57kUOwMh9tOr3DCqPu5Uc/edit'; // everyone who opens the site gets the lists in this sheet
const HEADS = { piece: 'title', title: 'title', song: 'title', track: 'title', name: 'title', composer: 'composer', artist: 'composer', by: 'composer', year: 'year', era: 'era', week: 'week', lead: 'lead', 'lead instrument': 'lead', instruments: 'inst', 'other instruments': 'inst', wikipedia: 'wiki', start: 'start', end: 'end', tempo: 'bpm', bpm: 'bpm' };
let xlsxLib;
const loadXlsx = () => xlsxLib ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'lib/xlsx.mini.min.js'; s.onload = ok; s.onerror = () => { xlsxLib = null; no(new Error('lib')); }; document.head.append(s); });
const sheetId = u => (String(u).match(/\/d\/([\w-]{20,})/) || [])[1];
const theSheet = () => S.sheet || SHEET; // a sheet connected in Add replaces it in that browser
const sheetUrl = () => `https://docs.google.com/spreadsheets/d/${sheetId(S.sheet)}/edit`;

function readBook(buf) {
  const wb = XLSX.read(buf, { type: 'array' }), lists = [];
  wb.SheetNames.forEach((tab, n) => {
    const ws = wb.Sheets[tab]; if (!ws['!ref'] || wb.Workbook?.Sheets?.[n]?.Hidden) return;
    const R = XLSX.utils.decode_range(ws['!ref']), cell = (r, c) => ws[XLSX.utils.encode_cell({ r, c })], text = (r, c) => { const x = cell(r, c); return x && x.t !== 'e' ? String(x.w ?? x.v ?? '').trim() : ''; };
    let col, top = R.s.r;
    for (; top <= Math.min(R.e.r, R.s.r + 9); top++) { col = {}; for (let c = R.s.c; c <= R.e.c; c++) { const k = HEADS[plain(text(top, c))]; if (k && col[k] === undefined) col[k] = c; } if (col.title !== undefined && col.composer !== undefined) break; col = null; }
    if (!col) return;
    const l = { tab, pieces: [], missing: 0 };
    for (let r = top + 1; r <= R.e.r; r++) {
      const g = k => col[k] === undefined ? '' : text(r, col[k]), title = g('title'), composer = g('composer'); if (!title || !composer) continue;
      let y = null; for (let c = R.s.c; c <= R.e.c && !y; c++) { const x = cell(r, c); for (const t of [text(r, c), x?.l?.Target, x?.f]) if (/youtu\.?be/.test(t || '')) y ||= parseYt(t); } // the link can be in any column
      if (!y) l.missing++;
      l.pieces.push({ title, composer, year: g('year'), era: ERAS.find(e => plain(e) === plain(g('era')) || plain(e) === plain(g('era') + ' on')) || '', week: +g('week') || 0, yt: y?.yt || '', start: secs(g('start')) || y?.start || 0, end: secs(g('end')), lead: g('lead'), inst: g('inst'), wiki: g('wiki'), bpm: +g('bpm') || 0 });
    }
    if (l.pieces.length) lists.push(l);
  });
  return lists;
}
async function syncSheet() { // true when something changed
  const src = theSheet(), id = sheetId(src); if (!id) return false;
  const [r] = await Promise.all([fetch(`https://docs.google.com/spreadsheets/d/${id}/export?format=xlsx`, { cache: 'no-store' }), loadXlsx()]);
  if (!r.ok || !/sheet|octet|zip/.test(r.headers.get('content-type') || 'sheet')) throw new Error('read');
  const lists = readBook(await r.arrayBuffer()); if (src !== theSheet()) return false; const was = JSON.stringify(S.lists); S.lists = lists; save();
  return JSON.stringify(lists) !== was;
}
