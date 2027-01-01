'use strict';
/* Drawings: the auditorium (one box per week of the year) and the curtain. */
const hash = s => [...String(s)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

// One listener. Known pieces sit in the light, untested ones are silhouettes.
function sitter(x, y, r, id, lit) {
  const h = hash(id), hair = h % 4, dress = ['#1f5a5c', '#8f2438', '#c58b3c', '#33406b', '#5b2a52'][h % 5], skin = ['#f2cfa8', '#dca77c', '#a8714d', '#7a4c33'][(h >> 3) % 4];
  const c = lit ? dress : '#3b0f18', f = lit ? skin : '#3b0f18', k = lit ? ['#f4ead6', '#2a1512', '#15100f', '#6b3a1e'][hair] : '#3b0f18';
  const tops = [
    `<circle cx="${x - r * .8}" cy="${y}" r="${r * .5}"/><circle cx="${x + r * .8}" cy="${y}" r="${r * .5}"/><ellipse cx="${x}" cy="${y - r * .7}" rx="${r * 1.05}" ry="${r * .75}"/>`, // powdered wig
    `<ellipse cx="${x}" cy="${y - r * .55}" rx="${r}" ry="${r * .65}"/><circle cx="${x}" cy="${y - r * 1.45}" r="${r * .48}"/>`, // bun
    `<rect x="${x - r * .72}" y="${y - r * 2.3}" width="${r * 1.44}" height="${r * 1.6}"/><rect x="${x - r * 1.25}" y="${y - r * .85}" width="${r * 2.5}" height="${r * .28}"/>`, // top hat
    `<path d="M${x - r * 1.05} ${y + r * .9}Q${x - r * 1.3} ${y - r * 1.5} ${x} ${y - r * 1.3}T${x + r * 1.05} ${y + r * .9}Z"/>` // long hair
  ];
  const back = hair === 3 ? `<g fill="${k}">${tops[3]}</g>` : '';
  return `${back}<path d="M${x - r * 1.7} ${y + r * 4}Q${x - r * 1.6} ${y + r * 1.1} ${x} ${y + r}T${x + r * 1.7} ${y + r * 4}Z" fill="${c}"/><ellipse cx="${x}" cy="${y}" rx="${r * .8}" ry="${r}" fill="${f}"/>${hair === 3 ? `<path d="M${x - r * .85} ${y - r * .2}Q${x} ${y - r * 1.5} ${x + r * .85} ${y - r * .2}Q${x} ${y - r * .8} ${x - r * .85} ${y - r * .2}" fill="${k}"/>` : `<g fill="${k}">${tops[hair]}</g>`}`;
}

// weeks: {n: [{id, lit}]}; now = current week; sel = selected week
function drawHouse(weeks, now, sel) {
  const W = 1300, H = 640, cx = 650, mid = 318, R = 104;
  const s = v => .6 + .52 * v * v, X = v => cx + (v * .6 + .1733 * v ** 3) / .7733 * 642, Y = (k, v) => mid + (2 - k) * R * s(v);
  const p = (x, y) => `${x.toFixed(1)} ${y.toFixed(1)}`, mix = (a, b, t) => a + (b - a) * t;
  let boxes = '';
  for (let t = 0; t < 4; t++) for (let i = 0; i < 13; i++) {
    const n = t * 13 + i + 1, a = (i - 6.5) / 6.5, b = (i - 5.5) / 6.5, m = (a + b) / 2, k = s(m);
    const x0 = X(a), x1 = X(b), b0 = Y(t, a), b1 = Y(t, b), t0 = Y(t + 1, a), t1 = Y(t + 1, b);
    const f0 = mix(b0, t0, .36), f1 = mix(b1, t1, .36), c0 = mix(b0, t0, .93), c1 = mix(b1, t1, .93), w = x1 - x0, g = w * .07;
    const ps = weeks[n] || [], lit = ps.filter(q => q.lit).length, on = ps.length > 0, past = n <= now;
    const midY = (b0 + b1) / 2, top = (c0 + c1) / 2, rail = (f0 + f1) / 2, step = (w - g * 3) / Math.max(ps.length, 4), r = Math.min(step * .34, 9.5 * k);
    const wallIn = `M${p(x0 + g, f0)}L${p(x0 + g, mix(c0, f0, .35))}Q${p(x0 + g, c0)} ${p(x0 + w * .3, mix(c0, c1, .3))}L${p(x0 + w * .7, mix(c0, c1, .7))}Q${p(x1 - g, c1)} ${p(x1 - g, mix(c1, f1, .35))}L${p(x1 - g, f1)}Z`;
    const heads = ps.slice(0, 10).map((q, j) => { const u = (j + .5) / Math.min(ps.length, 10), px = x0 + g * 1.5 + (w - g * 3) * u; return sitter(px, mix(rail, top, .36) + (j % 2 ? 0 : -r * .5), r, q.id, q.lit); }).join('');
    const drape = (x, d, y) => `<path d="M${p(x, y + 3 * k)}Q${p(x + d * w * .2, y - 3 * k)} ${p(x + d * w * .36, y + 2 * k)}Q${p(x + d * w * .3, mix(y, rail, .42))} ${p(x + d * w * .05, mix(y, rail, .62))}L${p(x + d * w * .11, rail)}L${p(x, rail)}Z" fill="${on ? '#a31d32' : '#5a1422'}"/><path d="M${p(x, mix(y, rail, .6))}L${p(x + d * w * .07, mix(y, rail, .6))}" stroke="#c6923f" stroke-width="${2.5 * k}" opacity="${on ? 1 : .5}"/>`;
    const front = `M${p(x0, f0)}Q${p((x0 + x1) / 2, rail + 5 * k)} ${p(x1, f1)}L${p(x1, b1)}Q${p((x0 + x1) / 2, midY + 5 * k)} ${p(x0, b0)}Z`;
    const body = `<path d="M${p(x0, b0)}L${p(x0, t0)}L${p(x1, t1)}L${p(x1, b1)}Z" fill="${past || on ? '#8a6a4c' : '#5c3830'}"/>
      <path d="${wallIn}" fill="${on ? 'url(#glow)' : '#260810'}"/>${on ? `<path d="${wallIn}" fill="#ffcf74" opacity="${(.06 + .34 * lit / ps.length).toFixed(2)}"/>` : ''}${heads}
      ${drape(x0 + g, 1, c0 + 2)}${drape(x1 - g, -1, c1 + 2)}
      <path d="${front}" fill="${on ? 'url(#plaster)' : past ? '#b89a74' : '#8c6650'}"/>
      <path d="M${p(x0, f0)}Q${p((x0 + x1) / 2, rail + 5 * k)} ${p(x1, f1)}" stroke="${on ? '#a31d32' : '#5a1724'}" stroke-width="${5 * k}" fill="none"/>
      <path d="M${p(x0, b0 - 4 * k)}Q${p((x0 + x1) / 2, midY + k)} ${p(x1, b1 - 4 * k)}" stroke="${on ? '#b07a2a' : '#4c2a22'}" stroke-width="${2 * k}" fill="none"/>
      ${n === sel ? `<path d="${front}" fill="#ffd27a"/>` : ''}
      <text x="${(x0 + x1) / 2}" y="${mix(midY, rail, .5) + 8 * k}" font-size="${(21 * k).toFixed(1)}" fill="${on || n === sel ? '#4a0e1a' : past ? '#4a2a26' : '#2c1014'}">${n}</text>
      <circle cx="${x0}" cy="${f0 - 9 * k}" r="${3.4 * k}" fill="${on ? '#fff0c4' : '#9b6f45'}"/>${on ? `<circle cx="${x0}" cy="${f0 - 9 * k}" r="${11 * k}" fill="url(#lamp)"/>` : ''}`;
    boxes += on || n <= now + 1 ? `<g class="box" role="button" tabindex="0" data-a="week" data-w="${n}" aria-label="Week ${n}, ${ps.length} piece${ps.length === 1 ? '' : 's'}${ps.length ? `, ${lit} known` : ''}"${n === sel ? ' aria-current="true"' : ''}>${body}</g>` : `<g>${body}</g>`;
  }
  const edge = k => [...Array(14).keys()].map(i => { const v = (i - 6.5) / 6.5; return p(X(v), Y(k, v)); });
  const ribs = [...Array(15).keys()].map(i => { const v = (i - 7) / 7; return `<path d="M${p(cx + v * 120, 0)}L${p(X(v * 1.05), Y(4, v * 1.05))}" stroke="#d3a351" stroke-width="2" opacity=".5"/>`; }).join('');
  const bulbs = (y, rx, n, r) => [...Array(n).keys()].map(i => { const a = Math.PI * i / (n - 1); return `<circle cx="${(cx - Math.cos(a) * rx).toFixed(1)}" cy="${(y + Math.sin(a) * rx * .2).toFixed(1)}" r="${r}"/>`; }).join('');
  const seats = [0, 1, 2].map(row => { const n = 21 - row * 4, w = W / n * 1.04; return [...Array(n).keys()].map(i => { const x = (i - .01) * W / n - 2, v = (x + w / 2 - cx) / 650, y = 560 + row * 26 - v * v * 18 + 18; return `<path d="M${x.toFixed(1)} ${H}V${(y + 16).toFixed(1)}q0 -18 ${w / 2} -20q${w / 2} 2 ${w / 2} 20V${H}Z" fill="${['#4a0e1a', '#641424', '#7d1a2d'][row]}" stroke="#2b0810" stroke-width="2"/>`; }).join(''); }).join('');
  return `<svg viewBox="0 0 ${W} ${H}" role="group" aria-label="The house: one box for each week of the year">
  <defs><radialGradient id="glow" cy=".4"><stop stop-color="#c24a35"/><stop offset="1" stop-color="#5e1120"/></radialGradient><radialGradient id="lamp"><stop stop-color="#ffdf95" stop-opacity=".75"/><stop offset="1" stop-color="#ffdf95" stop-opacity="0"/></radialGradient><linearGradient id="plaster" x2="0" y2="1"><stop stop-color="#fbedcf"/><stop offset="1" stop-color="#cfae80"/></linearGradient><radialGradient id="dome" cx=".5" cy=".0" r=".75"><stop stop-color="#3f8a84"/><stop offset="1" stop-color="#123b3f"/></radialGradient></defs>
  <rect width="${W}" height="${H}" fill="#240911"/><rect width="${W}" height="330" fill="url(#dome)"/>${ribs}
  ${[[0, X(-1)], [X(1), W]].map(([l, r]) => `<rect x="${l}" y="${Y(4, 1)}" width="${r - l + .5}" height="${H}" fill="#240911"/>`).join('')}
  <g fill="none" stroke="#d3a351"><ellipse cx="${cx}" cy="-10" rx="250" ry="66" stroke-width="5"/><ellipse cx="${cx}" cy="-10" rx="228" ry="57" stroke-width="1.5"/></g>
  <path d="M${edge(4).join('L')}" fill="none" stroke="#f0d9ae" stroke-width="14"/><path d="M${edge(4).join('L')}" fill="none" stroke="#a87a2f" stroke-width="3"/>
  ${boxes}${seats}
  <circle cx="${cx}" cy="58" r="190" fill="url(#lamp)"/><path d="M${cx} 0V40M${cx - 58} 66Q${cx} 20 ${cx + 58} 66M${cx - 36} 46Q${cx} 20 ${cx + 36} 46" stroke="#e7bd66" stroke-width="3" fill="none"/><path d="M${cx - 58} 66Q${cx} 104 ${cx + 58} 66M${cx - 36} 46Q${cx} 66 ${cx + 36} 46" stroke="#e7bd66" stroke-width="4" fill="none"/><g fill="#fff6d8">${bulbs(64, 58, 11, 4)}${bulbs(44, 36, 7, 3.4)}</g></svg>`;
}

// Half a velvet curtain, folds of uneven width with a fringed hem.
function drawCurtain(flip) {
  const ws = [34, 22, 41, 27, 19, 38, 30, 24, 43, 20, 33, 29, 40], tot = ws.reduce((a, b) => a + b); let x = 0, out = '', hem = '';
  for (const [i, w0] of ws.entries()) {
    const w = w0 / tot * 400, d = 372 + (i % 3) * 5, lean = (i % 2 ? 1 : -1) * 3;
    out += `<path d="M${x} 0H${x + w + 1}Q${x + w + lean} 200 ${x + w + 1} ${d - 4}Q${x + w / 2} ${d + 14} ${x} ${d}Q${x + lean} 200 ${x} 0Z" fill="url(#f${i % 3}${flip})"/>`;
    hem += `<path d="M${x} ${d - 16}Q${x + w / 2} ${d} ${x + w + 1} ${d - 20}V${d - 4}Q${x + w / 2} ${d + 14} ${x} ${d}Z" fill="#c6923f"/><path d="M${x} ${d - 17}Q${x + w / 2} ${d - 1} ${x + w + 1} ${d - 21}" stroke="#f6d98f" stroke-width="2.5" fill="none"/>`; x += w;
  }
  const g = (n, a, b, c, m) => `<linearGradient id="f${n}${flip}"><stop stop-color="${a}"/><stop offset="${m}" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`;
  return `<svg viewBox="0 0 400 400" preserveAspectRatio="none" aria-hidden="true"><defs>${g(0, '#4b0814', '#bb2339', '#5a0b18', .38)}${g(1, '#5a0b18', '#9c1a2e', '#38050e', .55)}${g(2, '#38050e', '#a81e33', '#4b0814', .3)}</defs>${out}${hem}</svg>`;
}
function drawValance() {
  const n = 7, w = 800 / n; let o = '';
  for (let i = 0; i < n; i++) { const x = i * w; o += `<path d="M${x} 0H${x + w}V34Q${x + w / 2} 104 ${x} 34Z" fill="#8a1226"/>` + [.2, .42, .64].map(k => `<path d="M${x} ${34 * k + 4}Q${x + w / 2} ${104 * k} ${x + w} ${34 * k + 4}" stroke="#4b0814" stroke-width="3" fill="none"/><path d="M${x + 8} ${34 * k + 9}Q${x + w / 2} ${104 * k + 6} ${x + w - 8} ${34 * k + 9}" stroke="#c2374b" stroke-width="2" fill="none"/>`).join('') + `<path d="M${x} 34Q${x + w / 2} 104 ${x + w} 34" stroke="#c6923f" stroke-width="7" fill="none"/>`; }
  for (let i = 0; i <= n; i++) o += `<path d="M${i * w - 9} 0H${i * w + 9}L${i * w + 12} 52H${i * w - 12}Z" fill="#a31d32"/><path d="M${i * w - 12} 52H${i * w + 12}V60H${i * w - 12}Z" fill="#e7bd66"/>`;
  return `<svg viewBox="0 0 800 84" preserveAspectRatio="none" aria-hidden="true">${o}</svg>`;
}
