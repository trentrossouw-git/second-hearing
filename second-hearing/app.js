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

let S = { pieces: {}, notes: [], gone: {}, log: [], sheet: '', names: [], card: null };
try { S = { ...S, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch {}
let saveFailed = false;
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); saveFailed = false; } catch { saveFailed = true; } };

// pieces.js and this browser's edits, newest wins
function all() {
  const m = {};
  for (const p of PIECES) m[idOf(p)] = { ...p, id: idOf(p) };
  for (const [id, p] of Object.entries(S.pieces)) if (!m[id] || (p.at || 0) >= (m[id].at || 0)) m[id] = { ...p, id };
  return Object.values(m).filter(p => !(S.gone[p.id] >= (p.at || 0)));
}
const byId = id => all().find(p => p.id === id);
const put = p => { const q = { ...p, at: Date.now() }; delete q.id; S.pieces[p.id || idOf(p)] = q; };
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
let yt, ytReady, now = null, wantSeek = null, spot = 0, stall;
const loadYt = () => ytReady ||= new Promise(res => {
  window.onYouTubeIframeAPIReady = () => {
    yt = new YT.Player('yt', { playerVars: { rel: 0, playsinline: 1, origin: location.origin }, events: { onReady: res, onStateChange: onState, onError } });
  };
  const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api';
  s.onerror = () => { ytReady = null; trouble("YouTube didn't load. Check your connection or ad blocker."); }; document.head.append(s);
});
const curtain = open => { $('#theatre').classList.toggle('open', open); lamps(); if (!open) $('#popnote').classList.remove('on'); };
const bill = (big, small = '') => $('#bill').innerHTML = `<b>${esc(big)}</b><span>${esc(small)}</span>`;
function trouble(msg, extra = '') { clearTimeout(stall); $('#trouble') ? $('#trouble').innerHTML = (esc(msg) + ' ' + extra).trim() : 0; }
async function play(p, at) { // at: seconds, or 'random'
  now = p; clearTimeout(stall); controls();
  wantSeek = at === 'random' ? 'random' : null; spot = at === 'random' ? p.start || 0 : at ?? p.start ?? 0;
  const turn = p; await loadYt(); if (now !== turn) return;
  if (wantSeek) yt.mute(); else yt.unMute();
  yt.loadVideoById({ videoId: p.yt, startSeconds: spot });
  stall = setTimeout(() => trouble("Not playing yet.", '<button data-a="peek">Show the video so I can press play</button>'), 8000);
}
function onState(e) {
  if (e.data !== 1) { playBtn(); return; }
  clearTimeout(stall); trouble('');
  if (wantSeek) {
    const s = now.start || 0, end = now.end || yt.getDuration() || 0;
    spot = Math.floor(s + Math.random() * Math.max(0, end - s - 40)); wantSeek = null; yt.seekTo(spot, true); yt.unMute();
  }
  playBtn();
}
function onError(e) {
  const why = { 100: 'This video has been removed or made private.', 101: "YouTube won't play this one here. The owner may not allow it on other sites.", 150: "YouTube won't play this one here. The owner may not allow it on other sites.", 153: 'YouTube needs the site to be opened from a web address, not straight from a file.' }[e.data] || "This video won't play.";
  trouble(why, e.data === 153 ? '' : 'You can swap the link with Edit in the house.');
}
const stop = () => { clearTimeout(stall); now = null; wantSeek = null; try { yt?.stopVideo?.(); } catch {} };
const playing = () => yt?.getPlayerState?.() === 1;
const playBtn = () => { const b = $('#pp'); if (b) b.textContent = playing() ? 'Pause' : 'Play'; };
function controls() {
  lamps();
  $('#controls').innerHTML = now ? `<button id="pp" data-a="pp">Pause</button><button data-a="spot">Another spot</button><button data-a="top">From the top</button><p id="trouble" role="status"></p>` : '';
}
let lastT = 0;
setInterval(() => {
  if (!now || !playing() || wantSeek) return;
  const t = yt.getCurrentTime();
  if (now.end && t >= now.end) { yt.pauseVideo(); return; }
  const nt = $('#notetime'); if (nt) nt.textContent = clock(t);
  if ($('#theatre').classList.contains('open')) {
    const n = notesFor(now.id).filter(n => t >= n.t && t < n.t + 6).pop();
    $('#popnote').textContent = n ? n.text : $('#popnote').textContent; $('#popnote').classList.toggle('on', !!n);
  }
  lastT = t;
}, 400);

/* ---------- shared pieces of page ---------- */
const V = $('#view'); let G = null; // G = current game
function answer(p) {
  const end = t => esc(t).replace(/\.?$/, '.'), cap = t => t[0].toUpperCase() + t.slice(1);
  const band = !p.lead ? (p.inst ? 'Played by ' + end(p.inst) : '') : !p.inst ? esc(p.lead) + ' alone.' : /unaccompanied|varies|version|recording|often|depends/i.test(p.inst + p.lead) ? `${end(p.lead)} ${end(cap(p.inst))}` : `${esc(p.lead)} in front, with ${end(p.inst)}`;
  return `<div class="answer"><div class="top"><div><h1>${esc(p.title)}</h1><p class="by">${esc(fullName(p.composer))}<small id="who"></small></p></div>${face(p.composer)}</div>
  <p>${esc([p.era, p.year].filter(Boolean).join(', '))}. ${band}</p>
  <p class="wiki" id="wiki" data-todo="1">&nbsp;</p>
  <div class="row"><button data-a="again">Play again</button><button data-a="bit">Same spot again</button></div>
  <h3 class="big">My notes</h3><div id="notes">${noteList(p)}</div>
  <form data-f="note" class="row gap"><input id="notetext" aria-label="Note" placeholder="What happens here?" style="flex:1 1 200px;width:auto" autocomplete="off"><button>Add at&nbsp;<span id="notetime">${clock(lastT)}</span></button></form></div>`;
}
const noteList = p => { const l = notesFor(p.id); return l.length ? `<ul class="notes">${l.map(n => `<li><button class="plain" data-a="seek" data-t="${+n.t}">${clock(n.t)}</button><span>${esc(n.text)}</span><button class="plain" data-a="delnote" data-n="${+n.at}" aria-label="Delete note">Delete</button></li>`).join('')}</ul>` : '<p class="soft">None yet. Notes pop up over the video at their time whenever you replay the piece.</p>'; };
function reveal(p) { curtain(true); }
const need = (title, text) => { bill(title); V.innerHTML = `<h1>${esc(title)}</h1><p class="gap">${text}</p><div class="row"><a class="btn main" href="#add">Add pieces</a><a class="btn" href="#programme">Back to the house</a></div>`; };
const stageOn = (on, home) => { $('#stage').hidden = !on; $('#theatre').classList.toggle('home', !!home); };
// footlights: one per piece in a round, otherwise a plain row that comes up with the music
function lamps() {
  const r = G?.res, el = $('#lamps');
  el.innerHTML = r ? G.deck.map((_, i) => `<i class="${r[i] ? r[i].ok ? 'on' : 'miss' : i === G.i ? 'now' : ''}"></i>`).join('') : `<i class="${now ? 'on' : ''}"></i>`.repeat(11);
  if (r) el.setAttribute('aria-label', `${r.filter(x => x.ok).length} right so far`);
}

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
function snip(t, n = 260) { if (t.length <= n) return t.replace(/[.\s]+$/, ''); return t.slice(0, t.lastIndexOf(' ', n)).replace(/[\s,;:.(–-]+$/, ''); }
async function fillWiki(p) {
  const [w, c] = await Promise.all([wikiFor(p), plain(p.composer) === 'anonymous' ? null : wikiGet(fullName(p.composer))]);
  if (G?.p?.id !== p.id || !$('#wiki')) return;
  if (c?.description && /compos|music/i.test(c.description)) $('#who').textContent = c.description;
  const url = w?.content_urls?.desktop?.page, ok = /^https:\/\/en\.wikipedia\.org\//.test(url || '');
  $('#wiki').innerHTML = w?.extract ? `${esc(snip(w.extract))} ... <a href="${esc(ok ? url : wikiUrl(p))}" target="_blank" rel="noopener">read more</a><small>Wikipedia: ${esc(w.title)}, CC BY-SA</small>` : `<a href="${esc(wikiUrl(p))}" target="_blank" rel="noopener">Look it up on Wikipedia</a>`;
}
// any time an answer or a list of pieces appears, load what it needs
new MutationObserver(() => { const r = $('#view'); if (r.querySelector('[data-face]')) hang(r); if ($('#wiki')?.dataset.todo && G?.p) { delete $('#wiki').dataset.todo; fillWiki(G.p); } }).observe($('#view'), { childList: true });

/* ---------- programme ---------- */
function record(id) { const l = S.log.filter(x => x.id === id); return l.length ? `, right ${l.filter(x => x.ok).length} of ${l.length}` : ''; }
function pieceRow(p) {
  const hid = p.unseen && !S.log.some(x => x.id === p.id) && !showUn;
  return `<div class="piece">${hid ? '<div class="face"><span>?</span></div>' : face(p.composer)}<span class="what">${hid ? 'Hidden until you’ve guessed it' : esc(p.title)}<small>${hid ? (p.yt ? 'Ready to play' : 'Needs a recording') : esc([p.composer, p.year].filter(Boolean).join(', ')) + record(p.id)}</small></span>
  <span class="row">${p.yt && !hid ? `<a class="btn" href="#listen-${esc(p.id)}" aria-label="Listen to ${esc(p.title)}">Listen</a>` : ''}<button class="plain" data-a="edit" data-id="${esc(p.id)}">Edit</button></span>
  ${p.yt ? '' : `<form data-f="link" data-id="${esc(p.id)}"><input aria-label="YouTube link" placeholder="Paste a YouTube link"><button>Save</button><a class="btn" href="${esc(findUrl(p))}" target="_blank" rel="noopener">Find one</a></form>`}</div>`;
}
let selWeek = null, showUn = false;
function vProgramme() {
  stageOn(false, true); curtain(false); const nowW = Math.max(1, weekNow()), pl = planned(), un = unseen(), sel = selWeek || nowW;
  const by = {}; for (const p of pl) (by[p.week] ||= []).push({ id: p.id, lit: S.log.some(x => x.id === p.id && x.ok) });
  const l = pl.filter(p => p.week === sel), sunday = new Date(2027, 0, 10 + (nowW - 1) * 7).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const known = Object.values(by).flat().filter(x => x.lit).length, keep = $('.seats')?.scrollLeft;
  V.innerHTML = `<div class="seats">${drawHouse(by, nowW, sel)}</div><div class="foyer"><div>
    ${saveFailed ? '<p class="err">This browser isn’t saving changes. Private windows often block it.</p>' : ''}
    <div class="head"><h1>Week ${sel}</h1><span>${weekDates(sel)}</span></div>${l.length ? l.map(pieceRow).join('') : `<p>Nobody in this box yet.</p><a class="btn main" href="#add">Add week ${sel}’s pieces</a>`}
    ${un.length ? `<section class="week"><div class="head"><h2>Unseen pile</h2><button class="plain" data-a="showun">${showUn ? 'Hide titles' : 'Show titles'}</button></div>${un.map(pieceRow).join('')}</section>` : ''}
    <p class="soft week">${pl.length} piece${pl.length === 1 ? '' : 's'} seated, ${known} known. Name a piece and its composer in a Sunday test and its listener steps into the light.</p></div>
  <aside><div class="bill"><a class="top" href="#test">${sunday}<strong>Sunday<br>test</strong>This week’s pieces and ten older ones</a><a href="#timeline"><strong>Timeline</strong>Put them in year order</a><a href="#unseen"><strong>Unseen</strong>Your extra picks, guessed cold</a><a href="#buzzer"><strong>Buzzer</strong>First to buzz answers</a><a href="#bingo"><strong>Bingo</strong>A card on every phone</a></div>
  <h3 class="big">Save to GitHub</h3><p class="gap soft">Changes live in this browser until you download pieces.js and replace the one in your repo.</p><div class="row"><button data-a="export">Download pieces.js</button></div></aside></div>`;
  const el = $('.seats'), b = el.querySelector(`[data-w="${sel}"]`); el.scrollLeft = keep ?? (b ? b.getBoundingClientRect().left + el.scrollLeft - innerWidth / 2 + 30 : 0);
}
function vListen(id) {
  const p = byId(id); if (!p?.yt) { location.hash = 'programme'; return; }
  stageOn(true); curtain(true); G = { mode: 'listen', p }; bill('Encore', p.unseen ? 'From the unseen pile' : `Week ${p.week}`); V.innerHTML = answer(p); play(p);
}
function vEdit(id) {
  const p = byId(id); stageOn(false); stop();
  V.innerHTML = `<h1>Edit piece</h1><form data-f="edit" data-id="${esc(id)}" class="gap">${fields(p)}<div class="row gap"><button class="main">Save</button><a class="btn" href="#programme" data-a="home">Cancel</a><button type="button" class="plain" data-a="del" data-id="${esc(id)}">Delete piece</button></div></form>`;
}
const fields = (p = {}) => `<div class="two">
  <label>Piece<input name="title" required value="${esc(p.title)}"></label><label>Composer<input name="composer" required value="${esc(p.composer)}"></label>
  <label>Year<input name="year" value="${esc(p.year)}" placeholder="1787, c. 1720, late 1600s"></label><label>Era<select name="era">${ERAS.map(e => `<option${e === p.era ? ' selected' : ''}>${e}</option>`).join('')}</select></label>
  <label>Where it goes<select name="where"><option value="plan">My weekly plan</option><option value="unseen"${p.unseen ? ' selected' : ''}>Unseen pile</option></select></label><label>Week<input name="week" type="number" min="1" max="53" value="${esc(p.week || nextWeek())}"></label>
  <label>YouTube link<input name="yt" value="${esc(p.yt ? 'https://youtu.be/' + p.yt : '')}"></label><div class="two" style="grid-template-columns:1fr 1fr"><label>Starts at<input name="start" value="${p.start ? clock(p.start) : ''}" placeholder="0:00"></label><label>Ends at<input name="end" value="${p.end ? clock(p.end) : ''}" placeholder="End"></label></div>
  <label>Lead instrument<input name="lead" value="${esc(p.lead)}" placeholder="Fills in for pieces on your plan"></label><label>Other instruments<input name="inst" value="${esc(p.inst)}"></label>
  <label>Wikipedia article<input name="wiki" value="${esc(p.wiki)}" placeholder="Title or link"></label></div><p class="err" id="formerr" role="alert"></p>`;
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
  stageOn(false); stop(); const n = nextWeek();
  V.innerHTML = `<h1>Add pieces</h1><div class="two gap"><section><h2>Paste rows</h2><p class="gap">Copy the week’s rows from your Pieces tab, Week column through Era, and paste them here.</p>
  <form data-f="paste"><label>Rows<textarea id="rows" rows="6" required></textarea></label><label class="gap">Where they go<select id="pastewhere"><option value="plan">My weekly plan</option><option value="unseen">Unseen pile</option></select></label><div class="row gap"><button class="main">Add these</button></div><p id="pasteout" role="status"></p></form></section>
  <section><h2>Pull from the sheet</h2><p class="gap">Needs the sheet shared as “anyone with the link can view”. Open the Pieces tab and paste its address.</p>
  <form data-f="sheet"><label>Sheet link<input id="sheet" required value="${esc(S.sheet)}"></label><label class="gap">Week<input id="sheetweek" type="number" min="1" max="53" value="${n}"></label><div class="row gap"><button class="main">Pull this week</button></div><p id="sheetout" role="status"></p></form></section></div>
  <section class="big"><h2>One at a time</h2><form data-f="one" class="gap">${fields()}<div class="row gap"><button class="main">Add piece</button></div></form></section>`;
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
function addMany(l) { let n = 0; for (const p of l) { if (byId(idOf(p))) continue; put(p); n++; if (p.week) selWeek = p.week; } save(); return n; }
const added = (n, l, bad) => `${n} added${l - n ? `, ${l - n} already there` : ''}${bad ? `, ${bad} row${bad > 1 ? 's' : ''} skipped (needs week, piece, composer and a known era)` : ''}. ${n ? '<a href="#programme">Add their recordings</a>' : ''}`;
async function pull() {
  const url = $('#sheet').value, w = +$('#sheetweek').value, id = (url.match(/\/d\/([\w-]{20,})/) || [])[1], gid = (url.match(/gid=(\d+)/) || [])[1] || 0, o = $('#sheetout');
  if (!id) { o.textContent = 'That isn’t a Google Sheets link.'; return; }
  S.sheet = url; save(); o.textContent = 'Fetching…';
  for (const path of [`export?format=csv&gid=${gid}`, `gviz/tq?tqx=out:csv&gid=${gid}`]) try {
    const r = await fetch(`https://docs.google.com/spreadsheets/d/${id}/${path}`), t = await r.text();
    if (!r.ok || /^\s*</.test(t)) continue;
    const { out } = rowsToPieces(table(t, ',')), l = out.filter(p => p.week === w);
    o.innerHTML = l.length ? added(addMany(l), l.length, 0) : `No rows for week ${w} on that tab. Is the link from the Pieces tab?`; return;
  } catch {}
  o.textContent = 'Couldn’t read the sheet. Check it’s shared by link, or paste the rows instead.';
}
function exportFile() {
  const ps = all().map(({ id, ...p }) => JSON.stringify(p)).join(',\n'), ids = new Set(all().map(p => p.id));
  const ns = [...ids].flatMap(notesFor).map(n => JSON.stringify(n)).join(',\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([`// Your pieces and notes. The site's "Download pieces.js" button writes this file for you.\nconst PIECES = [\n${ps}\n];\nconst NOTES = [\n${ns}\n];\n`], { type: 'text/javascript' }));
  a.download = 'pieces.js'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
}

/* ---------- Sunday test and unseen ---------- */
const near = (a, b) => { if (a === b) return true; if (Math.abs(a.length - b.length) > 2 || a.length < 4) return false; let p = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = q; } return p[b.length] <= (a.length > 6 ? 2 : 1); };
const okComposer = (g, p) => { const last = plain(p.composer).split(' ').filter(x => x.length > 2 && x !== 'des').pop() || plain(p.composer); return plain(g).split(' ').some(w => near(w, last)); };
const okPiece = (g, p) => { const gw = plain(g).split(' ').filter(w => w && !['the', 'in', 'no', 'mvt', 'movement', 'of', 'a', 'op'].includes(w)), tw = plain(p.title).split(' '); const hit = gw.filter(w => tw.some(t => near(w, t))).length; const nums = gw.filter(w => /^\d+$/.test(w)); return gw.length > 0 && hit / gw.length >= .6 && nums.every(n => tw.includes(n)); };
const okEra = (g, p) => g === p.era || !!Object.entries(BOTH).find(([c, l]) => plain(p.composer).split(' ').includes(c) && l.includes(g) && l.includes(p.era));
const okLead = (g, p) => { const a = plain(g), f = s => s.replace(/s$/, ''); return !!a && plain(p.lead).split(' ').some(w => w.length > 3 && a.split(' ').some(x => near(f(x), f(w)))); };

function vTest() {
  stageOn(true); curtain(false); stop(); controls(); const pl = ready(planned());
  if (!pl.length) return need('Sunday test', 'None of your plan has a recording yet.');
  const weeks = [...new Set(pl.map(p => p.week))].sort((a, b) => a - b), cur = weeks.filter(w => w <= Math.max(1, weekNow())).pop() || weeks[0];
  bill('Sunday test', 'Curtain stays down until you answer');
  const count = w => { const a = pl.filter(p => p.week === w).length, b = Math.min(10, pl.filter(p => p.week < w).length); return `${a} from week ${w}${b ? `, then ${b} older, leaning towards ones you’ve missed or haven’t heard lately` : ''}. Each starts at a random spot.`; };
  V.innerHTML = `<h1>Sunday test</h1><form data-f="starttest" class="gap"><label style="max-width:260px">Week<select id="tw">${weeks.map(w => `<option value="${w}"${w === cur ? ' selected' : ''}>Week ${w}</option>`).join('')}</select></label><p class="gap" id="tc">${count(cur)}</p><button class="main">Start</button></form>`;
  $('#tw').onchange = e => $('#tc').textContent = count(+e.target.value);
}
function vUnseen() {
  stageOn(true); curtain(false); stop(); controls(); const l = ready(unseen());
  if (!l.length) return need('Unseen', 'The pile is empty. Add pieces outside your plan and choose “Unseen pile”. Titles stay hidden in the house, so a friend can paste in a list without spoiling it.');
  const tried = id => S.log.filter(x => x.id === id).length, fresh = l.filter(p => !tried(p.id)).length;
  bill('Unseen', 'Era, composer, instruments, two clues');
  V.innerHTML = `<h1>Unseen</h1><p class="gap">${fresh} of ${l.length} not guessed yet. Those come first, 10 a round.</p><button class="main" data-a="startunseen">Start</button>`;
}
// older pieces: recent misses, never-tested and long-unheard ones are likelier, but it's still a draw
function older(l, n) {
  const w = p => { const h = S.log.filter(x => x.id === p.id), last = h.at(-1); return !last ? 4 : (last.ok ? 1 : 5) + Math.min(6, (Date.now() - last.at) / 6048e5) * .5; };
  return l.map(p => [Math.random() ** (1 / w(p)), p]).sort((a, b) => b[0] - a[0]).slice(0, n).map(x => x[1]);
}
function startRound(mode, deck, week) { G = { mode, deck, week, i: 0, res: [] }; ask(); }
function ask() {
  const p = G.deck[G.i], un = G.mode === 'unseen'; G.p = p; G.g = {}; curtain(false);
  lamps(); bill(`${G.i + 1} of ${G.deck.length}`, un ? 'Unseen' : p.week === G.week ? 'This week' : 'An older one');
  V.innerHTML = `<form data-f="guess"><div class="two">${un ? '' : '<label>Piece<input name="piece" autocomplete="off"></label>'}<label>Composer<input name="composer" autocomplete="off"></label>${un ? '<label>Instruments, main one first<input name="lead" autocomplete="off"></label><label>Two clues<input name="why" autocomplete="off"></label>' : ''}</div>
  <div class="row gap" role="group" aria-label="Era">${ERAS.map(e => `<button type="button" data-a="era" data-e="${e}" aria-pressed="false">${e}</button>`).join('')}</div><div class="row gap"><button class="main">Raise the curtain</button><button type="button" class="plain" data-a="quit">Stop here</button></div></form>`;
  play(p, 'random'); V.querySelector('input').focus({ preventScroll: true });
}
function marked() {
  const p = G.p, g = G.g, un = G.mode === 'unseen';
  G.m = { piece: un ? null : okPiece(g.piece, p), composer: okComposer(g.composer, p), era: okEra(g.era, p), lead: un ? okLead(g.lead, p) : null };
  const line = (k, label, v) => `<div class="line"><span class="soft">${label}</span><span>${esc(v || 'Blank')}</span><button data-a="mark" data-k="${k}" aria-pressed="${G.m[k]}">${G.m[k] ? 'Right' : 'Wrong'}</button></div>`;
  reveal(p);
  V.innerHTML = `<div class="marks">${un ? '' : line('piece', 'Piece', g.piece)}${line('composer', 'Composer', g.composer)}${line('era', 'Era', g.era)}${un ? line('lead', 'Lead', g.lead) : ''}<div class="row gap"><button class="main" data-a="next">${G.i + 1 < G.deck.length ? 'Next' : 'Finish'}</button><span class="soft">Tap a mark to change it.</span></div></div>${answer(p)}`;
  scrollTo({ top: 0, behavior: 'smooth' });
}
function next() {
  const { p, g, m } = G, ok = G.mode === 'unseen' ? m.composer : m.piece && m.composer;
  G.res.push({ p, g, m, ok }); S.log.push({ at: Date.now(), id: p.id, mode: G.mode, ok: !!ok }); save();
  ++G.i < G.deck.length ? ask() : summary();
}
function summary() {
  stop(); controls(); curtain(false); const r = G.res, n = r.filter(x => x.ok).length, un = G.mode === 'unseen', c = k => r.filter(x => x.m[k]).length;
  if (!r.length) { location.hash = 'programme'; return; }
  bill('Fin', `${r.length} piece${r.length > 1 ? 's' : ''} played`); const cell = s => String(s ?? '').replace(/[\t\n"]/g, ' ');
  const wk = Math.max(0, weekNow());
  G.tsv = r.map(({ p, g, m }) => [wk, g.era, g.composer, g.lead, g.why, okEra(g.era, p) ? g.era : p.era, p.composer, p.title, m.lead ? 'TRUE' : 'FALSE'].map(cell).join('\t')).join('\n');
  V.innerHTML = `<p class="tally">${un ? c('era') : n} / ${r.length}</p><p>${un ? `Eras right. Composer ${c('composer')}, lead instrument ${c('lead')}.` : `For your Weeks tab: Cards right ${n}, Cards tested ${r.length}. Eras right: ${c('era')}.`}</p>
  ${un ? '<div class="row"><button class="main" data-a="tsv">Copy rows for Blind guesses</button></div>' : ''}
  <section class="week"><h2>How it went</h2>${r.map(({ p, g, ok }) => `<div class="piece">${face(p.composer)}<span class="what">${esc(p.title)}<small>${esc(p.composer)}. ${ok ? 'Right' : `You said: ${esc([g.piece, g.composer].filter(Boolean).join(', ') || 'nothing')}`}</small></span><a class="btn" href="#listen-${esc(p.id)}">Listen</a></div>`).join('')}</section>`;
}

/* ---------- games ---------- */
const pool = () => shuffle(ready(all()).filter(p => !p.unseen || S.log.some(x => x.id === p.id)));
const names = (min, d) => `<label style="max-width:520px">Players, separated by commas<input id="players" value="${esc((S.names.length >= min ? S.names : d).join(', '))}"></label>`;
const getNames = () => { S.names = $('#players').value.split(',').map(s => s.trim()).filter(Boolean).slice(0, 8); save(); return S.names.length ? S.names : ['Me']; };

function vTimeline() {
  stageOn(true); curtain(false); stop(); controls(); const l = pool().filter(p => yearOf(p.year));
  if (l.length < 2) return need('Timeline', 'You need at least two pieces with a recording and a year.');
  bill('Timeline', 'Earlier or later?');
  V.innerHTML = `<h1>Timeline</h1><p class="gap">Listen, then put the piece in the right gap. Right ones stay on your line. First to 10 wins, or the longest line when the ${l.length} pieces run out.</p><form data-f="starttl">${names(1, ['Me'])}<button class="main gap">Start</button></form>`;
}
function startTl(ns) {
  const d = pool().filter(p => yearOf(p.year)); if (d.length < ns.length + 1) { V.insertAdjacentHTML('beforeend', `<p class="err gap">${ns.length} players need at least ${ns.length + 1} pieces.</p>`); return; }
  G = { mode: 'timeline', who: ns.map(n => ({ n, line: [d.pop()] })), deck: d, t: 0 }; tlTurn();
}
const tcard = p => `<div class="tcard"><b>${esc(p.year)}</b>${esc(p.title)}<br><i>${esc(p.composer)}</i></div>`;
function tlTurn() {
  const best = Math.max(...G.who.map(w => w.line.length)), round = G.t % G.who.length === 0;
  if (!G.deck.length || (round && best >= 10)) { stop(); controls(); curtain(false); bill('Fin'); const win = G.who.filter(w => w.line.length === best);
    V.innerHTML = `<p class="tally">${best}</p><h1>${G.who.length > 1 ? esc(win.map(w => w.n).join(' and ')) + (win.length > 1 ? ' tie' : ' wins') : 'pieces in order'}</h1>${G.who.map(w => `<section class="week"><h2>${esc(w.n)}<small>${w.line.length}</small></h2><div class="slots">${w.line.map(tcard).join('')}</div></section>`).join('')}<div class="row gap"><a class="btn main" href="#timeline" data-a="reload">Play again</a></div>`; return; }
  const w = G.who[G.t % G.who.length]; G.p = G.deck.pop(); curtain(false); bill(w.n, 'Where does this one go?');
  V.innerHTML = `<h2>${esc(w.n)}’s line</h2><div class="slots">${w.line.map((p, i) => `<button data-a="slot" data-i="${i}" aria-label="Place before ${esc(p.title)}">+</button>${tcard(p)}`).join('')}<button data-a="slot" data-i="${w.line.length}" aria-label="Place last">+</button></div><p class="soft">${G.deck.length} left after this. ${G.who.map(x => `${esc(x.n)} ${x.line.length}`).join(', ')}</p>`;
  play(G.p, 'random');
}
function place(i) {
  const w = G.who[G.t % G.who.length], p = G.p, y = yearOf(p.year), a = w.line[i - 1], b = w.line[i];
  const ok = (!a || yearOf(a.year) <= y + slack(p.year) + slack(a.year)) && (!b || yearOf(b.year) >= y - slack(p.year) - slack(b.year));
  if (ok) w.line.splice(i, 0, p); G.t++; reveal(p);
  V.innerHTML = `<div class="marks"><h2>${ok ? 'Right place' : 'Wrong place'}</h2><div class="row gap"><button class="main" data-a="tlnext">Next</button></div></div>${answer(p)}`;
}

const KEYS = ['q', 'p', 'z', 'm', 'r', 'u', 'c', 'n'];
function vBuzzer() {
  stageOn(true); curtain(false); stop(); controls(); const l = pool(); if (!l.length) return need('Buzzer', 'No pieces have a recording yet.');
  bill('Buzzer', 'Hands on keys'); V.innerHTML = `<h1>Buzzer</h1><p class="gap">One screen. Tap your pad or press your key, say your answer, then raise the curtain. One point each for composer, piece and era.</p><form data-f="startbz">${names(2, ['Player 1', 'Player 2'])}<button class="main gap">Start</button></form>`;
}
function bzTurn() {
  if (!G.deck.length) { stop(); controls(); curtain(false); bill('Fin'); const o = [...G.who].sort((a, b) => b.s - a.s); V.innerHTML = `<h1>Final scores</h1>${o.map(w => `<div class="piece"><div class="face"><span>${esc(w.n[0])}</span></div><span class="what">${esc(w.n)}<small>${w.s} point${w.s === 1 ? '' : 's'}</small></span></div>`).join('')}<div class="row gap"><a class="btn main" href="#buzzer" data-a="reload">Play again</a></div>`; return; }
  G.p = G.deck.pop(); G.out = []; G.in = null; curtain(false); play(G.p, 'random'); pads();
}
function pads() {
  const b = G.in != null; bill(b ? G.who[G.in].n : 'Listening', b ? 'Your answer?' : 'Buzz when you know it');
  V.innerHTML = `<div class="pads">${G.who.map((w, i) => `<button data-a="buzz" data-i="${i}" class="${G.in === i ? 'in' : ''}" ${b && G.in !== i || G.out.includes(i) ? 'disabled' : ''}>${esc(w.n)}<small>Key ${KEYS[i].toUpperCase()}, ${w.s} point${w.s === 1 ? '' : 's'}</small></button>`).join('')}</div><div class="row gap">${b ? '<button data-a="wrong">Wrong, keep playing</button>' : ''}<button class="main" data-a="bzreveal">${b ? 'Raise the curtain' : 'Nobody knows'}</button></div>`;
}
function buzz(i) { if (G?.mode !== 'buzzer' || G.in != null || G.out.includes(i) || !G.who[i] || $('#theatre').classList.contains('open')) return; G.in = i; try { yt.pauseVideo(); } catch {} pads(); }

const CATS = ['Composer', 'Era', 'Piece', 'Year within 20', 'Lead instrument'];
function vBingo() {
  stageOn(true); curtain(false); stop(); controls(); const l = pool(); if (!l.length) return need('Bingo', 'No pieces have a recording yet.');
  bill('Bingo', 'Five in a row'); const url = location.href.split('#')[0] + '#card';
  V.innerHTML = `<h1>Bingo</h1><p class="gap">Everyone opens a card on their phone. Each round draws a category and plays a piece. Write your answer, and if you’re right, mark one square of that category. Five in a row wins.</p><div class="row"><div id="qr"></div><p style="margin:0">Scan this, or open<br><a href="#card" target="_blank">${esc(url)}</a></p></div><div class="row gap"><button class="main" data-a="startbingo">Start drawing</button></div>`;
  const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js'; s.onload = () => { const q = qrcode(0, 'M'); q.addData(url); q.make(); if ($('#qr')) $('#qr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 4 }); }; document.head.append(s);
}
function bingoTurn() {
  if (!G.deck.length) G.deck = pool(); G.p = G.deck.pop(); G.c = Math.random() * 5 | 0; curtain(false); bill(CATS[G.c], 'Write it down');
  V.innerHTML = `<p class="draw c${G.c}">${CATS[G.c]}</p><div class="row gap"><button class="main" data-a="bgreveal">Raise the curtain</button></div>`; play(G.p, 'random');
}
function vCard() {
  stageOn(false); stop(); if (!S.card) S.card = { c: shuffle([...Array(25).keys()].map(i => i % 5)), on: [] };
  const on = new Set(S.card.on), L = [...Array(5).keys()], lines = [...L.map(r => L.map(c => r * 5 + c)), ...L.map(c => L.map(r => r * 5 + c)), L.map(i => i * 6), L.map(i => 4 + i * 4)], win = lines.some(l => l.every(i => on.has(i)));
  V.innerHTML = `<h1>${win ? 'Bingo!' : 'Your card'}</h1><div class="grid gap">${S.card.c.map((c, i) => `<button class="c${c}" data-a="cell" data-i="${i}" aria-pressed="${on.has(i)}">${CATS[c]}</button>`).join('')}</div><div class="row gap"><button data-a="newcard">New card</button></div>`; save();
}

/* ---------- events ---------- */
const acts = {
  pp: () => playing() ? yt.pauseVideo() : yt.playVideo(), peek: () => curtain(true),
  spot: () => now && play(now, 'random'), top: () => now && play(now), again: () => G.p && play(G.p), bit: () => G.p && play(G.p, spot),
  seek: b => { yt?.seekTo?.(+b.dataset.t, true); yt?.playVideo?.(); },
  delnote: b => { S.gone['n' + b.dataset.n] = 1; S.notes = S.notes.filter(n => n.at != b.dataset.n); save(); $('#notes').innerHTML = noteList(G.p); },
  edit: b => vEdit(b.dataset.id), home: () => vProgramme(), del: b => { if (confirm('Delete this piece?')) { S.gone[b.dataset.id] = Date.now(); delete S.pieces[b.dataset.id]; save(); vProgramme(); } },
  showun: () => { showUn = !showUn; vProgramme(); }, week: b => { selWeek = +b.dataset.w; vProgramme(); $('.seats').querySelector(`[data-w="${selWeek}"]`)?.focus({ preventScroll: true }); }, export: exportFile,
  startunseen: () => { const l = shuffle(ready(unseen())), n = p => S.log.filter(x => x.id === p.id).length; startRound('unseen', l.sort((a, b) => n(a) - n(b)).slice(0, 10)); },
  era: b => { G.g.era = b.dataset.e; V.querySelectorAll('[data-a=era]').forEach(x => x.setAttribute('aria-pressed', x === b)); },
  mark: b => { const k = b.dataset.k, v = G.m[k] = !G.m[k]; b.setAttribute('aria-pressed', v); b.textContent = v ? 'Right' : 'Wrong'; }, next, quit: summary,
  tsv: async b => { try { await navigator.clipboard.writeText(G.tsv); b.textContent = 'Copied'; } catch { b.parentNode.insertAdjacentHTML('afterend', `<pre>${esc(G.tsv)}</pre>`); } },
  slot: b => place(+b.dataset.i), tlnext: tlTurn, reload: () => route(),
  buzz: b => buzz(+b.dataset.i), wrong: () => { G.out.push(G.in); G.in = null; pads(); G.out.length < G.who.length ? yt?.playVideo?.() : acts.bzreveal(); },
  bzreveal: () => { const w = G.who[G.in]; reveal(G.p); yt?.playVideo?.(); V.innerHTML = `<div class="marks">${w ? `<h2>${esc(w.n)} got right</h2><div class="row gap">${['Composer', 'Piece', 'Era'].map(k => `<button data-a="pt" aria-pressed="false">${k}</button>`).join('')}</div>` : ''}<div class="row gap"><button class="main" data-a="bznext">Next piece</button><button class="plain" data-a="bzend">Finish</button></div></div>${answer(G.p)}`; },
  pt: b => { const v = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', v); G.who[G.in].s += v ? 1 : -1; }, bznext: bzTurn, bzend: () => { G.deck = []; bzTurn(); },
  startbingo: () => { G = { mode: 'bingo', deck: pool() }; bingoTurn(); }, bgreveal: () => { reveal(G.p); V.innerHTML = `<div class="marks"><h2>${CATS[G.c]}</h2><div class="row gap"><button class="main" data-a="bgnext">Next draw</button></div></div>${answer(G.p)}`; }, bgnext: bingoTurn,
  cell: b => { const i = +b.dataset.i, o = S.card.on; o.includes(i) ? o.splice(o.indexOf(i), 1) : o.push(i); vCard(); V.querySelector(`[data-i="${i}"]`).focus(); }, newcard: () => { S.card = null; vCard(); }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) acts[b.dataset.a]?.(b); });
const forms = {
  note: () => { const i = $('#notetext'), t = Math.floor(yt?.getCurrentTime?.() || 0); if (!i.value.trim()) return i.focus(); S.notes.push({ piece: G.p.id, t, text: i.value.trim(), at: Date.now() }); save(); i.value = ''; $('#notes').innerHTML = noteList(G.p); },
  link: f => { const i = f.querySelector('input'), y = parseYt(i.value); if (!y) { i.setCustomValidity('Paste a YouTube video link'); i.reportValidity(); i.oninput = () => i.setCustomValidity(''); return; } put({ ...byId(f.dataset.id), ...y }); save(); const at = scrollY; vProgramme(); scrollTo(0, at); },
  edit: f => { const p = fromForm(f, byId(f.dataset.id)); if (p) { put(p); save(); vProgramme(); } },
  one: f => { const p = fromForm(f); if (!p) return; if (byId(idOf(p))) { $('#formerr').textContent = 'That piece is already in.'; return; } put(p); if (p.week) selWeek = p.week; save(); vAdd(); $('#formerr').textContent = `${p.title} added.`; },
  paste: () => { const un = $('#pastewhere').value === 'unseen', { out, bad } = rowsToPieces(table($('#rows').value, '\t'), un); $('#pasteout').innerHTML = added(addMany(out), out.length, bad); },
  sheet: pull, starttest: () => { const w = +$('#tw').value, l = ready(planned()); startRound('test', [...shuffle(l.filter(p => p.week === w)), ...older(l.filter(p => p.week < w), 10)], w); },
  guess: f => { Object.assign(G.g, Object.fromEntries(new FormData(f))); marked(); },
  starttl: () => startTl(getNames().slice(0, 6)), startbz: () => { G = { mode: 'buzzer', who: getNames().map(n => ({ n, s: 0 })), deck: pool() }; bzTurn(); }
};
document.addEventListener('submit', e => { const f = e.target.closest('[data-f]'); if (f) { e.preventDefault(); forms[f.dataset.f](f); } });
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest?.('.box')) { e.preventDefault(); acts.week(e.target.closest('.box')); return; } if (G?.mode === 'buzzer' && !e.repeat && !/INPUT|TEXTAREA/.test(e.target.tagName)) { const i = KEYS.indexOf(e.key.toLowerCase()); if (i >= 0) buzz(i); } });

document.querySelector('.drape.l').innerHTML = drawCurtain('a'); document.querySelector('.drape.r').innerHTML = drawCurtain('b'); document.querySelector('.valance').innerHTML = drawValance();
const routes = { programme: vProgramme, test: vTest, unseen: vUnseen, timeline: vTimeline, buzzer: vBuzzer, bingo: vBingo, add: vAdd, card: vCard };
function route() {
  const h = decodeURIComponent(location.hash.slice(1)) || 'programme'; G = null; $('#popnote').classList.remove('on'); lastT = 0;
  document.querySelectorAll('nav a').forEach(a => a.classList.toggle('on', a.hash === '#' + h)); scrollTo(0, 0);
  if (h.startsWith('listen-')) return vListen(h.slice(7));
  stop(); controls(); (routes[h] || vProgramme)();
}
addEventListener('hashchange', route); route();
