/** The sky behind everything: one big sheet painted in the graphics chip. Its colors, sun, moon and stars come from the hour (see light.ts). */
import { Color, Mesh, PlaneGeometry, ShaderMaterial, Vector2 } from 'three';
import { clamp } from '@/lib/env';
import type { Light } from './light';

export function buildSky() {
  const u = {
      top: { value: new Color() },
      low: { value: new Color() },
      band: { value: new Color() },
      size: { value: new Vector2(1, 1) },
      sun: { value: new Vector2(-0.72, 0.6) },
      day: { value: 1 },
      time: { value: 0 },
      scroll: { value: 0 },
      open: { value: 1 },
    },
    mesh = new Mesh(
      new PlaneGeometry(2, 2),
      new ShaderMaterial({
        uniforms: u,
        depthTest: false,
        depthWrite: false,
        vertexShader: 'varying vec2 v;void main(){v=position.xy;gl_Position=vec4(position.xy,1.,1.);}',
        fragmentShader: `uniform vec3 top,low,band;uniform vec2 size,sun;uniform float day,time,scroll,open;varying vec2 v;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float cloud(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}
void main(){float y=v.y*.5+.5;vec2 q=v*vec2(size.x/size.y,1.);
vec3 c=mix(band,low,smoothstep(.02,.42,y));c=mix(c,top,smoothstep(.3,.98,y));
// Layers of paper-thin cloud, slowly sliding.
float m=cloud(vec2(q.x*1.5+time*.008,q.y*4.2-scroll*.35));float k=smoothstep(.5,.78,m)*smoothstep(.05,.5,y);
c=mix(c,mix(band,vec3(1.),day*.75),k*(.2+.42*day));
vec2 s=sun*vec2(size.x/size.y,1.);float d=length(q-s);
// The sun, with a warm glow round it.
float lit=smoothstep(-.02,.35,day);
c+=vec3(1.,.72,.38)*lit*(.34*exp(-d*3.4)+.3*exp(-d*11.));c=mix(c,vec3(1.,.93,.74),lit*(1.-smoothstep(.072,.078,d)));
// The moon: a disc with a bite of sky, some gray seas, and a pale ring.
float dark=1.-smoothstep(.0,.42,day);float bite=smoothstep(.066,.074,length(q-s-vec2(.034,.018)));
float moon=(1.-smoothstep(.073,.078,d))*bite;c+=vec3(.55,.66,1.)*dark*.2*exp(-d*4.6);
c=mix(c,vec3(1.,.96,.84)*(.9+.12*n(q*34.)),moon*dark);
// Stars, three sizes, twinkling.
for(int i=0;i<3;i++){float z=26.+float(i)*17.;vec2 g=q*z+vec2(float(i)*13.,scroll*.6*float(3-i));vec2 id=floor(g),f=fract(g)-.5;float r=h(id+float(i)*31.);
vec2 o=(vec2(h(id+3.),h(id+9.))-.5)*.7;float w=length(f-o)*(1.+float(i)*.3);float t=.65+.35*sin(time*(1.+r*2.)+r*40.);
c+=vec3(1.,.95,.86)*dark*step(.83,r)*(1.-smoothstep(.0,.11,w))*t*smoothstep(.1,.5,y);}
gl_FragColor=vec4(c*open,1.);
#include <colorspace_fragment>
}`,
      }),
    );
  mesh.frustumCulled = false;
  mesh.renderOrder = -30;
  const color = new Color();
  return {
    mesh,
    /** The color of the middle of the sky, for the page behind the picture. */
    color,
    fit(W: number, H: number) {
      u.size.value.set(W, H);
      u.sun.value.set(W < 600 ? -0.74 : -0.8, W < 600 ? 0.6 : 0.56);
    },
    step(l: Light, now: number, scroll: number, still: boolean, bones: boolean) {
      u.top.value.copy(l.top);
      u.low.value.copy(l.low);
      u.band.value.copy(l.band);
      u.day.value = clamp((l.high + 5) / 14);
      if (!still) u.time.value = now;
      u.scroll.value = scroll;
      u.open.value = bones ? 0.16 : 1;
      color.lerpColors(l.low, l.top, 0.5);
    },
  };
}
