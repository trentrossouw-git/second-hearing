import redLeft from '../assets/img/red-l.webp';
import redRight from '../assets/img/red-r.webp';
import { LIGHT, SUN } from './sunlight';
import { sunTime } from './wall';

const SWAY = 1, SPEED = 1; // turn these up or down to taste

interface Half { el: HTMLElement; cv: HTMLCanvasElement; gl: WebGLRenderingContext; u: Record<'t' | 'loose' | 'size' | 'box' | 'page' | 'day', WebGLUniformLocation | null> }

/** Makes the curtain sway. Without WebGL the still pictures in index.css show instead. */
export function startCurtain(stage: HTMLElement): void {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const VS = 'attribute vec2 p;varying vec2 q;void main(){q=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
  const FS = `precision highp float;varying vec2 q;uniform sampler2D tex;uniform float t,side,loose,sway;uniform vec2 size,page;uniform vec4 box;uniform float day;
  ${LIGHT}
  ${SUN}
  void main(){
    float u=(q.x+side)*.5,v=q.y,w=pow(v,1.35)*sway;            // u runs across both halves
    float a=u*15.+t*.62+v*1.9,b=u*27.-t*.43+v*3.1,c=u*6.-t*.27;
    float move=.50*sin(a)+.28*sin(b)+.62*sin(c),slope=(.50*15.*cos(a)+.28*27.*cos(b)+.62*6.*cos(c))/15.;
    float in_=mix(1.-q.x,q.x,side);                             // distance from the middle of the stage
    float edge=loose*w*.013*(1.+sin(t*.5+v*4.+side*2.)+.5*sin(t*.83+v*7.5+side));
    float x=q.x+w*.017*move;
    float ca=size.x/size.y,ia=1100./1400.;vec2 f=ca<ia?vec2(ca/ia,1.):vec2(1.,ia/ca);
    vec3 col=texture2D(tex,vec2(clamp(x,.002,.998)*f.x+(1.-side)*(1.-f.x),v*f.y)).rgb;
    col*=1.+.15*w*slope;                                        // folds turning in the light
    float d=length(vec2((u-.5-.05*sin(t*.17))*1.25,v-.44));
    col*=1.09-.58*d*d*1.7;                                      // soft pool of light
    col*=mix(.60,1.,smoothstep(0.,.13,v));                      // shadow under the rail
    col*=mix(.55,1.,smoothstep(0.,.035,in_-edge));              // the edge curls away
    // the sun off the wall, bent by the folds and breaking up at its edges
    vec2 px=box.xy+vec2(q.x,q.y)*box.zw;px.x+=9.*move+5.*slope;vec2 cell=floor(q*size/max(1.,size.x/box.z*1.35));float n=.62*hash(cell)+.38*hash(floor(cell/1.9)+77.);
    float l=sun(px,page,day);l=smoothstep(n-.2,n+.2,mix(-.2,1.2,l));
    col*=mix(vec3(.78,.72,.72),vec3(1.04,1.02,.98),l);col+=vec3(.060,.040,.022)*l;
    float k=clamp((in_-edge)*size.x+.5,0.,1.);gl_FragColor=vec4(col*k,k);
  }`;
  const halves: Half[] = [];
  function build(el: HTMLElement | null, side: 0 | 1) {
    if (!el) return;
    const cv = document.createElement('canvas'), gl = cv.getContext('webgl', { alpha: true, antialias: false }); if (!gl) return;
    const img = new Image(); img.onload = () => {
      const pr = gl.createProgram(); if (!pr) return;
      for (const [k, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]] as const) { const s = gl.createShader(k); if (!s) return; gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(pr, s); }
      gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
      try {
        gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        const a = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
        for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v);
      } catch { return; }
      const at = (n: string) => gl.getUniformLocation(pr, n), h: Half = { el, cv, gl, u: { t: at('t'), loose: at('loose'), size: at('size'), box: at('box'), page: at('page'), day: at('day') } };
      gl.uniform1f(at('side'), side); gl.uniform1f(at('sway'), SWAY);
      cv.addEventListener('webglcontextlost', () => { el.classList.remove('live'); cv.remove(); halves.splice(halves.indexOf(h), 1); });
      halves.push(h); draw(h); el.append(cv); el.classList.add('live');
    }; img.src = side ? redRight : redLeft;
  }
  let time = 20, loose = 1, last = 0;
  function draw({ el, cv, gl, u }: Half) {
    const r = Math.min(devicePixelRatio || 1, 1.5), W = Math.round(el.clientWidth * r), H = Math.round(el.clientHeight * r); if (!W || !H) return;
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; gl.viewport(0, 0, W, H); }
    gl.uniform1f(u.t, time); gl.uniform1f(u.loose, loose); gl.uniform2f(u.size, W, H);
    const b = el.getBoundingClientRect(); gl.uniform4f(u.box, b.left, b.top, b.width, b.height); gl.uniform2f(u.page, innerWidth, innerHeight); gl.uniform1f(u.day, calm.matches ? 3 : sunTime(performance.now())); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function tick(now: number) {
    requestAnimationFrame(tick); const dt = now - last; if (dt < 30) return; last = now;
    if (stage.hidden || !halves.length) return;
    if (!calm.matches) time += Math.min(dt, 100) / 1000 * SPEED;
    const want = stage.classList.contains('shut') ? 0 : 1; loose += (want - loose) * .08; // edges meet when shut
    halves.forEach(draw);
  }
  build(stage.querySelector('.drape.l'), 0); build(stage.querySelector('.drape.r'), 1); requestAnimationFrame(tick);
}
