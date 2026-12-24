/**
 * Sentences made of carbon atoms, lying flat on the road where it used to be bare. The atoms circle above the road first. As you come
 * closer they stream out, land glowing and cool down into letters. Where each one is depends only on how far you have scrolled, so it
 * runs backwards just as well, and nothing can get out of step. The graphics chip does all the moving.
 */
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  NormalBlending,
  Points,
  ShaderMaterial,
  Sphere,
  Vector3,
  type IUniform,
} from 'three';
import { C } from './paper';
import { ROAD, U } from './shape';

export type Lay = {
  text: string;
  x: number;
  y: number;
  w: number;
  h: number;
  from: Vector3;
  ink: string;
  hot: string;
  twice?: boolean;
  /** Where the next stop starts. Its title stands up right in front of the sentence. */
  next?: number;
};
/** Steps of a honeycomb, the way carbon atoms sit in graphene. */
const ROW = Math.sqrt(3) / 2;
const FONT = '"Archivo Title","Arial Black",sans-serif';

/** Where the atoms of a sentence sit, measured from its middle. Letters on a road are drawn longer, because you see them at a slant. */
export function letters(text: string, w: number, h: number, step: number, long = 1.3) {
  const lines = text.split('\n'),
    cv = document.createElement('canvas'),
    q = cv.getContext('2d', { willReadFrequently: true })!,
    tall = 0.98;
  q.font = `100px ${FONT}`;
  const widest = Math.max(...lines.map((l) => q.measureText(l).width)),
    size = Math.min((w / widest) * 100, h / (lines.length * tall * long)),
    W = Math.ceil((widest / 100) * size),
    H = Math.ceil(lines.length * tall * size);
  cv.width = W;
  cv.height = H;
  q.font = `${size}px ${FONT}`;
  q.textBaseline = 'alphabetic';
  lines.forEach((l, i) => q.fillText(l, 0, size * (0.76 + i * tall)));
  const d = q.getImageData(0, 0, W, H).data,
    out: number[] = [];
  for (let j = 0, y = step / 2; y < H * long; j++, y += step * ROW)
    for (let x = step / 2 + (j % 2 ? step / 2 : 0); x < W; x += step) {
      const a = d[(Math.floor(y / long) * W + Math.floor(x)) * 4 + 3]!;
      if (a > 110) out.push(x - W / 2, y - (H * long) / 2, x / W, y / (H * long));
    }
  return { at: out, w: W, h: H * long, size };
}

const VERT = `${ROAD}
attribute vec4 at;attribute vec4 dice;
uniform vec3 uFrom,uHit;uniform vec2 uMid;uniform float uTwice,uGo,uSize,uDots,uUnitA,uStillA;
varying float vHot,vAir,vTwo;varying vec3 vWorld;
mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
void main(){
// The second line can be the first one all over again. It comes later, stays lit, and leaves when the gate is on.
vTwo=uTwice*step(.5,at.w);
float u=uUnitA,late=at.z*.42+at.w*.3+dice.x*.1+vTwo*.3,go=clamp((uGo-late)/.42,0.,1.)*(1.-vTwo*clamp(uGate*1.5-dice.x*.5,0.,1.)),e=go*go*go*(go*(go*6.-15.)+10.);
// Before they leave they circle on three tilted rings, like electrons round the model in the middle.
float ring=floor(dice.y*3.),way=mod(ring,2.)*2.-1.,a=dice.z*6.2831853+way*(uTime*(.5+ring*.07)*(1.-uStillA)+uNear/(300.*u)),thick=(dice.w-.5)*(dice.w-.5)*(dice.x-.5)*90.;
vec3 shell=vec3(cos(a),0.,sin(a))*(118.+ring*13.+thick)*u;shell.y=thick*.7*u;shell.xy=turn(.5+ring*1.0472)*shell.xy;shell.xz=turn(uTime*.25*(1.-uStillA))*shell.xz;
vec3 away=uFrom+shell,home=vec3(uMid.x+at.x,uSize*.8,uMid.y+at.y);
vec3 p=mix(away,home,e);
// On the way every line of the sentence is a band of its own, and the three bands braid round each other.
float air=sin(3.14159265*e),k=floor(at.w*4.)*2.1+e*8.+at.z*1.5;
p.y+=air*(66.+34.*dice.x)*u;p+=vec3(cos(k)*40.,sin(k)*46.,sin(k)*74.)*u*air+(dice.wyz-.5)*vec3(46.,40.,46.)*u*air;
// Lying down, a soft wave runs through the letters, and they make room for the pointer.
float rest=smoothstep(.96,1.,e),w=sin(at.x/(150.*u)+at.y/(260.*u)-uTime*1.1);
p.y+=rest*(1.-uStillA)*smoothstep(.8,1.,w)*9.*u;
float push=landUp(home)*rest;p.y+=push*(70.+90.*dice.x)*u;p.xz+=(dice.yz-.5)*push*90.*u;
// A click sends a ring through everything that has landed.
float far=length(home.xz-uHit.xy)/u,crest=exp(-pow((far-uHit.z*760.)/70.,2.))*exp(-uHit.z*1.5)*step(.001,uHit.z)*rest;
p.y+=crest*150.*u;push=max(push,crest);
p.y=max(p.y,uSize*.8);
vAir=(p.y-uSize*.8)/u;vHot=max(air*.75,(1.-smoothstep(0.,.3,(uGo-late-.42)/.42))*step(.001,go)*rest);vHot=max(vHot,push*.8);
#ifdef SHADE
p.x+=vAir*u*.35;p.y=1.2*u;
#endif
vWorld=p;vec4 m=viewMatrix*vec4(bendPos(p),1.);gl_Position=projectionMatrix*m;
float r=uSize*mix(.92,1.,e)*(1.+.45*air);
#ifdef SHADE
r*=1.25+vAir*.012+vHot*1.6*(1.-vTwo*rest)+vTwo*rest*.95;
#endif
gl_PointSize=max(1.4,r*uDots*projectionMatrix[1][1]/-m.z);}`;
const FRAG = `uniform vec3 uInk,uHotC,uSunV,uFog;uniform float uShow,uGlow,uBend,uNear,uFlat;varying float vHot,vAir,vTwo;varying vec3 vWorld;
void main(){vec2 c=gl_PointCoord*2.-1.;float r=dot(c,c),w=fwidth(r);
#ifdef SHADE
// Under a cool atom lies its shadow, and under a glowing one the road is lit.
float near=1./(1.+vAir*.03),a=(1.-smoothstep(.1,1.,r))*uShow*near*mix(.42,.3,vHot);if(a<.004)discard;
gl_FragColor=vec4(mix(vec3(.012,.026,.06),uHotC*1.5,smoothstep(.15,.7,vHot)*(1.-vTwo)),mix(a,(1.-smoothstep(.8,1.,r))*uShow*near,vTwo));
#else
float a=(1.-smoothstep(1.-w,1.,r))*uShow;if(a<.02)discard;
vec3 n=vec3(c.x,-c.y,sqrt(max(0.,1.-r)));float d=max(0.,dot(n,uSunV));
vec3 ink=mix(uInk,vec3(.86,1.,0.),vTwo),col=ink*(.52+.75*d);col+=vec3(.5,.62,.8)*pow(max(0.,dot(n,normalize(uSunV+vec3(0.,0.,1.)))),40.)*.55;
col+=ink*pow(1.-n.z,3.)*.5;col=mix(col,uHotC*(.7+.6*d+1.1*n.z),vHot);
float s=(uNear-vWorld.z)/(uFlat*.5);col=mix(col,uFog,uBend*smoothstep(1.,2.9,s)*.9);
gl_FragColor=vec4(col,a);
#endif
}`;

export class Atoms {
  group = new Group();
  private all: {
    y: number;
    next: number | undefined;
    go: IUniform<number>;
    show: IUniform<number>;
    parts: Points[];
    reach: number;
  }[] = [];
  private sun = { value: new Vector3(0, 1, 0) };
  private dots = { value: 900 };
  private still = { value: 0 };
  /** Where somebody clicked on the road, and how many seconds ago. */
  private hit = { value: new Vector3() };
  count = 0;
  constructor(lays: Lay[], u: number) {
    const step = 5 * u;
    for (const l of lays) {
      const { at } = letters(l.text, l.w, l.h, step),
        n = at.length / 4,
        dice = new Float32Array(n * 4);
      let s = 7 + this.all.length;
      for (let i = 0; i < dice.length; i++) dice[i] = ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
      const g = new BufferGeometry();
      g.setAttribute('at', new BufferAttribute(new Float32Array(at), 4));
      g.setAttribute('dice', new BufferAttribute(dice, 4));
      g.setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3));
      g.boundingSphere = new Sphere(new Vector3(), 1e9);
      const go = { value: 0 },
        show = { value: 0 },
        uniforms = {
          ...U,
          uFrom: { value: l.from },
          uMid: { value: { x: l.x, y: l.y } },
          uTwice: { value: l.twice ? 1 : 0 },
          uGo: go,
          uShow: show,
          uSize: { value: step * 0.68 },
          uDots: this.dots,
          uUnitA: { value: u },
          uStillA: this.still,
          uHit: this.hit,
          uInk: { value: new Color(l.ink) },
          uHotC: { value: new Color(l.hot) },
          uSunV: this.sun,
        },
        make = (shade: boolean) => {
          const m = new ShaderMaterial({
            vertexShader: VERT,
            fragmentShader: FRAG,
            uniforms,
            defines: shade ? { SHADE: 1 } : {},
            transparent: true,
            depthWrite: !shade,
            blending: NormalBlending,
          });
          const p = new Points(g, m);
          p.frustumCulled = false;
          p.renderOrder = shade ? 2 : 3;
          return p;
        },
        parts = [make(true), make(false)];
      this.group.add(...parts);
      this.count += n;
      this.all.push({ y: l.y, next: l.next, go, show, parts, reach: l.h / 2 });
    }
  }
  ring(x: number, y: number) {
    this.hit.value.set(x, y, 0.002);
  }
  /** `sun` is where the light comes from, in the camera's own directions. */
  step(
    near: number,
    G: number,
    e: number,
    open: number,
    dots: number,
    sun: Vector3,
    still: boolean,
    dt: number,
    slim: boolean,
  ) {
    const h = this.hit.value;
    if (h.z) h.z = h.z > 4 ? 0 : h.z + dt;
    this.sun.value.copy(sun);
    this.dots.value = dots;
    this.still.value = still ? 1 : 0;
    for (const a of this.all) {
      const s = near - a.y,
        show = Math.min(1, Math.max(0, (e - 0.55) / 0.45)) * open;
      // They set off when the middle of the sentence comes into the picture, and all lie down while there is still time to read them.
      a.go.value = still
        ? 2
        : Math.min(2, Math.max(0, (s + (a.next === undefined ? 0.08 : 0.16) * G) / (0.54 * G)) * 1.25);
      // A sentence that has been read goes while the next cards get up in front of it, or you'd see half of both. On a phone they get up
      // sooner. Where the next stop is close, it still gets a moment to be read.
      const from = a.next === undefined ? 0.95 * G : Math.max(a.next - a.y - (slim ? 0.34 : 0.22) * G, 0.4 * G),
        gone = (s - from) / ((a.next === undefined ? 0.3 : 0.13) * G);
      // Beside a wheel the dots wait until the wheel has moved on, or they'd gather in front of its cabins.
      const ready = a.next === undefined ? (s + 0.12 * G) / (0.14 * G) : 1;
      a.show.value = show * Math.min(1, Math.max(0, ready)) * (1 - Math.min(1, Math.max(0, gone)));
      for (const p of a.parts) p.visible = show > 0.01 && s > -a.reach - 0.3 * G && s < 3.3 * G;
    }
  }
}
export const inkFor = (ground: string) => (ground === 'blue' ? '#DCEBFF' : C.ink);
