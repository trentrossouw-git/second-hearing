'use strict';
/* ---------- data ---------- */
const WEEK1 = new Date(2027, 0, 4); // Monday of week 1
const ERAS = ['Renaissance', 'Baroque', 'Classical', 'Romantic', 'Impressionist', '20th century on'];
const BOTH = { beethoven: ['Classical', 'Romantic'], schubert: ['Classical', 'Romantic'], satie: ['Impressionist', '20th century on'] };
const KEY = 'second-hearing';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const plain = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const idOf = p => plain(p.composer + ' ' + p.title).replace(/ /g, '-');
const shuffle = a => { a = [...a]; for (let i = a.length; i > 1;) { const j = Math.random() * i-- | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const secs = s => { s = String(s ?? '').trim(); if (!s) return 0; if (/h|m|s/.test(s)) { const g = u => +(s.match(new RegExp('(\\d+)' + u)) || [])[1] || 0; return g('h') * 3600 + g('m') * 60 + g('s'); } return s.split(':').reduce((a, b) => a * 60 + (+b || 0), 0); };

let S = { pieces: {}, notes: [], gone: {}, log: [], heard: {}, sheet: '', lists: [], off: {}, names: [], card: null };
try { S = { ...S, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch {}
let saveFailed = false;
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); saveFailed = false; } catch { saveFailed = true; } };

// a connected sheet, otherwise the copy in lists.js that everyone gets
const theLists = () => S.sheet && S.lists.length ? S.lists : typeof LISTS === 'undefined' ? [] : LISTS;
// pieces.js and this browser's edits, newest wins
function all() {
  const m = {};
  for (const p of PIECES) m[idOf(p)] = { ...p, id: idOf(p) };
  for (const [id, p] of Object.entries(S.pieces)) if (!m[id] || (p.at || 0) >= (m[id].at || 0)) m[id] = { ...p, id };
  for (const id in m) if (S.gone[id] >= (m[id].at || 0)) delete m[id];
  for (const p of Object.values(m)) p.lists = [p.unseen ? 'Wildcards' : 'Plan'];
  // sheet rows with a recording; what the sheet says wins. A Week puts a piece on the plan, otherwise the tab is its list
  for (const l of theLists()) for (const q of l.pieces) {
    const id = idOf(q), old = m[id]; if (!q.yt && !old?.yt) continue;
    const p = m[id] = { ...old, id, sheet: true, lists: old?.lists || [] };
    for (const k in q) if (q[k] && !(k === 'week' && old?.week)) p[k] = q[k]; else p[k] ??= q[k];
    if (q.yt) { p.start = q.start; p.end = q.end; }
    if (p.week) delete p.unseen; else { p.unseen = true; delete p.week; }
    const name = q.week ? 'Plan' : l.tab; p.lists = [...new Set([...p.lists.filter(x => x !== 'Wildcards' || old?.sheet), name])];
  }
  return Object.values(m).map(p => p.sheet ? enrich(p) : p);
}
const listNames = () => { const n = [...new Set(all().filter(p => p.yt).flatMap(p => p.lists))]; return n.sort((a, b) => (b === 'Plan') - (a === 'Plan')); };
const local = ({ id, lists, sheet, ...p }) => p; // drop what the sheet added
const byId = id => all().find(p => p.id === id);
const put = p => { const q = { ...local(p), at: Date.now() }; S.pieces[p.id || idOf(p)] = q; };
function notesFor(id) {
  const m = {};
  for (const n of [...NOTES, ...S.notes]) if (n.piece === id && !S.gone['n' + n.at]) m[n.at] = n;
  return Object.values(m).sort((a, b) => a.t - b.t);
}
const refKeys = Object.fromEntries(Object.entries(REFERENCE).map(([k, v]) => [plain(k), v]));
function enrich(p) {
  const r = refKeys[plain(p.composer + ' ' + p.title)];
  return r ? { ...p, lead: p.lead || r[0], inst: p.inst || r[1], wiki: p.wiki || r[2] } : p;
}
const weekNow = () => Math.floor((new Date() - WEEK1) / 6048e5) + 1;
const weekDates = w => { const d = n => new Date(2027, 0, 4 + (w - 1) * 7 + n).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); return d(0) + ' to ' + d(6); };
const planned = () => all().filter(p => !p.unseen);
const unseen = () => all().filter(p => p.unseen);
const ready = l => l.filter(p => p.yt);
const yearOf = s => { const m = String(s).match(/\d{4}/); if (!m) return null; let y = +m[0]; if (/\d{4}s/.test(s)) y += /late/.test(s) ? 80 : /mid/.test(s) ? 50 : /early/.test(s) ? 15 : 50; return y; };
const slack = s => /\d{4}s/.test(s) ? 20 : /c\./.test(s) ? 5 : 0; // vague dates get leeway
const wikiUrl = p => /^https:\/\//.test(p.wiki || '') ? p.wiki : p.wiki ? 'https://en.wikipedia.org/wiki/' + encodeURIComponent(p.wiki.replace(/ /g, '_')) : 'https://en.wikipedia.org/w/index.php?search=' + encodeURIComponent(p.composer + ' ' + p.title.replace(/,? mvt \d+/, ''));
const findUrl = p => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(p.composer + ' ' + p.title.replace('mvt', 'movement'));
function parseYt(s) {
  const t = String(s || '').trim();
  const m = t.match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/|\/live\/)([\w-]{11})/) || t.match(/^([\w-]{11})$/);
  return m && { yt: m[1], start: secs((t.match(/[?&](?:t|start)=([\dhms]+)/) || [])[1]) };
}

/* ---------- player ---------- */
const V = $('#view'); let G = null; // G = current round or game
let yt, ytReady, now = null, wantSeek = null, spot = 0, stall, lastT = 0;
const loadYt = () => ytReady ||= new Promise(res => {
  window.onYouTubeIframeAPIReady = () => { yt = new YT.Player('yt', { playerVars: { rel: 0, playsinline: 1, origin: location.origin }, events: { onReady: res, onStateChange: onState, onError } }); };
  const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api';
  s.onerror = () => { ytReady = null; trouble('YouTube didn’t load.'); }; document.head.append(s);
});
// curtain: 'ajar' when idle, 'shut' while guessing, 'open' for the answer
const curtain = c => { $('#stage').className = c; if (c !== 'open') $('#popnote').classList.remove('on'); controls(); };
const isOpen = () => $('#stage').classList.contains('open');
const split = c => { $('#page').className = ''; $('#stage').hidden = false; curtain(c); };
const wide = () => { stop(); $('#page').className = 'wide'; $('#stage').hidden = true; };
const idle = () => { stop(); split('ajar'); };
function trouble(msg, extra = '') { clearTimeout(stall); $('#trouble').innerHTML = (esc(msg) + ' ' + extra).trim(); }
async function play(p, at) { // at: seconds, or 'random'
  now = p; trouble(''); controls();
  wantSeek = at === 'random' ? 'random' : null; spot = at === 'random' ? p.start || 0 : at ?? p.start ?? 0;
  const turn = p; await loadYt(); if (now !== turn) return;
  if (wantSeek) yt.mute(); else yt.unMute();
  yt.loadVideoById({ videoId: p.yt, startSeconds: spot });
  clearTimeout(stall); stall = setTimeout(() => trouble('Not playing?', '<button data-a="peek">Show video</button>'), 8000);
}
function onState(e) {
  if (e.data !== 1) return playBtn();
  trouble('');
  if (wantSeek && now) {
    const s = now.start || 0, end = now.end || yt.getDuration() || 0;
    spot = Math.floor(s + Math.random() * Math.max(0, end - s - 40)); wantSeek = null; yt.seekTo(spot, true); yt.unMute();
  }
  playBtn();
}
function onError(e) { if (now) trouble({ 100: 'Video removed.', 153: 'Open the site from its web address.' }[e.data] || 'Video blocked here. Swap it in Pieces.'); }
const stop = () => { clearTimeout(stall); now = null; wantSeek = null; $('#trouble').textContent = ''; try { yt?.stopVideo?.(); } catch {} };
const playing = () => yt?.getPlayerState?.() === 1;
const playBtn = () => { const b = $('#pp'); if (b) b.textContent = playing() ? 'Pause' : 'Play'; };
function controls() { $('#controls').innerHTML = !now ? '' : `<button id="pp" data-a="pp">${!yt || playing() ? 'Pause' : 'Play'}</button>` + (isOpen() ? '<button data-a="top">From start</button><button data-a="bit">Same part</button>' : '<button data-a="spot">Skip ahead</button>'); }
setInterval(() => {
  if (!now || !playing() || wantSeek) return;
  const t = lastT = yt.getCurrentTime(); if (now.end && t >= now.end) return yt.pauseVideo();
  if ($('#notetime')) $('#notetime').textContent = clock(t);
  if (isOpen()) { const n = notesFor(now.id).filter(n => t >= n.t && t < n.t + 6).pop(); if (n) $('#popnote').textContent = n.text; $('#popnote').classList.toggle('on', !!n); }
}, 400);

/* ---------- Wikipedia ---------- */
const FULL = Object.fromEntries(`Johann Sebastian Bach|Antonio Vivaldi|Johann Pachelbel|George Frideric Handel|Wolfgang Amadeus Mozart|Ludwig van Beethoven|Gioachino Rossini|Frédéric Chopin|Edvard Grieg|Richard Wagner|Pyotr Ilyich Tchaikovsky|Georges Bizet|Antonín Dvořák|Erik Satie|Claude Debussy|Gustav Holst|George Gershwin|Maurice Ravel|Carl Orff|Giovanni Pierluigi da Palestrina|Thomas Tallis|Tomás Luis de Victoria|William Byrd|Clément Janequin|Jacques Arcadelt|Thomas Morley|John Dowland|Tielman Susato|Giovanni Gabrieli|Anthony Holborne|Michael Praetorius|Claudio Monteverdi|Gregorio Allegri|Jean-Baptiste Lully|Henry Purcell|Arcangelo Corelli|Tomaso Albinoni|François Couperin|Jean-Philippe Rameau|Domenico Scarlatti|Luigi Boccherini|Christoph Willibald Gluck|Joseph Haydn|Muzio Clementi|Franz Schubert|Carl Maria von Weber|Felix Mendelssohn|Hector Berlioz|Robert Schumann|Franz Liszt|Johannes Brahms|Giuseppe Verdi|Modest Mussorgsky|Bedřich Smetana|Sergei Rachmaninoff|Gustav Mahler|Charles Tomlinson Griffes|Ottorino Respighi|Lili Boulanger|Charles Ives|Arnold Schoenberg|Igor Stravinsky|Edgard Varèse|Béla Bartók|Sergei Prokofiev|Samuel Barber|Dmitri Shostakovich|Aaron Copland|Olivier Messiaen|György Ligeti|Steve Reich|Arvo Pärt|Philip Glass`.split('|').map(n => [plain(n).split(' ').pop(), n]));
Object.assign(FULL, { 'j strauss ii': 'Johann Strauss II', 'saint saens': 'Camille Saint-Saëns', 'josquin des prez': 'Josquin des Prez', lassus: 'Orlando di Lasso' });
const NOFACE = new Set(['Johann Pachelbel', 'John Dowland', 'Thomas Morley', 'Anthony Holborne']); // article picture isn't a reliable portrait
// initials like "R. Schumann" are fine, but a different first name ("Clara Schumann") is looked up as written
function fullName(c) { const k = plain(c), w = k.split(' '), hit = FULL[k] || FULL[w.at(-1)]; if (!hit) return c; const f = plain(hit).split(' '); return FULL[k] || w.slice(0, -1).every(x => f.some(y => y.startsWith(x))) ? hit : c; }
const wikis = {};
const wikiGet = title => wikis[title] ||= fetch('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(title.replace(/ /g, '_')) + '?redirect=true').then(r => r.ok ? r.json() : null).then(j => j?.type === 'standard' ? j : null).catch(() => { delete wikis[title]; return null; });
async function wikiFor(p) {
  const t = /^https?:/.test(p.wiki || '') ? decodeURIComponent((p.wiki.match(/\/wiki\/([^?#]+)/) || [])[1] || '') : p.wiki;
  if (t) return wikiGet(t);
  try { // no article set: take the top search hit, only if it mentions the composer
    const q = encodeURIComponent(p.composer + ' ' + p.title.replace(/,? mvt \d+/, '')), j = await (await fetch(`https://en.wikipedia.org/w/api.php?action=query&list=search&srlimit=1&format=json&origin=*&srsearch=${q}`)).json();
    const h = await wikiGet(j.query.search[0].title); return h && plain(h.title + ' ' + h.extract).includes(plain(p.composer).split(' ').pop()) ? h : null;
  } catch { return null; }
}
const face = c => `<div class="face" data-face="${esc(c)}"><span>${esc(plain(c) === 'anonymous' ? '?' : plain(c).split(' ').pop()[0].toUpperCase())}</span></div>`;
function hang(root) { // fill in portraits
  root.querySelectorAll('[data-face]').forEach(async el => {
    const n = fullName(el.dataset.face); if (plain(n) === 'anonymous' || NOFACE.has(n)) return;
    const w = await wikiGet(n), src = w?.thumbnail?.source; if (!/^https:\/\/[\w.]+\.wikimedia\.org\//.test(src || '') || !/compos|music/i.test(w.description || '')) return;
    const i = new Image(); i.alt = 'Portrait of ' + n; i.onload = () => el.replaceChildren(i); i.src = src;
  });
}
function snip(t, n = 170) { if (t.length <= n) return t.replace(/[.\s]+$/, ''); return t.slice(0, t.lastIndexOf(' ', n)).replace(/[\s,;:.(–-]+$/, ''); }
async function fillWiki(p) {
  const [w, c] = await Promise.all([wikiFor(p), plain(p.composer) === 'anonymous' ? null : wikiGet(fullName(p.composer))]);
  if (G?.p?.id !== p.id || !$('#wiki')) return;
  if (c?.description && /compos|music/i.test(c.description)) $('#who').textContent = c.description.replace(/ \((.*)\)$/, ', $1');
  const url = w?.content_urls?.desktop?.page, ok = /^https:\/\/en\.wikipedia\.org\//.test(url || ''), link = (u, t) => `<a href="${esc(u)}" target="_blank" rel="noopener" title="Wikipedia, CC BY-SA">${t}</a>`;
  $('#wiki').innerHTML = w?.extract ? `${esc(snip(w.extract))} ... ${link(ok ? url : wikiUrl(p), 'read more')}` : link(wikiUrl(p), 'Wikipedia');
}
new MutationObserver(() => { if (V.querySelector('[data-face]')) hang(V); const w = $('#wiki'); if (w?.dataset.todo && G?.p) { delete w.dataset.todo; fillWiki(G.p); } }).observe(V, { childList: true });

/* ---------- shared ---------- */
const html = h => { V.innerHTML = h; };
const met = p => !!S.heard[p.id] || S.log.some(x => x.id === p.id); // wildcards stay hidden until met
const surname = c => plain(c).split(' ').length > 2 && !/ (des|ii)/i.test(c) ? c.split(' ').pop() : c;
const noteList = p => `<ul class="notes">${notesFor(p.id).map(n => `<li><button class="text" data-a="seek" data-t="${+n.t}">${clock(n.t)}</button><span>${esc(n.text)}</span><button class="text" data-a="delnote" data-n="${+n.at}" aria-label="Delete note">×</button></li>`).join('')}</ul>`;
function band(p) { // "Violin, with strings and harpsichord."
  const end = t => esc(t).replace(/\.?$/, '.'), cap = t => t[0].toUpperCase() + t.slice(1);
  return !p.lead ? (p.inst ? end(cap(p.inst)) : '') : !p.inst ? esc(p.lead) + ' alone.' : /unaccompanied|varies|version|recording|often|depends/i.test(p.inst + p.lead) ? `${end(p.lead)} ${end(cap(p.inst))}` : `${esc(p.lead)}, with ${end(p.inst.replace(/, ([^,]*)$/, ' and $1'))}`;
}
const answer = (p, foot = '', top = '') => (p.unseen && !S.heard[p.id] && (S.heard[p.id] = 1, save()), `<div class="stack">${top}<h1>${esc(p.title)}</h1><div class="who">${face(p.composer)}<p>${esc(fullName(p.composer))}<br><span class="soft" id="who"></span></p></div>
  <p>${esc([p.year && p.year[0].toUpperCase() + p.year.slice(1), p.era].filter(Boolean).join(', '))}. ${band(p)}</p><p class="wiki" id="wiki" data-todo="1">&nbsp;</p>
  <div><div id="notes">${noteList(p)}</div><form data-f="note" class="addnote"><span class="soft" id="notetime">${clock(lastT)}</span><input id="notetext" aria-label="Note" placeholder="Add a note" autocomplete="off"><button class="text">Save</button></form></div></div>${foot}`);
const empty = () => { idle(); html('<h1 class="huge">No<br>music</h1><div class="stack"><p>Add a recording first.</p><a class="pill main" href="#pieces">Pieces</a></div>'); };

/* ---------- home ---------- */
const word = n => ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][n - 1] || n;
const thisWeek = () => { const w = Math.max(1, weekNow()), l = [...new Set(planned().map(p => p.week))].sort((a, b) => a - b); return l.filter(x => x <= w).pop() || l[0] || w; };
function vHome() {
  idle(); $('#page').className = 'home'; const w = thisWeek(), l = planned().sort((a, b) => a.week - b.week), loop = l.length > 6, n = loop ? Math.ceil(12 / l.length) + 1 : 1;
  const list = i => `<ol${i ? ' aria-hidden="true"' : ''}>${l.map(p => `<li><a href="${p.yt ? '#listen-' + esc(p.id) : '#pieces'}"${i ? ' tabindex="-1"' : ''}>${esc(surname(p.composer))}, ${esc(p.title)}</a></li>`).join('')}</ol>`;
  html(`<div class="reel${loop ? ' loop' : ''}" style="--time:${l.length * 3.5}s;--copies:${n}"><div>${[...Array(n).keys()].map(list).join('')}</div></div>
  <div class="stack" style="gap:34px"><h1 class="huge">Week<br>${word(w)}</h1><a class="pill main" href="#test">Start</a></div>`);
}

/* ---------- pieces ---------- */
let showUn = false, from = 'home'; // from: where Back goes
const score = id => { const l = S.log.filter(x => x.id === id); return l.length ? `${l.filter(x => x.ok).length}/${l.length}` : ''; };
function pieceRow(p) {
  const hid = p.unseen && !met(p) && !showUn, id = esc(p.id);
  return `<div class="piece"><span class="what">${hid ? '<span class="soft">Hidden</span>' : p.yt ? `<a href="#listen-${id}">${esc(p.title)}</a>` : esc(p.title)}</span><span class="soft">${hid ? '' : esc(p.composer)}</span><span class="soft">${hid ? '' : score(p.id) || esc(p.year)}</span>${p.sheet && !S.sheet ? '<span></span>' : p.sheet ? `<a class="soft" href="${esc(sheetUrl())}" target="_blank" rel="noopener">Sheet</a>` : `<button class="text" data-a="edit" data-id="${id}">Edit</button>`}
  ${p.yt ? '' : `<form data-f="link" data-id="${id}"><input aria-label="YouTube link for ${hid ? 'hidden piece' : esc(p.title)}" placeholder="YouTube link"><button>Save</button><a class="pill" href="${esc(findUrl(p))}" target="_blank" rel="noopener">Search</a></form>`}</div>`;
}
function vPieces() {
  wide(); const pl = planned(), un = unseen(), ws = [...new Set(pl.map(p => p.week))].sort((a, b) => b - a);
  html(`<div class="row" style="justify-content:space-between"><h1>Pieces</h1><div class="row"><a class="pill" href="#add">Add</a><button data-a="export">Download pieces.js</button>${S.sheet ? '<button data-a="refresh">Update from sheet</button><button data-a="exportlists">Download lists.js</button>' : ''}</div></div>${saveFailed ? '<p class="err gap">This browser isn’t saving changes.</p>' : ''}
  ${ws.map(w => `<section class="week"><div class="head"><h2>Week ${w}</h2><span class="soft">${weekDates(w)}</span>${ready(pl).some(p => p.week === w) ? `<a class="pill" href="#test-${w}">Test</a>` : ''}</div>${pl.filter(p => p.week === w).map(pieceRow).join('')}</section>`).join('')}
  ${[...new Set(un.flatMap(p => p.lists))].map(n => { const l = un.filter(p => p.lists.includes(n)); return `<section class="week"><div class="head"><h2>${esc(n)}</h2><span class="soft">${l.length}</span>${l.some(p => !met(p)) ? `<button data-a="showun">${showUn ? 'Hide' : 'Show'}</button>` : ''}${ready(l).length ? `<a class="pill" href="#list-${esc(encodeURIComponent(n))}">Test</a>` : ''}</div>${l.map(pieceRow).join('')}</section>`; }).join('')}`);
}
function vListen(id) { const p = byId(id); if (!p?.yt) { location.hash = 'pieces'; return; } G = { mode: 'listen', p }; split('open'); html(answer(p, '', `<a class="soft" style="align-self:flex-start" href="#${from}">← Back</a>`)); play(p); }
function vEdit(id) { wide(); html(`<h1>Edit</h1><form data-f="edit" data-id="${esc(id)}" class="gap">${fields(byId(id))}<div class="row gap"><button class="main">Save</button><button type="button" data-a="topieces">Cancel</button><button type="button" class="text" data-a="del" data-id="${esc(id)}">Delete</button></div></form>`); scrollTo(0, 0); }
const fields = (p = {}) => `<div class="two">
  <label>Piece<input name="title" required value="${esc(p.title)}"></label><label>Composer<input name="composer" required value="${esc(p.composer)}"></label>
  <label>Year<input name="year" value="${esc(p.year)}"></label><label>Era<select name="era">${ERAS.map(e => `<option${e === p.era ? ' selected' : ''}>${e}</option>`).join('')}</select></label>
  <label>List<select name="where"><option value="plan">Plan</option><option value="unseen"${p.unseen ? ' selected' : ''}>Wildcards</option></select></label><label>Week<input name="week" type="number" min="1" max="53" value="${esc(p.week || nextWeek())}"></label>
  <label>YouTube link<input name="yt" value="${esc(p.yt ? 'https://youtu.be/' + p.yt : '')}"></label><div class="two" style="grid-template-columns:1fr 1fr"><label>Start<input name="start" value="${p.start ? clock(p.start) : ''}" placeholder="0:00"></label><label>End<input name="end" value="${p.end ? clock(p.end) : ''}"></label></div>
  <label>Lead instrument<input name="lead" value="${esc(p.lead)}"></label><label>Other instruments<input name="inst" value="${esc(p.inst)}"></label>
  <label>Wikipedia article<input name="wiki" value="${esc(p.wiki)}"></label></div><p class="err gap" id="formerr" role="alert"></p>`;
function fromForm(f, old = {}) {
  const d = Object.fromEntries(new FormData(f)), y = parseYt(d.yt);
  if (d.yt.trim() && !y) { $('#formerr').textContent = 'That doesn’t look like a YouTube link.'; return null; }
  const p = { ...old, title: d.title.trim(), composer: d.composer.trim(), year: d.year.trim(), era: d.era, lead: d.lead.trim(), inst: d.inst.trim(), wiki: d.wiki.trim(), yt: y?.yt || '', start: secs(d.start) || y?.start || 0, end: secs(d.end) || 0 };
  if (d.where === 'unseen') { p.unseen = true; delete p.week; } else { delete p.unseen; p.week = +d.week || 1; }
  return enrich(p);
}

/* ---------- adding ---------- */
const nextWeek = () => Math.max(0, ...planned().map(p => p.week || 0)) + 1;
function vAdd() {
  wide(); html(`<h1>Add</h1><div class="two gap" style="gap:44px 60px"><form data-f="sheet" class="stack"><h2>Google Sheet</h2><p class="soft">Every tab is a list. Share the sheet so anyone with the link can view.</p><label>Link<input id="sheet" required value="${esc(S.sheet)}"></label><div class="row"><button class="main">${S.sheet ? 'Update' : 'Connect'}</button><button type="button" data-a="heads">Copy column names</button>${S.sheet ? '<button type="button" class="text" style="padding:0 14px" data-a="unlink">Disconnect</button>' : ''}</div><p id="sheetout" role="status">${S.lists.length ? sheetSays() : ''}</p></form>
  <form data-f="paste" class="stack"><h2>Paste rows</h2><p class="soft">From the Pieces tab, Week to Era.</p><label>Rows<textarea id="rows" rows="5" required></textarea></label><label>List<select id="pastewhere"><option value="plan">Plan</option><option value="unseen">Wildcards</option></select></label><button class="main">Add</button><p id="pasteout" role="status"></p></form></div>
  <section class="big"><h2>One piece</h2><form data-f="one" class="gap">${fields()}<button class="main gap">Add</button></form></section>`);
}
function table(text, sep) { // CSV or TSV with quotes
  const rows = [[]]; let q = false, c = '';
  for (let i = 0; i < text.length; i++) { const ch = text[i];
    if (q) { if (ch === '"') text[i + 1] === '"' ? (c += '"', i++) : q = false; else c += ch; }
    else if (ch === '"' && !c) q = true; else if (ch === sep) { rows.at(-1).push(c); c = ''; }
    else if (ch === '\n') { rows.at(-1).push(c); c = ''; rows.push([]); } else if (ch !== '\r') c += ch; }
  rows.at(-1).push(c); return rows.filter(r => r.some(x => x.trim()));
}
function rowsToPieces(rows, unseenPile) {
  let head = ['week', 'month', 'piece', 'composer', 'year', 'era'];
  if (rows[0]?.some(x => plain(x) === 'composer')) head = rows.shift().map(plain);
  const at = k => head.indexOf(k), out = []; let bad = 0;
  for (const r of rows) {
    const g = k => at(k) < 0 ? '' : (r[at(k)] || '').trim();
    const e = ERAS.find(e => plain(e) === plain(g('era')));
    if (!g('piece') || !g('composer') || !e || !(unseenPile || +g('week'))) { bad++; continue; }
    const y = parseYt(g('youtube'));
    out.push(enrich({ title: g('piece'), composer: g('composer'), year: g('year'), era: e, yt: y?.yt || '', start: y?.start || 0, lead: g('lead'), inst: g('instruments'), ...(unseenPile ? { unseen: true } : { week: +g('week') }) }));
  }
  return { out, bad };
}
function addMany(l) { let n = 0; for (const p of l) { if (byId(idOf(p))) continue; put(p); n++; } save(); return n; }
const added = (n, l, bad) => `${n} added${l - n ? `, ${l - n} already in` : ''}${bad ? `, ${bad} skipped` : ''}. ${n ? '<a href="#pieces" style="color:var(--red)">Add recordings</a>' : ''}`;
async function pull() {
  const o = $('#sheetout'), url = $('#sheet').value.trim(); if (!sheetId(url)) { o.textContent = 'Not a Google Sheets link.'; return; }
  if (sheetId(url) !== sheetId(S.sheet)) S.lists = []; S.sheet = url; save(); o.textContent = 'Reading...';
  try { await syncSheet(); o.innerHTML = sheetSays(); $('[data-f=sheet] .main').textContent = 'Update'; } catch { o.textContent = 'Couldn’t read it. Share the sheet so anyone with the link can view.'; }
}
const sheetSays = () => !S.lists.length ? 'No lists found. Each tab needs Piece and Composer columns.' : S.lists.map(l => `${esc(l.tab)}: ${l.pieces.length - l.missing}${l.missing ? ` <span class="soft">(${l.missing} without a link)</span>` : ''}`).join('<br>');
function exportFile() {
  const ps = all().filter(p => !p.sheet || S.pieces[p.id] || PIECES.some(q => idOf(q) === p.id)).map(p => JSON.stringify(local(p))).join(',\n'), ids = new Set(all().map(p => p.id));
  const ns = [...ids].flatMap(notesFor).map(n => JSON.stringify(n)).join(',\n');
  give('pieces.js', `// Your pieces and notes. The site's "Download pieces.js" button writes this file for you.\nconst PIECES = [\n${ps}\n];\nconst NOTES = [\n${ns}\n];\n`);
}
function give(name, text) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/javascript' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); }
async function exportLists(b) { // a copy of the sheet's lists, without the sheet's link
  const t = b.textContent; b.textContent = 'Reading...';
  try { await syncSheet(); if (!S.lists.length) throw 0; } catch { b.textContent = 'Couldn’t read the sheet'; return; }
  give('lists.js', `// A copy of the lists in the sheet. "Download lists.js" on the Pieces page writes this file.\nconst LISTS = [\n${S.lists.map(l => `{"tab": ${JSON.stringify(l.tab)}, "missing": ${l.missing}, "pieces": [\n${l.pieces.map(p => JSON.stringify(p)).join(',\n')}\n]}`).join(',\n')}\n];\n`); b.textContent = t;
}

/* ---------- test ---------- */
const near = (a, b) => { if (a === b) return true; if (Math.abs(a.length - b.length) > 2 || a.length < 4) return false; let p = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = q; } return p[b.length] <= (a.length > 6 ? 2 : 1); };
const okComposer = (g, p) => { const last = plain(p.composer).split(' ').filter(x => x.length > 2 && x !== 'des').pop() || plain(p.composer); return plain(g).split(' ').some(w => near(w, last)); };
const okPiece = (g, p) => { const gw = plain(g).split(' ').filter(w => w && !['the', 'in', 'no', 'mvt', 'movement', 'of', 'a', 'op'].includes(w)), tw = plain(p.title).split(' '); const hit = gw.filter(w => tw.some(t => near(w, t))).length; const nums = gw.filter(w => /^\d+$/.test(w)); return gw.length > 0 && hit / gw.length >= .6 && nums.every(n => tw.includes(n)); };
const okEra = (g, p) => g === p.era || !!Object.entries(BOTH).find(([c, l]) => plain(p.composer).split(' ').includes(c) && l.includes(g) && l.includes(p.era));
const okLead = (g, p) => { const a = plain(g), f = s => s.replace(/s$/, ''); return !!a && plain(p.lead).split(' ').some(w => w.length > 3 && a.split(' ').some(x => near(f(x), f(w)))); };
function older(l, n) {
  const w = p => { const h = S.log.filter(x => x.id === p.id), last = h.at(-1); return !last ? 4 : (last.ok ? 1 : 5) + Math.min(6, (Date.now() - last.at) / 6048e5) * .5; };
  return l.map(p => [Math.random() ** (1 / w(p)), p]).sort((a, b) => b[0] - a[0]).slice(0, n).map(x => x[1]);
}
function vTest(w) {
  const pl = ready(planned()); if (!pl.length) return empty();
  const ws = pl.map(p => p.week), t = Math.max(1, weekNow()), week = ws.includes(w) ? w : Math.max(...ws.filter(x => x <= t), 0) || Math.min(...ws);
  round('test', [...shuffle(pl.filter(p => p.week === week)), ...older(pl.filter(p => p.week < week), 10)]);
}
function vUnseen() {
  const l = ready(unseen());
  if (!l.length) { idle(); return html('<h1 class="huge" style="font-size:clamp(64px,7vw,104px)">Wildcard</h1><div class="stack"><p>Add pieces that aren’t on your plan. Names stay hidden until you hear them.</p><a class="pill main" href="#add">Add</a></div>'); }
  idle(); setup('Wildcard', 'Pieces that aren’t on your plan. Up to 10 a round.', 'startwild', null, listNames().filter(n => l.some(p => p.lists.includes(n)) && n !== 'Plan'));
}
const fresh = p => S.log.filter(x => x.id === p.id).length * 2 + (S.heard[p.id] ? 1 : 0); // least heard first
function startWild() { const l = pool(p => p.unseen).sort((a, b) => fresh(a) - fresh(b)).slice(0, 10); if (!l.length) return none(); round('unseen', l); }
const none = () => { $('#setuperr').textContent = 'Pick a list.'; };
function vList(n) {
  const l = shuffle(ready(all()).filter(p => p.lists.includes(n))).sort((a, b) => fresh(a) - fresh(b)).slice(0, 10); if (!l.length) { location.hash = 'pieces'; return; } round('test', l);
}
function round(mode, deck) { G = { mode, deck, i: 0, res: [] }; ask(); }
function ask() {
  const p = G.deck[G.i], un = G.mode === 'unseen', f = (n, t) => `<label>${t}<input name="${n}" autocomplete="off"></label>`; G.p = p; G.g = {}; split('shut');
  html(`<form data-f="guess" id="guess" class="stack">${un ? '' : f('piece', 'Piece')}${f('composer', 'Composer')}${un ? f('lead', 'Instruments, main one first') + f('why', 'Two clues') : ''}${!p.era ? '' : `<div class="row" role="group" aria-label="Era">${ERAS.map(e => `<button type="button" data-a="era" data-e="${e}" aria-pressed="false">${e.replace(' on', '')}</button>`).join('')}</div>`}</form>
  <div class="stack" style="gap:34px"><p class="huge" style="font-weight:500">${G.i + 1}<span>/${G.deck.length}</span></p><div class="row"><button class="main" form="guess">Open</button><button class="text" style="padding:0 14px" data-a="quit">Stop</button></div></div>`);
  play(p, 'random'); if (innerWidth > 900) V.querySelector('input').focus({ preventScroll: true });
}
function marked() {
  const p = G.p, g = G.g, un = G.mode === 'unseen';
  G.m = { piece: un ? null : okPiece(g.piece, p), composer: okComposer(g.composer, p), era: p.era ? okEra(g.era, p) : null, lead: un ? okLead(g.lead, p) : null };
  const b = (k, t, v) => `<button data-a="mark" data-k="${k}" data-t="${t}" aria-pressed="${G.m[k]}" title="You said: ${esc(v || 'nothing')}">${t} ${G.m[k] ? '✓' : '✗'}</button>`;
  curtain('open');
  html(answer(p, `<div class="stack"><div class="row marks">${un ? '' : b('piece', 'Piece', g.piece)}${b('composer', 'Composer', g.composer)}${p.era ? b('era', 'Era', g.era) : ''}${un ? b('lead', 'Lead', g.lead) : ''}</div><button class="main" data-a="next">${G.i + 1 < G.deck.length ? 'Next' : 'Finish'}</button></div>`)); scrollTo(0, 0);
}
function next() {
  const { p, g, m } = G, ok = G.mode === 'unseen' ? m.composer : m.piece && m.composer;
  G.res.push({ p, g, m, ok }); S.log.push({ at: Date.now(), id: p.id, mode: G.mode, ok: !!ok }); save(); scrollTo(0, 0);
  ++G.i < G.deck.length ? ask() : summary();
}
function summary() {
  const r = G.res, un = G.mode === 'unseen', c = k => r.filter(x => x.m[k]).length, n = un ? c('era') : r.filter(x => x.ok).length;
  if (!r.length) { location.hash = 'home'; return; }
  idle(); const cell = s => String(s ?? '').replace(/[\t\n"]/g, ' '), wk = Math.max(0, weekNow());
  G.tsv = r.map(({ p, g, m }) => [wk, g.era, g.composer, g.lead, g.why, okEra(g.era, p) ? g.era : p.era, p.composer, p.title, m.lead ? 'TRUE' : 'FALSE'].map(cell).join('\t')).join('\n');
  html(`<div class="short">${r.map(({ p, ok }) => `<div class="piece"><span class="what" style="font-size:18px"><a href="#listen-${esc(p.id)}">${esc(p.title)}</a></span><span class="${ok ? 'soft' : 'err'}">${ok ? '✓' : '✗'}</span></div>`).join('')}</div>
  <div class="stack" style="gap:30px"><p class="huge" style="font-weight:500">${n}<span>/${r.length}</span></p>${un ? `<p class="soft">Eras ${n}. Composers ${c('composer')}. Lead instruments ${c('lead')}.</p>` : ''}<div class="row">${un ? '<button data-a="tsv">Copy for sheet</button>' : ''}<a class="pill main" href="#home">Done</a></div></div>`);
}

/* ---------- games ---------- */
function vGames() { idle(); html('<div></div><div class="games"><a href="#timeline">Timeline</a><a href="#buzzer">Buzzer</a><a href="#bingo">Bingo</a><a href="#wildcard">Wildcard</a></div>'); }
const picked = p => p.lists.some(n => !S.off[n]);
const pool = (f = () => true) => shuffle(ready(all()).filter(p => f(p) && picked(p))); // from the lists switched on
const pills = names => names.length < 2 ? '' : `<div><p class="soft" style="margin-bottom:8px">Lists</p><div class="row" role="group" aria-label="Lists">${names.map(n => `<button type="button" data-a="list" data-n="${esc(n)}" aria-pressed="${!S.off[n]}">${esc(n)}</button>`).join('')}</div></div>`;
const setup = (name, how, f, d, names = listNames()) => html(`<form data-f="${f}" id="setup" class="stack"><p>${how}</p>${d ? `<label>Players<input id="players" value="${esc((S.names.length >= d.length ? S.names : d).join(', '))}"></label>` : ''}${pills(names)}<p class="err" id="setuperr" role="alert"></p></form><div class="stack" style="gap:30px"><h1 class="huge" style="font-size:clamp(64px,7vw,104px)">${name}</h1><button class="main" form="setup">Start</button></div>`);
const getNames = () => { S.names = $('#players').value.split(',').map(s => s.trim()).filter(Boolean).slice(0, 8); save(); return S.names.length ? S.names : ['Me']; };
const again = h => `<a class="pill main" href="#${h}" data-a="reload">Again</a>`;

function vTimeline() { if (ready(all()).filter(p => yearOf(p.year)).length < 2) return empty(); idle(); setup('Timeline', 'Put each piece in year order. First to 10.', 'starttl', ['Me']); }
function startTl(ns) {
  const d = pool().filter(p => yearOf(p.year)); if (d.length < ns.length + 1) { $('#setuperr').textContent = `Needs ${ns.length + 1} pieces with years. Pick more lists.`; return; }
  G = { mode: 'timeline', who: ns.map(n => ({ n, line: [d.pop()] })), deck: d, t: 0 }; tlTurn();
}
const tcard = p => `<div class="tcard"><b>${esc(p.year)}</b><span>${esc(p.title)}<br><span class="soft">${esc(p.composer)}</span></span></div>`;
function tlTurn() {
  const best = Math.max(...G.who.map(w => w.line.length)), solo = G.who.length === 1; scrollTo(0, 0);
  if (!G.deck.length || (G.t % G.who.length === 0 && best >= 10)) {
    const win = G.who.filter(w => w.line.length === best); idle();
    return html(`<div class="stack">${G.who.map(w => `<div class="line">${solo ? '' : `<h2>${esc(w.n)}, ${w.line.length}</h2>`}${w.line.map(tcard).join('')}</div>`).join('')}</div><div class="stack" style="gap:30px"><p class="huge" style="font-weight:500">${best}</p>${solo ? '' : `<h2>${esc(win.map(w => w.n).join(' and '))}</h2>`}${again('timeline')}</div>`);
  }
  const w = G.who[G.t % G.who.length], slot = (i, t) => `<button class="slot" data-a="slot" data-i="${i}" aria-label="${esc(t)}">Here</button>`; G.p = G.deck.pop(); split('shut');
  html(`<div class="line">${w.line.map((p, i) => slot(i, 'Before ' + p.title) + tcard(p)).join('')}${slot(w.line.length, 'After ' + w.line.at(-1).title)}</div><div class="stack">${solo ? '' : `<h1>${esc(w.n)}</h1>`}<p class="soft">${G.deck.length} left. ${solo ? `${w.line.length} placed.` : G.who.map(x => `${esc(x.n)} ${x.line.length}`).join(', ')}</p></div>`);
  play(G.p, 'random');
}
function place(i) {
  const w = G.who[G.t % G.who.length], p = G.p, y = yearOf(p.year), a = w.line[i - 1], b = w.line[i];
  const ok = (!a || yearOf(a.year) <= y + slack(p.year) + slack(a.year)) && (!b || yearOf(b.year) >= y - slack(p.year) - slack(b.year));
  if (ok) w.line.splice(i, 0, p); G.t++; curtain('open'); html(answer(p, `<button class="main" style="align-self:flex-start" data-a="tlnext">Next</button>`, `<p class="${ok ? 'soft' : 'err'}">${ok ? 'Right' : 'Wrong'}</p>`)); scrollTo(0, 0);
}

const KEYS = ['q', 'p', 'z', 'm', 'r', 'u', 'c', 'n'];
function vBuzzer() { if (!ready(all()).length) return empty(); idle(); setup('Buzzer', 'Buzz, answer out loud, then open.', 'startbz', ['Player 1', 'Player 2']); }
function bzTurn() {
  scrollTo(0, 0); if (!G.deck.length) { idle(); return html(`<div class="short">${[...G.who].sort((a, b) => b.s - a.s).map(w => `<div class="piece"><span class="what">${esc(w.n)}</span><span class="what">${w.s}</span></div>`).join('')}</div>${again('buzzer').replace('class="', 'style="align-self:flex-start" class="')}`); }
  G.p = G.deck.pop(); G.out = []; G.in = null; split('shut'); play(G.p, 'random'); pads();
}
function pads() {
  const b = G.in != null;
  html(`<div class="pads">${G.who.map((w, i) => `<button data-a="buzz" data-i="${i}" class="${G.in === i ? 'in' : ''}" ${b && G.in !== i || G.out.includes(i) ? 'disabled' : ''}>${esc(w.n)}<small>${w.s} · ${KEYS[i].toUpperCase()}</small></button>`).join('')}</div><div class="row">${b ? '<button data-a="wrong">Wrong</button>' : ''}<button class="main" data-a="bzreveal">Open</button></div>`);
}
function buzz(i) { if (G?.mode !== 'buzzer' || G.in != null || G.out.includes(i) || !G.who[i] || isOpen()) return; G.in = i; try { yt.pauseVideo(); } catch {} pads(); }

const CATS = ['Composer', 'Era', 'Piece', 'Year within 20', 'Lead instrument'];
function vBingo() {
  if (!ready(all()).length) return empty(); idle(); const url = location.href.split('#')[0] + '#card';
  setup('Bingo', 'Scan the QR code to create a bingo card.<br>If you correctly identify a square, you get to mark it off.<br>You can only mark off one square per piece, and first to five in a row wins!', 'startbingo'); $('#setup').insertAdjacentHTML('beforeend', `<div id="qr"></div><a class="soft" style="overflow-wrap:anywhere" href="#card" target="_blank">${esc(url)}</a>`);
  const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js'; s.onload = () => { const q = qrcode(0, 'M'); q.addData(url); q.make(); if ($('#qr')) $('#qr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 0 }); }; document.head.append(s);
}
function bingoTurn() { if (!G.deck.length) G.deck = pool(); G.p = G.deck.pop(); G.n++; split('shut'); html(`<div></div><div class="stack" style="gap:30px"><h1 class="huge">${G.n}</h1><button class="main" data-a="bgreveal">Open</button></div>`); play(G.p, 'random'); scrollTo(0, 0); }
function vCard() {
  wide(); if (!S.card) S.card = { c: shuffle([...Array(25).keys()].map(i => i % 5)), on: [] };
  const on = new Set(S.card.on), L = [0, 1, 2, 3, 4], lines = [...L.map(r => L.map(c => r * 5 + c)), ...L.map(c => L.map(r => r * 5 + c)), L.map(i => i * 6), L.map(i => 4 + i * 4)], win = lines.some(l => l.every(i => on.has(i)));
  html(`<h1>${win ? 'Bingo' : 'Card'}</h1><div class="grid gap">${S.card.c.map((c, i) => `<button class="c${c}" data-a="cell" data-i="${i}" aria-pressed="${on.has(i)}">${CATS[c]}</button>`).join('')}</div><button class="gap" data-a="newcard">New card</button>`); save();
}

/* ---------- events ---------- */
const acts = {
  pp: () => playing() ? yt.pauseVideo() : yt?.playVideo?.(), peek: () => { trouble(''); curtain('open'); },
  spot: () => now && play(now, 'random'), top: () => now && play(now), bit: () => now && play(now, spot),
  seek: b => { yt?.seekTo?.(+b.dataset.t, true); yt?.playVideo?.(); },
  delnote: b => { S.gone['n' + b.dataset.n] = 1; S.notes = S.notes.filter(n => n.at != b.dataset.n); save(); $('#notes').innerHTML = noteList(G.p); },
  edit: b => vEdit(b.dataset.id), topieces: vPieces, del: b => { if (confirm('Delete this piece?')) { S.gone[b.dataset.id] = Date.now(); delete S.pieces[b.dataset.id]; save(); vPieces(); } },
  list: b => { const n = b.dataset.n; S.off[n] ? delete S.off[n] : S.off[n] = 1; save(); b.setAttribute('aria-pressed', !S.off[n]); $('#setuperr').textContent = ''; },
  heads: async b => { try { await navigator.clipboard.writeText('Piece\tComposer\tYear\tEra\tYouTube'); b.textContent = 'Copied'; } catch { b.textContent = 'Piece, Composer, Year, Era, YouTube'; } },
  unlink: () => { S.sheet = ''; S.lists = []; save(); vAdd(); },
  refresh: async b => { b.textContent = 'Updating...'; try { await syncSheet(); vPieces(); } catch { b.textContent = 'Couldn’t read the sheet'; } },
  showun: () => { showUn = !showUn; vPieces(); }, export: exportFile, exportlists: exportLists,
  era: b => { G.g.era = b.dataset.e; V.querySelectorAll('[data-a=era]').forEach(x => x.setAttribute('aria-pressed', x === b)); },
  mark: b => { const k = b.dataset.k, v = G.m[k] = !G.m[k]; b.setAttribute('aria-pressed', v); b.textContent = `${b.dataset.t} ${v ? '✓' : '✗'}`; }, next, quit: summary,
  tsv: async b => { try { await navigator.clipboard.writeText(G.tsv); b.textContent = 'Copied'; } catch { b.parentNode.insertAdjacentHTML('beforebegin', `<pre>${esc(G.tsv)}</pre>`); } },
  slot: b => place(+b.dataset.i), tlnext: tlTurn, reload: () => route(),
  buzz: b => buzz(+b.dataset.i), wrong: () => { G.out.push(G.in); G.in = null; pads(); G.out.length < G.who.length ? yt?.playVideo?.() : acts.bzreveal(); },
  bzreveal: () => { const w = G.who[G.in]; curtain('open'); yt?.playVideo?.(); html(answer(G.p, `<div class="stack">${w ? `<p>${esc(w.n)} got</p><div class="row marks">${['Composer', 'Piece', 'Era'].map(k => `<button data-a="pt" aria-pressed="false">${k}</button>`).join('')}</div>` : ''}<div class="row"><button class="main" data-a="bznext">Next</button><button class="text" style="padding:0 14px" data-a="bzend">Finish</button></div></div>`)); scrollTo(0, 0); },
  pt: b => { const v = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', v); G.who[G.in].s += v ? 1 : -1; }, bznext: bzTurn, bzend: () => { G.deck = []; bzTurn(); },
  bgreveal: () => { curtain('open'); html(answer(G.p, '<button class="main" style="align-self:flex-start" data-a="bgnext">Next</button>')); scrollTo(0, 0); }, bgnext: bingoTurn,
  cell: b => { const i = +b.dataset.i, o = S.card.on; o.includes(i) ? o.splice(o.indexOf(i), 1) : o.push(i); vCard(); V.querySelector(`[data-i="${i}"]`).focus(); }, newcard: () => { S.card = null; vCard(); }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) acts[b.dataset.a]?.(b); });
const forms = {
  note: () => { const i = $('#notetext'), t = Math.floor(yt?.getCurrentTime?.() || 0); if (!i.value.trim()) return i.focus(); S.notes.push({ piece: G.p.id, t, text: i.value.trim(), at: Date.now() }); save(); i.value = ''; $('#notes').innerHTML = noteList(G.p); },
  link: f => { const i = f.querySelector('input'), y = parseYt(i.value); if (!y) { i.setCustomValidity('Paste a YouTube video link'); i.reportValidity(); i.oninput = () => i.setCustomValidity(''); return; } put({ ...byId(f.dataset.id), ...y }); save(); const at = scrollY; vPieces(); scrollTo(0, at); },
  edit: f => { const p = fromForm(f, byId(f.dataset.id)); if (p) { put(p); save(); vPieces(); } },
  one: f => { const p = fromForm(f); if (!p) return; if (byId(idOf(p))) { $('#formerr').textContent = 'Already in.'; return; } put(p); save(); vAdd(); $('#formerr').textContent = `${p.title} added.`; },
  paste: () => { const { out, bad } = rowsToPieces(table($('#rows').value, '\t'), $('#pastewhere').value === 'unseen'); $('#pasteout').innerHTML = added(addMany(out), out.length, bad); },
  sheet: pull, guess: f => { Object.assign(G.g, Object.fromEntries(new FormData(f))); marked(); },
  starttl: () => startTl(getNames().slice(0, 6)), startwild: startWild, startbz: () => { if (!pool().length) return none(); G = { mode: 'buzzer', who: getNames().map(n => ({ n, s: 0 })), deck: pool() }; bzTurn(); }, startbingo: () => { if (!pool().length) return none(); G = { mode: 'bingo', deck: pool(), n: 0 }; bingoTurn(); }
};
document.addEventListener('submit', e => { const f = e.target.closest('[data-f]'); if (f) { e.preventDefault(); forms[f.dataset.f](f); } });
document.addEventListener('keydown', e => { if (G?.mode === 'buzzer' && !e.repeat && !/INPUT|TEXTAREA/.test(e.target.tagName)) { const i = KEYS.indexOf(e.key.toLowerCase()); if (i >= 0) buzz(i); } });

const routes = { home: vHome, pieces: vPieces, games: vGames, wildcard: vUnseen, timeline: vTimeline, buzzer: vBuzzer, bingo: vBingo, add: vAdd, card: vCard };
function route() {
  const h = decodeURIComponent(location.hash.slice(1)) || 'home'; stop(); G = null; lastT = 0; scrollTo(0, 0);
  const tab = /^(timeline|buzzer|bingo|wildcard)$/.test(h) ? 'games' : h; document.querySelectorAll('nav a').forEach(a => a.classList.toggle('on', a.hash === '#' + tab));
  if (h === 'home' || h === 'pieces') from = h; else if (!h.startsWith('listen-')) from = 'home';
  if (h.startsWith('listen-')) return vListen(h.slice(7)); if (h.startsWith('list-')) return vList(h.slice(5)); if (/^test/.test(h)) return vTest(+h.split('-')[1]); (routes[h] || vHome)();
}
addEventListener('hashchange', route); route();
// quietly pick up sheet changes, without disturbing a round or a form
if (S.sheet) syncSheet().then(changed => { const h = location.hash.slice(1) || 'home'; if (changed && (h === 'home' || h === 'pieces') && !V.querySelector('form :focus,form[data-f=edit]')) route(); }).catch(() => {});
