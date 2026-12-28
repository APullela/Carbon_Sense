/** The floor and the low tiles the pictures lie on. Drawn before the lights, by the same graphics chip. */
import { eyeAt, LOOK, type Pose } from './floor';
/** A tile, in the units of its picture: middle, half its width and height, how round its corners are, the hole in it, and its color: 0 grey, 1 orange, 2 green. */
export type Tile = [x: number, y: number, w: number, h: number, round: number, hole: number, tint: number];
const HEAD = `#version 300 es
precision highp float;
uniform vec4 tilt; uniform vec2 pane; `,
  FLOOR = `${HEAD}
uniform vec2 at, grid; uniform float base, dim; in vec2 s; out vec4 o;
void main(){
  /* From the window back to the floor. */
  float y=(s.y*tilt.z+base*(tilt.y+s.y*tilt.x/tilt.w))/max(.02,tilt.x-s.y*tilt.y/tilt.w), far=tilt.z+(y*tilt.y+base*tilt.x)/tilt.w;
  vec2 q=(vec2(s.x*far,y)+at)/grid, d=abs(fract(q+vec2(0.,.5)-.5)-.5), w=fwidth(q);
  d=min(abs(fract(q)),1.-abs(fract(q)));
  vec2 l=(1.-smoothstep(w*.4,w*1.4,d))*min(vec2(1.),.045/w);
  float line=max(l.x,l.y), fade=smoothstep(${LOOK.fog.toFixed(2)}+.6,1.4,far), on=dim*smoothstep(0.,.22,tilt.y);
  vec3 c=mix(vec3(.075,.112,.130),vec3(.150,.208,.236),line*.8);
  o=vec4(c,1.)*on*fade;
}`,
  FULL = `${HEAD} out vec2 s; void main(){ vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.; s=p*pane; gl_Position=vec4(p,0.,1.); }`,
  TILE_V = `${HEAD}
in vec4 box; in vec3 more;
uniform vec4 upBox[2]; uniform vec2 upZ; uniform float off, side, layer, low; uniform vec2 unit, bow;
out vec2 at; out vec2 half_; out float corner, hole, tint, far, deep;
void main(){
  vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; float up=0.;
  for(int j=0;j<2;j++) if(upZ[j]>0.&&distance(box.xy,upBox[j].xy)<1e-3) up=upZ[j];
  float grow=layer<0.?(low+up)*1.7:2.; half_=box.zw*unit; corner=more.x*unit.x; hole=more.y*unit.x; tint=more.z; at=c*(half_+grow); deep=low+up;
  float z=layer<0.?-low:-low+(low+up)*layer;
  vec2 mid=box.xy*unit, p=mid*(1.-up*tilt.x*tilt.x*tilt.x/tilt.w*max(layer,0.))+at;
  if(layer<0.) p.y-=(low+up)*.5;
  p-=vec2(side,off); far=tilt.z+(p.y*tilt.y-z*tilt.x)/tilt.w;
  gl_Position=vec4(p.x/pane.x,(p.y*tilt.x+z*tilt.y)/pane.y,0.,far);
  /* What has been scrolled past tilts back a little. */
  float rise=p.y-bow.y;
  if(bow.x>0.&&rise>0.){ far=1.+rise*sin(bow.x)/tilt.w; gl_Position=vec4(p.x/pane.x,(bow.y*far+rise*cos(bow.x))/pane.y,0.,far); }
  if(far<.12) gl_Position=vec4(2.,2.,2.,1.);
}`,
  TILE_F = `${HEAD}
uniform float layer, dim, rest; in vec2 at, half_; in float corner, hole, tint, far, deep; out vec4 o;
void main(){
  float r=min(corner,min(half_.x,half_.y)); vec2 q=abs(at)-half_+r; float d=length(max(q,0.))+min(max(q.x,q.y),0.)-r;
  if(hole>0.) d=max(d,hole-length(at));
  float w=max(fwidth(d),1e-3), fade=smoothstep(${LOOK.fog.toFixed(2)},${(LOOK.fog - 0.65).toFixed(2)},far);
  if(layer<0.){ float a=smoothstep(deep*1.5,-deep*.6,d)*.62*fade*dim*mix(.5,1.,rest); o=vec4(0.,0.,0.,a); return; }
  /* Its layers lie on top of each other, so it goes out by its color and not by being see-through. */
  float a=(1.-smoothstep(-w*.5,w*.5,d))*smoothstep(0.,.25,fade)*smoothstep(0.,.1,dim); if(a<.004) discard;
  vec3 body=tint>1.5?vec3(.075,.170,.150):tint>.5?vec3(.200,.105,.070):vec3(.102,.148,.170),
       side=tint>1.5?vec3(.115,.340,.280):tint>.5?vec3(.560,.235,.110):vec3(.215,.290,.325);
  vec3 c=mix(side*.5,side,layer);
  /* The top: calm and dark, with one thin light line along its edge. */
  if(layer>=1.){ float rim=smoothstep(-w*1.2-1.2,-w*.4,d); c=mix(body,side*1.35,rim*mix(.55,1.,rest)); a*=mix(.62,1.,rest); }
  c=mix(vec3(.051,.078,.094),mix(vec3(.075,.112,.130),c,fade),dim);
  o=vec4(c,1.)*a;
}`;
export type Lifted = { box: Tile; up: number };
export function tiler(gl: WebGL2RenderingContext) {
  const make = (v: string, f: string) => {
      const p = gl.createProgram()!;
      for (const [type, text] of [
        [gl.VERTEX_SHADER, v],
        [gl.FRAGMENT_SHADER, f],
      ] as const) {
        const s = gl.createShader(type)!;
        gl.shaderSource(s, text);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost())
          throw new Error(gl.getShaderInfoLog(s) ?? 'tiles');
        gl.attachShader(p, s);
      }
      gl.linkProgram(p);
      const at = new Map<string, WebGLUniformLocation | null>();
      return { p, at: (n: string) => (at.has(n) ? at.get(n)! : (at.set(n, gl.getUniformLocation(p, n)), at.get(n)!)) };
    },
    floor = make(FULL, FLOOR),
    tile = make(TILE_V, TILE_F),
    empty = gl.createVertexArray(),
    held = new WeakMap<Tile[], WebGLVertexArrayObject>(),
    /** For tiles on their way to another place and size, which are new with every picture. */
    loose = gl.createBuffer(),
    way = gl.createVertexArray(),
    hold = (tiles: Tile[], moves: boolean) => {
      let v = moves ? undefined : held.get(tiles);
      if (v) return v;
      v = moves ? way! : gl.createVertexArray()!;
      gl.bindVertexArray(v);
      gl.bindBuffer(gl.ARRAY_BUFFER, moves ? loose : gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(tiles.flat()), moves ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
      for (const [name, n, from] of [
        ['box', 4, 0],
        ['more', 3, 16],
      ] as const) {
        const a = gl.getAttribLocation(tile.p, name);
        gl.enableVertexAttribArray(a);
        gl.vertexAttribPointer(a, n, gl.FLOAT, false, 28, from);
        gl.vertexAttribDivisor(a, 1);
      }
      if (!moves) held.set(tiles, v);
      return v;
    },
    common = (q: typeof floor, pose: Pose, dim: number) => {
      gl.useProgram(q.p);
      gl.uniform4f(q.at('tilt'), Math.cos(pose.tilt), Math.sin(pose.tilt), pose.high, eyeAt(innerHeight));
      gl.uniform2f(q.at('pane'), innerWidth / 2, innerHeight / 2);
      gl.uniform1f(q.at('dim'), dim);
    };
  return {
    /** The lines on the floor: where the middle of the window stands, counted from a crossing, and how large a square is. */
    floor(pose: Pose, at: [number, number], grid: [number, number], dim: number, thick: number) {
      common(floor, pose, dim);
      gl.bindVertexArray(empty);
      gl.uniform2f(floor.at('at'), ...at);
      gl.uniform2f(floor.at('grid'), ...grid);
      gl.uniform1f(floor.at('base'), LOOK.low * thick);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindVertexArray(null);
    },
    tiles(
      list: Tile[],
      pose: Pose,
      off: number,
      dim: number,
      unit: [number, number],
      up: Lifted[],
      thick: number,
      few: boolean,
      moves = false,
      side = 0,
      bow: [number, number] = [0, 0],
    ) {
      common(tile, pose, dim);
      gl.bindVertexArray(hold(list, moves));
      gl.uniform1f(tile.at('off'), off);
      gl.uniform1f(tile.at('side'), side);
      gl.uniform2f(tile.at('bow'), ...bow);
      gl.uniform1f(tile.at('low'), LOOK.low * thick);
      gl.uniform1f(tile.at('rest'), Math.min(1, pose.tilt * 4));
      gl.uniform2f(tile.at('unit'), ...unit);
      gl.uniform4fv(
        tile.at('upBox'),
        [0, 1].flatMap((k) => up[k]?.box.slice(0, 4) ?? [0, 0, 0, 0]),
      );
      gl.uniform2f(tile.at('upZ'), (up[0]?.up ?? 0) * thick, (up[1]?.up ?? 0) * thick);
      const high =
        pose.tilt > 0.02 ? Math.min(few ? 6 : 20, Math.ceil((LOOK.low + (up[0]?.up ?? 0)) * thick * 0.6)) : 1;
      for (let k = -1; k <= high; k++) {
        // Seen from straight above there is only the top.
        if (!k && high === 1) continue;
        gl.uniform1f(tile.at('layer'), k < 0 ? -1 : k / high);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, list.length);
      }
      gl.bindVertexArray(null);
    },
  };
}
