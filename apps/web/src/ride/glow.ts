/** Soft light around lamps. Every lamp is one point, so hundreds of them cost almost nothing. */
import {
  AddEquation,
  Color,
  CustomBlending,
  Float32BufferAttribute,
  BufferGeometry,
  OneFactor,
  Points,
  ShaderMaterial,
} from 'three';
import { U } from './shape';
export type Lamp = { x: number; y: number; z: number; r: number; c?: string; p?: number };
const mat = (road: boolean, floor: number) =>
  new ShaderMaterial({
    uniforms: { ...U, uSize: { value: 900 }, uFloor: { value: floor }, uOn: { value: 1 } },
    vertexShader: `uniform float uBend,uNear,uFlat,uR,uArc,uTime,uGlow,uLoad,uSize,uFloor,uOn;attribute vec4 lamp;attribute vec3 tint;varying vec3 vC;
vec3 bendPos(vec3 p){float s=uNear-p.z;float R=mix(uR*40.,uR,uBend);float over=max(0.,s-uFlat);float a=min(over/R,uArc*uBend+1e-4);
float rest=max(0.,over-a*R);vec2 q=vec2(min(s,uFlat)+R*sin(a)+rest*cos(a),R*(1.-cos(a))+rest*sin(a));q+=vec2(-sin(a),cos(a))*p.y*(1.-.86*uBend*smoothstep(.06,.7,a));return vec3(p.x,q.y,-q.x);}
void main(){vec3 p=(modelMatrix*vec4(position,1.)).xyz;${road ? 'p=bendPos(p);' : ''}vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;
float r=lamp.x*length(modelMatrix[0].xyz);gl_PointSize=min(400.,r*uSize/max(1.,-m.z));
float f=1.-uLoad*.55*step(.5,fract(sin(floor(uTime*17.)+lamp.y*7.)*91.));
vC=tint*max(uGlow,uFloor)*uOn*f*(.86+.14*sin(uTime*2.2+lamp.y));}`,
    fragmentShader: `varying vec3 vC;void main(){float d=length(gl_PointCoord-.5)*2.;float g=max(0.,1.-d);gl_FragColor=vec4(vC*(g*g*.62+pow(g,7.)*.9),0.);}`,
    transparent: true,
    depthWrite: false,
    blending: CustomBlending,
    blendEquation: AddEquation,
    blendSrc: OneFactor,
    blendDst: OneFactor,
  });
export function glow(list: Lamp[], road = false, floor = 0) {
  const g = new BufferGeometry(),
    c = new Color();
  g.setAttribute(
    'position',
    new Float32BufferAttribute(
      list.flatMap((l) => [l.x, l.y, l.z]),
      3,
    ),
  );
  g.setAttribute(
    'lamp',
    new Float32BufferAttribute(
      list.flatMap((l) => [l.r, l.p ?? (l.x * 0.37 + l.y) % 6.28, 0, 0]),
      4,
    ),
  );
  g.setAttribute(
    'tint',
    new Float32BufferAttribute(
      list.flatMap((l) => c.set(l.c ?? '#F0FF78').toArray()),
      3,
    ),
  );
  const p = new Points(g, mat(road, floor));
  p.frustumCulled = false;
  p.renderOrder = 20;
  return p;
}
