/* The orchestra in Timeline and Odd one out. Everyone is drawn from joints each frame. Units: a standing player is 300 tall, feet at y = 0. */
export const orchestra = (() => {
const { sin, cos, PI, hypot, atan2, max, min, sqrt, acos, abs } = Math, n = v => v.toFixed(1);
const mix = (a, b, t) => a + (b - a) * t, mp = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t)], along = (p, a, d) => [p[0] + cos(a) * d, p[1] + sin(a) * d];
const turn = (p, o, a) => { const x = p[0] - o[0], y = p[1] - o[1]; return [o[0] + x * cos(a) - y * sin(a), o[1] + x * sin(a) + y * cos(a)]; };
const smooth = (P, k = 6) => P.map((p, i) => { const L = P.length, a = P[(i + L - 1) % L], c = P[(i + 1) % L], d = P[(i + 2) % L]; return (i ? '' : `M${n(p[0])} ${n(p[1])}`) + `C${n(p[0] + (c[0] - a[0]) / k)} ${n(p[1] + (c[1] - a[1]) / k)} ${n(c[0] - (d[0] - p[0]) / k)} ${n(c[1] - (d[1] - p[1]) / k)} ${n(c[0])} ${n(c[1])}`; }).join('') + 'Z';
const dot = (c, r, q = r) => `M${n(c[0] - r)} ${n(c[1])}a${r} ${q} 0 1 0 ${2 * r} 0a${r} ${q} 0 1 0 ${-2 * r} 0Z`;
const limb = (a, b, r, q) => { const t = atan2(b[1] - a[1], b[0] - a[0]), x = -sin(t), y = cos(t); return `M${n(a[0] + x * r)} ${n(a[1] + y * r)}A${r} ${r} 0 0 1 ${n(a[0] - x * r)} ${n(a[1] - y * r)}L${n(b[0] - x * q)} ${n(b[1] - y * q)}A${q} ${q} 0 0 1 ${n(b[0] + x * q)} ${n(b[1] + y * q)}Z`; };
const joint = (s, h, l, m, side) => { const d = min(hypot(h[0] - s[0], h[1] - s[1]), l + m - .5), a = atan2(h[1] - s[1], h[0] - s[0]), b = acos(max(-1, min(1, (l * l + d * d - m * m) / (2 * l * d)))); return along(s, a + b * side, l); };
const arm = (s, h, side, l = 51, m = 48) => { const e = joint(s, h, l, m, side), w = mp(e, h, .86); return { d: limb(s, e, 11, 8) + limb(e, w, 8, 5), hand: limb(w, h, 3.5, 4.1), cuff: limb(mp(e, h, .855), mp(e, h, .885), 4.7, 4.6) }; };
const bent = (s, e, h) => { const w = mp(e, h, .84); return { d: limb(s, e, 10.5, 7.2) + limb(e, w, 7.2, 4.8), hand: limb(w, h, 3.6, 4.3), cuff: limb(mp(e, h, .8), mp(e, h, .84), 4.8, 4.7) }; };
const line = (a, b) => `M${n(a[0])} ${n(a[1])}L${n(b[0])} ${n(b[1])}`;
const ease = x => x * x * (3 - 2 * x);
let bow = 0; // 0 standing, 1 all the way down
const LEAN = .8, tip = (a, k) => a * k + LEAN * bow, fold = (p, y, k = .4) => [p[0], y + (p[1] - y) * (1 - k * bow)], off = (p, x, y) => [p[0] - x, p[1] - y];

const face = (o, a, c) => smooth([[17, -258], [6, -255], [-6, -262], [-13, -276], [-8, -291], [4, -297], [15, -291], [19, -281], [24, -273], [20, -269], [20, -263]].map(p => turn([p[0] + o[0], p[1] + o[1]], c, a)));
const fiddle = (o, a, k, half, neck, r) => { const at = (x, y) => [o[0] + cos(a) * x * k - sin(a) * y * k, o[1] + sin(a) * x * k + cos(a) * y * k], up = half.map(([x, y]) => at(x, y)), dn = half.slice().reverse().map(([x, y]) => at(x, -y)); return { body: smooth([...up, ...dn]), neck: limb(at(half.at(-1)[0] - 6, 0), at(neck, 0), r * 1.25, r) + dot(at(neck + r, r * .5), r * 1.9), at }; };

const R = {}; // each returns [class, path] from back to front; t in beats, e is how much they're playing
R.violin = (t, e, j) => {
  const hip = [0, -158], a = (.035 * sin(t * PI / 2 + j) + .02) * e, r = p => turn(p, hip, a + LEAN * bow);
  const up = ease(e), va = LEAN * bow + mix(.95, -.13 + .04 * sin(t * PI / 2), up), v0 = r(mp([24, -212], [17, -254], up)), V = fiddle(v0, va, 1, [[0, 4], [8, 8], [18, 7.6], [25, 5], [31, 5.2], [40, 6.8], [47, 3]], 80, 1.5);
  const lh = V.at(69, 3), L = arm(r([9, -230]), lh, 1, 50, 46);
  const k = mix(14, 62, .5 + .5 * sin(t * PI + j)), bd = mix(1.25, -1.12, up), c = V.at(48, -2), bh = up > .98 ? along(c, bd, -k) : mp(r([12, -150]), along(c, bd, -k), up), B = arm(r([-5, -230]), bh, 1);
  const w = [[-13, -170], [13, -170]].map(r), sw = 3 * sin(t * PI / 2 + j) * e;
  return [['d', L.d + L.hand],
    ['d', smooth([[-14, -168], [-17, -200], [-16, -224], [-8, -240], [6, -240], [15, -222], [18, -207], [13, -185], [13, -168]].map(r)) + limb(r([0, -238]), r([5, -262]), 7, 6) + face(off(r([2, -250]), 2, -250), tip(a, 1.4) + .1 * up, r([2, -250])) + dot(r([-16, -284]), 9) +
      `M${w[0]}C-25 -142 ${-25 + sw} -70 ${-50 + sw} -3Q${-6 + sw} 7 ${36 + sw} -3C${22 + sw} -70 25 -142 ${w[1]}Z`],
    ['w', V.body], ['k', V.neck], ['b', line(bh, along(bh, bd, 92))], ['a', B.d], ['s', B.hand]];
};
R.cello = (t, e, j) => {
  const a = .045 * sin(t * PI / 2 + j) * e, hip = [0, -92], r = p => turn(fold(p, -92, .22), hip, a), up = ease(e);
  const V = fiddle([-4, -17], -PI / 2 + .1 + a * .4, 1, [[0, 14], [8, 31], [24, 37], [42, 33], [55, 23], [66, 23], [80, 29], [98, 28], [113, 14], [118, 5]], 204, 2.9);
  const c = V.at(62, 0), k = mix(18, 62, .5 + .5 * sin(t * PI / 2 + j)), bh = mp([-60, -98], [c[0] - k, c[1] - 2 + k * .07], up), ba = mix(1.42, -.07, up), B = bent(r([-27, -171]), mp([-58, -142], [-50 + bh[0] * .16, -130], up), bh);
  const lh = V.at(mix(146, 150 + 8 * sin(t * PI / 4 + j) + 1 * sin(t * 30), e), -3), L = bent(r([27, -171]), [53 - a * 20, -131 + (lh[1] + 167) * .3], lh);
  const leg = s => limb([s * 14, -92], [s * 45, -84], 14, 12) + limb([s * 45, -84], [s * 41, -8], 12, 6.5) + smooth([[s * 34, -10], [s * 48, -11], [s * 57, -2], [s * 50, 0], [s * 34, 0]]);
  const h = r([-5, -211]), hd = smooth([[0, 21], [-11, 15], [-16, 0], [-14, -14], [-2, -21], [11, -17], [16, -3], [12, 13]].map(p => turn([h[0] + p[0], h[1] + p[1]], h, a * 1.6 + .12)));
  return [['d', limb([-30, -76], [-34, 0], 2.4, 2) + limb([30, -76], [34, 0], 2.4, 2) + limb([-30, -80], [30, -80], 4, 4)],
    ['d', smooth([[-22, -88], [-25, -130], [-33, -164], [-30, -180], [-9, -191], [9, -191], [30, -180], [33, -164], [25, -130], [22, -88]].map(r)) + limb(r([0, -186]), h, 8, 8) + hd + leg(-1) + leg(1)],
    ['c', `M${r([-7, -188])}L${r([0, -166])}L${r([7, -188])}Z`], ['k', limb([-4, -18], [-6, 0], 1.3, .9)], ['w', V.body],
    ['f', limb(V.at(66, 0), V.at(128, 0), 3.6, 2.8) + limb(V.at(8, 0), V.at(36, 0), 2, 4) + limb(V.at(44, -9), V.at(44, 9), 1.3, 1.3)], ['k', V.neck],
    ['a', L.d], ['c', L.cuff], ['s', L.hand], ['b', line(along(bh, ba, -4), along(bh, ba, 112))], ['a', B.d], ['c', B.cuff], ['s', B.hand]];
};
R.clarinet = (t, e, j) => {
  const a = (.05 * sin(t * PI / 2 + j) + .01) * e, hip = [0, -150], r = p => turn(p, hip, a + LEAN * bow), up = ease(e), hd = r([2, -250]), ho = off(hd, 2, -250);
  const ca = mix(1.35, .86 - .09 * sin(t * PI / 2 + j), up), m = r(mp([22, -205], [22, -264], up)), at = d => along(m, ca, d), fl = 1.5 * sin(t * 2 * PI) * e;
  const B = arm(r([-3, -230]), at(68 + fl), 1, 49, 46), L = arm(r([7, -230]), at(36), 1, 49, 46);
  const leg = (x, k) => limb([x * .7, -142], [x + k, -78], 12, 8.5) + limb([x + k, -78], [x - 2, -8], 8.5, 5.5) + smooth([[x - 9, -9], [x + 4, -12], [x + 20, -5], [x + 21, 0], [x - 9, 0]]);
  return [['d', L.d + L.hand], ['d', leg(-9, 2) + leg(6, 5) + smooth([[-17, -128], [-16, -165], [-19, -208], [-15, -233], [-4, -243], [7, -241], [17, -224], [19, -202], [15, -168], [16, -128]].map(r)) + limb(r([0, -238]), r([4, -262]), 8, 7) + face(ho, tip(a, 1.3) + .04, hd) + smooth([[-15, -272], [-15, -290], [-3, -301], [12, -298], [17, -290], [2, -289], [-7, -276]].map(p => turn([p[0] + ho[0], p[1] + ho[1]], hd, tip(a, 1.3))))],
    ['k', limb(m, at(10), 1.6, 2.6) + limb(at(10), at(94), 3, 3.6) + limb(at(92), at(106), 3.6, 8)], ['m', [24, 46, 56, 80].map(d => limb(at(d), at(d + 1), 3, 3)).join('')],
    ['a', B.d], ['c', B.cuff], ['s', B.hand + dot(at(36), 5)]];
};
const BEAT = [[72, -226], [76, -250], [52, -238], [62, -258], [106, -238], [100, -260], [82, -270], [78, -306]]; // down, in, out, up, with the rebounds between
const pat = t => { const u = ((t * 2) % 8 + 8) % 8, i = u | 0, f = u - i, q = k => BEAT[(i + k + 8) % 8], [a, b, c, d] = [q(-1), q(0), q(1), q(2)]; return [0, 1].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f ** 3)); };
R.conductor = (t, e, j, lean = 0, walk = 0, going = 0, big = 1) => {
  const a = .025 * sin(t * PI / 2) * e + lean * .6, hip = [0, -150], r = p => turn(fold(p, -150, .34), hip, a), up = ease(e);
  const sz = p => [80 + (p[0] - 80) * big, -254 + (p[1] + 254) * big], h = sz(pat(t)), q = sz(pat(t - .12)), sl = .5 + .5 * sin(t * PI / 4), rh = r(mp([44, -132], h, up)), lh = r(mp([-44, -132], [-mix(84, q[0], .5), mix(-250 - 14 * sl, q[1], .4)], up));
  const el = (x, y) => r(mp([x * 46, -182], [x * (66 + (abs(y[0]) - 80) * .35), -207 + (y[1] + 252) * .3], up)), ba = mix(1.3, -1.95 + (h[0] - 80) * .009 + (h[1] + 252) * .006, up);
  const A = bent(r([31, -229]), el(1, h), rh), L = bent(r([-31, -229]), el(-1, [mix(84, q[0], .5), mix(-250 - 14 * sl, q[1], .4)]), lh);
  const st = s => { const q = walk + (s > 0 ? PI : 0); return [s * 12 + 9 * cos(q) * going, -max(0, sin(q)) * 9 * going]; };
  const leg = s => { const f = st(s); return limb([s * 9, -146], [s * 9 + f[0] * .2, -78 + f[1]], 12, 8.5) + limb([s * 9 + f[0] * .2, -78 + f[1]], [f[0], f[1] - 8], 8.5, 5.5) + smooth([[f[0] - 8, f[1] - 10], [f[0] + 8, f[1] - 10], [f[0] + 10 + s * 2, f[1]], [f[0] - 10 + s * 2, f[1]]]); };
  const s1 = -lean * 26 + 2 * sin(t * PI / 2) * e, H = r([0, -277]), T = p => r(p).map(n).join(' ');
  const mane = [[0, 19], [-9, 16], [-14, 6], [-17, 4], [-17, -3], [-16, -7], [-19, -13], [-14, -21], [-6, -25], [5, -24], [14, -21], [18, -13], [16, -6], [17, -3], [17, 4], [14, 6], [9, 16]].map(p => turn([H[0] + p[0], H[1] + p[1]], H, a * .8 - .05 * sin(t * PI / 4) * e));
  return [['d', leg(-1) + leg(1) +
      `M${T([-9, -248])}C${T([-18, -242])} ${T([-33, -242])} ${T([-38, -229])}C${T([-36, -205])} ${T([-27, -192])} ${T([-23, -170])}L${T([-22, -142])}L${T([22, -142])}L${T([23, -170])}C${T([27, -192])} ${T([36, -205])} ${T([38, -229])}C${T([33, -242])} ${T([18, -242])} ${T([9, -248])}Z` +
      limb(r([0, -240]), r([0, -262]), 8.5, 8) + smooth(mane) + A.d + L.d],
    ['l', [-1, 1].map(q => `M${q * 20 + s1 * .2} -126C${q * 20 + s1 * .4} -112 ${q * 19 + s1 * .8} -90 ${q * 13 + s1} -50Q${q * 8 + s1} -46 ${q * 4 + s1} -52C${q * 3 + s1 * .6} -90 ${q * .8} -115 ${T([0, -146])}`).join('')],
    ['c', limb(r([-6.5, -249]), r([6.5, -249]), 1.7, 1.7) + A.cuff + L.cuff], ['t', line(along(rh, ba, -7), along(rh, ba, 60))], ['s', L.hand + A.hand]];
};


const suit = (r, x = 0) => smooth([[-20, -140], [-23, -180], [-32, -214], [-27, -233], [-9, -243], [9, -243], [27, -233], [32, -214], [23, -180], [20, -140]].map(p => r([p[0] + x, p[1]])));
const front = (h, a, hair) => smooth((hair ? [[0, 20], [-9, 17], [-19, 19], [-20, -2], [-16, -18], [-3, -24], [10, -22], [19, -8], [19, 18], [9, 17]] : [[0, 20], [-10, 15], [-15, 1], [-15, -12], [-5, -22], [8, -21], [16, -9], [14, 6], [10, 15]]).map(p => turn([h[0] + p[0], h[1] + p[1]], h, a)));
const shoes = x => smooth([[x - 8, -9], [x + 8, -9], [x + 10, 0], [x - 10, 0]]);
R.flute = (t, e, j) => {
  const a = .05 * sin(t * PI / 2 + j) * e, r = p => turn(fold(p, -158), [0, -158], a), up = ease(e), H = r([0, -275]), sw = 3 * sin(t * PI / 2 + j) * e;
  const m = mp([-14, -176], r([-2, -262]), up), fa = mix(2.2, PI - .1 + .06 * sin(t * PI / 2 + j), up), at = d => along(m, fa, d), f = 1.4 * sin(t * 2 * PI) * e;
  const A = bent(r([-25, -229]), mp([-47, -186], r([-60, -207]), up), at(62 + f)), L = bent(r([25, -229]), mp([38, -184], r([20, -200]), up), at(32));
  return [['d', smooth([[-15, -160], [-18, -195], [-27, -222], [-20, -236], [-7, -243], [7, -243], [20, -236], [27, -222], [18, -195], [15, -160]].map(r)) + limb(r([0, -238]), r([0, -262]), 6.5, 6) + front(H, a + .1 * up, 1) + `M${r([-15, -172])}C-20 -140 ${-26 + sw} -70 ${-42 + sw} -3Q${sw} 8 ${42 + sw} -3C${26 + sw} -70 20 -140 ${r([15, -172])}Z`],
    ['a', A.d], ['v', limb(at(-8), at(92), 2.1, 1.9)], ['a', L.d], ['s', A.hand + L.hand]];
};
R.harp = (t, e, j) => {
  const a = .04 * sin(t * PI / 2 + j) * e, r = p => turn(p, [-34, -92], a + .3 * bow), up = ease(e), H = r([-15, -213]);
  const pl = s => { const q = sin(t * PI + s + j); return [30 + 12 * sin(t * PI / 4 + s), mix(-118, -150 + 10 * q, up) - (s ? 16 : 0)]; }, n1 = pl(0), n2 = pl(2.2), B = bent(r([-22, -176]), [2, -134 + (n1[1] + 150) * .3], n1), L = bent(r([-14, -176]), [14, -152], [n2[0] + 14, n2[1]]);
  const str = [...Array(9).keys()].map(i => { const x = 20 + i * 5.6, y = -220 + 30 * sin(i / 8 * PI) * .5 - i * 4.4; return line([x, y], [x, -212 + (x - 8) / 58 * 192 + 4]); }).join('');
  return [['d', limb([-52, -76], [-54, 0], 2.4, 2) + limb([-20, -76], [-18, 0], 2.4, 2) + limb([-54, -82], [-18, -82], 5, 5)], ['a', L.d + L.hand],
    ['d', smooth([[-50, -90], [-46, -130], [-42, -168], [-30, -188], [-16, -186], [-8, -168], [-14, -130], [-16, -90]].map(r)) + limb(r([-24, -184]), r([-17, -204]), 6.5, 6) + face([-19, 62], a * 1.4 + .12, r([-17, -198])) + dot(r([-36, -222]), 8) + smooth([[-50, -96], [-20, -100], [14, -92], [24, -76], [26, -30], [34, -1], [-18, -1], [-16, -50], [-46, -70]])],
    ['h', str], ['g', smooth([[10, -222], [22, -226], [38, -224], [52, -238], [64, -262], [76, -268], [80, -258], [70, -248], [58, -228], [42, -212], [24, -214], [12, -210]], 5) + limb([74, -258], [72, -8], 4.2, 4.6) + limb([11, -214], [68, -10], 5, 9) + limb([56, -5], [84, -5], 5, 5)], ['a', B.d], ['s', B.hand]];
};
R.bass = (t, e, j) => {
  const a = .03 * sin(t * PI / 2 + j) * e, x = -22, r = p => turn(fold(p, -150), [x, -150], a), up = ease(e), H = r([x - 1, -276]);
  const V = fiddle([20, -12], -PI / 2 + .03 + a * .5, 1, [[0, 20], [10, 42], [30, 49], [50, 43], [68, 29], [84, 28], [104, 36], [126, 33], [146, 17], [156, 6]], 262, 3.1);
  const c = V.at(84, 0), k = mix(22, 66, .5 + .5 * sin(t * PI / 2 + j)), bh = mp([x - 46, -138], [c[0] - k, c[1] - 4 + k * .02], up), ba = mix(1.35, .03, up), B = bent(r([x - 30, -228]), mp([x - 48, -184], [x - 42 + (bh[0] + 24) * .2, -166], up), bh);
  const lh = V.at(214 + 8 * sin(t * PI / 4 + j) * e, 3), L = bent(r([x + 27, -229]), [43, -192], lh);
  const leg = q => limb([x + q * 9, -146], [x + q * 13, -78], 12, 9) + limb([x + q * 13, -78], [x + q * 14, -8], 9, 6) + shoes(x + q * 15);
  return [['d', leg(-1) + leg(1) + suit(r, x) + limb(r([x, -240]), H, 8, 8) + front(H, a * 1.5 + .1)], ['c', `M${r([x - 7, -243])}L${r([x, -218])}L${r([x + 7, -243])}Z`], ['k', limb([20, -14], [20, 0], 1.5, 1)], ['w', V.body],
    ['f', limb(V.at(90, 0), V.at(176, 0), 4, 3) + limb(V.at(8, 0), V.at(46, 0), 2, 4.4) + limb(V.at(60, -11), V.at(60, 11), 1.4, 1.4)], ['k', V.neck], ['a', L.d], ['c', L.cuff], ['s', L.hand], ['b', line(along(bh, ba, -4), along(bh, ba, 100))], ['a', B.d], ['c', B.cuff], ['s', B.hand]];
};
R.trombone = (t, e, j) => {
  const a = (.045 * sin(t * PI / 2 + j) + .01) * e, r = p => turn(p, [0, -150], a + LEAN * bow), up = ease(e), hd = r([2, -250]), ho = off(hd, 2, -250), ta = mix(.95, -.05 - .05 * sin(t * PI / 2 + j), up), m = r(mp([20, -196], [23, -265], up));
  const at = (d, y = 0) => along(along(m, ta, d), ta + PI / 2, y), u = t / 2 + j, st = [4, 30, 14, 40], i = Math.floor(u), f = ease(min(1, (u - i) * 4)), sl = mix(st[(i + 3) % 4], st[i % 4], f) * e;
  const h = at(44 + sl, 4), B = bent(r([-4, -230]), [(h[0] - 4) * .46, mix(-188, -207, up)], h), L = bent(r([8, -230]), mp([30, -190], r([32, -214]), up), at(22, 3));
  const leg = (x, k) => limb([x * .7, -142], [x + k, -78], 12, 8.5) + limb([x + k, -78], [x - 2, -8], 8.5, 5.5) + smooth([[x - 9, -9], [x + 4, -12], [x + 20, -5], [x + 21, 0], [x - 9, 0]]);
  return [['a', L.d], ['d', leg(-9, 2) + leg(6, 5) + smooth([[-17, -128], [-16, -165], [-19, -208], [-15, -233], [-4, -243], [7, -241], [17, -224], [19, -202], [15, -168], [16, -128]].map(r)) + limb(r([0, -238]), r([4, -262]), 8, 7) + face(ho, tip(a, 1.3) + .02, hd) + smooth([[-14, -270], [-16, -288], [-5, -301], [11, -300], [20, -289], [5, -290], [-7, -276]].map(p => turn([p[0] + ho[0], p[1] + ho[1]], hd, tip(a, 1.3))))],
    ['r', limb(at(0), at(78 + sl), 1.5, 1.5) + limb(at(6, 9), at(78 + sl, 9), 1.5, 1.5) + limb(at(78 + sl), at(78 + sl, 9), 1.5, 1.5) + limb(at(44 + sl), at(44 + sl, 9), 1.3, 1.3) + limb(at(20), at(20, -14), 1.3, 1.3) + limb(at(-34, -14), at(46, -14), 1.7, 2.6) + limb(at(-34, -14), at(-34, 7), 1.7, 1.7) + limb(at(-34, 7), at(6, 9), 1.7, 1.5) + `M${at(44, -17)}Q${at(64, -18)} ${at(72, -31)}L${at(72, 3)}Q${at(64, -10)} ${at(44, -11)}Z`],
    ['a', B.d], ['c', B.cuff], ['s', B.hand + L.hand]];
};
R.timpani = (t, e, j) => {
  const a = .03 * sin(t * PI + j) * e, r = p => turn(fold(p, -150), [0, -150], a), up = ease(e), H = r([0, -276]), dr = x => `M${x - 39} -112C${x - 38} -78 ${x - 20} -58 ${x} -58C${x + 20} -58 ${x + 38} -78 ${x + 39} -112Z`;
  const side = s => { const q = ((t + (s > 0 ? 1 : 0)) / 2 % 1 + 1) % 1, l = sin(min(1, q * 1.15) * PI) ** .8 * up, h = [s * mix(50, 45, up), -142 - 24 * l], g = PI / 2 + s * .62 - s * .5 * l - s * .25; return { A: bent(r([s * 29, -228]), r([s * (48 + 3 * l), -182 - 8 * l]), h), h, tip: along(h, PI / 2 + s * .45 - s * 1.5 * l, 30) }; }, P = side(-1), Q = side(1);
  const legs = x => limb([x - 30, -84], [x - 33, 0], 2, 1.7) + limb([x + 30, -84], [x + 33, 0], 2, 1.7) + limb([x, -60], [x, 0], 2.2, 2.2);
  return [['d', limb([-9, -146], [-11, -8], 12, 6) + limb([9, -146], [11, -8], 12, 6) + shoes(-12) + shoes(12) + suit(r) + limb(r([0, -240]), H, 8, 8) + front(H, a * 1.5)], ['c', `M${r([-7, -243])}L${r([0, -218])}L${r([7, -243])}Z`], ['k', legs(-42) + legs(42)], ['o', dr(-42) + dr(42)], ['v', dot([-42, -112], 40, 7) + dot([42, -112], 40, 7)], ['f', dot([-42, -112], 36, 5) + dot([42, -112], 36, 5)],
    ['b', line(P.h, P.tip) + line(Q.h, Q.tip)], ['c', dot(P.tip, 4.6) + dot(Q.tip, 4.6)], ['a', P.A.d + Q.A.d], ['c', P.A.cuff + Q.A.cuff], ['s', P.A.hand + Q.A.hand]];
};

R.horn = (t, e, j) => {
  const a = (.045 * sin(t * PI / 2 + j) + .01) * e, r = p => turn(p, [0, -150], a + LEAN * bow), up = ease(e), hd = r([2, -250]), ho = off(hd, 2, -250);
  const m = r(mp([17, -214], [22, -264], up)), ha = a * 1.2 + LEAN * bow + mix(.3, 0, up), at = (x, y) => turn([m[0] + x, m[1] + y], m, ha), c = at(13, 50), q = c.map(n).join(' ');
  const ring = (k, x = 0, y = 0) => { const o = at(13 + x, 50 + y); return `M${n(o[0] - k)} ${n(o[1])}a${k} ${k} 0 1 0 ${2 * k} 0a${k} ${k} 0 1 0 ${-2 * k} 0Z`; }, P = (x, y) => at(x, y).map(n).join(' ');
  const bell = at(-22, 78), B = bent(r([-7, -229]), r([-30, -190]), bell), L = bent(r([8, -230]), r(mp([32, -190], [40, -200], up)), at(25, 44 + 1.2 * sin(t * 2 * PI) * e));
  const leg = (x, k) => limb([x * .7, -142], [x + k, -78], 12, 8.5) + limb([x + k, -78], [x - 2, -8], 8.5, 5.5) + smooth([[x - 9, -9], [x + 4, -12], [x + 20, -5], [x + 21, 0], [x - 9, 0]]);
  return [['a', L.d], ['d', leg(-9, 2) + leg(6, 5) + smooth([[-17, -128], [-17, -165], [-20, -208], [-16, -233], [-4, -243], [7, -241], [17, -224], [20, -202], [16, -168], [16, -128]].map(r)) + limb(r([0, -238]), r([4, -262]), 8, 7) + face(ho, tip(a, 1.3) + .03, hd) + smooth([[-14, -268], [-17, -286], [-6, -301], [11, -300], [19, -290], [5, -289], [-6, -275]].map(p => turn([p[0] + ho[0], p[1] + ho[1]], hd, tip(a, 1.3))))],
    ['a', B.d], ['s', B.hand],
    ['r', `M${P(-4, 60)}C${P(-14, 64)} ${P(-30, 60)} ${P(-45, 58)}L${P(-17, 107)}C${P(-12, 90)} ${P(-2, 80)} ${P(7, 77)}Z`], ['k', smooth([at(-45, 58), at(-37, 76), at(-17, 107), at(-25, 86)])],
    ['q', ring(24) + ring(18, 1, 1) + `M${P(0, 0)}C${P(6, 6)} ${P(30, 8)} ${P(36, 42)}`], ['p', ring(9, 4, -2) + `M${P(6, 34)}L${P(24, 62)}M${P(-2, 44)}L${P(18, 68)}`], ['f', dot(at(23, 41), 3) + dot(at(26, 48), 3)], ['s', L.hand]];
};
R.piano = (t, e, j) => {
  const a = .05 * sin(t * PI / 2 + j) * e, hip = [-58, -92], r = p => turn([p[0] - 22, p[1]], hip, a + .34 * bow), up = ease(e), H = r([-15, -213]);
  const key = s => { const q = sin(t * PI * (s ? 1 : 2) + s * 2 + j); return mp([-34 - s * 6, -96], [-14 + 9 * sin(t * PI / 4 + s * 2), -111 - 5 * max(0, q)], up); }, k1 = key(0), k2 = key(1);
  const B = bent(r([-25, -176]), r(mp([-26, -134], [-14, -130], up)), k1), L = bent(r([-18, -176]), r(mp([-16, -136], [-2, -136], up)), k2);
  const leg = (x, y) => limb([-60, -90], [-20 + x, -84], 12, 9.5) + limb([-20 + x, -84], [-16 + x + y, -8], 9, 5.5) + smooth([[-23 + x + y, -9], [-12 + x + y, -12], [4 + x + y, -5], [5 + x + y, 0], [-23 + x + y, 0]]);
  return [['k', `M8 -108C30 -128 58 -192 94 -206L101 -202C98 -170 98 -140 97 -108Z`], ['i', `M20 -108C40 -130 64 -180 93 -196C91 -166 91 -138 90 -108Z`], ['b', line([62, -108], [76, -172])],
    ['d', limb([-76, -76], [-78, 0], 2.4, 2) + limb([-44, -76], [-42, 0], 2.4, 2) + limb([-78, -82], [-42, -82], 5, 5)], ['a', L.d], ['c', L.cuff], ['s', L.hand],
    ['d', leg(4, 4) + leg(0, 0) + smooth([[-50, -88], [-47, -130], [-43, -168], [-31, -188], [-16, -186], [-8, -168], [-13, -130], [-14, -88]].map(r)) + limb(r([-24, -184]), r([-17, -204]), 7, 7) + face(off(H, 0, -275), a * 1.4 + .1 + .34 * bow, H) + smooth([[-15, -272], [-17, -289], [-6, -303], [11, -302], [20, -291], [5, -290], [-7, -276]].map(p => { const o = off(H, 0, -275); return turn([p[0] + o[0], p[1] + o[1]], H, a * 1.4 + .1 + .34 * bow); }))],
    ['k', limb([6, -84], [5, 0], 4.6, 3) + limb([88, -84], [89, 0], 4.6, 3) + limb([36, -84], [36, -8], 1.6, 1.6) + limb([42, -84], [42, -8], 1.6, 1.6) + limb([32, -6], [47, -6], 2.6, 2.6) +
      `M-2 -84L-2 -94L-26 -95L-26 -102L0 -104L2 -112L98 -112Q102 -98 97 -82L2 -82Z`], ['c', `M-25 -102L-2 -104L-2 -106.5L-25 -104.5Z`], ['k', `M4 -112L12 -140L15 -139L9 -112Z`],
    ['a', B.d], ['c', B.cuff], ['s', B.hand]];
};

/* ---------- the stage ---------- */
const NS = 'http://www.w3.org/2000/svg', el = (t, a, p) => { const x = document.createElementNS(NS, t); for (const k in a) x.setAttribute(k, a[k]); p?.append(x); return x; };
const LOOK = { d: ['url(#o-ink)', 'url(#o-rim)', 1.7], a: ['url(#o-ink)', 'url(#o-rim2)', 1.2], s: ['#5b2a20', '#e9a873', .9], w: ['url(#o-wood)', '#e9a566', 1.1], g: ['url(#o-gold)', '#f3c07e', .9], r: ['url(#o-gold)', '#ffd79a', .5], o: ['url(#o-copper)', '#f0a566', 1], v: ['#e6c9a2'], k: ['#150708', 'url(#o-rim2)', 1], f: ['#2a1210'], c: ['#f2d9bd'], m: ['#c7946a'], i: ['url(#o-wood)'] };
const PEN = { t: ['#fff0d8', 2], l: ['#7d402c', 1], b: ['#e2b184', 1.5], h: ['#f0c48f', .55], q: ['#d99a55', 4.2], p: ['#b87438', 2.6] };
function draw(f, parts) {
  parts = parts.map(([c, d]) => [c, d.split(/(?=M)/)]);
  f.parts ||= parts.map(([c, ds]) => { const g = el('g', {}, f.body), L = LOOK[c], set = a => ds.map(() => el('path', a, g));
    if (L) return [L[1] && set({ fill: L[1], stroke: L[1], 'stroke-width': L[2], 'stroke-linejoin': 'round', transform: 'translate(0 -.8)' }), set({ fill: L[0] })].filter(Boolean);
    return [set({ fill: 'none', 'stroke-linecap': 'round', stroke: PEN[c][0], 'stroke-width': PEN[c][1] })]; });
  parts.forEach(([, ds], i) => f.parts[i].forEach(set => set.forEach((p, k) => p.setAttribute('d', ds[k]))));
}
const WHO = { violin: [0, -18], flute: [0, 24], harp: [0, -14], clarinet: [0, -30], cello: [0, -8], trombone: [1, 40], bass: [0, -6], timpani: [0, 0], piano: [0, -12], horn: [0, 2] }; // mirrored, nudge so each sits over its label
const wrap = (s, w = 15) => { const o = ['']; for (const x of s.replace(/ \(.*?\)/g, '').replace(/(mvt|No\.) (\d)/g, '$1\u00a0$2').split(' ')) (o.at(-1) + ' ' + x).trim().length <= w || !o.at(-1) ? o[o.length - 1] = (o.at(-1) + ' ' + x).trim() : o.push(x); if (o.length > 3) { o.length = 3; o[2] += '…'; } return o; };

/* line: the players in place, left to right.
   In Timeline one newcomer stands in the gap the conductor is at. In Odd one out nobody is new, and the conductor stands by one player.
   Tapping a player calls ontap with their place in the line, or -1 for the newcomer. */
function build(stage) {
  const svg = stage.querySelector('svg'), q = s => svg.querySelector(s), world = q('#o-world'), con = q('#o-con'), cg = el('g', {}, con), C = { g: cg, body: el('g', {}, cg), x: null };
  el('rect', { class: 'hit', x: -95, y: -325, width: 190, height: 260, rx: 18, fill: 'transparent' }, cg);
  const O = { line: [], guest: null, gap: null, bpm: 80, playing: true, locked: false, heard: null, ontap: null, solo: false };
  let W = 0, H = 0, S = 1, cam = 0, ww = 0, pad = 0, fy = 0, drag = false, off = 0, px = 0, e = 1, beat = 0, last = 0, walk = 0, lean = 0, arrive = null, light = 0, sx = null, all = [], pace = 80, bowAt = 0; const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const slots = () => O.solo ? O.line.length + 1 : max(9, O.line.length + 2), room = () => { ww = max(W * .88, 1330 * S, O.solo ? 0 : 850, slots() * max(94, 134 * S)); pad = ww > W ? 0 : (W - ww) / 2; };
  const sp = () => min(ww / slots(), max(205 * S, 94)), mid = (i, n) => ww / 2 + (i - (n - 1) / 2) * sp(n); // where the placed players stand when nobody is between them
  const spot = g => { const n = O.line.length; return mid(g - .5, n) + (g === 0 ? -.5 : g === n ? .5 : 0) * sp(n); };
  const stand = (i, g) => { const n = O.line.length; return mid(i, n) + (g == null || g === 0 || g === n ? 0 : i < g ? -.5 : .5) * sp(n); };
  const at = x => { const n = O.line.length; let g = 0; while (g < n && mid(g, n) < x) g++; return g; };
  const choose = g => { if (g === O.gap || !O.guest) return; O.gap = g; if (O.guest.x == null) O.guest.x = spot(g); con.setAttribute('aria-valuemax', O.line.length); con.setAttribute('aria-valuenow', g); con.setAttribute('aria-valuetext', g === 0 ? 'Before everyone' : g === O.line.length ? 'After everyone' : 'Between ' + O.line[g - 1].text[0] + ' and ' + O.line[g].text[0]); };
  const hear = i => { O.heard = i < 0 ? O.guest : O.line[i]; if (!O.solo) return; con.setAttribute('aria-valuemax', O.line.length - 1); con.setAttribute('aria-valuenow', i); con.setAttribute('aria-valuetext', 'Player ' + (i + 1)); };
  const near = x => all.reduce((b, p) => p.x != null && abs(p.x - x) < abs((b?.x ?? 1e9) - x) ? p : b, null), place = p => p === O.guest ? -1 : O.line.indexOf(p);
  const under = (x, y) => { const p = near(x); return p && abs(p.x - x) < sp() * (O.solo ? .5 : .3) && y > fy - 320 * S && y < fy + 80 * S ? p : null; };
  const make = kind => { const g = el('g', {}, q('#o-players')), [flip, dx] = WHO[kind]; el('ellipse', { fill: 'url(#o-sh)', rx: 70, ry: 11, cy: 2, cx: 0 }, g); const p = { kind, dx, g, body: el('g', flip ? { transform: 'scale(-1 1)' } : {}, g), lab: el('g', {}, q('#o-labels')), j: all.length * 1.37 % 3, lit: 0, e: 0, show: 0, x: null }; all.push(p); return p; };
  const print = p => { const [year, title = '', wrong] = p.text, g = p.lab, big = max(16, 23 * S), sm = max(11.5, 14 * S), c = wrong ? '#ff8470' : '#f8dfc6'; g.replaceChildren(); el('text', { y: big, 'font-size': O.solo || String(year).length > 5 ? big * .74 : big, 'font-weight': 600, fill: c }, g).textContent = year; wrap(title).forEach((s, k) => { el('text', { y: big + sm * 1.22 * (k + 1), 'font-size': sm, fill: c, opacity: wrong ? 1 : .85 }, g).textContent = s; }); };
  O.clear = () => { all.forEach(p => { p.g.remove(); p.lab.remove(); }); all = []; O.line = []; O.guest = O.gap = O.heard = null; O.solo = O.locked = false; C.x = null; O.mood(null); room(); };
  O.seat = (kind, ...text) => { const p = make(kind); p.text = text; print(p); O.line.push(p); room(); };      // the one everyone starts from
  O.enter = kind => { O.heard = null; O.mood(null); O.guest = make(kind); O.locked = false; O.gap = null; choose(O.line.length); O.guest.x = spot(O.gap) + 230 * S; }; // a new piece walks on from the right
  O.walkTo = async g => { while (O.gap !== g) { choose(O.gap + Math.sign(g - O.gap)); await new Promise(ok => setTimeout(ok, 420)); } await new Promise(ok => { arrive = ok; }); };
  O.settle = (...text) => { const p = O.guest; p.text = text; print(p); O.line.splice(O.gap, 0, p); O.guest = O.gap = null; O.heard = p; O.locked = false; room(); };
  O.gather = kinds => { O.solo = true; O.line = kinds.map(make); room(); hear(0); cam = 0; };                 // everyone for Odd one out
  O.hear = i => hear(i);
  O.label = (i, ...text) => { const p = O.line[i]; p.text = text; print(p); };
  O.shine = list => O.line.forEach((p, i) => { p.star = list.includes(i); });                 // picked out once the answer is known
  O.mood = colour => { const m = q('#o-mood'); if (colour) m.style.fill = colour; m.style.opacity = colour ? .58 : 0; };
  O.bow = () => { bowAt = performance.now(); O.heard = null; };
  function size() {
    const b = stage.getBoundingClientRect(); if (!b.width) return; W = b.width; H = b.height; S = max(min(H / 800, W * .88 / 1330, 1.2), min(H / 900, .5)); room(); fy = H * .625;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); const hz = H * .54;
    for (const [id, y, h] of [['bg', 0, hz + 1], ['mood', 0, fy + 106 * S], ['fl', hz, fy - hz + 12 * S], ['riser', fy + 10 * S, 96 * S], ['pit', fy + 106 * S, H]]) for (const [k, v] of Object.entries({ x: 0, y, width: W, height: h })) q('#o-' + id).setAttribute(k, v);
    q('#o-edge').setAttribute('d', line([0, fy + 10 * S], [W, fy + 10 * S])); all.forEach(p => { p.x = null; p.text && print(p); }); C.x = null; cam = max(0, (ww - W) / 2);
  }
  function frame(now) {
    if (!O.on) return;
    const dt = max(0, min(.05, (now - last) / 1000 || 0)), ex = k => 1 - Math.exp(-dt * k); last = now; const bt = (now - bowAt) / 1000, on = O.playing && !(bowAt && bt < 5), dip = (a, b) => ease(max(0, min(1, (bt - a) / .7))) - ease(max(0, min(1, (bt - b) / .8))); bow = bowAt && bt < 6 ? dip(.5, 1.7) + (calm ? 0 : dip(2.7, 3.9)) : 0;
    e += ((on ? 1 : 0) - e) * ex(4); if (e > .995) e = 1;
    pace = mix(pace, O.bpm, ex(3)); if (!calm) beat += dt * pace / 60 * (on ? 1 : e); O.beat = beat;
    const n0 = O.line.length, lo = spot(0), hi = spot(n0); if (drag) { px2 = px + cam - pad + off; }
    const to = drag ? max(lo - 20, min(hi + 20, px2)) : O.solo && O.heard ? O.heard.x ?? ww / 2 : O.gap != null ? spot(O.gap) : C.x ?? ww / 2, was = C.x ?? to, d = to - was; if (drag && moved) { if (!O.solo) choose(at(to)); else if (near(to) && near(to) !== O.heard) hear(place(near(to))); }
    const step = drag ? d * ex(16) : Math.sign(d) * min(abs(d) * ex(6) + min(abs(d), 40 * S * dt), 620 * S * dt, abs(d)); C.x = was + step;
    if (arrive && !drag && abs(C.x - to) < 2 && abs((O.guest?.x ?? to) - to) < 3) { const f = arrive; arrive = null; f(); }
    const v = dt ? step / dt / S : 0; walk += abs(v) * dt * .045; lean = mix(lean, max(-.16, min(.16, v / 3000)), ex(9));
    cam = ww > W ? mix(cam, max(0, min(ww - W, C.x - W / 2)), ex(6)) : 0; world.setAttribute('transform', `translate(${n(pad - cam)} 0)`);
    for (const p of all) {
      const i = O.line.indexOf(p), g = p === O.guest, aim = i >= 0 ? stand(i, O.gap) : O.gap != null ? spot(O.gap) : null; if (aim != null) p.x = p.x == null ? aim : mix(p.x, aim, ex(7));
      p.show = mix(p.show, aim == null ? 0 : 1, ex(8)); p.lit = mix(p.lit, p.star || (O.heard ? p === O.heard : g && O.gap != null) ? 1 : 0, ex(9)); p.e = mix(p.e, O.solo && p !== O.heard ? 0 : 1, ex(5)); p.g.style.opacity = p.show > .99 ? 1 : p.show; if (p.x == null) continue;
      p.g.setAttribute('transform', `translate(${n(p.x + p.dx * S)} ${n(fy)}) scale(${S.toFixed(3)})`); p.g.style.filter = p.lit > .03 ? `brightness(${(1 + p.lit * .95).toFixed(2)})` : ''; p.lab.setAttribute('transform', `translate(${n(p.x)} ${n(fy + 18 * S)})`); draw(p, R[p.kind](beat + p.j * .015, e * p.e > .985 ? 1 : e * p.e, p.j));
    }
    const cs = S * 1.22; cg.setAttribute('transform', `translate(${n(C.x)} ${n(H + 128 * cs - abs(sin(walk)) * min(1, abs(v) / 90) * 7 * S)}) scale(${cs.toFixed(3)})`); draw(C, R.conductor(beat, e, 0, lean, 0, 0, max(.5, min(1.12, 1.34 - pace * .0049))));
    light = mix(light, O.heard || O.gap != null ? 1 : 0, ex(6)); const aim = O.heard ? O.heard.x ?? ww / 2 : O.gap != null ? spot(O.gap) : sx ?? ww / 2; sx = light < .05 ? aim : mix(sx ?? aim, aim, ex(7));
    for (const [id, k] of [['#o-beamp', 1], ['#o-beamf', .25], ['#o-poolp', 1]]) q(id).setAttribute('opacity', (light * k).toFixed(2));
    for (const id of ['#o-beamp', '#o-beamf']) q(id).setAttribute('d', `M${n(sx - 20 * S)} -40L${n(sx + 20 * S)} -40L${n(sx + 92 * S)} ${n(fy + 4 * S)}L${n(sx - 92 * S)} ${n(fy + 4 * S)}Z`);
    for (const [a, b] of [['cx', C.x], ['cy', H], ['rx', 210 * S], ['ry', 230 * S]]) q('#o-pitl').setAttribute(a, n(b));
    for (const [a, b] of [['cx', sx], ['cy', fy + 2 * S], ['rx', 100 * S], ['ry', 15 * S]]) q('#o-poolp').setAttribute(a, n(b));
    requestAnimationFrame(frame);
  }
  let px2 = 0, moved = false, from = null, down = null; const X = ev => ev.clientX - stage.getBoundingClientRect().left, tap = i => { hear(i); O.ontap?.(i); };
  con.addEventListener('pointerdown', ev => { if (O.locked) return; px = X(ev); off = C.x - (px + cam - pad); drag = true; moved = false; from = O.heard; down = [-99, -99]; stage.setPointerCapture(ev.pointerId); ev.stopPropagation(); });
  stage.addEventListener('pointerdown', ev => { down = [X(ev), ev.clientY]; });
  stage.addEventListener('click', ev => { // a click, so that dragging the page past the stage on a phone isn't a tap
    if (O.locked || down && (moved || hypot(X(ev) - down[0], ev.clientY - down[1]) > 10)) { moved = false; return; }
    const x = X(ev) + cam - pad, p = O.ontap && under(x, ev.clientY - stage.getBoundingClientRect().top); if (p) tap(place(p)); else if (!O.solo) choose(at(x)); });
  stage.addEventListener('pointermove', ev => { if (drag) { if (abs(X(ev) - px) > 3) moved = true; px = X(ev); } });
  for (const t of ['pointerup', 'pointercancel']) stage.addEventListener(t, () => { if (drag && O.solo && moved && O.heard !== from) tap(place(O.heard)); drag = false; });
  con.addEventListener('keydown', ev => { const d = { ArrowLeft: -1, ArrowRight: 1 }[ev.key]; if (!d || O.locked) return; const m = O.line.length; if (O.solo) { tap(max(0, min(m - 1, place(O.heard) + d))); ev.preventDefault(); return; } choose(max(0, min(m, O.gap == null ? (d < 0 ? Math.floor((m - 1) / 2) : Math.ceil((m + 1) / 2)) : O.gap + d))); ev.preventDefault(); });
  O.run = on => { if (on === !!O.on) return; O.on = on; if (on) { size(); last = performance.now(); requestAnimationFrame(frame); } };
  new ResizeObserver(() => { if (O.on) size(); }).observe(stage); return O;
}
build.players = Object.keys(WHO); return build;
})();
