/** The first page's picture: the long page under the words, the soft shadows on it, and the lights that stand over it as real things or fly past you. */
import { BEND } from './bend';
import type { Figure } from './figures';
/** How many boxes of words the lights stay away from. */
export const BOXES = 30;
/** A figure, and how far up the page its section begins, now and a moment ago. */
export type Standing = {
  of: Figure;
  base: number;
  was: number;
  /** How far it is turned. */ turn: number;
  gate: number;
};
export type Ride = {
  a: Standing;
  b: Standing;
  /** How far the lights are on the way from `a` to `b`, now and a moment ago. */ way: number;
  before: number;
  /** Where each section begins, as far up the page as the bend knows. */ edges: number[];
  /** Boxes of words in the window: the upper edge as (y, left, right) and the lower one. */ up: Float32Array;
  low: Float32Array;
  /** The window in window heights, and dots for one window height. */ win: [number, number];
  px: number;
  dim: number;
  time: number;
  drip: number;
  pace: number;
  gate: number;
  pull: number;
  count: number;
  /** A light somebody points at stands higher: the middle of its group, and how much. */ lift: [
    x: number,
    down: number,
    up: number,
  ];
};
const FALL = '0.85',
  VERT = `#version 300 es
precision highp float;
in vec4 pa; in vec4 ca; in vec4 wa; in vec4 pb; in vec4 cb; in vec4 wb;
uniform vec4 poseA, poseB; uniform vec4 moreA, moreB; uniform vec2 was, t;
uniform vec2 win; uniform float px, dim, time, drip, pace, gate, pull; uniform vec3 lift;
uniform vec4 up_[${BOXES}], low_[${BOXES}];
out float heat, mint, bright, run, sharp; out vec2 at, here; out vec4 seen; out vec4 tint;
const float HALO=3.4;
${BEND}
vec2 turn(vec2 p,float a){ float c=cos(a), s=sin(a); return vec2(c*p.x-s*p.y,s*p.x+c*p.y); }
float land(float k){ k=k*k*(3.-2.*k); return 1.-pow(1.-k,1.7); }
/* A light in its picture. pose: where its section begins, how far the picture is turned, and around what. more: solid, stream, half its width, gate. */
vec3 stand(vec4 p, vec4 g, vec4 c, vec4 pose, vec4 more, float wound, out float lit){
  vec3 q=p.xyz; float x=g.x, d=g.y, high=g.z; lit=1.;
  if(lift.z>0.&&abs(x-lift.x)+abs(d-lift.y)<.002) high+=lift.z;
  if(g.w!=0.){ q.xz=turn(q.xz,g.w*time+sign(g.w)*wound); q.yz=turn(q.yz,.38); q.xy=turn(q.xy,.14); }
  if(more.y!=0.) x=mod(x+more.z+more.y*time,2.*more.z)-more.z;
  if(more.y!=0.) lit=smoothstep(more.z,more.z-.05,abs(x));
  if(more.w>0.){
    /* The rope squeezes together to get through the gate, and opens again behind. A fast pull drags it along. */
    float e=x-gate; q*=1.-.42*more.w*exp(-e*e*26.); x+=more.w*pull*exp(-e*e*30.)*.05;
  }
  if(pose.y!=0.){ vec2 m=turn(vec2(x,d)-pose.zw,pose.y); x=pose.z+m.x; d=pose.w+m.y; q.xz=turn(q.xz,pose.y); }
  if(c.w>=2.){
    /* This one lands at its own moment. */
    float k=land(clamp((drip-c.w+2.)/(${FALL}*pace)+1.,0.,1.)); high+=(1.-k)*.5; x+=(1.-k)*.45; lit*=smoothstep(.03,.5,k);
  }
  float s=pose.x-d, a=steep(s), S=sin(a), C=cos(a);
  vec3 mid=look(lie(x,s,high)), o=turned(vec3(q.x,q.y*C-q.z*S,q.y*S+q.z*C)), v=mid+o;
  if(g.w!=0.){
    /* Every ball is seen from right in front, or those near the edge of the window would look like eggs. */
    vec3 n=normalize(mid), w=vec3(n.y,-n.x,0.);
    o=o*n.z+cross(w,o)+w*dot(w,o)/(1.+n.z);
    v.z=mid.z+o.z; v.xy=(mid.xy/mid.z+o.xy/v.z)*v.z;
  }
  if(more.x>0.&&dot(q,q)>0.){
    vec3 n=normalize(o);
    lit*=mix(1.,smoothstep(.2,-.2,n.z)*(.26+.92*max(0.,dot(n,vec3(-.45,.68,-.58)))),more.x);
  }
  return v;
}
/* How far this light is on its way. */
float gone(float T){ float n=float(gl_InstanceID), late=cb.w>=2.?fract(cb.w*6.18):cb.w; return clamp(T*1.95-mix(late,fract(n*.61803398875),.3)*.95,0.,1.); }
vec3 spot(vec4 A, vec4 B, float T, out float shade){
  float k=gone(T), la=1., lb=1., e=k*k*(3.-2.*k); vec3 a, b;
  if(k<1.) a=stand(pa,wa,ca,A,moreA,k*k*5.,la);
  if(k<=0.){ shade=la; return a; }
  b=stand(pb,wb,cb,B,moreB,(1.-k)*(1.-k)*5.,lb);
  shade=mix(la,lb,e);
  if(k>=1.) return b;
  /* Up from the old picture and past you, on both sides and overhead, and from behind you forward and down into the next one. Neighbours fly together. */
  float n=float(gl_InstanceID), r=fract(n*.61803398875), q=fract(n*.7548776662)-.5, late=mix(ca.w,cb.w,.5),
    side=sin(late*9.+q*1.5), way=1.5708-side*1.75+(k-.5)*1.4, wide=.17+1.05*r*r+.2*abs(q);
  vec2 rim=vec2(cos(way),sin(way)*.8+.08)*wide;
  if(k<.5){
    float u=k*2.; u=mix(u,u*u,.45); vec3 m=vec3(rim,-.1), c=vec3(mix(a.x,rim.x*1.25,.55),mix(a.y,rim.y,.6)+.22,a.z*.58);
    return mix(mix(a,c,u),mix(c,m,u),u);
  }
  float u=k*2.-1.; u=mix(u,1.-(1.-u)*(1.-u),.55); vec3 m=vec3(rim.x*1.1,rim.y+.12,-.1), c=vec3(rim.x*1.35,.3+.32*r,1.15);
  return mix(mix(m,c,u),mix(c,b,u),u);
}
void main(){
  float shade, s0, k=gone(t.x);
  vec3 v=spot(poseA,poseB,t.x,shade);
  float air=k>0.&&k<1.?smoothstep(0.,.1,k)*smoothstep(1.,.9,k):0., m=k*k*(3.-2.*k), far=v.z;
  heat=mix(ca.x,cb.x,m); mint=mix(ca.z,cb.z,m);
  bright=ca.y<.01?cb.y*m*m:mix(ca.y,cb.y,m);
  seen=vec4(9.,9.,0.,0.); tint=vec4(heat,mint,0.,0.); at=here=vec2(0.); run=0.; sharp=1.;
  gl_Position=vec4(2.,2.,2.,1.);
  if(far<.1||bright<.004) return;
  bright*=mix(shade,1.,air)*mix(1.,.9,heat);
  float size=mix(pa.w,pb.w,m);
  /* A repeat that the gate has stopped goes out. */
  float past=(gate-mix(wa.x,wb.x,m));
  if(moreA.w+moreB.w>0.&&heat>.5){
    float on=moreA.w*(1.-m)+moreB.w*m, w=moreB.w>0.?moreB.z:moreA.z, sp=moreB.w>0.?moreB.y:moreA.y, x=moreB.w>0.?wb.x:wa.x;
    float left=clamp(1.-(gate-(mod(x+w+sp*time,2.*w)-w))/.06,0.,1.); bright*=mix(1.,left*left,on);
  }
  if(cb.w>=2.&&drip<cb.w-2.-${FALL}*pace) bright*=1.-m;
  vec2 p=v.xy*DEEP/far;
  float real=.0048*size/far; real=min(real*mix(1.,1.+.7*smoothstep(.9,.25,far),air),.034);
  float least=.8/px, edge=max(real,least);
  bright*=min(1.,real/least)*dim*smoothstep(.1,.32,far)*smoothstep(3.5,2.7,far);
  /* No light may be over a word, and under the menu they are only a shimmer. */
  float top=.5-p.y; bright*=mix(.12,1.,smoothstep(.05,.13,top));
  /* In the air each one keeps its own distance, more from large words, so the cloud thins out around them and has no edge like a box. */
  float own=fract(float(gl_InstanceID)*.5698402909), soft=mix(.004,.05,air), room=edge*mix(1.1,2.2,heat); own*=air*sqrt(own);
  for(int i=0;i<${BOXES};i++){
    if(up_[i].w<=0.) break;
    float y=clamp((p.y-low_[i].x)/max(1e-4,up_[i].x-low_[i].x),0.,1.), l=mix(low_[i].y,up_[i].y,y), r=mix(low_[i].z,up_[i].z,y),
      e=max(l-p.x,p.x-r), f=max(low_[i].x-p.y,p.y-up_[i].x), d=mix(max(e,f),length(max(vec2(e,f),0.))+min(max(e,f),0.),air)-room-own*min(.19,.03+(up_[i].x-low_[i].x)*.9);
    bright*=smoothstep(0.,soft,d);
  }
  if(bright<.004) return;
  vec2 to=vec2(p.x*2./win.x,1.-(.5-p.y)*2./win.y);
  seen=vec4(to,edge,bright);
  vec2 tail=vec2(0.);
  if(air>0.){
    vec4 A=poseA, B=poseB; A.x=was.x; B.x=was.y; vec3 o=spot(A,B,t.y,s0);
    if(o.z>.1) tail=o.xy*DEEP/o.z-p;
  }
  float quick=length(tail), most=min(.15,edge*13.); tail*=air*min(1.,most/max(quick,1e-5));
  /* The faster it goes, the thinner its streak. */
  edge=max(least,edge*mix(1.,.6,smoothstep(1.,9.,length(tail)/edge)));
  float len=length(tail); if(len<edge*.6){ tail=vec2(0.,1e-4); len=1e-4; }
  bright*=mix(1.,.62,smoothstep(1.,9.,len/edge));
  vec2 dir=tail/len, side=vec2(-dir.y,dir.x);
  /* Those close to the eye are out of focus. */
  float blur=smoothstep(.95,.25,far)*air, e=float((gl_VertexID>>1)&1), z=float(gl_VertexID&1)*2.-1., one=1./(edge*px),
    wide=mix(1.,HALO,step(.02,heat))+one+blur*.8;
  run=len/edge; sharp=one+blur*.9; bright*=1.-.4*blur;
  at=vec2(mix(-wide,run+wide,e),z*wide); here=dir*at.x+side*at.y;
  vec2 q=p+(dir*at.x+side*at.y)*edge;
  gl_Position=vec4(q.x*2./win.x,1.-(.5-q.y)*2./win.y,far*.5-1.,1.);
}`,
  ROAD_V = `#version 300 es
precision highp float;
uniform vec2 win; out vec2 on; out float deep;
${BEND}
void main(){
  /* One long piece near you, small ones in the bend, and one behind it. */
  int i=gl_VertexID>>1; float s=i==0?-.62:i==1?0.:i<20?FLAT+float(i-2)/17.*RAD*ARC:FLAT+RAD*ARC+.9, x=(float(gl_VertexID&1)-.5)*win.x;
  vec3 v=look(lie(x,s,0.)); on=vec2(x,s); deep=v.z;
  gl_Position=vec4(v.x*DEEP*2./win.x,(v.y*DEEP-.5*v.z)*2./win.y+v.z,0.,v.z);
}`,
  ROAD_F = `#version 300 es
precision highp float;
uniform vec2 win; uniform float edges[12], dim, px; in vec2 on; in float deep; out vec4 o;
void main(){
  float n=0., rim=9.; for(int i=0;i<12;i++){ if(on.y<edges[i]) n+=1.; rim=min(rim,abs(on.y-edges[i])); }
  /* Every other section has a slightly lighter ground, so you see the page move. */
  vec3 c=mix(vec3(.086,.133,.157),vec3(.129,.192,.223),mod(n,2.));
  float g=win.x<.7?win.x/4.:win.x/12.; vec2 q=vec2(on.x/g+.5*step(win.x,.7)*0.,(on.y-edges[0])/g), w=fwidth(q), d=min(fract(q),1.-fract(q));
  vec2 l=(1.-smoothstep(w*.4,w*1.4,d))*min(vec2(1.),.05/w); c=mix(c,vec3(.200,.275,.310),max(l.x,l.y)*.55);
  float side=win.x*.5-abs(on.x), a=deep*1.4/px;
  /* A bright line where the page ends. */
  c=mix(c,vec3(.47,.57,.61),1.-smoothstep(.0022,.0022+a,side));
  float fade=smoothstep(3.35,2.5,deep+max(0.,on.y-2.)*.55);
  o=vec4(c,1.)*fade*dim;
}`,
  SHADE_V = `#version 300 es
precision highp float;
in vec4 box; in vec4 more; uniform vec2 win; uniform float base; out vec2 at, half_; out float round_, soft, hole, dark;
${BEND}
void main(){
  vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; round_=more.x; soft=more.y; hole=more.z; dark=more.w; half_=box.zw; at=c*(half_+soft*1.6);
  vec3 v=look(lie(box.x+at.x,base-box.y-at.y,0.));
  gl_Position=v.z<.1?vec4(2.,2.,2.,1.):vec4(v.x*DEEP*2./win.x,(v.y*DEEP-.5*v.z)*2./win.y+v.z,0.,v.z);
}`,
  SHADE_F = `#version 300 es
precision highp float;
uniform float on; in vec2 at, half_; in float round_, soft, hole, dark; out vec4 o;
void main(){
  float r=min(round_,min(half_.x,half_.y)); vec2 q=abs(at)-half_+r; float d=length(max(q,0.))+min(max(q.x,q.y),0.)-r;
  if(hole>0.) d=max(d,hole-length(at));
  o=vec4(0.,0.,0.,smoothstep(soft*1.5,-soft*1.1,d)*dark*on);
}`;
const CORE_V = `#version 300 es
precision highp float;
in vec4 core; uniform vec2 win; uniform vec4 pose; out vec2 at;
${BEND}
void main(){
  at=(vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.)*1.02; vec2 m=core.xy-pose.zw; float c=cos(pose.y), s=sin(pose.y); m=vec2(c*m.x-s*m.y,s*m.x+c*m.y)+pose.zw;
  vec3 v=look(lie(m.x,pose.x-m.y,core.z)); vec2 p=(v.xy+at*core.w)*DEEP/v.z;
  
  /* As deep as its middle and a bit more, so it hides what is behind this ball but not the ball's own lights. */
  gl_Position=v.z<.3?vec4(2.,2.,2.,1.):vec4(p.x*2./win.x,1.-(.5-p.y)*2./win.y,(v.z+core.w*.3)*.5-1.,1.);
}`,
  CORE_F = `#version 300 es
precision highp float;
uniform float on; in vec2 at; out vec4 o;
void main(){ float r=length(at), a=(1.-smoothstep(.98,1.,r))*on; o=vec4(mix(vec3(.028,.043,.052),vec3(.075,.105,.122),clamp(at.y*.6-at.x*.4+.25,0.,1.)),1.)*a; if(r>1.) discard; }`;
export function rider(gl: WebGL2RenderingContext, frag: string) {
  const make = (v: string, f: string, out?: string[]) => {
      const p = gl.createProgram()!;
      for (const [type, text] of [
        [gl.VERTEX_SHADER, v],
        [gl.FRAGMENT_SHADER, f],
      ] as const) {
        const s = gl.createShader(type)!;
        gl.shaderSource(s, text);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost())
          throw new Error(gl.getShaderInfoLog(s) ?? 'ride');
        gl.attachShader(p, s);
      }
      if (out) gl.transformFeedbackVaryings(p, out, gl.INTERLEAVED_ATTRIBS);
      ['pa', 'ca', 'wa', 'pb', 'cb', 'wb'].forEach((n, i) => gl.bindAttribLocation(p, i, n));
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost())
        throw new Error(gl.getProgramInfoLog(p) ?? 'ride');
      const at = new Map<string, WebGLUniformLocation | null>();
      return { p, at: (n: string) => (at.has(n) ? at.get(n)! : (at.set(n, gl.getUniformLocation(p, n)), at.get(n)!)) };
    },
    lights = make(VERT, frag),
    /** The same sums, but they are read back and not drawn. */
    asked = make(VERT, frag, ['seen', 'tint']),
    road = make(ROAD_V, ROAD_F),
    shade = make(SHADE_V, SHADE_F),
    core = make(CORE_V, CORE_F),
    empty = gl.createVertexArray(),
    set = gl.createVertexArray()!,
    held = new Map<
      Figure,
      { lights: WebGLBuffer[]; shade: WebGLVertexArrayObject; core: WebGLVertexArrayObject; more: WebGLBuffer[] }
    >(),
    bound: (Figure | null)[] = [null, null];
  gl.bindVertexArray(set);
  for (let i = 0; i < 6; i++) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribDivisor(i, 1);
  }
  gl.bindVertexArray(null);
  const hold = (f: Figure) => {
      let h = held.get(f);
      if (h) return h;
      const all = [f.p, f.c, f.whirl].map((d) => {
          const b = gl.createBuffer()!;
          gl.bindBuffer(gl.ARRAY_BUFFER, b);
          gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
          return b;
        }),
        v = gl.createVertexArray()!,
        shades = gl.createBuffer()!;
      gl.bindVertexArray(v);
      gl.bindBuffer(gl.ARRAY_BUFFER, shades);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(f.shade.flat() as number[]), gl.STATIC_DRAW);
      (['box', 'more'] as const).forEach((n, k) => {
        const a = gl.getAttribLocation(shade.p, n);
        gl.enableVertexAttribArray(a);
        gl.vertexAttribPointer(a, 4, gl.FLOAT, false, 32, k * 16);
        gl.vertexAttribDivisor(a, 1);
      });
      const w = gl.createVertexArray()!,
        cores = gl.createBuffer()!,
        a = gl.getAttribLocation(core.p, 'core');
      gl.bindVertexArray(w);
      gl.bindBuffer(gl.ARRAY_BUFFER, cores);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(f.cores.flat()), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(a);
      gl.vertexAttribPointer(a, 4, gl.FLOAT, false, 0, 0);
      gl.vertexAttribDivisor(a, 1);
      gl.bindVertexArray(null);
      held.set(f, (h = { lights: all, shade: v, core: w, more: [shades, cores] }));
      return h;
    },
    bind = (side: 0 | 1, f: Figure) => {
      if (bound[side] === f) return;
      hold(f).lights.forEach((b, i) => {
        gl.bindBuffer(gl.ARRAY_BUFFER, b);
        gl.vertexAttribPointer(side * 3 + i, 4, gl.FLOAT, false, 0, 0);
      });
      bound[side] = f;
    },
    ready = (q: typeof lights, r: Ride) => {
      hold(r.a.of);
      hold(r.b.of);
      gl.useProgram(q.p);
      gl.bindVertexArray(set);
      bind(0, r.a.of);
      bind(1, r.b.of);
      (['A', 'B'] as const).forEach((n, k) => {
        const s = k ? r.b : r.a;
        gl.uniform4f(q.at(`pose${n}`), s.base, s.turn, ...s.of.middle);
        gl.uniform4f(q.at(`more${n}`), s.of.solid, s.of.stream, s.of.wide, s.gate);
      });
      gl.uniform2f(q.at('was'), r.a.was, r.b.was);
      gl.uniform2f(q.at('t'), r.way, r.before);
      gl.uniform2f(q.at('win'), ...r.win);
      gl.uniform3f(q.at('lift'), ...r.lift);
      for (const n of ['px', 'dim', 'time', 'drip', 'pace', 'gate', 'pull'] as const) gl.uniform1f(q.at(n), r[n]);
      gl.uniform4fv(q.at('up_'), r.up);
      gl.uniform4fv(q.at('low_'), r.low);
    };
  return {
    /** `lit`: without the lights there is only the page and the shadows. */
    draw(r: Ride, lit = true) {
      gl.enable(gl.BLEND);
      gl.useProgram(road.p);
      gl.bindVertexArray(empty);
      gl.uniform2f(road.at('win'), ...r.win);
      gl.uniform1f(road.at('dim'), r.dim);
      gl.uniform1f(road.at('px'), r.px);
      gl.uniform1fv(
        road.at('edges'),
        Float32Array.from({ length: 12 }, (_, i) => r.edges[i] ?? -99),
      );
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 42);
      gl.useProgram(shade.p);
      gl.uniform2f(shade.at('win'), ...r.win);
      for (const [s, on] of r.a === r.b
        ? ([[r.b, 1]] as const)
        : ([
            [r.a, Math.max(0, 1 - r.way * 2.4)],
            [r.b, Math.max(0, r.way * 2.4 - 1.4)],
          ] as const)) {
        if (!on || !s.of.shade.length) continue;
        gl.useProgram(shade.p);
        gl.bindVertexArray(hold(s.of).shade);
        gl.uniform1f(shade.at('base'), s.base);
        gl.uniform1f(shade.at('on'), on * r.dim * (lit ? 1 : 0.6));
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, s.of.shade.length);
        if (!lit || !s.of.cores.length) continue;
        gl.useProgram(core.p);
        gl.bindVertexArray(hold(s.of).core);
        gl.uniform2f(core.at('win'), ...r.win);
        gl.uniform4f(core.at('pose'), s.base, s.turn, ...s.of.middle);
        gl.uniform1f(core.at('on'), on * r.dim);
        // A ball hides the lights of the balls behind it.
        gl.enable(gl.DEPTH_TEST);
        gl.depthFunc(gl.LEQUAL);
        gl.depthMask(on > 0.5);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, s.of.cores.length);
        gl.depthMask(false);
      }
      if (lit) {
        ready(lights, r);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, r.count);
      }
      gl.depthMask(true);
      gl.disable(gl.DEPTH_TEST);
      gl.bindVertexArray(null);
    },
    /** Where the window shows every light, asked from the graphics chip itself. For each: across, up, size, how bright, heat, mint, and two empty ones. */
    ask(r: Ride): Float32Array {
      const out = new Float32Array(r.count * 8),
        b = gl.createBuffer();
      ready(asked, r);
      gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, b);
      gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER, out.byteLength, gl.STREAM_READ);
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, b);
      gl.enable(gl.RASTERIZER_DISCARD);
      gl.beginTransformFeedback(gl.POINTS);
      gl.drawArraysInstanced(gl.POINTS, 0, 1, r.count);
      gl.endTransformFeedback();
      gl.disable(gl.RASTERIZER_DISCARD);
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null);
      gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, b);
      gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER, 0, out);
      gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, null);
      gl.deleteBuffer(b);
      gl.bindVertexArray(null);
      return out;
    },
    warm: hold,
    /** This figure isn't needed any more. */
    drop(f: Figure) {
      const h = held.get(f);
      if (!h) return;
      bound.forEach((x, i) => {
        if (x === f) bound[i] = null;
      });
      h.lights.forEach((b) => gl.deleteBuffer(b));
      h.more.forEach((b) => gl.deleteBuffer(b));
      gl.deleteVertexArray(h.shade);
      gl.deleteVertexArray(h.core);
      held.delete(f);
    },
  };
}
