/**
 * The first page is one long road that lies on the ground. You look down on it from straight above when the page opens, so nothing is slanted. With the
 * first bit of scrolling the camera leans back: the road runs away from you, and far away it bends up like a wall. The words, the lights and
 * the road itself all use these sums, so they always fit together.
 * `u` counts pixels along the road from the bottom of the window, up the page, and `x` from its middle. In the window, `y` counts from the bottom, too.
 */
export type Road = {
  /** The window. */ vw: number;
  vh: number;
  /** The part of it where a section lies. */ w: number;
  h: number;
  /** Half the width of the road. */ half: number;
  /** Nothing with words is seen from here on, in pixels over the bottom of the window. Above it is the dock. */ end: number;
  /** How far away the eye is. */ eye: number;
  /** Where the road begins to bend up, and how wide that bend is. */ far: number;
  bend: number;
  /** So far up the road things go behind the dock, once the camera has leaned back. */ out: number;
  /** The lowest the camera comes: the angle between the way it looks and the road. */ low: number;
  /** How far the camera has leaned back, from 0 to 1, and the sine and cosine of its angle. */ tilt: number;
  S: number;
  C: number;
};
const smooth = (x: number) => {
  const k = Math.min(1, Math.max(0, x));
  return k * k * (3 - 2 * k);
};
/** The road ends its bend almost upright. */
const UP = 1.536;
/** After so much of a window of scrolling the camera has leaned back all the way. */
const LEANS = 0.6;
export function pave(vw: number, vh: number, w: number, h: number, bar: number, flat = false): Road {
  // A narrow window needs its width for the words, so there the camera stays higher.
  const wide = Math.min(1, Math.max(0, (vw / vh - 0.5) / 0.7)),
    low = flat ? 90 : 52 - 13 * wide;
  const r: Road = {
    vw,
    vh,
    w,
    h,
    half: vw / 2,
    end: vh - bar - 6,
    eye: vh * 1.207,
    far: vh * (1.5 + 0.5 * wide),
    bend: vh * (0.5 + 0.1 * wide),
    out: 0,
    low: (low * Math.PI) / 180,
    tilt: 0,
    S: 1,
    C: 0,
  };
  lean(r, vh);
  for (let step = 2 * vh; step > 0.5; step /= 2) while (seen(r, r.out + step)[0] < r.end) r.out += step;
  lean(r, 0);
  return r;
}
/** The camera for a page that has scrolled so far. */
export function lean(r: Road, scroll: number) {
  r.tilt = r.low > 1.57 ? 0 : smooth(scroll / (r.vh * LEANS));
  const a = Math.PI / 2 - (Math.PI / 2 - r.low) * r.tilt;
  r.S = Math.sin(a);
  r.C = r.tilt ? Math.cos(a) : 0;
}
/** A place on the road in space: how far along the ground, how high, and which way the road goes there. */
const ground = (r: Road, u: number): [s: number, h: number, a: number] => {
  if (u <= r.far) return [u, 0, 0];
  const a = Math.min((u - r.far) / r.bend, UP),
    on = Math.max(0, u - r.far - r.bend * UP);
  return [r.far + r.bend * Math.sin(a) + on * Math.cos(a), r.bend * (1 - Math.cos(a)) + on * Math.sin(a), a];
};
/** Where a place in space is seen: how high in the window, and how large. */
const shown = (r: Road, s: number, h: number): [y: number, size: number] => {
  const size = r.eye / Math.max(r.eye * 0.2, r.eye + s * r.C - h * r.S);
  return [r.vh / 2 + size * (h * r.C + s * r.S - r.vh / 2), size];
};
/** Where a place on the road is seen. */
export const seen = (r: Road, u: number) => {
  const [s, h] = ground(r, u);
  return shown(r, s, h);
};
/** How clearly something at this place is seen. Just below the dock it goes away, so nothing is ever read behind it. */
export const clear = (r: Road, u: number) => 1 - smooth((u - r.out) / (r.bend * 0.4) + 1);
/** The place on the road under a place in the window. The other way round than `seen`. */
export function under(r: Road, x: number, y: number): [x: number, u: number] {
  const dy = y - r.vh / 2,
    s = -r.eye * r.C + (r.vh / 2) * r.S,
    h = r.eye * r.S + (r.vh / 2) * r.C,
    down = r.eye * r.S - dy * r.C,
    t = down > 1 ? h / down : 1e4;
  return [x * t, Math.min(r.far, s + t * (r.eye * r.C + dy * r.S))];
}
const n = (x: number) => +x.toFixed(9);
/**
 * A box that lies on the road, as a transform around its own middle. `x`, `u`: its middle. `zoom`: how much CSS already enlarges it.
 * `deep`: the same for the depth, which Firefox doesn't enlarge.
 * `up`: a title doesn't lie: its lower edge touches the road, and it leans back from there by this angle.
 */
export function laid(r: Road, x: number, u: number, high: number, zoom = 1, up = 0, deep = zoom): string {
  if (!r.C) return '';
  const lift = up * r.tilt,
    [s0, h0, a0] = ground(r, lift ? u - high / 2 : u),
    a = a0 + lift,
    c = Math.cos(a),
    d = Math.sin(a),
    s = s0 + (lift ? (high / 2) * c : 0),
    h = h0 + (lift ? (high / 2) * d : 0),
    // What everything is divided by at its middle, and how much more that is a pixel further down.
    w = (r.eye + s * r.C - h * r.S) / r.eye,
    k = -(c * r.C - d * r.S) / r.eye,
    mid = u - r.vh / 2;
  // Behind the eye there is nothing to see.
  if (w + (k * high) / 2 < 0.12) return '';
  // All of it divided by `w`, which changes nothing in the picture. But some ways of drawing leave the depth out, and then a piece still has the right size and place.
  const m = [
    ...[1, 0, 0, 0],
    ...[-x * k, d * r.C + c * r.S + mid * k, 0, k * deep],
    ...[0, 0, 1, 0],
    ...[(x * (1 - w)) / zoom, (mid * w - (h * r.C + s * r.S - r.vh / 2)) / zoom, 0, w],
  ];
  return `matrix3d(${m.map((v) => n(v / w)).join()})`;
}
/** A picture lies on the road, or it has left it. */
export type Way = null | 'lies';
/**
 * Where a place of a picture is seen: `x` from the middle of the window and `u` along the road, how large, and how clear. The graphics chip does the same sums.
 * `mid`: where the middle of its ball is. A ball stays round.
 */
export function onRoad(
  r: Road,
  way: Way,
  x: number,
  u: number,
  mid: number | null = null,
): [x: number, u: number, size: number, clear: number] {
  if (!way) return [x, u, 1, 1];
  const [y, size] = seen(r, mid ?? u);
  return [x * size, y + (mid === null ? 0 : (u - mid) * size), size, clear(r, mid ?? u)];
}
/** A dark board on the road, for a picture made of lights: left, top, width and height in pixels on the page, and how round its corners are. */
export type Board = [x: number, y: number, w: number, h: number, round: number];
/** The first page tells the engine where its parts begin and where the last one ends, in pixels from the top of the page, and the color of each. */
export type Paved = {
  road: Road;
  tops: number[];
  paint: [number, number, number][];
  boards: Board[];
};
/** The edge of a wipe: how far right of the middle of the window it is, and how far along the road the place is that it slants around. */
export type Wipe = [x: number, u: number];
/** How much further right the edge is for each pixel up the road. */
export const SLANT = 0.22;
/** `cam`: sine, cosine, eye, height of the window. `bend`: where it bends, how wide the bend is, the dock, and where things have gone. `lies`: is this picture on the road? `mid`: the middle of its ball, and 1 if it has one. */
export const PATH = `
uniform vec4 cam, bend;
vec2 knot(float u){
  float s=u, h=0.;
  if(u>bend.x){ float a=min((u-bend.x)/bend.y,${UP}), e=max(0.,u-bend.x-bend.y*${UP}); s=bend.x+bend.y*sin(a)+e*cos(a); h=bend.y*(1.-cos(a))+e*sin(a); }
  float z=cam.z/max(cam.z*.2,cam.z+s*cam.y-h*cam.x);
  return vec2(cam.w*.5+z*(h*cam.y+s*cam.x-cam.w*.5),z);
}
vec2 path(vec2 q, float lies, vec2 mid, out float z, out float c){
  z=1.; c=1.; if(lies<.5) return q;
  float H=cam.w*.5, u=q.y+H, m=mid.y>0.?mid.x+H:u; vec2 k=knot(m); z=k.y;
  c=1.-smoothstep(bend.w-bend.y*.4,bend.w,m);
  return vec2(q.x*z,k.x+(u-m)*z-H);
}`;
/** What draws the road itself, under the lights: a band of color for each part of the page, its dashed edges, the boards, the torn end, and the land around it. */
const SEAMS = 12,
  BOARDS = 5,
  V = `#version 300 es
void main(){ gl_Position=vec4(vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.,0.,1.); }`,
  F = `#version 300 es
precision highp float;
uniform vec4 cam, bend; uniform vec2 win, pane; uniform float half_, on, scroll, tilt, close, time; uniform float seams[${SEAMS}]; uniform vec3 paint[${SEAMS}]; uniform int n;
uniform vec4 board[${BOARDS}]; uniform float round_[${BOARDS}]; uniform vec2 edge[${BOARDS}];
out vec4 o;
float box(vec2 p, vec2 b, float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
float hash(float i){ return fract(sin(i*127.1)*43758.5453); }
float rough(float x){ float i=floor(x), f=x-i; return mix(hash(i),hash(i+1.),f); }
void main(){
  vec2 p=vec2((gl_FragCoord.x/win.x*2.-1.)*pane.x,(gl_FragCoord.y/win.y*2.-1.)*pane.y);
  /* From the eye through this pixel, until it hits the ground, the bend or the wall. */
  float s0=-cam.z*cam.y+pane.y*cam.x, h0=cam.z*cam.x+pane.y*cam.y, ds=cam.z*cam.y+p.y*cam.x, dh=-cam.z*cam.x+p.y*cam.y;
  float t=dh<0.?-h0/dh:1e6, u=s0+t*ds;
  if(t>1e5||u>bend.x){
    vec2 q=vec2(s0-bend.x,h0-bend.y), d=vec2(ds,dh); float a=dot(d,d), b=dot(q,d), k=max(0.,b*b-a*(dot(q,q)-bend.y*bend.y));
    t=(-b+sqrt(k))/a; vec2 e=q+d*t; float turn=atan(e.x,-e.y);
    if(turn>${UP}||turn<0.){
      vec2 w=vec2(cos(${UP}),sin(${UP})), E=vec2(sin(${UP}),-cos(${UP}))*bend.y, g=E-q;
      float det=d.x*w.y-d.y*w.x; t=(g.x*w.y-g.y*w.x)/det; u=bend.x+bend.y*${UP}+(g.x*d.y-g.y*d.x)/det;
    } else u=bend.x+bend.y*turn;
  }
  float x=p.x*t, dx=2.*pane.y/win.y*t, U=u-scroll, du=max(fwidth(u),1e-3), out_=abs(x)-half_, tear=0.;
  /* The band of this part of the page. */
  vec3 c=paint[0];
  for(int i=1;i<n-1;i++) c=mix(c,paint[i],clamp((seams[i]-u)/du+.5,0.,1.));
  /* Dashed edges. */
  float dash=smoothstep(-du*.7,du*.7,24.-abs(fract(U/92.)-.5)*92.)*(1.-smoothstep(-dx*.5,dx*.5,abs(out_+13.)-6.5));
  /* A light runs along both edges, away from you, one dash after another. */
  float beat=fract(U/1500.-time*.3), run=time<0.?0.:smoothstep(.0,.30,beat)*(1.-smoothstep(.30,.40,beat)); run*=run;
  c=mix(c,mix(vec3(1.,.42,.17)*(time<0.?1.:.86),vec3(1.,.83,.66),run),dash);
  c+=vec3(1.,.42,.17)*run*.16*pow(1.-min(1.,abs(out_+13.)/70.),2.)*step(out_,0.)*tilt;
  /* The boards: a soft shadow, the front side, and the face. */
  for(int i=0;i<${BOARDS};i++) if(board[i].z>0.){
    vec2 q=vec2(x,u)-board[i].xy; float R=round_[i], T=18.*tilt;
    if(abs(q.x)<board[i].z+90.&&abs(q.y)<board[i].w+110.){
      c*=1.-.36*(1.-smoothstep(-26.,34.,box(q-vec2(8.,-T-10.*tilt),board[i].zw,R)));
      float side=box(q+vec2(0.,T*.5),board[i].zw+vec2(0.,T*.5),R), face=box(q,board[i].zw,R);
      c=mix(c,vec3(.205,.250,.272),1.-smoothstep(-du*.5,du*.5,side));
      /* Small holes all over it, where the lights sit. */
      vec2 g=(fract(q/26.)-.5)*26.; float hole=(1.-smoothstep(1.6-du*.5,1.6+du,length(g)))*smoothstep(26.,9.,du)*smoothstep(-8.,-16.,face);
      vec3 dark=mix(vec3(.047,.066,.075),vec3(.062,.086,.098),clamp(q.y/board[i].w*.5+.5,0.,1.))+hole*vec3(.075,.095,.105);
      /* Before its wipe a board is plain. The edge of the wipe is one orange line. */
      float past=x-${SLANT}*(u-edge[i].y)-edge[i].x;
      dark=mix(dark,vec3(.247,.302,.329),smoothstep(-dx*.5,dx*.5,past));
      dark=mix(dark,vec3(1.,.42,.17),1.-smoothstep(-dx*.5,dx*.5,abs(past)-4.));
      c=mix(c,dark,1.-smoothstep(-du*.5,du*.5,face));
    }
  }
  /* The land beside it: the thin lines of a map. None of them runs through the words below the end of the road. */
  float X=max(out_,0.), m=max(time,0.), v=(X+42.*sin(U*.0031+sign(x)*1.3+m*.21)+24.*sin(U*.0082+X*.004+sign(x)-m*.16)+14.*sin(X*.013-U*.0021+m*.27))/120.-.2, fw=fwidth(v), l=1.-smoothstep(.5,1.4,abs(fract(v)-.5)/fw);
  vec3 land=mix(vec3(.036,.047,.050),vec3(.135,.160,.165),l*smoothstep(.4,.1,fw)*smoothstep(-90.,0.,out_)*.75);
  /* The end of the road is torn off. */
  float end=seams[n-1]+close, rag=(rough(x*.021)-.5)*34.+(rough(x*.083+9.)-.5)*13.+(rough(x*.31+4.)-.5)*5., off=u-end-rag, paper=off-9.-6.*rough(x*.05+31.);
  c=mix(vec3(.93,.94,.92),c,smoothstep(-du*.6,du*.6,paper));
  land*=1.-.55*(1.-smoothstep(0.,46.,-off))*step(out_,0.)*step(off,0.);
  c=mix(land,c,smoothstep(-du*.6,du*.6,off)*(1.-smoothstep(-dx*.5,dx*.5,out_)));
  o=vec4(c,1.)*on;
}`;
export function paver(gl: WebGL2RenderingContext) {
  const p = gl.createProgram()!;
  for (const [type, text] of [
    [gl.VERTEX_SHADER, V],
    [gl.FRAGMENT_SHADER, F],
  ] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, text);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost())
      throw new Error(gl.getShaderInfoLog(s) ?? 'road');
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  const at = Object.fromEntries(
      'cam bend win pane half_ on scroll tilt close time seams paint n board round_ edge'
        .split(' ')
        .map((k) => [k, gl.getUniformLocation(p, k)]),
    ),
    empty = gl.createVertexArray();
  return ({ road: r, tops, paint, boards }: Paved, scroll: number, on: number, edges: Wipe[] = [], time = -1) => {
    gl.useProgram(p);
    gl.bindVertexArray(empty);
    gl.uniform2f(at.win!, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.uniform2f(at.pane!, r.vw / 2, r.vh / 2);
    gl.uniform4f(at.cam!, r.S, r.C, r.eye, r.vh);
    gl.uniform4f(at.bend!, r.far, r.bend, r.end, r.out);
    // The tear reaches a bit below the last part.
    for (const [k, x] of Object.entries({ half_: r.half, on, scroll, tilt: r.tilt, close: 0, time }))
      gl.uniform1f(at[k]!, x);
    // A page can have more parts than the chip has room for, but never as many in one window.
    const up = (y: number) => r.vh - y + scroll,
      from = Math.max(
        0,
        Math.min(
          tops.length - SEAMS,
          tops.findLastIndex((y) => up(y) > r.far + r.bend * 4),
        ),
      ),
      mine = tops.slice(from, from + SEAMS);
    gl.uniform1fv(
      at.seams!,
      new Float32Array(SEAMS).map((_, i) => up(mine[i] ?? 1e7)),
    );
    gl.uniform3fv(at.paint!, Array.from({ length: SEAMS }, (_, i) => paint[from + i] ?? paint.at(-1)!).flat());
    gl.uniform1i(at.n!, mine.length);
    const near = boards.filter((b) => up(b[1]) > -40 && up(b[1] + b[3]) < r.far + r.bend * 2.5).slice(-BOARDS);
    gl.uniform4fv(
      at.board!,
      Array.from({ length: BOARDS }, (_, i) => {
        const b = near[i];
        return b ? [b[0] + b[2] / 2 - r.vw / 2, up(b[1] + b[3] / 2), b[2] / 2, b[3] / 2] : [0, 0, 0, 0];
      }).flat(),
    );
    gl.uniform1fv(
      at.round_!,
      new Float32Array(BOARDS).map((_, i) => near[i]?.[4] ?? 0),
    );
    gl.uniform2fv(
      at.edge!,
      Array.from({ length: BOARDS }, (_, i) => edges[boards.indexOf(near[i]!)] ?? [1e6, 0]).flat(),
    );
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  };
}
