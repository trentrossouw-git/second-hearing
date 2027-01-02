type Ctx = CanvasRenderingContext2D;
const { sin, cos, max, min, PI, random } = Math;
const INKS = ['#f3dcbd', '#4a1016', '#e0a24a', '#f3dcbd', '#4a1016', '#e0a24a', '#b3303a'];

/** Notes 100 tall, standing on the middle of the head. */
const SHAPES: ((c: Ctx) => void)[] = [
  (c) => { head(c, 0, 0); stem(c, 15, 0, -78); flag(c, 15, -78); },
  (c) => { head(c, -24, 4); head(c, 26, -6); stem(c, -9, 4, -70); stem(c, 41, -6, -80); beam(c, -9, -70, 41, -80); },
  (c) => { head(c, 0, 0); stem(c, 15, 0, -76); },
  (c) => { head(c, -24, 4); head(c, 26, -6); stem(c, -9, 4, -72); stem(c, 41, -6, -82); beam(c, -9, -72, 41, -82); beam(c, -9, -54, 41, -64); },
  (c) => { head(c, 0, 0); stem(c, 15, 0, -84); flag(c, 15, -84); flag(c, 15, -64); },
];
function head(c: Ctx, x: number, y: number) { c.beginPath(); c.ellipse(x, y, 18.5, 13, -0.38, 0, 2 * PI); c.fill(); }
function stem(c: Ctx, x: number, y: number, top: number) { c.fillRect(x - 2.6, top, 5.2, y - top); }
function flag(c: Ctx, x: number, y: number) { c.beginPath(); c.moveTo(x - 2.6, y); c.bezierCurveTo(x + 4, y + 20, x + 34, y + 26, x + 20, y + 58); c.bezierCurveTo(x + 24, y + 36, x + 6, y + 30, x - 2.6, y + 26); c.fill(); }
function beam(c: Ctx, x: number, y: number, u: number, v: number) { c.beginPath(); c.moveTo(x - 2.6, y); c.lineTo(u + 2.6, v); c.lineTo(u + 2.6, v + 13); c.lineTo(x - 2.6, y + 13); c.fill(); }

/** A note once, with the same grain as the room: light from the left breaking up into shade. */
function sprite(shape: (c: Ctx) => void, ink: string, scale: number): HTMLCanvasElement {
  const cv = document.createElement('canvas'), c = cv.getContext('2d')!;
  cv.width = cv.height = 150 * scale;
  c.setTransform(scale, 0, 0, scale, 64 * scale, 112 * scale);
  c.fillStyle = ink; shape(c);
  c.globalCompositeOperation = 'source-atop'; c.fillStyle = ink === '#4a1016' ? '#1f0509' : '#6b2420';
  for (let i = 0; i < 2600; i++) { const x = -48 + random() * 100, y = -92 + random() * 116; if (random() < ((x + 14) / 60 + (y + 10) / 90) * 0.42) c.fillRect(x, y, 1.7, 1.7); }
  return cv;
}

interface Note { at: number; x: number; y: number; vx: number; vy: number; size: number; turn: number; sway: number; pic: HTMLCanvasElement }

/** Notes pour out of a spot on the screen, fly out and go up off the top. They stay put while the page slides beneath them. */
export function spout(x: number, y: number, size: number): void {
  const cv = document.createElement('canvas'), c = cv.getContext('2d')!, r = min(devicePixelRatio || 1, 2), W = innerWidth, H = innerHeight;
  cv.id = 'notes'; cv.width = W * r; cv.height = H * r; cv.setAttribute('aria-hidden', 'true'); document.body.append(cv);
  const pics = Array.from({ length: 15 }, (_, i) => sprite(SHAPES[i % SHAPES.length]!, INKS[i % INKS.length]!, r));
  const reach = min(1, 0.45 + W / 2400);
  const notes: Note[] = Array.from({ length: W < 700 ? 30 : 46 }, (_, i) => {
    const a = -1.08 + (random() - 0.5) * 1.9, speed = (700 + random() * 1100) * reach;
    return { at: 0.12 + (i / 46) * 1.05 + random() * 0.08, x: x + (random() - 0.5) * size * 0.3, y: y + (random() - 0.5) * size * 0.9, vx: cos(a) * speed, vy: sin(a) * speed, size: (0.42 + random() * 0.62) * max(0.62, size / 150), turn: (random() - 0.5) * 0.9, sway: random() * 6, pic: pics[i % pics.length]! };
  });
  let last = performance.now(), t = 0;
  const frame = (now: number) => {
    const dt = max(0, min(0.05, (now - last) / 1000)); last = now; t += dt;
    c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, W, H);
    let left = 0;
    for (const n of notes) {
      const age = t - n.at;
      if (age < 0) { left++; continue; }
      if (n.y < -120) continue;
      left++;
      // Out fast, slower as the air takes it, then up.
      const drag = Math.exp(-2.7 * dt); n.vx *= drag; n.vy = n.vy * drag - (210 + 620 * max(0, age - 0.7)) * dt * (H / 800);
      n.x += (n.vx + cos(t * 2.1 + n.sway) * 46) * dt; n.y += n.vy * dt;
      const s = n.size * min(1, 0.15 + age * 3.2), edge = 56 * s;
      if (n.x > W - edge) n.vx -= 1500 * dt; if (n.x < edge) n.vx += 1500 * dt;
      c.save(); c.translate(n.x, n.y); c.rotate(n.turn * sin(t * 1.9 + n.sway)); c.scale(s, s); c.globalAlpha = min(1, age * 7); c.drawImage(n.pic, -64, -112, 150, 150); c.restore();
    }
    if (left && t < 6) requestAnimationFrame(frame); else cv.remove();
  };
  requestAnimationFrame(frame);
}

/** Goes to another page by sliding it down from above, as if following the notes up. */
export function slideTo(hash: string): void {
  const root = document.documentElement;
  const go = () => new Promise<void>((done) => { window.addEventListener('hashchange', () => setTimeout(done, 30), { once: true }); window.location.hash = hash; });
  root.classList.add('slide');
  const over = () => root.classList.remove('slide');
  if (!document.startViewTransition) { root.classList.add('plain'); void go().then(() => setTimeout(() => { over(); root.classList.remove('plain'); }, 1200)); return; }
  document.startViewTransition(go).finished.then(over, over);
}
