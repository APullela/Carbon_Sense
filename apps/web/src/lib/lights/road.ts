/**
 * The first page is one long road. The part somebody reads faces them, at the bottom of the window. From the bend on, the road
 * goes away, and it gets narrower all the time. Far away it curves up like a ramp. Everything on it gets smaller with it, as much in height as in
 * width: words hover over it parallel to the page, so letters are never squashed. The words, the lights and the road itself all use these sums.
 * `u` counts pixels along the road from the bend, up the page; `y` is how many pixels over the bend that is seen.
 */
export type Road = {
  /** The window. */ vw: number;
  vh: number;
  /** The part of it where a section lies: its width and height, and how much of the window is over it. */ w: number;
  h: number;
  top: number;
  /** Half the width of the road at the bend, and how many pixels it grows with every pixel below. */ half: number;
  wider: number;
  /** Nothing with words is seen from here on, in pixels over the bend. Above it is the dock. */ end: number;
  /** For every `STEP` pixels along the road: how high it is seen, and how large. */ along: Float32Array;
  /** For every one of `ROWS` rows from the bend to the upper edge of the window: the place on the road, and half its width. */
  rows: Float32Array;
};
export const KNOTS = 40,
  ROWS = 40;
const smooth = (x: number) => {
  const k = Math.min(1, Math.max(0, x));
  return k * k * (3 - 2 * k);
};
/** How far apart the knots of `along` are, in pixels. */
export const stepOf = (r: Road) => (r.top * 3.2) / (KNOTS - 1);
export function pave(vw: number, vh: number, w: number, h: number, top: number, bar: number): Road {
  const wide = vw >= 940,
    // On a narrow window the road is as wide as the window where you read, so its edges only come in above.
    half = vw * (wide ? 0.398 : 0.515),
    // The edges run straight up from the bottom, as on any road.
    wider = wide ? 1.15 : 0.9,
    end = top - bar - 10,
    N = 4000,
    d = top / N,
    // Far away the road curves up, like a ramp: its edges stop coming closer.
    ramp = (y: number, from: number) => smooth((y / end - from) / (1.05 - from)),
    lean = (y: number) => wider * (1 - ramp(y, 0.4)),
    along = new Float32Array(KNOTS * 2),
    rows = new Float32Array(ROWS * 2),
    step = (top * 3.2) / (KNOTS - 1);
  let u = 0,
    q = half,
    knot = 0,
    row = 0;
  for (let i = 0; i <= N; i++) {
    const y = i * d,
      size = q / half;
    while (row < ROWS && (row / (ROWS - 1)) * N <= i + 1e-6) rows.set([u, q], row++ * 2);
    while (knot < KNOTS && knot * step <= u + 1e-6) along.set([y, size], knot++ * 2);
    // Everything keeps its shape: what is seen half as wide is half as high as well.
    u += d / size;
    q -= lean(y) * d;
  }
  // Past the upper edge of the window it just goes on.
  for (; knot < KNOTS; knot++) along.set([top + knot * step - u, q / half], knot * 2);
  return { vw, vh, w, h, top, half, wider, end, along, rows };
}
/** Where a place on the road is seen. */
export function seen(r: Road, u: number): [y: number, size: number] {
  if (u <= 0) return [u, 1];
  const k = Math.min(u / stepOf(r), KNOTS - 1.001),
    i = Math.floor(k),
    f = k - i,
    at = (j: number) => r.along[i * 2 + j]! * (1 - f) + r.along[i * 2 + 2 + j]! * f;
  return [at(0), at(1)];
}
/** How clearly something is seen whose upper edge is `y` over the bend. Before it comes to the dock it has gone. */
export const clear = (r: Road, y: number) => 1 - smooth((y - r.end * 0.35) / (r.end * 0.6));
/** Something that stands on the road: its foot, and how high it is. It never reaches the dock: it goes away instead. `room`: how much of the way up it may use, so a word stays below the place where lights fade. */
export function stood(r: Road, foot: number, high: number, room = 1): [y: number, size: number, clear: number] {
  const [y, size] = seen(r, foot),
    fits = Math.max(0, (r.end * room - y) / Math.max(1, high)),
    // Softly from the one into the other.
    k = 0.06,
    m = Math.max(0, k - Math.abs(size - fits)) / k,
    s = Math.max(0, Math.min(size, fits) - (m * m * k) / 4);
  return [y, s, smooth((s - 0.16) / 0.24)];
}
const n = (x: number) => +x.toFixed(7);
/** A board of this height around the place `u`: how high its middle is seen, and how large it is. Its upper and lower edge are where the road is. */
export function board(r: Road, u: number, high: number): [y: number, size: number] {
  const a = seen(r, u - high / 2)[0],
    b = seen(r, u + high / 2)[0];
  return [(a + b) / 2, (b - a) / high];
}
/** Every circle is a board of this height, with its name. */
export const DISC = 40;
/**
 * A box that hovers over the road, parallel to the page: only smaller, never squashed and never slanted. `x`, `u`: its middle, from the middle of
 * the window and over the bend. `zoom`: how much CSS already enlarges it, because then it enlarges these numbers too. `disc`: how far the middle
 * of its circle is over its own middle, if it is a circle with its name.
 */
export function laid(r: Road, x: number, u: number, high: number, zoom = 1, disc: number | null = null): string {
  const [y, size] = board(r, u + (disc ?? 0), disc === null ? high : DISC);
  return `translate(${n((x * size - x) / zoom)}px,${n((u - y + (disc ?? 0) * size) / zoom)}px) scale(${n(size)})`;
}
/** A large card goes away from its upper edge on, so the rest of it can still be read: where that begins and ends, in pixels from that edge. */
export function fades(r: Road, u: number, high: number, zoom = 1): [gone: number, clear: number] {
  const [y, size] = board(r, u, high),
    at = (to: number) => (high / 2 - (to - y) / size) / zoom;
  return [at(r.end * 0.86), at(r.end * 0.35)];
}
/** How a picture is on the road: nothing (it has left the road), lying on it, or standing on it with its foot at `foot`. */
export type Way = null | 'lies' | { foot: number; at: ReturnType<typeof stood> };
/**
 * Where a place of a picture is seen: `x` from the middle of the window and `u` over the bend, how large, and how clear. The graphics chip does the same sums.
 * `mid`: how far over the bend the middle of its circle is. A circle with its name is one board, so it stays a clean circle.
 */
export function onRoad(
  r: Road,
  way: Way,
  x: number,
  u: number,
  mid: number | null = null,
): [x: number, u: number, size: number, clear: number] {
  if (!way) return [x, u, 1, 1];
  if (way !== 'lies') {
    const [y, size, seenAt] = way.at;
    return [x * size, y + (u - way.foot) * size, size, seenAt];
  }
  if (mid !== null) {
    const [Y, size] = board(r, mid, DISC),
      y = Y + (u - mid) * size;
    return [x * size, y, size, clear(r, y)];
  }
  const [y, size] = seen(r, u);
  return [x * size, y, size, clear(r, y)];
}
/** The first page tells the engine where its parts begin, in pixels from the top of the page. */
export type Paved = { road: Road; tops: number[] };
/**
 * The first `KNOTS` steps along the road for the graphics chip, and the same sums as `onRoad`. `st`: foot, place, size (0: it lies, below 0: it has left the road).
 * `mid`: how high the middle of its circle is, and 1 if it has one.
 */
export const PATH = `
uniform vec2 along[${KNOTS}]; uniform vec3 hinge;
vec2 knot(float u){ if(u<=0.) return vec2(u,1.); float k=min(u/hinge.y,${KNOTS - 1}.-.001); int i=int(k); return mix(along[i],along[i+1],k-float(i)); }
vec2 path(vec2 q, vec3 st, float on, vec2 mid, out float z, out float c){
  z=1.; c=1.; if(st.z<0.) return q;
  if(st.z>0.){ z=st.z; c=on; return vec2(q.x*z,hinge.x+st.y+(q.y-hinge.x-st.x)*z); }
  float u=q.y-hinge.x, y; vec2 m=knot(u); y=m.x; z=m.y;
  if(mid.y>0.){ float d=mid.x-hinge.x, a=knot(d-${DISC / 2}.).x, b=knot(d+${DISC / 2}.).x; z=(b-a)/${DISC}.; y=(a+b)*.5+(u-d)*z; }
  c=1.-smoothstep(hinge.z*.35,hinge.z*.95,y);
  return vec2(q.x*z,hinge.x+y);
}`;
/** What draws the road itself, under the lights: its stretches, their front edges, the curbs, and the lines in the land beside it. */
const SEAMS = 16,
  V = `#version 300 es
void main(){ gl_Position=vec4(vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.,0.,1.); }`,
  F = `#version 300 es
precision highp float;
uniform vec2 win, pane; uniform float top, wide, wider, on, scroll; uniform vec2 rows[${ROWS}]; uniform float seams[${SEAMS}]; uniform int n; uniform vec4 stone[2]; uniform vec2 lit;
out vec4 o;
void main(){
  vec2 p=vec2((gl_FragCoord.x/win.x*2.-1.)*pane.x,(1.-gl_FragCoord.y/win.y)*2.*pane.y);
  float y=top-p.y, u=y, h=wide-wider*y, dot_=2.*pane.y/win.y;
  if(y>0.){ float k=min(y/top*${ROWS - 1}.,${ROWS - 1}.-.001); int i=int(k); vec2 r=mix(rows[i],rows[i+1],k-float(i)); u=r.x; h=r.y; }
  float size=h/wide, x=p.x, out_=(abs(x)-h)/size, U=u-scroll, du=max(fwidth(u),1e-3), dx=dot_/size, far=smoothstep(.05,1.,y/top);
  /* Which stretch this is, and how far its edges are. */
  float count=0., front=1e5, back=1e5;
  for(int i=0;i<n;i++){ float d=seams[i]-u; if(d>=0.){ count+=1.; back=min(back,d); } else front=min(front,-d); }
  float odd=mod(count,2.);
  vec3 c=mix(vec3(.066,.094,.110),vec3(.090,.126,.146),odd);
  /* A soft light down its middle, so it lies there and doesn't hang. */
  c*=1.+.16*(1.-smoothstep(0.,1.,abs(x)/h));
  /* The stretch before this one ends in a front edge: a light line, and below it its dark side. */
  float tall=20.;
  c=mix(c,vec3(.155,.200,.222)*(1.-.35*back/tall),1.-smoothstep(tall-du,tall,back));
  c=mix(c,vec3(.036,.052,.062),(1.-smoothstep(tall,tall+9.,back))*step(tall,back)*.8);
  c=mix(c,vec3(.40,.47,.50),(1.-smoothstep(2.,2.+du,front))*.9);
  /* The things that stand on it have a round stone under them. */
  for(int j=0;j<2;j++) if(stone[j].z>1.){ vec2 q=(p-stone[j].xy)/stone[j].zw; float d=length(q), e=fwidth(d), d2=length(q-vec2(0.,.5));
    vec3 s=mix(c,vec3(.155,.200,.222),1.-smoothstep(1.-e,1.,d2));
    s=mix(s,vec3(.215,.270,.295),1.-smoothstep(1.-e,1.,d));
    c=mix(c,s,lit[j]); }
  /* The curbs. */
  float curb=mix(15.,11.,step(pane.x,470.)), in_=1.-smoothstep(-dx,0.,abs(out_+curb*.5)-curb*.5);
  float t=abs(fract(U/92.)-.5)*92., stripe=smoothstep(-du,du,t-23.);
  c=mix(c,mix(vec3(.150,.195,.218),vec3(.46,.53,.56),stripe),in_);
  float rim=1.-smoothstep(1.,1.+dx,abs(out_-1.));
  /* The land: the lines of a map, some of them orange. */
  if(out_>0.){
    float X=out_, v=(X+34.*sin(U*.0046+sign(x)*1.3)+20.*sin(U*.0113+X*.006+sign(x))+12.*sin(X*.021-U*.0031))/46.-.55, w=fwidth(v), l=1.-smoothstep(.7,1.7,abs(fract(v)-.5)/w), k=floor(v);
    float hot=step(mod(k,3.),.5), dim=smoothstep(.55,.16,w)*smoothstep(-.4,.4,v);
    vec3 land=vec3(.040,.058,.068);
    c=mix(land,mix(vec3(.24,.30,.33),vec3(1.,.42,.17),hot),l*dim*mix(.42,.72,hot));
  }
  c=mix(c,vec3(1.,.42,.17),rim*.85);
  /* Far away it goes into the night. */
  c=mix(c,vec3(.051,.078,.094),.72*smoothstep(.45,1.,y/top));
  o=vec4(c,1.)*on;
}`;
/** Where something stands: the middle of its stone and half its size in the window, in pixels, and how clear it is. */
export type Stone = [x: number, y: number, w: number, h: number, on: number];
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
      'win pane top wide wider on scroll rows seams n stone lit'
        .split(' ')
        .map((k) => [k, gl.getUniformLocation(p, k)]),
    ),
    empty = gl.createVertexArray();
  return ({ road: r, tops }: Paved, scroll: number, on: number, stones: (Stone | null)[]) => {
    gl.useProgram(p);
    gl.bindVertexArray(empty);
    gl.uniform2f(at.win!, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.uniform2f(at.pane!, r.vw / 2, r.vh / 2);
    for (const [k, x] of Object.entries({ top: r.top, wide: r.half, wider: r.wider, on, scroll }))
      gl.uniform1f(at[k]!, x);
    gl.uniform2fv(at.rows!, r.rows);
    // Before the first part the road goes on, in stretches as long as the window.
    const all = [...[4, 3, 2, 1].map((k) => tops[0]! - k * r.h * 0.8), ...tops].slice(0, SEAMS);
    gl.uniform1fv(
      at.seams!,
      new Float32Array(SEAMS).map((_, i) => r.top - (all[i] ?? 0) + scroll),
    );
    gl.uniform1i(at.n!, all.length);
    gl.uniform4fv(
      at.stone!,
      [0, 1].flatMap((i) => stones[i]?.slice(0, 4) ?? [0, 0, 0, 0]),
    );
    gl.uniform2f(at.lit!, stones[0]?.[4] ?? 0, stones[1]?.[4] ?? 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  };
}
