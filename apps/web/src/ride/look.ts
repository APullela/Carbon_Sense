/** What makes the ride look real: the light the shiny things reflect, and the last pass over every picture (bloom, soft whites, film). */
import {
  BackSide,
  DepthTexture,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  NearestFilter,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  UnsignedIntType,
  Vector2,
  Vector3,
  WebGLRenderTarget,
  type Object3D,
  type Texture,
  type WebGLRenderer,
} from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { U } from './shape';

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
/** The road is polished. This draws what stands on it once more, from under the road and at half the size, and the road mixes it in. */
export class Mirror {
  private to = new WebGLRenderTarget(4, 4, {
    type: HalfFloatType,
    minFilter: LinearMipmapLinearFilter,
    magFilter: LinearFilter,
    generateMipmaps: true,
  });
  private cam = new PerspectiveCamera();
  private at = new Vector3();
  constructor() {
    this.cam.layers.set(1);
    U.uMirror.value = this.to.texture;
  }
  fit(w: number, h: number) {
    this.to.setSize(Math.max(2, Math.round(w / 2)), Math.max(2, Math.round(h / 2)));
  }
  draw(gl: WebGLRenderer, scene: Scene, cam: PerspectiveCamera, on: number) {
    U.uWet.value = on;
    if (on < 0.02) return;
    const c = this.cam;
    c.projectionMatrix.copy(cam.projectionMatrix);
    c.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
    // The same eye, the same way it looks and the same up, all turned over at the road.
    cam.getWorldDirection(this.at);
    c.position.copy(cam.position);
    c.position.y *= -1;
    c.up.set(0, 1, 0).applyQuaternion(cam.quaternion);
    c.up.y *= -1;
    this.at.y *= -1;
    c.lookAt(this.at.add(c.position));
    c.updateMatrixWorld();
    U.uUnder.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
    const shadows = gl.shadowMap.needsUpdate;
    gl.shadowMap.needsUpdate = false;
    gl.setRenderTarget(this.to);
    gl.clear();
    gl.render(scene, c);
    gl.shadowMap.needsUpdate = shadows;
  }
  dispose() {
    this.to.dispose();
  }
}
/** Puts something into the mirror picture too. */
export const mirrored = <T extends Object3D>(o: T) => {
  o.traverse((x) => x.layers.enable(1));
  return o;
};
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
  /** Where two things touch, less light gets in. For every dot this looks round it and counts what is in the way (half the size is enough). */
  private touch = pass(
    `uniform sampler2D d;uniform vec2 px,cam,fov;uniform float reach;varying vec2 v;
float deep(vec2 p){float q=texture2D(d,p).r;return cam.x*cam.y/(cam.y-q*(cam.y-cam.x));}
vec3 at(vec2 p){float z=deep(p);return vec3((p*2.-1.)*fov*z,-z);}
void main(){vec3 P=at(v);if(-P.z>cam.y*.6){gl_FragColor=vec4(1.,-P.z,0.,1.);return;}
vec3 r=at(v+vec2(px.x,0.))-P,l=P-at(v-vec2(px.x,0.)),t=at(v+vec2(0.,px.y))-P,b=P-at(v-vec2(0.,px.y));
vec3 N=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(b.z)?t:b));
vec2 c=mod(gl_FragCoord.xy,4.);float turn=(c.x*4.+c.y+mod(c.x*c.y*7.,16.))*.3926991,sum=0.;
float R=min(reach/(-P.z*fov.y*2.),.16);
for(int i=0;i<14;i++){float k=(float(i)+.5)/14.,a=float(i)*2.399963+turn;vec3 V=at(v+vec2(cos(a)*fov.y/fov.x,sin(a))*R*k)-P;
float vv=dot(V,V),f=max(0.,1.-vv/(reach*reach));sum+=f*f*max(0.,dot(V,N)-.012*-P.z*.2)/sqrt(vv+1.);}
gl_FragColor=vec4(clamp(1.-sum*.36,0.,1.),-P.z,0.,1.);}`,
    {
      d: { value: null },
      px: { value: new Vector2() },
      cam: { value: new Vector2() },
      fov: { value: new Vector2() },
      reach: { value: 60 },
    },
  );
  private calm = pass(
    `uniform sampler2D t;uniform vec2 px;varying vec2 v;void main(){vec2 m=texture2D(t,v).rg;float s=0.,w=0.;
for(int x=0;x<4;x++)for(int y=0;y<4;y++){vec2 q=texture2D(t,v+(vec2(x,y)-1.5)*px).rg;float k=1.-smoothstep(.01,.04,abs(q.y-m.y)/m.y)+.001;s+=q.x*k;w+=k;}
gl_FragColor=vec4(s/w,m.y,0.,1.);}`,
    { t: { value: null }, px: { value: new Vector2() } },
  );
  /** Far things go soft, like behind a real lens, so your eye stays on what stands in front of you. What is sharp never bleeds into it. */
  private haze1 = pass(
    `uniform sampler2D t,a;uniform vec2 px,lens;varying vec2 v;${SOUND}void main(){vec4 s=vec4(0.);
for(int i=0;i<16;i++){float r=sqrt((float(i)+.5)/16.)*2.4,g=float(i)*2.399963;vec2 p=v+vec2(cos(g),sin(g))*r*px;vec4 c=texture2D(t,p);if(bad(c.rgb))continue;
float k=smoothstep(lens.x,lens.y,texture2D(a,p).g)*step(.5,c.a);s+=vec4(min(c.rgb,vec3(3.))*k,k);}gl_FragColor=s/16.;}`,
    { t: { value: null }, a: { value: null }, px: { value: new Vector2() }, lens: { value: new Vector2(1, 2) } },
  );
  private haze2 = pass(
    `uniform sampler2D t;uniform vec2 px;varying vec2 v;void main(){vec4 s=vec4(0.);
for(int i=0;i<12;i++){float r=sqrt((float(i)+.5)/12.)*2.,g=float(i)*2.399963+.7;s+=texture2D(t,v+vec2(cos(g),sin(g))*r*px);}gl_FragColor=s/12.;}`,
    { t: { value: null }, px: { value: new Vector2() } },
  );
  private half: WebGLRenderTarget[] = [];
  private lens = new Vector2();
  private last = pass(
    `uniform sampler2D t,b,ao,far;uniform float on,time,bloom,fine;uniform vec2 size,lens;varying vec2 v;${SOUND}
vec3 soft(vec3 c){return mix(c,.84+.16*(1.-exp(-(c-.84)/.2)),step(.84,c));}
void main(){vec4 c=texture2D(t,v);if(bad(c.rgb))c=texture2D(t,v+1.5/vec2(textureSize(t,0)));if(bad(c.rgb))c.rgb=vec3(0.);
if(fine>.5&&c.a>.5){vec2 o=texture2D(ao,v).rg;float glow=smoothstep(.9,1.6,max(c.r,max(c.g,c.b)));
c.rgb*=mix(vec3(1.),mix(vec3(.1,.13,.3),vec3(1.),o.x),on*(1.-glow));
vec4 f=texture2D(far,v);c.rgb=mix(c.rgb,f.rgb/max(f.a,.001),smoothstep(lens.x,lens.y,o.y)*smoothstep(.0,.2,f.a)*on);}
vec3 k=c.rgb+texture2D(b,v).rgb*bloom*on*mix(.1,1.,step(.5,c.a));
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
      ao: { value: null },
      far: { value: null },
      fine: { value: 1 },
      lens: { value: this.lens },
    },
  );
  constructor(private samples = 4) {
    this.full = this.make(4, 4, samples);
  }
  private make(w: number, h: number, samples: number) {
    const depthTexture = new DepthTexture(w, h, UnsignedIntType);
    depthTexture.minFilter = depthTexture.magFilter = NearestFilter;
    return new WebGLRenderTarget(w, h, { type: HalfFloatType, samples, depthTexture });
  }
  /** A slow computer gets fewer samples and no bloom. */
  cheap = false;
  fit(w: number, h: number) {
    this.size.set(w, h);
    const n = this.cheap ? 2 : this.samples;
    if (this.full.samples !== n) {
      this.full.dispose();
      this.full.depthTexture?.dispose();
      this.full = this.make(w, h, n);
    } else this.full.setSize(w, h);
    for (const t of [...this.small, ...this.back, ...this.half]) t.dispose();
    const soft = { type: HalfFloatType, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter };
    this.half = [2, 2, 4, 4].map((d) => new WebGLRenderTarget(Math.ceil(w / d), Math.ceil(h / d), soft));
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
  /** `G` is one window of road, the measure of everything in the ride. */
  draw(gl: WebGLRenderer, scene: Scene, cam: PerspectiveCamera, on: number, time: number, G: number) {
    gl.setRenderTarget(this.full);
    gl.clear();
    gl.render(scene, cam);
    const { small: s, back: b, half: h } = this,
      bloom = !this.cheap && on > 0.02;
    if (bloom) {
      const up = Math.tan((cam.fov * Math.PI) / 360),
        u = (this.touch.material as ShaderMaterial).uniforms;
      u.cam!.value.set(cam.near, cam.far);
      u.fov!.value.set(up * cam.aspect, up);
      this.lens.set(2.45 * G, 4.3 * G);
      this.run(gl, this.touch, h[0]!, { d: this.full.depthTexture, px: h[0]!, reach: 0.085 * G });
      this.run(gl, this.calm, h[1]!, { t: h[0]!.texture, px: h[0]! });
      this.run(gl, this.haze1, h[2]!, { t: this.full.texture, a: h[1]!.texture, px: h[2]!, lens: this.lens });
      this.run(gl, this.haze2, h[3]!, { t: h[2]!.texture, px: h[2]! });
    }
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
      fine: bloom ? 1 : 0,
      ao: h[1]!.texture,
      far: h[3]!.texture,
    });
  }
  dispose() {
    this.full.depthTexture?.dispose();
    this.full.dispose();
    for (const t of [...this.small, ...this.back, ...this.half]) t.dispose();
    for (const p of [this.touch, this.calm, this.haze1, this.haze2, this.bright, this.down, this.up, this.last]) {
      p.material.dispose();
      p.dispose();
    }
  }
}
