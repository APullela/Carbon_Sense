/** What makes the ride look real: the light the shiny things reflect, and the last pass over every picture (bloom, soft whites, film). */
import {
  BackSide,
  HalfFloatType,
  LinearFilter,
  Mesh,
  PMREMGenerator,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector2,
  WebGLRenderTarget,
  type Camera,
  type Texture,
  type WebGLRenderer,
} from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

/**
 * A photo studio written as one formula: dark floor, soft blue ceiling, a bright horizon, two long lamps and one acid light.
 * Things that shine reflect it, and the diamonds bend it.
 */
export const STUDIO = `vec3 studio(vec3 d){float y=d.y,a=atan(d.x,d.z);
vec3 c=mix(vec3(.008,.012,.07),vec3(.06,.2,.95),smoothstep(-.3,.3,y));c=mix(c,vec3(.42,.68,1.),smoothstep(.15,1.,y));
c+=vec3(.8,.9,1.)*.55*exp(-pow((y-.1)*8.,2.));
float up=smoothstep(.08,.2,y)*(1.-smoothstep(.72,.86,y));
c+=vec3(1.,.98,.95)*5.*up*(1.-smoothstep(.13,.2,abs(a-.75)));
c+=vec3(.75,.88,1.)*3.6*up*(1.-smoothstep(.2,.3,abs(a+1.7)));
c+=vec3(.79,1.,.02)*3.*smoothstep(-.12,0.,y)*(1.-smoothstep(.22,.34,y))*(1.-smoothstep(.2,.36,abs(abs(a)-2.75)));
return c;}`;
export function studioLight(gl: WebGLRenderer): Texture {
  const pm = new PMREMGenerator(gl),
    s = new Scene();
  s.add(
    new Mesh(
      new SphereGeometry(10, 64, 32),
      new ShaderMaterial({
        side: BackSide,
        depthWrite: false,
        vertexShader:
          'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec3 v;${STUDIO}void main(){gl_FragColor=vec4(studio(normalize(v)),1.);}`,
      }),
    ),
  );
  const t = pm.fromScene(s, 0.02).texture;
  pm.dispose();
  return t;
}

const VERT = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}',
  pass = (fragmentShader: string, uniforms: Record<string, { value: unknown }>) =>
    new FullScreenQuad(
      new ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false }),
    );
/**
 * A shape seen exactly from its edge can give one dot an impossible color (0 divided by 0). The glow would smear that dot over half the
 * window, in black. So the film asks each dot first. It looks at the bits, because graphics chips may skip a plain question about it.
 */
const SOUND = 'bool bad(vec3 c){return any(equal(floatBitsToUint(c)&uvec3(0x7f800000u),uvec3(0x7f800000u)));}';
/** Draws the scene in high range first. Then what is brighter than paper bleeds a little light, the way it does in a real lens. */
export class Film {
  private full: WebGLRenderTarget;
  private small: WebGLRenderTarget[] = [];
  private back: WebGLRenderTarget[] = [];
  private size = new Vector2();
  private bright = pass(
    // The holes for the cards count as black, or the page's own white would glow.
    `uniform sampler2D t;uniform vec2 px;varying vec2 v;${SOUND}vec3 g(vec2 o){vec4 c=texture2D(t,v+o*px);if(bad(c.rgb))return vec3(0.);float m=max(c.r,max(c.g,c.b));
return min(c.rgb,vec3(6.))*smoothstep(1.5,3.4,m)*step(.5,c.a)/(1.+m*.25);}
void main(){gl_FragColor=vec4((g(vec2(-1,-1))+g(vec2(1,-1))+g(vec2(-1,1))+g(vec2(1,1)))*.25,1.);}`,
    { t: { value: null }, px: { value: new Vector2() } },
  );
  private down = pass(
    `uniform sampler2D t;uniform vec2 px;varying vec2 v;void main(){vec3 c=texture2D(t,v).rgb*4.;
c+=texture2D(t,v+px*vec2(-1,-1)).rgb+texture2D(t,v+px*vec2(1,-1)).rgb+texture2D(t,v+px*vec2(-1,1)).rgb+texture2D(t,v+px*vec2(1,1)).rgb;gl_FragColor=vec4(c/8.,1.);}`,
    { t: { value: null }, px: { value: new Vector2() } },
  );
  private up = pass(
    `uniform sampler2D t,b;uniform vec2 px;varying vec2 v;void main(){vec3 c=vec3(0.);
for(int i=0;i<8;i++){float a=float(i)*.7853982;c+=texture2D(t,v+px*1.5*vec2(cos(a),sin(a))).rgb*.1;}c+=texture2D(t,v).rgb*.2;gl_FragColor=vec4(c+texture2D(b,v).rgb,1.);}`,
    { t: { value: null }, b: { value: null }, px: { value: new Vector2() } },
  );
  private last = pass(
    `uniform sampler2D t,b;uniform float on,time,bloom;uniform vec2 size;varying vec2 v;${SOUND}
vec3 soft(vec3 c){return mix(c,.84+.16*(1.-exp(-(c-.84)/.2)),step(.84,c));}
void main(){vec4 c=texture2D(t,v);if(bad(c.rgb))c=texture2D(t,v+1.5/vec2(textureSize(t,0)));if(bad(c.rgb))c.rgb=vec3(0.);vec3 k=c.rgb+texture2D(b,v).rgb*bloom*on*mix(.1,1.,step(.5,c.a));
vec2 q=(v-.5)*vec2(min(1.25,size.x/size.y),1.);k*=mix(1.,1.-.42*smoothstep(.32,.95,length(q)),on);
k=mix(k,soft(k),on);k=clamp(k,0.,1.);
k=mix(12.92*k,1.055*pow(max(k,vec3(1e-6)),vec3(1./2.4))-.055,step(.0031308,k));
float n=fract(sin(dot(gl_FragCoord.xy+fract(time)*61.,vec2(12.9898,78.233)))*43758.5453)-.5;k+=n*.014*on*c.a;
gl_FragColor=vec4(k,c.a);}`,
    {
      t: { value: null },
      b: { value: null },
      on: { value: 1 },
      time: { value: 0 },
      bloom: { value: 0.9 },
      size: { value: this.size },
    },
  );
  constructor(private samples = 4) {
    this.full = new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples });
  }
  /** A slow computer gets fewer samples and no bloom. */
  cheap = false;
  fit(w: number, h: number) {
    this.size.set(w, h);
    const n = this.cheap ? 2 : this.samples;
    if (this.full.samples !== n) {
      this.full.dispose();
      this.full = new WebGLRenderTarget(w, h, { type: HalfFloatType, samples: n });
    } else this.full.setSize(w, h);
    for (const t of [...this.small, ...this.back]) t.dispose();
    this.small = [];
    this.back = [];
    // The glow is as wide on a phone as on a big screen, so the first step depends on the size.
    let q = Math.min(1, 1000 / h) / 2;
    for (let i = 0; i < 6; i++, q /= 2) {
      const o = { type: HalfFloatType, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter },
        a = Math.max(2, Math.round(w * q)),
        b = Math.max(2, Math.round(h * q));
      this.small.push(new WebGLRenderTarget(a, b, o));
      this.back.push(new WebGLRenderTarget(a, b, o));
    }
  }
  get target() {
    return this.full;
  }
  private run(gl: WebGLRenderer, p: FullScreenQuad, to: WebGLRenderTarget | null, set: Record<string, unknown>) {
    const u = (p.material as ShaderMaterial).uniforms;
    for (const [k, x] of Object.entries(set)) {
      const s = u[k]!;
      if (s.value instanceof Vector2 && x instanceof WebGLRenderTarget) s.value.set(1 / x.width, 1 / x.height);
      else s.value = x;
    }
    gl.setRenderTarget(to);
    p.render(gl);
  }
  draw(gl: WebGLRenderer, scene: Scene, cam: Camera, on: number, time: number) {
    gl.setRenderTarget(this.full);
    gl.clear();
    gl.render(scene, cam);
    const { small: s, back: b } = this,
      bloom = !this.cheap && on > 0.02;
    if (bloom) {
      this.run(gl, this.bright, s[0]!, { t: this.full.texture, px: s[0]! });
      for (let i = 1; i < s.length; i++) this.run(gl, this.down, s[i]!, { t: s[i - 1]!.texture, px: s[i - 1]! });
      let from = s.at(-1)!;
      for (let i = s.length - 2; i >= 0; i--) {
        this.run(gl, this.up, b[i]!, { t: from.texture, b: s[i]!.texture, px: from });
        from = b[i]!;
      }
    }
    this.run(gl, this.last, null, {
      t: this.full.texture,
      b: b[0]!.texture,
      on,
      time,
      bloom: bloom ? 0.36 : 0,
    });
  }
  dispose() {
    this.full.dispose();
    for (const t of [...this.small, ...this.back]) t.dispose();
    for (const p of [this.bright, this.down, this.up, this.last]) {
      p.material.dispose();
      p.dispose();
    }
  }
}
