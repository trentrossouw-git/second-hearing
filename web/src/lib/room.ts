/* The room on the home page: someone listening to a gramophone in the last of the sun.
   Shapes are drawn on canvases that hold paint rather than colour: red is how light the paint is, green how much sun it gets
   and blue which set of colours it's from (0 wood and plaster, .5 brass, 1 velvet). The shader adds the window, the shadows,
   the colours, and the grain that the sun breaks up into. Everything is placed in a picture 1600 wide and 900 high. */
type Ctx = CanvasRenderingContext2D;
type Pt = readonly [number, number];
const { sin, cos, max, min, PI, round, hypot } = Math;
const WIDE = 1600, HIGH = 900, WALL = 660, FEET = 806;
/** The middle of what matters, for screens that can't show it all. */
const FOCUS = 1050;
const PLASTER = 0, BRASS = 0.5, VELVET = 1;

const paint = (tone: number, sun: number, set: number) => `rgb(${round(tone * 255)} ${round(sun * 255)} ${round(set * 255)})`;
const turn = ([x, y]: Pt, [cx, cy]: Pt, a: number): Pt => [cx + (x - cx) * cos(a) - (y - cy) * sin(a), cy + (x - cx) * sin(a) + (y - cy) * cos(a)];
const swing = (t: number, every: number, by = 0) => sin((t / every + by) * 2 * PI);

/** A curve through every point. */
function curve(pts: readonly Pt[], closed = true): Path2D {
  const path = new Path2D(), n = pts.length, at = (i: number): Pt => (closed ? pts[(i + n) % n]! : pts[max(0, min(n - 1, i))]!);
  path.moveTo(...at(0));
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    path.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]);
  }
  if (closed) path.closePath();
  return path;
}
/** An arm or a leg, thinner at one end. */
function limb([x, y]: Pt, [u, v]: Pt, r: number, s: number): Path2D {
  const path = new Path2D(), a = Math.atan2(v - y, u - x);
  path.arc(x, y, r, a + PI / 2, a - PI / 2); path.arc(u, v, s, a - PI / 2, a + PI / 2); path.closePath();
  return path;
}
const oval = (x: number, y: number, rx: number, ry: number, a = 0) => { const p = new Path2D(); p.ellipse(x, y, rx, ry, a, 0, 2 * PI); return p; };
const box = (x: number, y: number, w: number, h: number, r = 0) => { const p = new Path2D(); p.roundRect(x, y, w, h, r); return p; };

/** Where a bent arm's elbow goes. */
function elbow([x, y]: Pt, [u, v]: Pt, a: number, b: number, side: number): Pt {
  const d = min(hypot(u - x, v - y), a + b - 0.01), k = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(max(0, a * a - k * k)) * side;
  return [x + ((u - x) * k - (v - y) * h) / d, y + ((v - y) * k + (u - x) * h) / d];
}

/** What never moves: plaster, boards, the rug, and a cabinet of records in the dark. */
function drawWalls(c: Ctx) {
  const fill = (p: Path2D, tone: number, set = PLASTER) => { c.fillStyle = paint(tone, 1, set); c.fill(p); };
  fill(box(-400, -400, 2400, 1700), 0.86);
  fill(box(-400, WALL - 34, 2400, 34), 0.92); fill(box(-400, WALL - 36, 2400, 3), 0.62); fill(box(-400, WALL - 5, 2400, 5), 0.4);
  fill(box(-400, WALL, 2400, 700), 0.66);
  c.strokeStyle = paint(0.5, 1, PLASTER); c.lineWidth = 1.6;
  for (let i = -14; i < 15; i++) { c.beginPath(); c.moveTo(800 + i * 82, WALL); c.lineTo(800 + i * 190, 1100); c.stroke(); }
  for (const [x, y, w] of [[310, 742, 76], [640, 702, 54], [905, 856, 120], [1290, 712, 58], [110, 822, 105]] as const) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y); c.stroke(); }
  fill(oval(1052, 812, 372, 62), 0.34, VELVET); fill(oval(1052, 810, 352, 55), 0.62, VELVET); fill(oval(1052, 810, 338, 51), 0.4, VELVET);
  // pictures and the cabinet
  for (const [x, y, w, h] of [[1392, 236, 96, 128], [1508, 268, 74, 96]] as const) { fill(box(x, y, w, h), 0.2); fill(box(x + 7, y + 7, w - 14, h - 14), 0.9); fill(box(x + 22, y + 24, w - 44, h - 52), 0.5); }
  fill(box(1376, 548, 300, 212), 0.3); fill(box(1368, 540, 320, 12), 0.42); fill(box(1390, 566, 260, 82), 0.1); fill(box(1390, 662, 260, 82), 0.1);
  for (let i = 0; i < 34; i++) { const h = 62 + ((i * 37) % 13); fill(box(1393 + i * 7.3, 648 - h, 6, h), 0.3 + ((i * 53) % 50) / 100, i % 5 === 0 ? VELVET : i % 3 ? PLASTER : BRASS); if (i < 26) fill(box(1393 + i * 7.3, 744 - h, 6, h), 0.26 + ((i * 29) % 50) / 100, i % 4 === 0 ? VELVET : PLASTER); }
}

/** Everything that stands in the room, a moment at a time. */
function drawRoom(c: Ctx, t: number, blow: number) {
  const flat = (p: Path2D, tone: number, sun: number, set = PLASTER) => { c.fillStyle = paint(tone, sun, set); c.fill(p); };
  /** Sunlit at one side and turning away from it towards the other. */
  const lit = (p: Path2D, tone: number, [x, y]: Pt, [u, v]: Pt, set = PLASTER, from = 1, to = 0) => { const g = c.createLinearGradient(x, y, u, v); g.addColorStop(0, paint(tone, from, set)); g.addColorStop(1, paint(tone, to, set)); c.fillStyle = g; c.fill(p); };
  const line = (p: Path2D, w: number, tone: number, sun: number, set = PLASTER) => { c.strokeStyle = paint(tone, sun, set); c.lineWidth = w; c.stroke(p); };
  c.lineCap = c.lineJoin = 'round';
  const BEAT = 60 / 66, breath = swing(t, 5.2);

  // ---- the cat, watching the leaves
  const swish = swing(t, 3.6) * 0.5 + swing(t, 9.1) * 0.5, look = swing(t, 11) * 3 + swing(t, 4.7), ear = max(0, swing(t, 6.1)) ** 24 * 5, K: Pt = [612 + look, 699];
  const fur = 0.25, sit = (pts: Pt[]) => curve(pts.map(([x, y]) => [x, y] as const));
  line(curve([[640, 800], [674, 810], [704, 804 - swish * 5], [722, 786 - swish * 12], [738 + swish * 4, 778 - swish * 20]], false), 11, fur, 0.35);
  lit(sit([[612, 702], [637, 712], [648, 746], [655, 778], [651, 803], [612, 808], [573, 803], [569, 778], [576, 746], [587, 712]]), fur, [576, 0], [640, 0], PLASTER, 1, 0);
  lit(curve([[K[0] - 26, K[1] - 2], [K[0] - 25, K[1] - 20], [K[0] - 23 - ear, K[1] - 36], [K[0] - 12, K[1] - 24], [K[0], K[1] - 23], [K[0] + 12, K[1] - 24], [K[0] + 22, K[1] - 36], [K[0] + 25, K[1] - 19], [K[0] + 26, K[1] - 2], [K[0] + 14, K[1] + 16], [K[0], K[1] + 20], [K[0] - 14, K[1] + 16]]), fur, [K[0] - 22, 0], [K[0] + 18, 0]);

  // ---- the table
  const wood = 0.42;
  for (const d of [-1, 1]) lit(curve([[856, 762], [860 + d * 20, 772], [860 + d * 44, 800], [860 + d * 54, 806], [860 + d * 38, 808], [860 + d * 16, 786], [860, 780]]), wood, [820, 0], [910, 0]);
  lit(curve([[852, 664], [850, 690], [844, 712], [852, 736], [853, 772], [868, 772], [869, 736], [877, 712], [871, 690], [869, 664]]), wood, [844, 0], [878, 0]);
  lit(box(776, 652, 170, 13, 6), 0.56, [780, 0], [960, 0]); flat(box(776, 660, 170, 5, 2), 0.3, 0.2);

  // ---- the gramophone
  lit(box(800, 598, 122, 54, 3), 0.5, [800, 0], [930, 0]); flat(box(794, 643, 134, 10, 3), 0.34, 0.6); flat(box(796, 594, 130, 8, 3), 0.64, 0.8);
  line(curve([[812, 612], [862, 612], [910, 612], [910, 634], [862, 634], [812, 634], [812, 612]], false), 1.6, 0.3, 0.6);
  const wind = new Path2D(); wind.moveTo(922, 624); wind.lineTo(938, 624); wind.lineTo(938, 606); line(wind, 4.5, 0.8, 0.5, BRASS); flat(oval(938, 603, 5, 6), 0.3, 0.5);
  flat(oval(866, 590, 53, 9.5), 0.16, 0.5); flat(oval(866, 587.5, 53, 9.5), 0.1, 0.5);
  // the record: the sun catches the grooves as it turns
  const spin = (t / 1.9) * 2 * PI;
  for (const r of [0.92, 0.76, 0.6]) for (const o of [0, PI]) { const p = new Path2D(), a = PI * 1.12 + 0.1 * sin(spin + o + r * 3); p.ellipse(866, 587.5, 53 * r, 9.5 * r, 0, a + o, a + o + 0.5 + 0.12 * sin(spin * 2 + r * 5)); line(p, 1.5, 0.62, 1); }
  flat(oval(866, 587, 16, 3.2), 0.62, 1, VELVET); flat(oval(866 + 9 * cos(spin), 587 + 1.8 * sin(spin), 2.4, 1), 0.95, 1);
  const wob = sin(spin) * 0.7;
  line(curve([[818, 592], [806, 566], [804, 536], [814, 512], [832, 502]], false), 11, 0.72, 0.9, BRASS);
  line(curve([[815, 592], [803, 566], [801, 536], [811, 510]], false), 3, 1, 1, BRASS);
  line(curve([[824, 574 + wob], [846, 576 + wob], [866, 582 + wob]], false), 4.5, 0.8, 0.9, BRASS); flat(oval(868, 580 + wob, 6.5, 5.5), 0.6, 0.7, BRASS);
  // Notes coming out make it jump.
  c.save(); c.translate(822, 503); c.rotate(-0.05 * blow * sin(t * 31)); c.scale(1 + 0.07 * blow * (1 + sin(t * 44)), 1 + 0.07 * blow * (1 + sin(t * 44))); c.translate(-822, -503);
  const horn = new Path2D(); horn.moveTo(820, 492); horn.bezierCurveTo(868, 482, 900, 442, 926, 352); horn.bezierCurveTo(980, 380, 1000, 470, 975, 545); horn.bezierCurveTo(930, 512, 880, 508, 822, 514); horn.closePath();
  lit(horn, 0.84, [850, 430], [905, 560], BRASS);
  // petals round the rim, then the dark inside
  const rim: Pt[] = [], C: Pt = [951, 449], lean = 0.25;
  for (let i = 0; i < 32; i++) { const a = (i / 32) * 2 * PI, k = 1 + 0.045 * cos(a * 8); rim.push(turn([C[0] + 45 * k * cos(a), C[1] + 102 * k * sin(a)], C, -lean)); }
  c.save(); c.clip(horn);
  for (let i = 9; i < 24; i += 2) { const [x, y] = rim[i]!, p = new Path2D(); p.moveTo(824, 503); p.quadraticCurveTo(880, 503 + (y - 503) * 0.22, x, y); line(p, 1.5, 0.45, 0.5, BRASS); }
  c.restore();
  lit(curve(rim), 1, [900, 380], [1010, 540], BRASS, 1, 0.45);
  const inner = (k: number, dx: number) => curve(rim.map(([x, y]) => [C[0] + (x - C[0]) * k + dx, C[1] + (y - C[1]) * k] as const));
  lit(inner(0.9, 0), 0.72, [905, 400], [985, 440], VELVET, 0, 1); lit(inner(0.56, -10), 0.42, [915, 430], [960, 450], VELVET, 0, 0.7); flat(inner(0.2, -21), 0.1, 0, VELVET);
  for (let i = 0; i < 32; i += 4) { const [x, y] = rim[i + 2]!, p = new Path2D(); p.moveTo(C[0] - 21 + (x - C[0]) * 0.2, C[1] + (y - C[1]) * 0.2); p.lineTo(C[0] + (x - C[0]) * 0.89, C[1] + (y - C[1]) * 0.89); line(p, 1.4, 0.24, 0.3, VELVET); }
  c.restore();

  // ---- the armchair: far side and back
  const red = 0.56;
  flat(limb([1268, 766], [1284, 806], 9, 5), 0.2, 0); flat(limb([1052, 766], [1044, 806], 9, 5), 0.24, 0.6);
  lit(curve([[1226, 764], [1232, 640], [1244, 520], [1254, 432], [1272, 394], [1304, 386], [1330, 404], [1332, 450], [1322, 560], [1312, 660], [1302, 770]]), red, [1236, 0], [1300, 60], VELVET, 1, 0);
  line(curve([[1262, 420], [1286, 404], [1312, 404]], false), 2, 0.34, 0.5, VELVET);

  // ---- someone listening
  const nod = 0.05 * swing(t, BEAT * 4) + 0.03 * swing(t, BEAT * 8, 0.2), head: Pt = [1219 + nod * 50, 463 + breath * 0.8];
  const shoulder: Pt = [1222, 548 + breath * 1.4], tap = max(0, swing(t, BEAT)) ** 2;
  // the leg that's down, then the one that's crossed and keeps time
  const dark = 0.27;
  lit(limb([1172, 682], [1046, 662], 30, 21), dark, [0, 640], [0, 706]); lit(limb([1046, 662], [1030, 782], 20, 12), dark, [1016, 0], [1062, 0]);
  lit(curve([[1042, 778], [1044, 798], [1040, 806], [984, 807], [970, 803], [976, 794], [1000, 788], [1018, 776]]), 0.16, [980, 780], [1046, 806]);
  const knee: Pt = [1030, 628], kick = -0.13 * tap + 0.03, ankle = turn([958, 738], knee, kick * 0.5), foot = (x: number, y: number) => turn([ankle[0] + x, ankle[1] + y], ankle, kick * 2.4 + 0.25);
  lit(limb([1178, 672], knee, 31, 22), dark, [1060, 610], [1090, 700], PLASTER, 1, 0); lit(limb(knee, ankle, 21, 11), dark, [974, 660], [1018, 700]);
  flat(limb(ankle, foot(-4, 10), 8.5, 8), 0.8, 1, VELVET);
  lit(curve([foot(9, 4), foot(12, 20), foot(6, 27), foot(-38, 29), foot(-56, 24), foot(-50, 15), foot(-28, 11), foot(-12, 3)]), 0.16, foot(-40, 8), foot(10, 30));
  // jumper, collar, neck and head
  const jumper = 0.94;
  lit(limb([head[0] + 6, head[1] + 24], [1226, 540], 15, 20), 0.58, [1198, 500], [1240, 508]);
  lit(curve([[1172, 708], [1166, 652], [1176, 598], [1190, 552], [1206, 530 + breath], [1236, 526 + breath], [1256, 544], [1260, 600], [1252, 660], [1238, 712]]), jumper, [1172, 600], [1262, 622]);
  lit(curve([[1203, 540 + breath], [1208, 523 + breath], [1226, 518 + breath], [1244, 522 + breath], [1246, 534 + breath], [1226, 540 + breath]]), jumper, [1200, 0], [1244, 0]);
  const face = (pts: Pt[]) => pts.map(([x, y]) => turn([head[0] + x, head[1] + y], [head[0] + 8, head[1] + 24], nod + 0.13));
  lit(curve(face([[-25, -22], [-30, -8], [-29, -2], [-34, 5], [-39, 13], [-35, 17], [-30, 18], [-32, 23], [-29, 26], [-30, 31], [-28, 40], [-16, 43], [0, 36], [14, 24], [22, 2], [16, -24], [-6, -34]])), 0.7, face([[-30, 0]])[0]!, face([[24, 16]])[0]!);
  line(curve(face([[-26, 3], [-21, 5.5], [-16, 4]]), false), 2, 0.1, 0); line(curve(face([[-28, -6], [-21, -9], [-14, -7]]), false), 2.2, 0.16, 0); line(curve(face([[-30, 24.5], [-25, 25], [-21, 23]]), false), 1.6, 0.22, 0);
  lit(curve(face([[-28, -20], [-31, -33], [-18, -45], [2, -48], [22, -42], [35, -26], [38, -4], [34, 16], [24, 28], [14, 26], [10, 12], [4, 2], [2, -10], [-8, -18], [-18, -16]])), 0.2, face([[-20, -44]])[0]!, face([[26, 4]])[0]!);
  lit(oval(...face([[3, 8]])[0]!, 5, 8, 0.2), 0.62, face([[-3, 0]])[0]!, face([[9, 8]])[0]!);

  // ---- the near side of the chair
  lit(curve([[1054, 776], [1050, 720], [1052, 660], [1078, 640], [1160, 634], [1262, 628], [1308, 640], [1310, 700], [1304, 776], [1180, 780]]), red, [1050, 640], [1250, 740], VELVET, 0.9, 0);
  lit(curve([[1042, 642], [1046, 622], [1070, 612], [1160, 608], [1262, 600], [1300, 606], [1306, 636], [1262, 648], [1160, 652], [1072, 660], [1048, 656]]), red + 0.06, [1100, 600], [1130, 668], VELVET, 1, 0);
  lit(oval(1063, 637, 23, 25), red + 0.06, [1042, 620], [1088, 654], VELVET); line(oval(1063, 637, 14, 16), 1.8, 0.3, 0.5, VELVET);
  for (let y = 674; y < 770; y += 15) flat(oval(1061, y, 2.4, 2.4), 0.95, 1, BRASS);

  // ---- an arm on the chair, and a hand that can't help conducting
  const w = swing(t, BEAT * 2), hand: Pt = [1078 + 15 * swing(t, BEAT * 2, 0.25), 556 + 11 * swing(t, BEAT) * 0.8 + 5 * w], bend = elbow(shoulder, [hand[0] + 12, hand[1] + 6], 78, 84, -1), wrist: Pt = [hand[0] + 12, hand[1] + 6];
  lit(limb(shoulder, bend, 25, 17), jumper, [bend[0] + 10, bend[1] - 40], [bend[0] + 44, bend[1] + 8]); lit(limb(bend, wrist, 17, 10.5), jumper, [1120, hand[1] - 14], [1136, bend[1] + 20], PLASTER, 1, 0);
  const aim = -0.35 + 0.28 * swing(t, BEAT, 0.12), f = (x: number, y: number) => turn([hand[0] + x, hand[1] + y], hand, aim);
  lit(curve([f(8, -6), f(-4, -9), f(-14, -7), f(-27, -1), f(-28, 2), f(-15, 1), f(-23, 7), f(-22, 10), f(-10, 6), f(-4, 9), f(8, 8)]), 0.68, [hand[0] - 20, hand[1] - 8], [hand[0] + 18, hand[1] + 14]);
}

const VS = 'attribute vec2 p;varying vec2 q;void main(){q=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
const FS = `precision highp float;varying vec2 q;uniform sampler2D walls,room,shadows;uniform float t,k,grain;uniform vec2 size,off;
float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
vec3 five(float v,vec3 a,vec3 b,vec3 c,vec3 d,vec3 e){v=clamp(v,0.,1.)*4.;return v<1.?mix(a,b,v):v<2.?mix(b,c,v-1.):v<3.?mix(c,d,v-2.):mix(d,e,v-3.);}
vec3 wood(float v){return five(v,vec3(.085,.022,.030),vec3(.290,.085,.070),vec3(.600,.300,.185),vec3(.855,.620,.430),vec3(.975,.890,.760));}
vec3 brass(float v){return five(v,vec3(.090,.025,.022),vec3(.380,.150,.060),vec3(.720,.390,.130),vec3(.930,.660,.300),vec3(1.,.900,.640));}
vec3 velvet(float v){return five(v,vec3(.095,.014,.028),vec3(.330,.035,.060),vec3(.620,.090,.115),vec3(.830,.250,.200),vec3(.960,.600,.480));}
float leaf(vec2 p,vec2 c,float a,float s){p-=c;float u=cos(a)*p.x+sin(a)*p.y,v=-sin(a)*p.x+cos(a)*p.y;u/=s;v/=s*.42*(1.-.35*u);return smoothstep(1.25,.75,length(vec2(u,v)));}
// The window's light, folded where the wall meets the floor.
float window(vec2 p){
  float d=max(p.y-${WALL}.,0.);vec2 w=vec2(p.x-.30*min(p.y,${WALL}.)+1.15*d,min(p.y,${WALL}.)+1.15*d)-vec2(455.,30.);w.y-=.10*w.x;
  vec2 s=vec2(w.x/590.*3.,w.y/810.*4.),f=abs(fract(s)-.5);float e=.030+.00003*w.y;
  float on=smoothstep(.5-.030-e,.5-.030+e*.2,f.x);on=max(on,smoothstep(.5-.024-e,.5-.024+e*.2,f.y));
  on=(1.-on)*step(0.,s.x)*step(s.x,3.)*step(0.,s.y)*step(s.y,4.);
  if(on<.01)return 0.;
  float sway=sin(t*.55)*9.+sin(t*.91+1.)*5.,leaves=0.;
  // two sprigs, with a leaf to either side of each stem in turn
  for(int j=0;j<2;j++){float J=float(j);vec2 from=J<.5?vec2(650.,40.):vec2(640.,300.),way=J<.5?normalize(vec2(-1.,.40)):normalize(vec2(-1.,.16));way+=vec2(-way.y,way.x)*.0035*sway;
    vec2 r=w-from,g=vec2(dot(r,way),dot(r,vec2(-way.y,way.x)));float len=J<.5?440.:270.;g.y-=.0005*g.x*g.x;
    leaves=max(leaves,smoothstep(3.6,1.2,abs(g.y))*step(0.,g.x)*step(g.x,len));
    for(int i=0;i<13;i++){float n=float(i),h=hash(vec2(n,3.+J)),side=mod(n,2.)*2.-1.,x=18.+n*34.;if(x>len)break;
      float a=side*(.62+.3*h)+.13*sin(t*(.8+h)+n*2.);if(x+34.>len)a*=.1;float s=27.+13.*h;
      leaves=max(leaves,leaf(g,vec2(x,0.)+vec2(cos(a),sin(a))*s*.95,a,s));}}
  return on*(1.-.92*leaves);}
void main(){
  vec2 px=q*size,p=(px-off)/k;
  vec4 w=texture2D(walls,q),o=texture2D(room,q);float cover=o.a;if(cover>.004)o.rgb/=cover;
  // plaster and boards: the room's own light goes as it leaves the window, then the sun on top
  float d=p.x+.42*(p.y-300.)+40.*sin(p.y*.006),sun=window(p),shade=texture2D(shadows,q).a;
  float base=mix(.5,0.,smoothstep(1230.,1790.,d))*(1.-.16*smoothstep(560.,0.,p.x));base*=1.-.95*shade;
  float l=max(base,sun*(1.-shade)*(1.-.5*smoothstep(1330.,1640.,d)));
  // The grain: sun and shade break into each other instead of blending.
  vec2 cell=floor(px/grain);float n=.62*hash(cell)+.38*hash(floor(px/grain/1.9)+77.);n=mix(.12,.88,smoothstep(.10,.90,n));
  float tone;vec3 a,b;
  #define STEPS 2.
  float lw=l*STEPS,fw=fract(lw);lw=(floor(lw)+smoothstep(n-.10,n+.10,smoothstep(.06,.94,fw)))/STEPS;
  float lo=o.g;float m=hash(floor(px/max(1.,grain*.8))+31.);lo=smoothstep(m-.10,m+.10,mix(-.55,1.55,lo));
  tone=w.r*(lw<.5?mix(.27,.77,lw*2.):mix(.77,1.08,lw*2.-1.));a=mix(mix(wood(tone),brass(tone),clamp(w.b*2.,0.,1.)),velvet(tone),clamp(w.b*2.-1.,0.,1.));
  tone=o.r*mix(.20,1.05,lo);b=mix(mix(wood(tone),brass(tone),clamp(o.b*2.,0.,1.)),velvet(tone),clamp(o.b*2.-1.,0.,1.));
  vec3 col=mix(a,b,cover);
  vec2 v=q-.5;col*=1.-.35*dot(v,v);col+=(hash(px+3.)-.5)*.035;
  gl_FragColor=vec4(col,1.);}`;

/** How the picture fits a space: its scale, and where its corner goes. */
export function frame(w: number, h: number): { k: number; x: number; y: number } {
  const k = max(w / WIDE, h / HIGH);
  return { k, x: max(w - WIDE * k, min(0, w / 2 - FOCUS * k)), y: h - HIGH * k };
}
/** Where things are in the picture. */
export const HORN = { x: 955, y: 452, high: 200 };
export const GRAMOPHONE = { left: 776, top: 340, right: 1012, bottom: 812 };

export interface Room { run(on: boolean): void; blow(): void }

/** Draws the room in a canvas. Null where there's no WebGL. */
export function startRoom(cv: HTMLCanvasElement): Room | null {
  const gl = cv.getContext('webgl', { alpha: false, antialias: false }), make = () => document.createElement('canvas').getContext('2d')!;
  if (!gl) return null;
  const pr = gl.createProgram()!;
  for (const [kind, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]] as const) { const s = gl.createShader(kind)!; gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(pr, s); }
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
  gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const at = (n: string) => gl.getUniformLocation(pr, n), u = { t: at('t'), k: at('k'), grain: at('grain'), size: at('size'), off: at('off') };
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 1);
  const sheets = (['walls', 'room', 'shadows'] as const).map((name, i) => {
    gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.uniform1i(at(name), i);
    for (const [key, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]] as const) gl.texParameteri(gl.TEXTURE_2D, key, v);
    const c = make();
    return { c, send: () => { gl.activeTexture(gl.TEXTURE0 + i); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c.canvas); } };
  });
  const [walls, room, cast] = sheets as [(typeof sheets)[0], (typeof sheets)[0], (typeof sheets)[0]];
  let W = 0, H = 0, k = 1, x = 0, y = 0;
  function fit() {
    const r = min(devicePixelRatio || 1, 1.5), w = round(cv.clientWidth * r), h = round(cv.clientHeight * r);
    if (!w || !h) return false;
    if (w === W && h === H) return true;
    W = w; H = h; cv.width = W; cv.height = H; gl!.viewport(0, 0, W, H);
    ({ k, x, y } = frame(W, H));
    for (const { c } of [walls, room]) { c.canvas.width = W; c.canvas.height = H; }
    cast.c.canvas.width = round(W / 3); cast.c.canvas.height = round(H / 3);
    walls.c.setTransform(k, 0, 0, k, x, y); drawWalls(walls.c); walls.send();
    gl!.uniform1f(u.k, k); gl!.uniform1f(u.grain, max(1, 1.35 * r)); gl!.uniform2f(u.size, W, H); gl!.uniform2f(u.off, x, y);
    return true;
  }
  /** The shadows are the room again: laid flat across the floor, then standing up against the wall. */
  function castShadows() {
    const c = cast.c, s = 1 / 3, across = 0.62, flat = 0.72, turnUp = (FEET - WALL) / flat;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, c.canvas.width, c.canvas.height);
    for (const wall of [false, true]) {
      c.save(); c.setTransform(k * s, 0, 0, k * s, x * s, y * s); c.beginPath(); c.rect(-400, wall ? -400 : WALL, 2400, wall ? WALL + 400 : 900); c.clip();
      // in the picture's own units, from the sheet, which is in pixels
      if (wall) c.transform(1, 0, 0, 1, across * turnUp, WALL - FEET + turnUp); else c.transform(1, 0, -across, flat, across * FEET, FEET * (1 - flat));
      c.transform(1 / k, 0, 0, 1 / k, -x / k, -y / k); c.drawImage(room.c.canvas, 0, 0); c.restore();
    }
  }
  function draw(time: number) {
    if (!fit()) return;
    const c = room.c; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H); c.setTransform(k, 0, 0, k, x, y); drawRoom(c, time, calm.matches ? 0 : max(0, min(1, (blowing - time) / 0.5))); castShadows(); room.send(); cast.send();
    gl!.uniform1f(u.t, time); gl!.drawArrays(gl!.TRIANGLES, 0, 3);
  }
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let id = 0, last = 0, time = 3, blowing = 0;
  const tick = (now: number) => { id = requestAnimationFrame(tick); const dt = now - last; if (dt < 40) return; last = now; if (cv.getBoundingClientRect().bottom < 0) return; if (!calm.matches) time += min(dt, 100) / 1000; else if (W === round(cv.clientWidth * min(devicePixelRatio || 1, 1.5))) return; draw(time); };
  return {
    run(on) { cancelAnimationFrame(id); id = 0; if (on) { W = 0; draw(time); id = requestAnimationFrame(tick); } },
    blow() { blowing = time + 1.6; },
  };
}
