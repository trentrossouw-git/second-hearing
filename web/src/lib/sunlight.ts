/* The light every scene shares: low sun through a window with leaves outside, and the grain it breaks up into.
   These are pieces of shader, put into the room's, the wall's and the curtain's. */

export const LIGHT = `float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
vec3 five(float v,vec3 a,vec3 b,vec3 c,vec3 d,vec3 e){v=clamp(v,0.,1.)*4.;return v<1.?mix(a,b,v):v<2.?mix(b,c,v-1.):v<3.?mix(c,d,v-2.):mix(d,e,v-3.);}
vec3 wood(float v){return five(v,vec3(.085,.022,.030),vec3(.290,.085,.070),vec3(.600,.300,.185),vec3(.855,.620,.430),vec3(.975,.890,.760));}
float leaf(vec2 p,vec2 c,float a,float s){p-=c;float u=cos(a)*p.x+sin(a)*p.y,v=-sin(a)*p.x+cos(a)*p.y;u/=s;v/=s*.42*(1.-.35*u);return smoothstep(1.25,.75,length(vec2(u,v)));}
// Two sprigs across the window, with a leaf to either side of each stem in turn.
float sprigs(vec2 w,float t){
  float sway=sin(t*.55)*9.+sin(t*.91+1.)*5.,leaves=0.;
  for(int j=0;j<2;j++){float J=float(j);vec2 from=J<.5?vec2(650.,40.):vec2(640.,300.),way=J<.5?normalize(vec2(-1.,.40)):normalize(vec2(-1.,.16));way+=vec2(-way.y,way.x)*.0035*sway;
    vec2 r=w-from,g=vec2(dot(r,way),dot(r,vec2(-way.y,way.x)));float len=J<.5?440.:270.;g.y-=.0005*g.x*g.x;
    leaves=max(leaves,smoothstep(3.6,1.2,abs(g.y))*step(0.,g.x)*step(g.x,len));
    for(int i=0;i<13;i++){float n=float(i),h=hash(vec2(n,3.+J)),side=mod(n,2.)*2.-1.,x=18.+n*34.;if(x>len)break;
      float a=side*(.62+.3*h)+.13*sin(t*(.8+h)+n*2.);if(x+34.>len)a*=.1;float s=27.+13.*h;
      leaves=max(leaves,leaf(g,vec2(x,0.)+vec2(cos(a),sin(a))*s*.95,a,s));}}
  return leaves;}`;

/** Where the sun falls on the page, in pixels from its top left corner. The wall and the curtain both use it, so it runs across from one to the other. */
export const SUN = `float sun(vec2 px,vec2 page,float t){
  float s=max(page.x/1440.,page.y/(page.x<700.?1500.:900.));vec2 w=px/s;w=vec2(w.x-.30*w.y,w.y)-vec2(96.,-70.);w.y-=.10*w.x;
  vec2 c=vec2(w.x/318.,w.y/262.),f=abs(fract(c)-.5);
  float on=max(smoothstep(.465,.478,f.x),smoothstep(.460,.474,f.y));
  on=(1.-on)*step(0.,c.x)*step(c.x,3.)*step(0.,c.y)*step(c.y,4.);
  return on<.01?0.:on*(1.-.9*sprigs(w*.62,t));}`;
