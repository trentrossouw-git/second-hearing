/* The plaster behind every page, in the same sun as the room on the home page. */
import { LIGHT, SUN } from './sunlight';

const VS = 'attribute vec2 p;varying vec2 q;void main(){q=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
const FS = `precision highp float;varying vec2 q;uniform float t,r;uniform vec2 page;
${LIGHT}
${SUN}
void main(){
  vec2 px=q*page,cell=floor(px*r/max(1.,1.35*r));float n=.62*hash(cell)+.38*hash(floor(cell/1.9)+77.);
  float l=sun(px,page,t);l=smoothstep(n-.14,n+.14,mix(-.14,1.14,l));
  // Words sit on this, so sun and plaster are close. Only the far corner gets properly dark, and not where words reach it.
  vec3 c=mix(vec3(.902,.748,.600),vec3(.968,.872,.742),l);
  float s=max(page.x/1440.,page.y/900.),d=(px.x-page.x)/s+.62*(px.y-page.y)/s;
  c=mix(c,vec3(.640,.360,.235),.80*step(n,1.06*smoothstep(-270.,130.,d)*step(900.,page.x)));
  c+=(hash(cell+3.)-.5)*.030;gl_FragColor=vec4(c,1.);}`;

/** A square of specks to lay over the stage, so its shadows break up like the ones out here. */
function specks(): string {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 192;
  const c = cv.getContext('2d');
  if (!c) return 'none';
  const d = c.createImageData(192, 192);
  for (let i = 0; i < d.data.length; i += 4) {
    const v = Math.random();
    d.data[i] = d.data[i + 1] = d.data[i + 2] = v < 0.5 ? 0 : 255;
    d.data[i + 3] = Math.abs(v - 0.5) * 2 * 255;
  }
  c.putImageData(d, 0, 0);
  return `url(${cv.toDataURL()})`;
}

/** Starts it, behind everything. Without WebGL the page is a plain warm colour. */
export function startWall(): void {
  document.documentElement.style.setProperty('--specks', specks());
  const cv = document.createElement('canvas');
  const gl = cv.getContext('webgl', { alpha: false, antialias: false });
  const pr = gl?.createProgram();
  if (!gl || !pr) return;
  for (const [kind, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]] as const) {
    const s = gl.createShader(kind);
    if (!s) return;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    gl.attachShader(pr, s);
  }
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(pr, 'p');
  gl.enableVertexAttribArray(a);
  gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const at = (name: string) => gl.getUniformLocation(pr, name);
  const u = { t: at('t'), r: at('r'), page: at('page') };
  cv.id = 'wall';
  cv.setAttribute('aria-hidden', 'true');
  cv.addEventListener('webglcontextlost', () => cv.remove());
  document.body.prepend(cv);

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let last = 0;
  let size = '';
  const tick = (now: number) => {
    requestAnimationFrame(tick);
    // Leaves barely move, so this needn't be drawn often.
    if (now - last < 80) return;
    last = now;
    const r = Math.min(devicePixelRatio || 1, 1.5);
    const [w, h] = [cv.clientWidth, cv.clientHeight];
    const same = size === `${w} ${h} ${r}`;
    if (!w || (same && calm.matches)) return;
    if (!same) {
      size = `${w} ${h} ${r}`;
      cv.width = Math.round(w * r);
      cv.height = Math.round(h * r);
      gl.viewport(0, 0, cv.width, cv.height);
      gl.uniform1f(u.r, r);
      gl.uniform2f(u.page, w, h);
    }
    gl.uniform1f(u.t, calm.matches ? 3 : sunTime(now));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  requestAnimationFrame(tick);
}

/** So the leaves on the curtain and the ones on the wall move as one. */
export const sunTime = (now: number): number => 3 + now / 1000;
