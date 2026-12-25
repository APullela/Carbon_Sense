import { clamp, stillPlease } from '../env';
import { FEW, N } from './data';
import { APART, ASIDE, SWAY, view, type Shape, type View } from './shapes';
import { drawnCell, perCell, stage, type Scene } from './stage';
/** How many boxes of words the lights know about, and at how many places the stream can bend. */
const WORDS = 10,
  BENDS = 17,
  /** Half the width of the stream, as a part of half the window. */
  BAND = 0.12,
  /** The last light of a stream leaves this much later than the first, and lands this much later, as parts of the whole trip. */
  LEAVE = '0.24',
  ARRIVE = '0.36',
  /** How many seconds a light needs that lands at its own moment. */
  FALL = '0.85';
const VERT = `#version 300 es
precision highp float;
/* One small square for each light. While it travels it stretches along the way it has just come. */
in vec4 pa; in vec4 ca; in vec4 pb; in vec4 cb;
uniform float t, was, time, fly, gate, gateOn, pull, few, eyeOn, open, mouseOn, asp, wide, flow, drip, pace;
/* From where to where the old picture reaches, and how wide that is. */
uniform vec3 front;
uniform vec2 win, scale, middleA, middleB, mouse, lift, spin;
/* Waves, streaming, turning like a planet, and leaning. */
uniform vec4 moveA, moveB; uniform vec2 solid;
uniform vec3 eye, aim; uniform vec2 solo;
/* The words: where no light may be, and around what the travelling lights part. */
uniform vec4 calm[${WORDS}], part[${WORDS}];
/* How high the stream runs, at places from the left edge to the right. */
uniform float river[${BENDS}];
out float heat, mint, bright, run, sharp; out vec2 at;
const float HALO=3.4;
/* Leaves softly, and takes its time to settle. */
float land(float k){ k=k*k*(3.-2.*k); return 1.-pow(1.-k,1.7); }
vec2 turn(vec2 p,float a){ float c=cos(a), s=sin(a); return vec2(c*p.x-s*p.y,s*p.x+c*p.y); }
vec3 alive(vec3 p, float late, vec4 m, vec2 mid, float turned, float n, float core, float d, out float crest){
  crest=1.;
  /* This light waits beside the window, and flies in so that it lands at its own moment. */
  if(late>=2.){
    float k=land(clamp((d-late+2.)/(${FALL}*pace)+1.,0.,1.)), odd=fract(late*6.18);
    p=mix(vec3(wide*1.12,p.y+(odd-.5)*.8,0.),p,k)+vec3(0.,0.,sin(3.14159*k)*1.2);
  }
  if(m.x!=0.){
    crest=sin(p.x*.44+p.z*.24+n*.32)*.5+sin(p.x*.19-p.z*.37+n*.21)*.5;
    p.y+=m.x*crest; crest=.62+.5*crest;
  }
  if(m.y!=0.){ p.x=mod(p.x+wide+m.y*n,2.*wide)-wide; }
  if(m.z!=0.||m.w!=0.){
    vec3 q=vec3(p.xy-mid,p.z);
    /* A molecule only sways, so its three balls never stand behind each other. */
    float w=core<0.?sin(n*.36)*${SWAY}+${ASIDE}:m.z*n;
    if(core<0.){ /* Is it on the skin of an oxygen? Then the middle of that ball counts. */ vec3 c=q+vec3(sign(q.x)*core*${APART},0.,0.); if(abs(length(c)+core*.64)>-core*.02) c=q; c.xz=turn(c.xz,w); c.yz=turn(c.yz,m.w); crest=mix(.06,1.,smoothstep(-.12,.2,c.z/-core)); }
    q.xz=turn(q.xz,w); q.yz=turn(q.yz,m.w);
    if(m.w!=0.) q.xy=turn(q.xy,-.2);
    /* What is behind the ball is hidden, so it looks solid. */
    if(core>0.&&q.z<0.) crest=mix(.1,1.,smoothstep(core*.97,core*1.03,length((q.xy+mid)*10./(10.-q.z)-mid)));
    p=vec3(q.xy+mid,q.z);
    /* Seen by a camera right in front of it. From the middle of the window its balls near the edge would look like eggs. */
    if(core<0.) p.xy-=mid*p.z*.1;
  }
  p.xy=turn(p.xy-mid,turned)+mid;
  return p;
}
float high(float x){
  float u=clamp(x*.5+.5,0.,1.)*${BENDS - 1}., j=clamp(floor(u+.5),1.,${BENDS - 2}.), f=clamp(u-j,-.5,.5); int i=int(j);
  return river[i-1]*.5*(.5-f)*(.5-f)+river[i]*(.75-f*f)+river[i+1]*.5*(.5+f)*(.5+f);
}
/* How far this light is on its way, from 0 to 1. In a stream, those at the front leave first. */
float gone(float T){
  float late=cb.w>=2.?fract(cb.w*6.18):cb.w;
  if(flow!=0.){ float from=${LEAVE}*clamp(flow>0.?(front.y-pa.x)/front.z:(pa.x-front.x)/front.z,0.,1.), till=1.-${ARRIVE}*(1.-late); return clamp((T-from)/(till-from),0.,1.); }
  return clamp(T*1.55-late*.55,0.,1.);
}
vec3 spot(float T, float n, float d, out float shade, out float past, out float air){
  float k=gone(T), ha, hb, L;
  vec3 a=alive(pa.xyz,ca.w,moveA,middleA,spin.x,n,solid.x,d,ha), b=alive(pb.xyz,cb.w,moveB,middleB,spin.y,n,solid.y,d,hb), p;
  if(flow==0.){
    k=land(k);
    /* What was here comes past the camera, and what is next comes from far away. */
    a.z+=fly*T*T; b.z-=fly*1.4*(1.-T)*(1.-T);
    p=mix(a,b,k);
    /* Not in a straight line: neighbours fly in one wide curve, a little towards us. */
    float arc=sin(3.14159*k); vec2 way=b.xy-a.xy;
    /* One that stays where it is keeps still. */
    float trip=length(way); p.z+=arc*(1.1*smoothstep(0.,.6,trip)+min(1.6,trip*.22)); p.xy+=vec2(-way.y,way.x)*arc*.17;
    L=mix(lift.x,lift.y,k); air=0.;
  } else {
    /* Up from the old picture, along one twisting ribbon across the window, and down into the new picture. */
    k=mix(k,k*k*(3.-2.*k),.5);
    float up=smoothstep(0.,.34,k), down=smoothstep(.6,1.,k),
      x=mix(mix(a.x,-flow*wide,.3),mix(b.x,flow*wide,.6),k)/wide,
      lane=fract(float(gl_InstanceID)*.61803398875)*2.-1., twist=x*2.6+n*.5;
    float z=1.1+sin(twist)*lane*1.5, far=(10.-z)/10.;
    vec3 r=vec3(x*wide*far,(high(x)+cos(twist)*lane*${BAND})*far*10./scale.y,z);
    p=mix(mix(a,r,up),b,down);
    L=mix(lift.x*(1.-up),lift.y,down);
    air=smoothstep(0.,.3,up)*(1.-smoothstep(.7,1.,down)); k=smoothstep(.3,.8,k);
  }
  shade=mix(ha,hb,k);
  past=0.;
  if(gateOn>0.){
    float d=p.x-gate, on=gateOn*(1.-air);
    past=-d/.5;
    /* The lanes squeeze together to get through, and open again behind. A fast pull drags them along. */
    float mid=middleB.y+middleA.y, near=exp(-d*d*.55);
    p.y=mix(p.y,mid+(p.y-mid)*(1.-.5*near*(1.-open)),on);
    p.x+=on*pull*(1.-open)*exp(-d*d*1.4)*.5;
  }
  if(eyeOn>0.){
    vec3 q=p-aim; q.xz=turn(q.xz,eye.x); q.yz=turn(q.yz,eye.y); q.z-=eye.z-10.; p=mix(p,q,eyeOn);
  }
  float far=10.-p.z;
  vec2 s=p.xy*scale/max(far,.3);
  s.y+=2.*L*(1.-eyeOn);
  /* On its way a light goes around the words. */
  if(air>0.) for(int i=0;i<${WORDS};i++) if(part[i].z>0.){
    vec2 q=s-part[i].xy; float room=part[i].w+.45, y;
    /* All of them pass on the side where the stream runs. */
    float side=high(part[i].x)<part[i].y?-1.:1.; y=q.y*side;
    if(y<room&&y>-part[i].w) s.y+=air*(1.-smoothstep(part[i].z,part[i].z+.3,abs(q.x)))*smoothstep(-1.,-.2,y/part[i].w)*side*part[i].w*(1.-max(y,-part[i].w)/room);
  }
  if(mouseOn>0.){
    vec2 d=(s-mouse)*vec2(asp,1.); float q=length(d)/.3;
    if(q<1.&&q>1e-3) s+=mouseOn*(d/length(d))/vec2(asp,1.)*.075*sin(3.14159*sqrt(q))*(1.-q);
  }
  return vec3(s,far);
}
void main(){
  float shade, past, air, a0, a1, a2;
  vec3 s=spot(t,time,drip,shade,past,air), old=spot(was,time-.05,drip-.06*pace,a0,a1,a2);
  float k=gone(t); k=flow==0.?land(k):smoothstep(.3,.85,k);
  vec4 c=mix(ca,cb,k);
  heat=c.x; bright=c.y; mint=c.z;
  float size=mix(mix(pa.w,pb.w,k),.43+heat*.3,air*.8), far=s.z;
  bool words=false;
  for(int i=0;i<${WORDS};i++) if(calm[i].z>0.){ vec2 q=abs(s.xy-calm[i].xy); if(q.x<calm[i].z&&q.y<calm[i].w) words=true; }
  if(words||far<.3||bright<.004){ gl_Position=vec4(2.,2.,2.,1.); return; }
  bright*=solid.x!=0.||solid.y!=0.?shade:mix(shade,1.,heat*.6);
  /* In front of one ball, the others step back. */
  if(solo.y>0.) bright*=mix(1.,.09,solo.y*smoothstep(solo.x*1.03,solo.x*1.12,distance(pb.xyz,aim)));
  if(gateOn>0.&&heat>.5&&past>0.){ float left=max(0.,1.-past), on=gateOn*(1.-air); bright*=mix(1.,left*left,on); size*=1.+on*.9*left; }
  float r=win.y*.029*size*few/far, real=max(r,.85);
  bright*=min(1.,r/.85)*smoothstep(.3,2.2,far)*smoothstep(46.,20.,far);
  vec2 tail=(old.xy-s.xy)*win*.5;
  float quick=length(tail), most=mix(min(win.y*.045,real*5.),min(win.y*.085,real*20.),air);
  tail*=old.z<.3?0.:min(1.,most/max(quick,1e-3));
  float len=length(tail);
  if(len<real*.6){ tail=vec2(0.,1e-3); len=1e-3; }
  bright*=mix(1.,.55,smoothstep(1.,12.,len/real));
  vec2 dir=tail/len, side=vec2(-dir.y,dir.x);
  float e=float(gl_VertexID>>1), w=float(gl_VertexID&1)*2.-1., room=mix(1.,HALO,step(.02,heat))+1./real;
  run=len/real; sharp=1./real;
  at=vec2(mix(-room,run+room,e),w*room);
  gl_Position=vec4(s.xy+(dir*at.x+side*at.y)*real/(win*.5),0.,1.);
}`,
  FRAG = `#version 300 es
precision highp float;
in float heat, mint, bright, run, sharp; in vec2 at;
out vec4 o;
void main(){
  float along=clamp(at.x,0.,run), left=run>.01?along/run:0., r=length(vec2(at.x-along,at.y));
  float body=1.-smoothstep(1.-sharp*.75,1.+sharp*.75,r);
  vec3 cool=mix(vec3(.80,.87,.90),vec3(.24,.80,.64),mint);
  /* A repeat: a light heart, a clear orange disc, and one soft glow around it. */
  vec3 fire=mix(vec3(1.,.80,.60),vec3(1.,.42,.17),smoothstep(.0,.85,r));
  float glow=heat*.36*exp(-r*r*.42)*smoothstep(3.4,1.6,r);
  vec3 col=mix(cool,fire,heat)*body+vec3(1.,.36,.12)*glow*(1.-body);
  float a=body+glow*.25*(1.-body), much=bright*(1.-left*.9);
  if(a<.003) discard;
  o=vec4(col*much,a*much);
}`;
const U =
  't was time fly gate gateOn pull few eyeOn open mouseOn asp wide flow drip pace win scale middleA middleB mouse lift spin moveA moveB solid eye aim solo calm part river front'.split(
    ' ',
  );
type Now = {
  a: Shape;
  b: Shape;
  t: number;
  was: number;
  fly: number;
  gate: number;
  open: number;
  spin: [number, number];
  lift: [number, number];
  time: number;
  wide: number;
  /** Half the height of the picture. */ tall: number;
  /** Which way the stream runs: 1 to the right, -1 to the left, 0 when the lights fly straight to their places. */ flow: number;
  /** How high the stream runs. */ river: Float32Array;
  front: Front;
  drip: number;
};
type Front = [left: number, right: number, wide: number];
/** From where to where the lights of a picture reach that can be seen. */
const reach = ({ p, c }: Shape): Front => {
  let a = 1e9,
    b = -1e9;
  for (let i = 0; i < N * 4; i += 4)
    if (c[i + 1]! > 0.05) {
      a = Math.min(a, p[i]!);
      b = Math.max(b, p[i]!);
    }
  return b > a ? [a, b, b - a] : [-1, 1, 2];
};
const smooth = (x: number) => x * x * (3 - 2 * x),
  step = (a: number, b: number, x: number) => smooth(clamp((x - a) / (b - a))),
  mix = (a: number, b: number, k: number) => a + (b - a) * k,
  part = (x: number) => x - Math.floor(x),
  land = (x: number) => 1 - (1 - smooth(x)) ** 1.7;
const high = (river: Float32Array, x: number) => {
  const u = clamp(x * 0.5 + 0.5) * (BENDS - 1),
    j = clamp(Math.floor(u + 0.5), 1, BENDS - 2),
    f = clamp(u - j, -0.5, 0.5);
  return river[j - 1]! * 0.5 * (0.5 - f) ** 2 + river[j]! * (0.75 - f * f) + river[j + 1]! * 0.5 * (0.5 + f) ** 2;
};
/** The way of one light in a stream: how far it is, and how much of its place comes from the old picture, the stream and the new one. */
const way = (flow: number, front: Front, t: number, late: number, ax: number) => {
  const from = +LEAVE * clamp((flow > 0 ? front[1] - ax : ax - front[0]) / front[2]),
    raw = clamp((t - from) / (1 - +ARRIVE * (1 - late) - from)),
    k = mix(raw, smooth(raw), 0.5);
  return { raw, k, up: step(0, 0.34, k), down: step(0.6, 1, k) };
};
/** Where every light is right now, so it can leave from there. The same sums as in the shader. It hangs on the part of the page that `b` belongs to. */
function freeze({ a, b, t, fly, spin, lift, time, wide, tall, flow, river, front, drip }: Now): Shape {
  const p = new Float32Array(N * 4),
    c = new Float32Array(N * 4),
    LATE = 0.55,
    alive = (s: Shape, i: number, turned: number): [number, number, number] => {
      let x = s.p[i]!,
        y = s.p[i + 1]!,
        z = s.p[i + 2]!;
      const late = s.c[i + 3]!,
        [wave, stream, orbit, lean] = s.move,
        [mx, my] = s.middle ?? [0, 0],
        turn = (u: number, w: number, r: number): [number, number] => {
          const C = Math.cos(r),
            S = Math.sin(r);
          return [C * u - S * w, S * u + C * w];
        };
      if (late >= 2) {
        const k = land(clamp((drip - late + 2) / (+FALL * stage.pace) + 1)),
          odd = part(late * 6.18),
          arc = Math.sin(Math.PI * k);
        x = mix(wide * 1.12, x, k);
        y = mix(y + (odd - 0.5) * 0.8, y, k);
        z = z * k + arc * 1.2;
      }
      if (wave)
        y +=
          wave *
          (Math.sin(x * 0.44 + z * 0.24 + time * 0.32) * 0.5 + Math.sin(x * 0.19 - z * 0.37 + time * 0.21) * 0.5);
      if (stream) {
        const m = x + wide + stream * time;
        x = m - 2 * wide * Math.floor(m / (2 * wide)) - wide;
      }
      if (orbit || lean) {
        let q = x - mx,
          u = y - my;
        [q, z] = turn(q, z, (s.ball ?? 0) < 0 ? Math.sin(time * 0.36) * SWAY + ASIDE : orbit * time);
        [u, z] = turn(u, z, lean);
        [q, u] = turn(q, u, -0.2);
        const aside = (s.ball ?? 0) < 0 ? 1 - z / 10 : 1;
        x = q + mx * aside;
        y = u + my * aside;
      }
      if (turned) {
        [x, y] = turn(x - mx, y - my, turned);
        x += mx;
        y += my;
      }
      return [x, y, z];
    };
  for (let i = 0; i < N * 4; i += 4) {
    const own = b.c[i + 3]!,
      late = own >= 2 ? part(own * 6.18) : own,
      [ax, ay, z0] = alive(a, i, spin[0]),
      [bx, by, z1] = alive(b, i, spin[1]);
    let x, y, z, L, k;
    if (flow) {
      const w = way(flow, front, t, late, a.p[i]!),
        X = mix(mix(ax, -flow * wide, 0.3), mix(bx, flow * wide, 0.6), w.k) / wide,
        lane = part((i / 4) * 0.61803398875) * 2 - 1,
        twist = X * 2.6 + time * 0.5,
        rz = 1.1 + Math.sin(twist) * lane * 1.5,
        far = (10 - rz) / 10,
        go = (from: number, r: number, to: number) => mix(mix(from, r, w.up), to, w.down);
      x = go(ax, X * wide * far, bx);
      y = go(ay, (high(river, X) + Math.cos(twist) * lane * BAND) * far * tall, by);
      z = go(z0, rz, z1);
      L = mix(lift[0] * (1 - w.up), lift[1], w.down);
      k = step(0.3, 0.85, w.raw);
    } else {
      k = land(clamp(t * (1 + LATE) - late * LATE));
      const az = z0 + fly * t * t,
        bz = z1 - fly * 1.4 * (1 - t) * (1 - t),
        arc = Math.sin(Math.PI * k),
        wx = bx - ax,
        wy = by - ay;
      z =
        mix(az, bz, k) +
        arc * (1.1 * smooth(clamp(Math.hypot(wx, wy) / 0.6)) + Math.min(1.6, Math.hypot(wx, wy) * 0.22));
      x = ax + wx * k - wy * arc * 0.17;
      y = ay + wy * k + wx * arc * 0.17;
      L = mix(lift[0], lift[1], k);
    }
    p[i] = x;
    p[i + 1] = y + (2 * (L - lift[1]) * Math.max(0.3, 10 - z) * tall) / 10;
    p[i + 2] = z;
    p[i + 3] = mix(a.p[i + 3]!, b.p[i + 3]!, k);
    for (let j = 0; j < 3; j++) c[i + j] = mix(a.c[i + j]!, b.c[i + j]!, k);
    c[i + 3] = late;
  }
  return { p, c, move: [0, 0, 0, 0] };
}
/** Before the first picture: every light far away and dark, so it can fly in. */
function distant(b: Shape): Shape {
  const p = b.p.slice(),
    c = b.c.slice();
  for (let i = 0; i < N * 4; i += 4) {
    p[i] = p[i]! * 1.9;
    p[i + 1] = p[i + 1]! * 1.5 + 1.5;
    p[i + 2] = p[i + 2]! - 24;
    c[i + 1] = 0;
  }
  return { p, c, move: b.move, middle: b.middle };
}
/** A stream takes this long, in seconds. */
const LONG = 1.55;
type Trip = {
  a: Shape;
  /** `a` was made for this trip only. */ mine: boolean;
  to: Scene;
  /** The scene before it. */ last: Scene | null;
  flow: number;
  front: Front;
  /** How far it is, from 0 to 1, and which way it goes: 1, or -1 when somebody turns round halfway. */ k: number;
  way: 1 | -1;
  secs: number;
  /** Where on the page the two pictures hang, in pixels from its top. */ from: number;
  top: number;
  /** What the first picture had: the gate, an open sky, and a turned ring. */ gate: number;
  open: number;
  turned: boolean;
};
export function start(canvas: HTMLCanvasElement) {
  let gl = canvas.getContext('webgl2', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      powerPreference: 'high-performance',
    }),
    pen: CanvasRenderingContext2D | null = null,
    prog: WebGLProgram,
    at: Record<string, WebGLUniformLocation | null> = {},
    spots: number[] = [],
    buffers = new WeakMap<Shape, [WebGLBuffer, WebGLBuffer]>(),
    bound: [Shape | null, Shape | null] = [null, null];
  /** Shapes nobody needs any more. Their memory is given back once something else is drawn. */
  const stale = new Set<Shape>();
  const still = stillPlease() || !gl;
  if (!gl) {
    pen = canvas.getContext('2d');
    // The pen draws a quarter of the lights, so the shapes and the words have to know.
    perCell.set(FEW);
  }
  const ready = () => {
    if (!gl) return;
    const make = (type: number, text: string) => {
      const s = gl!.createShader(type)!;
      gl!.shaderSource(s, text);
      gl!.compileShader(s);
      if (!gl!.getShaderParameter(s, gl!.COMPILE_STATUS) && !gl!.isContextLost())
        throw new Error(gl!.getShaderInfoLog(s) ?? 'shader');
      return s;
    };
    prog = gl.createProgram()!;
    gl.attachShader(prog, make(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, make(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS) && !gl.isContextLost())
      throw new Error(gl.getProgramInfoLog(prog) ?? 'program');
    gl.useProgram(prog);
    at = Object.fromEntries(U.map((u) => [u, gl!.getUniformLocation(prog, u)]));
    spots = ['pa', 'ca', 'pb', 'cb'].map((n) => gl!.getAttribLocation(prog, n));
    spots.forEach((x) => {
      gl!.enableVertexAttribArray(x);
      gl!.vertexAttribDivisor(x, 1);
    });
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    buffers = new WeakMap();
    bound = [null, null];
  };
  ready();
  const held = (s: Shape) => {
      let b = buffers.get(s);
      if (!b) {
        b = [gl!.createBuffer()!, gl!.createBuffer()!];
        [s.p, s.c].forEach((d, i) => {
          gl!.bindBuffer(gl!.ARRAY_BUFFER, b![i]!);
          gl!.bufferData(gl!.ARRAY_BUFFER, d, gl!.STATIC_DRAW);
        });
        buffers.set(s, b);
      }
      return b;
    },
    tidy = () => {
      for (const s of stale) {
        if (bound.includes(s)) continue;
        buffers.get(s)?.forEach((x) => gl!.deleteBuffer(x));
        buffers.delete(s);
        stale.delete(s);
      }
    },
    bind = (side: 0 | 1, s: Shape) => {
      if (bound[side] === s) return;
      held(s).forEach((b, i) => {
        gl!.bindBuffer(gl!.ARRAY_BUFFER, b);
        gl!.vertexAttribPointer(spots[side * 2 + i]!, 4, gl!.FLOAT, false, 0, 0);
      });
      bound[side] = s;
    };
  let v: View = view(innerWidth, innerHeight, perCell.get() > 1),
    sharp = 1,
    shapes = new WeakMap<Scene, Shape>(),
    raf = 0,
    time = 0,
    last = 0,
    turn = -1,
    /** The timed travel of the pages after the first. */
    trip: Trip | null = null,
    now: Now | null = null,
    eyeOn = 0,
    mouseOn = 0,
    mx = 0,
    my = 0,
    gateAt = 0,
    /** How hard the gate is being pulled. */
    pull = 0,
    /** The page of the last trip. */
    page = location.pathname,
    /** The travel a moment ago, for the tails. */
    behind = { a: null as Shape | null, b: null as Shape | null, t: 0 },
    slow = 0,
    count = 0,
    /** How far the page moves from one picture to the next. */
    drift = 0,
    lastY = scrollY,
    /** Seconds since the last picture. */
    gapNow = 0,
    /** The real time since the last picture, so a flight takes as long on a slow computer. */
    passed = 0,
    key = '',
    /** The shape on a still picture. */
    shown: Shape | null = null,
    seen = true;
  const eye = { yaw: 0, pitch: 0, far: 10, x: 0, y: 0, z: 0, r: 1, solo: 0 },
    shapeOf = (s: Scene) => {
      let x = shapes.get(s);
      if (!x) shapes.set(s, (x = s.shape(v)));
      return x;
    },
    /** One coming scene at a time, whenever the browser has nothing else to do. */
    idle = globalThis.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 60)),
    ahead = () => {
      const s = stage.soon.find((x) => !shapes.has(x));
      if (!s) return;
      idle(() => {
        const x = shapeOf(s);
        if (gl && !gl.isContextLost()) held(x);
        ahead();
      });
    },
    size = () => {
      const w = innerWidth,
        h = innerHeight,
        // Never more dots than about two and a half million, however large the window is.
        best = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2_600_000 / (w * h)));
      sharp = perCell.get() > 1 && w >= 700 ? Math.min(1, best) : best;
      const W = Math.round(w * sharp),
        H = Math.round(h * sharp);
      if (canvas.width !== W || canvas.height !== H) {
        canvas.width = W;
        canvas.height = H;
      }
      const n = view(w, h, perCell.get() > 1);
      // On a phone the address bar comes and goes. That alone must not throw the lights about.
      if (Math.abs(n.w / v.w - 1) > 0.12 || n.tall !== v.tall || n.few !== v.few || Math.abs(n.w - v.w) > 0.4) {
        v = n;
        shapes = new WeakMap();
        ahead();
        if (trip) {
          // The old picture belongs to another window size.
          trip.a = shapeOf(trip.to);
          trip.mine = false;
          trip.k = 1;
          trip.way = 1;
        }
        key = '';
      }
      wake();
    },
    /** The words, as boxes from -1 to 1: where no light may be, and, a little larger and joined, what the lights fly around. */
    words = () => {
      const calm = new Float32Array(WORDS * 4),
        apart = new Float32Array(WORDS * 4);
      let boxes: number[][] = [],
        n = 0;
      if (eyeOn < 0.5)
        for (const el of document.querySelectorAll('[data-calm]')) {
          const q = el.getBoundingClientRect();
          if (!q.width || q.bottom < 0 || q.top > innerHeight || n === WORDS) continue;
          const at = (room: number) => [
            ((q.left - room) / innerWidth) * 2 - 1,
            1 - ((q.bottom + room) / innerHeight) * 2,
            ((q.right + room) / innerWidth) * 2 - 1,
            1 - ((q.top - room) / innerHeight) * 2,
          ];
          calm.set(middle(at(7)), n++ * 4);
          boxes.push(at(24));
        }
      // Boxes that touch are one thing to fly around.
      for (let i = 0; i < boxes.length; i++)
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i]!,
            b = boxes[j]!;
          if (a[0]! > b[2]! || b[0]! > a[2]! || a[1]! > b[3]! || b[1]! > a[3]!) continue;
          boxes[i] = [Math.min(a[0]!, b[0]!), Math.min(a[1]!, b[1]!), Math.max(a[2]!, b[2]!), Math.max(a[3]!, b[3]!)];
          boxes = boxes.filter((_, k) => k !== j);
          j = i;
        }
      boxes.forEach((b, i) => apart.set(middle(b), i * 4));
      return { calm, apart, boxes };
    },
    middle = ([a, b, c, d]: number[]) => [(a! + c!) / 2, (b! + d!) / 2, (c! - a!) / 2, (d! - b!) / 2],
    river = new Float32Array(BENDS),
    /** The stream runs across the middle, and bends to where the words leave room. */
    bend = (boxes: number[][], dt: number) => {
      const room = BAND + 0.05,
        want = Array.from({ length: BENDS }, (_, i) => {
          const x = (i / (BENDS - 1)) * 2 - 1,
            y = 0.09 * Math.sin(x * 2.4 + 0.6),
            shut = boxes.filter((b) => b[0]! < x + 0.14 && b[2]! > x - 0.14),
            free = (q: number) =>
              q < 0.72 && q > -0.76 && shut.every((b) => q + room <= b[1]! + 1e-6 || q - room >= b[3]! - 1e-6);
          if (free(y)) return y;
          const best = shut
            .flatMap((b) => [b[1]! - room, b[3]! + room])
            .filter(free)
            .sort((a, b) => Math.abs(a - y) - Math.abs(b - y))[0];
          return best ?? y;
        }),
        soft = want.map((y, i) => (want[Math.max(0, i - 1)]! + y * 2 + want[Math.min(BENDS - 1, i + 1)]!) / 4),
        k = dt ? 1 - Math.exp(-dt * 5) : 1;
      soft.forEach((y, i) => (river[i]! += (y - river[i]!) * k));
    },
    /** Which two shapes we are between. On the first page the scrolling only says which picture is next. The lights always fly there in their own time. */
    read = (): Omit<Now, 'was'> | null => {
      const spot = stage.story?.(),
        want = spot ? spot.scene : stage.scene,
        top = spot ? spot.top : 0;
      if (!want) return null;
      // Turning round halfway plays the same trip backwards, so nothing starts again.
      if (trip && spot && turn === stage.turn && trip.last && !trip.mine && trip.k < 1) {
        if (trip.way > 0 && want === trip.last && trip.to !== want) trip.way = -1;
        else if (trip.way < 0 && want === trip.to) trip.way = 1;
      }
      const back = !!trip && trip.way < 0 && want === trip.last;
      if (back && trip!.k <= 0) {
        const s = trip!;
        trip = {
          ...s,
          a: s.a,
          to: want,
          last: null,
          flow: 0,
          k: 1,
          way: 1,
          top: s.from,
          gate: 0,
          open: 0,
          turned: !!want.turns,
        };
      } else if (!trip || (trip.to !== want && !back) || turn !== stage.turn) {
        const b = shapeOf(want),
          there = !now || now.t === 1,
          // A shape that has arrived can leave as it is, so nothing jumps.
          a = !now ? (still ? b : distant(b)) : there ? now.b : now.t === 0 ? now.a : freeze(now),
          old = trip;
        if (old) {
          if (old.mine && old.a !== a) stale.add(old.a);
          if (old.to.once && old.to !== want && shapes.has(old.to) && shapeOf(old.to) !== a) stale.add(shapeOf(old.to));
        }
        const flow =
          still || !now ? 0 : spot ? (top < (old?.top ?? 0) ? -1 : 1) : page !== location.pathname ? 1 : stage.flow;
        page = location.pathname;
        trip = {
          a,
          mine: !now || !there || !!old?.to.once,
          to: want,
          last: old?.to ?? null,
          flow,
          front: flow ? reach(a) : [-1, 1, 2],
          k: still ? 1 : 0,
          way: 1,
          secs: !now ? 1.5 : flow ? Math.max(LONG, stage.scene === want ? stage.secs : 0) : stage.secs,
          from: !old ? top : now?.t === 0 ? old.from : old.top,
          top,
          gate: now?.gate ?? 0,
          open: now?.open ?? (want.open ? 1 : 0),
          turned: !!old?.to.turns && there,
        };
        if (flow) bend(words().boxes, 0);
        turn = stage.turn;
      }
      if (trip.way < 0) trip.from = top;
      else trip.top = top;
      trip.k = clamp(trip.k + (trip.way * passed) / trip.secs);
      const k = trip.k,
        to = (a: number, on?: boolean) => a + ((on ? 1 : 0) - a) * k,
        // The browser shows this picture together with the page of the next moment.
        lift = (y: number) => (scrollY + (still ? 0 : drift) - y) / innerHeight;
      return {
        a: trip.a,
        b: shapeOf(trip.to),
        t: k,
        fly: trip.flow ? 0 : (trip.to.fly ?? 0),
        gate: to(trip.gate, trip.to.gate),
        open: to(trip.open, trip.to.open),
        spin: [trip.turned ? stage.spin : 0, trip.to.turns ? stage.spin : 0],
        lift: [lift(trip.from), lift(trip.top)],
        time,
        wide: v.w * 1.04,
        tall: v.h,
        flow: trip.flow,
        river,
        front: trip.front,
        drip: still ? 1e4 : stage.drip,
      };
    },
    /** Things on the page that travel with the lights of a scene. For a place in pixels: how far it is from there, and how large, from 0 to 1. */
    along = (scene: Scene, top: number) => {
      const n = now,
        came = trip?.to === scene,
        left = trip?.last === scene && !came;
      if (!n || (!came && !left)) return null;
      return (x: number, y: number, late: number): [number, number, number] => {
        if (n.t === 1) return [0, 0, came ? 1 : 0];
        const W = n.wide,
          X = (x / innerWidth) * 2 - 1,
          Y = 1 - (y / innerHeight) * 2;
        if (!n.flow) {
          const k = land(clamp(n.t * 1.55 - late * 0.55));
          return [0, 0, came ? k : 1 - k];
        }
        // The lights of one circle come from everywhere, so it goes with the middle of them.
        const w = came ? way(n.flow, n.front, n.t, late, 0) : way(n.flow, n.front, n.t, late, X * W),
          sx = came ? mix(-n.flow, mix(X, n.flow, 0.6), w.k) : mix(mix(X, -n.flow, 0.3), n.flow, w.k),
          far = came ? 1 - w.down : w.up,
          dx = ((sx - X) / 2) * innerWidth,
          // The page has scrolled, and the stream has not.
          dy = (-(high(river, sx) - Y) / 2) * innerHeight + (scrollY - top);
        return [dx * far, dy * far, 1 - far];
      };
    },
    carry = () => {
      const n = now;
      if (n && trip && !still) for (const r of stage.rides) r.go(along(r.scene, r.top()));
      for (const g of stage.tags) {
        const go = n && along(g.scene, g.top()),
          s = n && (trip!.to === g.scene ? n.b : n.a);
        if (!go || !s?.tags || eyeOn > 0) {
          g.go([]);
          continue;
        }
        const [, , orbit, lean] = s.move,
          [mx, my] = s.middle ?? [0, 0],
          clock = still ? 20 : time,
          yaw = pen ? 0 : (s.ball ?? 0) < 0 ? Math.sin(clock * 0.36) * SWAY + ASIDE : orbit * clock,
          tilt = pen ? 0 : lean,
          roll = pen ? 0 : -0.2;
        g.go(
          s.tags.map(([x, y, z, r]) => {
            // The same turns as in the shader.
            [x, z] = [Math.cos(yaw) * x - Math.sin(yaw) * z, Math.sin(yaw) * x + Math.cos(yaw) * z];
            [y, z] = [Math.cos(tilt) * y - Math.sin(tilt) * z, Math.sin(tilt) * y + Math.cos(tilt) * z];
            [x, y] = [Math.cos(roll) * x - Math.sin(roll) * y, Math.sin(roll) * x + Math.cos(roll) * y];
            const aside = (s.ball ?? 0) < 0 && !pen ? 1 - z / 10 : 1,
              q = project(x + mx * aside, y + my * aside, z),
              Y = q.y + (r * q.near * innerHeight) / v.h / 2 + 12,
              [dx, dy, size] = still ? [0, 0, 1] : go(q.x, Y, 0.7);
            // Words fill a narrow window from side to side, so there a name shrinks where it stands and never crosses them.
            return v.tall ? { x: q.x, y: Y, size } : { x: q.x + dx, y: Y + dy, size };
          }),
        );
      }
    },
    project = (x: number, y: number, z: number) => {
      if (eyeOn > 0) {
        let X = x - eye.x,
          Y = y - eye.y,
          Z = z - eye.z;
        [X, Z] = [Math.cos(eye.yaw) * X - Math.sin(eye.yaw) * Z, Math.sin(eye.yaw) * X + Math.cos(eye.yaw) * Z];
        [Y, Z] = [Math.cos(eye.pitch) * Y - Math.sin(eye.pitch) * Z, Math.sin(eye.pitch) * Y + Math.cos(eye.pitch) * Z];
        Z -= eye.far - 10;
        x += (X - x) * eyeOn;
        y += (Y - y) * eyeOn;
        z += (Z - z) * eyeOn;
      }
      const far = 10 - z;
      return {
        x: ((((x / v.w) * 10) / far + 1) / 2) * innerWidth,
        y: ((1 - ((y / v.h) * 10) / far) / 2) * innerHeight,
        near: far < 0.3 ? 0 : 10 / far,
      };
    };
  /** Without a graphics chip: the same lights, once, with a pen. */
  const byPen = () => {
    const n = now!,
      x = pen!,
      s = n.t < 0.5 ? n.a : n.b,
      W = canvas.width,
      step = FEW;
    x.clearRect(0, 0, W, canvas.height);
    const holes = words().calm,
      lift = n.lift[n.t < 0.5 ? 0 : 1];
    for (let i = 0; i < N / step; i++) {
      const j = i * 4,
        q = project(s.p[j]!, s.p[j + 1]!, s.p[j + 2]!);
      if (!q.near || q.near > 6) continue;
      const heat = s.c[j]!,
        X = (q.x / innerWidth) * 2 - 1,
        Y = 1 - (q.y / innerHeight) * 2 + 2 * lift;
      let bright = s.c[j + 1]!;
      for (let k = 0; k < WORDS; k++)
        if (Math.abs(X - holes[k * 4]!) < holes[k * 4 + 2]! && Math.abs(Y - holes[k * 4 + 1]!) < holes[k * 4 + 3]!)
          bright = 0;
      if (n.gate && heat > 0.5 && s.p[j]! < gateAt) bright = 0;
      x.globalAlpha = clamp(bright);
      x.fillStyle = heat > 0.5 ? '#FF6B2B' : s.c[j + 2]! > 0.5 ? '#3DCCA3' : '#CCDEE6';
      x.beginPath();
      x.arc(
        q.x * sharp,
        (q.y - lift * innerHeight) * sharp,
        Math.max(0.8, s.p[j + 3]! * q.near * 0.0042 * innerHeight * sharp),
        0,
        7,
      );
      x.fill();
    }
  };
  const draw = () => {
    const n = now!;
    if (pen) return byPen();
    if (!gl || gl.isContextLost()) return;
    bind(0, n.a);
    bind(1, n.b);
    tidy();
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const f = (k: string, ...a: number[]) =>
      a.length === 1
        ? gl!.uniform1f(at[k]!, a[0]!)
        : a.length === 2
          ? gl!.uniform2f(at[k]!, a[0]!, a[1]!)
          : gl!.uniform3f(at[k]!, a[0]!, a[1]!, a[2]!);
    f('t', n.t);
    f('time', still ? 20 : time);
    // A tail shows where a light was a moment ago, also when it was the scrolling that moved it.
    f('was', still ? n.t : n.was);
    f('fly', n.fly);
    f('pull', pull);
    f('gate', gateAt);
    f('gateOn', n.gate);
    f('win', canvas.width, canvas.height);
    f('wide', v.w * 1.04);
    f('few', perCell.get() > 1 ? 1.5 : 1);
    f('lift', ...n.lift);
    f('eyeOn', eyeOn);
    f('open', n.open);
    f('scale', 10 / v.w, 10 / v.h);
    gl.uniform4f(at.moveA!, ...n.a.move);
    gl.uniform4f(at.moveB!, ...n.b.move);
    f('solid', n.a.ball ?? 0, n.b.ball ?? 0);
    f('spin', ...n.spin);
    f('middleA', ...(n.a.middle ?? [0, 0]));
    f('middleB', ...(n.b.middle ?? [0, 0]));
    f('mouse', mx, my);
    f('mouseOn', mouseOn);
    f('asp', v.w / v.h);
    f('eye', eye.yaw, eye.pitch, eye.far);
    f('aim', eye.x, eye.y, eye.z);
    f('solo', eye.r, eye.solo * eyeOn);
    f('flow', n.flow);
    f('front', ...n.front);
    f('drip', n.drip);
    f('pace', stage.pace);
    const w = words();
    if (n.flow && n.t < 1) bend(w.boxes, gapNow);
    gl.uniform4fv(at.calm!, w.calm);
    gl.uniform4fv(at.part!, w.apart);
    gl.uniform1fv(at.river!, river);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.ceil(N / perCell.get()));
  };
  const frame = (t: number) => {
    raf = 0;
    const gap = t - last;
    last = t;
    drift = gap < 40 ? clamp(scrollY - lastY, -90, 90) : 0;
    lastY = scrollY;
    const dt = Math.min(0.05, gap / 1000 || 0.016);
    time += dt;
    gapNow = dt;
    passed = Math.min(1, gap / 1000 || 0.016);
    const ease = 1 - Math.exp(-dt * 7);
    eyeOn = clamp(eyeOn + (stage.eye ? 1 : -1) * dt * 1.6);
    if (stage.eye)
      for (const k of ['yaw', 'pitch', 'far', 'x', 'y', 'z', 'r', 'solo'] as const)
        eye[k] += (stage.eye[k] - eye[k]) * ease;
    else if (!eyeOn) Object.assign(eye, { yaw: 0, pitch: 0, far: 10, x: 0, y: 0, z: 0, r: 1, solo: 0 });
    mouseOn += ((stage.eye ? 0 : stage.mouse.on) - mouseOn) * (1 - Math.exp(-dt * 5));
    mx += (stage.mouse.x - mx) * (1 - Math.exp(-dt * 14));
    my += (stage.mouse.y - my) * (1 - Math.exp(-dt * 14));
    const there = (stage.gate * 2 - 1) * v.w * 1.04,
      had = gateAt;
    gateAt = still ? there : had + (there - had) * (1 - Math.exp(-dt * 24));
    pull += (clamp((gateAt - had) / dt / 14, -1, 1) - pull) * (1 - Math.exp(-dt * 7));
    const next = read();
    now = next && { ...next, was: next.t };
    if (now) {
      if (behind.a !== now.a || behind.b !== now.b) behind = { a: now.a, b: now.b, t: now.t };
      behind.t += (now.t - behind.t) * (1 - Math.exp(-dt * 13));
      now.was = behind.t;
    }
    carry();
    if (now) {
      if (still) {
        // Only when there is something else to show. A new scene fades in.
        const k = `${turn} ${now.t} ${now.lift} ${stage.gate} ${stage.spin.toFixed(2)} ${stage.eye ? JSON.stringify(eye) : ''} ${canvas.width}`,
          other = now.b !== shown;
        if (k !== key) {
          if (other && key) {
            canvas.style.transition = 'none';
            canvas.style.opacity = '0';
          }
          key = k;
          shown = now.b;
          draw();
          requestAnimationFrame(() => {
            canvas.style.transition = 'opacity .5s';
            canvas.style.opacity = '1';
          });
        }
      } else draw();
    }
    // Forty slow pictures in a row, and this computer gets a lighter sky.
    if (!still && gap > 0 && gap < 400) {
      slow += gap > 24 ? 1 : -1.5;
      slow = Math.max(0, slow);
      if (++count > 60 && slow > 40 && perCell.get() === 1) {
        perCell.set(FEW);
        slow = 0;
        size();
      }
    }
    wake();
  };
  const wake = () => {
    if (!raf && seen && !document.hidden) raf = requestAnimationFrame(frame);
  };
  stage.forget = (s) => {
    const old = shapes.get(s);
    if (old) stale.add(old);
    shapes.delete(s);
    key = '';
    wake();
  };
  stage.place = (x, y, z = 0) => project(x, y, z);
  stage.pick = (x, y, reach = 16) => {
    if (!now) return -1;
    const s = now.t < 0.5 ? now.a : now.b,
      n = Math.ceil(N / perCell.get());
    let best = -1,
      least = reach * reach;
    for (let i = 0; i < n; i++) {
      const j = i * 4;
      if (s.c[j + 1]! < 0.1) continue;
      const q = project(s.p[j]!, s.p[j + 1]!, s.p[j + 2]!);
      if (!q.near || q.near > 5) continue;
      const d = (q.x - x) ** 2 + (q.y - now.lift[now.t < 0.5 ? 0 : 1] * innerHeight * (1 - eyeOn) - y) ** 2;
      if (d < least) {
        least = d;
        best = i;
      }
    }
    return best;
  };
  if (innerWidth < 700 || matchMedia('(pointer: coarse)').matches) perCell.set(FEW);
  size();
  const lost = (e: Event) => {
      e.preventDefault();
      cancelAnimationFrame(raf);
      raf = 0;
    },
    back = () => {
      gl = canvas.getContext('webgl2');
      ready();
      wake();
    },
    hidden = () => {
      last = performance.now();
      wake();
    },
    // The canvas rests while no part of the page shows it.
    eyes = new IntersectionObserver((es) => {
      // A part of the page was swapped for another one, as the slides of the demo are.
      if (es.some((e) => !e.target.isConnected)) return look();
      for (const e of es) windows.set(e.target, e.isIntersecting);
      seen = !windows.size || [...windows.values()].some(Boolean);
      last = performance.now();
      wake();
    }),
    windows = new Map<Element, boolean>(),
    look = () => {
      eyes.disconnect();
      windows.clear();
      document.querySelectorAll('[data-lights]').forEach((e) => eyes.observe(e));
      seen = true;
      ahead();
      wake();
    };
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', back);
  document.addEventListener('visibilitychange', hidden);
  addEventListener('resize', size);
  look();
  ahead();
  drawnCell.set(still ? 'still' : 'live');
  return { look };
}
