import { BEND } from './bend';
/**
 * What lies beside the page on both sides: dark land in layers, cut like the lines of a map. It bends away with the page and moves with the
 * scrolling. It is only there to look at, so it's black and gray, and a thin line of it is orange here and there. Close to the words it is dark.
 */
/** How many layers, on a quick computer and on a slow one. Each is a sheet of its own, so near and far shift against each other as on real land. */
export const LAYERS = [8, 4] as const;
/** The land is one small map that repeats: so many window heights wide and long, and so many dots for one window height. */
const WIDE = 3,
  LONG = 9,
  DOTS = 96;
/** Smooth hills that fit together again at the edges of the map. */
const hills = (seed: number, nx: number, ny: number) => {
  const at = new Float32Array(nx * ny);
  let s = seed;
  for (let i = 0; i < at.length; i++) {
    s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff;
    at[i] = (s >> 8) / 0x7fffff;
  }
  const soft = (f: number) => f * f * f * (f * (f * 6 - 15) + 10);
  return (u: number, v: number) => {
    const x = u * nx,
      y = v * ny,
      i = Math.floor(x),
      j = Math.floor(y),
      fx = soft(x - i),
      fy = soft(y - j),
      p = (a: number, b: number) => at[(b % ny) * nx + (a % nx)]!,
      top = p(i, j) + (p(i + 1, j) - p(i, j)) * fx,
      low = p(i, j + 1) + (p(i + 1, j + 1) - p(i, j + 1)) * fx;
    return top + (low - top) * fy;
  };
};
/** The map, in two moods: round hills, and long ridges. Worked out in small steps, so nobody waits for it. */
export function* map(): Generator<undefined, { w: number; h: number; data: Float32Array }> {
  const w = WIDE * DOTS,
    h = LONG * DOTS,
    data = new Float32Array(w * h * 2),
    [a, b, c, d, e] = [hills(7, 8, 24), hills(19, 15, 45), hills(31, 4, 7), hills(43, 13, 11), hills(57, 5, 19)];
  for (let y = 0; y < h; y++) {
    if (y % 48 === 47) yield;
    for (let x = 0; x < w; x++) {
      const u = x / w,
        v = y / h,
        wide = c(u, v) * 0.3;
      data[(y * w + x) * 2] = a(u, v) * 0.62 + b(u, v) * 0.22 + wide;
      data[(y * w + x) * 2 + 1] = d(u, v) * 0.6 + e(u, v) * 0.26 + wide;
    }
  }
  return { w, h, data };
}
export const SIDE_V = `#version 300 es
precision highp float;
uniform vec2 win; uniform float edges[12], many; out vec2 on; out float layer, away;
${BEND}
void main(){
  float side=float(gl_InstanceID&1)*2.-1.; layer=float(gl_InstanceID>>1)*8./many;
  int i=gl_VertexID>>1; float s=i==0?-.62:i==1?0.:i<20?FLAT+float(i-2)/17.*RAD*ARC:FLAT+RAD*ARC+.9;
  away=float(gl_VertexID&1)*2.4; float x=side*(win.x*.5+away);
  vec3 v=look(lie(x,s,-.12+layer*.05)); on=vec2(side*away+side*.7,edges[0]-s);
  gl_Position=vec4(v.x*DEEP*2./win.x,(v.y*DEEP-.5*v.z)*2./win.y+v.z,0.,v.z);
}`;
export const SIDE_F = `#version 300 es
precision highp float;
uniform vec2 win; uniform float dim, px, bar, many, edges[12]; uniform sampler2D land; in vec2 on; in float layer, away; out vec4 o;
void main(){
  float down=win.y-gl_FragCoord.y/px, across=abs(gl_FragCoord.x/px/win.x*2.-1.),
    fade=smoothstep(bar+.004,bar+.16,down)*smoothstep(0.,.12,away)*mix(.4,1.,smoothstep(.4,.95,across))*dim;
  /* Every section of the page has its own mood, and one turns slowly into the next. */
  float mood=0.; for(int i=1;i<12;i++) if(edges[i]>-90.) mood=mix(mood,float(i&1),smoothstep(-.7,.7,on.y-edges[0]+edges[i]));
  vec2 q=on/vec2(${WIDE.toFixed(1)},${LONG.toFixed(1)}), near=texture(land,q).xy, lit=texture(land,q+vec2(.028,-.036)/vec2(${WIDE.toFixed(1)},${LONG.toFixed(1)})).xy;
  float rise=smoothstep(0.,1.1,away)*.22, step_=.075*8./many, need=.30+layer*.075, f=mix(near.x,near.y,mood)+rise, w=max(fwidth(f)*1.1,1e-5), a=1.;
  if(layer>0.){ a=smoothstep(need-w,need,f); if(a<.01) discard; }
  /* The layer above throws its shadow on this one. The light comes from the left and the front, as everywhere on the page. */
  float next=mix(lit.x,lit.y,mood)+rise, shade=smoothstep(need+step_-.03,need+step_+.01,next)*(1.-step(need+step_,f));
  vec3 c=mix(vec3(.026,.037,.044),vec3(.135,.175,.195),min(1.,layer/6.))*(1.-.62*shade);
  /* A thin line of light on the edge, and far away it goes out before it could flicker. */
  /* On ground that is almost level a line would be a ragged blot. */
  float calm=smoothstep(.03,.11,w/max(length(fwidth(on)),1e-5));
  float line=layer>0.?1.-smoothstep(w*.6,w*2.2,abs(f-need-w)):0., hot=layer>2.5&&layer<4.5?smoothstep(.66,.72,texture(land,q.yx*vec2(1.7,.23)+.3).x*.9):0.;
  c=mix(c,mix(mix(vec3(.22,.28,.31),vec3(.46,.55,.59),min(1.,layer/6.)),vec3(.95,.40,.16),hot),line*calm*(.62+.2*hot)*min(1.,.012/w));
  /* Less than one step of color of noise, so the dark shows no bands. */
  c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;
  /* Where it ends, it goes over into the dark of the page behind it, so no sheet shows through another one. */
  o=vec4(mix(vec3(.047,.078,.090),max(c,0.),fade),1.)*a;
}`;
