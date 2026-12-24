/**
 * An electric meter with a glass front, like the one on the side of a house, but this one is plugged into the page.
 * The silver wheel, the four small hands and the counter all follow the same number: how much work this page has made your computer do.
 */
import {
  BoxGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  CylinderGeometry,
  FrontSide,
  Group,
  Mesh,
  MeshLambertMaterial,
  MeshStandardMaterial,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  type MeshStandardMaterialParameters,
  type Object3D,
  type Texture,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { glow } from './glow';
import { hands, LEVER_FLAT, METER as M } from './meter-shape';
import { C, lit, painted, printed } from './paper';
import { U } from './shape';

const WORD = '"Archivo Title","Arial Black",sans-serif',
  FONT = '"Atkinson Hyperlegible Next Variable",Arial,sans-serif';
const sheet = (w: number, h: number, k: number, draw: (q: CanvasRenderingContext2D) => void) => {
  const cv = document.createElement('canvas');
  cv.width = w * k;
  cv.height = h * k;
  const q = cv.getContext('2d')!;
  q.scale(k, k);
  draw(q);
  const t = new CanvasTexture(cv);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 12;
  return { t, q, cv };
};
/** The enamel plate behind the glass. */
const plate = () =>
  sheet(328, 328, 3, (q) => {
    q.fillStyle = '#F5FAFF';
    q.fillRect(0, 0, 328, 328);
    q.translate(164, 164);
    const Y = (v: number) => M.head.y - v;
    q.fillStyle = q.strokeStyle = C.ink;
    q.textAlign = 'center';
    q.lineWidth = 2;
    q.beginPath();
    q.arc(0, 0, 158, 0, 7);
    q.stroke();
    q.font = `21px ${WORD}`;
    q.fillText('CarbonSense', 0, -124);
    [-1.5, -0.5, 0.5, 1.5].forEach((k, i) => {
      const x = k * M.dials.gap,
        y = Y(M.dials.y);
      q.lineWidth = 2.2;
      q.beginPath();
      q.arc(x, y, M.dials.r, 0, 7);
      q.stroke();
      for (let n = 0; n < 10; n++) {
        const a = (n / 10) * Math.PI * 2 * (i % 2 ? 1 : -1);
        q.beginPath();
        q.moveTo(x + Math.sin(a) * M.dials.r, y - Math.cos(a) * M.dials.r);
        q.lineTo(x + Math.sin(a) * (M.dials.r - 5), y - Math.cos(a) * (M.dials.r - 5));
        q.stroke();
        q.font = `700 10px ${FONT}`;
        q.fillText(String(n), x + Math.sin(a) * (M.dials.r - 11), y - Math.cos(a) * (M.dials.r - 11) + 3.4);
      }
      q.font = `750 12.5px ${FONT}`;
      q.fillText(['1,000s', '100s', '10s', '1s'][i]!, x, y + M.dials.r + 15);
    });
    // The slot the silver wheel turns in.
    q.beginPath();
    q.roundRect(-134, Y(M.disc.y) - 20, 268, 40, 8);
    q.fill();
    q.font = `800 19px ${FONT}`;
    q.fillText('joules', 0, 8);
    q.font = `650 14.5px ${FONT}`;
    q.fillText('One turn of the wheel is 10', 0, 28);
  }).t;
/** The rim of the wheel has a scale and one dark mark, so you can see it turn. */
const rim = () =>
  sheet(900, 12, 2, (q) => {
    q.fillStyle = '#E0EDFF';
    q.fillRect(0, 0, 900, 12);
    q.fillStyle = '#1751FF';
    for (let i = 0; i < 100; i++) q.fillRect(i * 9, 0, 2, i % 5 ? 6 : 12);
    q.fillStyle = '#2D68FF';
    q.fillRect(0, 0, 54, 12);
  }).t;
const top = () =>
  sheet(256, 256, 2, (q) => {
    const g = q.createConicGradient(0, 128, 128);
    for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, i % 2 ? '#F8FAFD' : '#85BAFF');
    q.fillStyle = g;
    q.fillRect(0, 0, 256, 256);
    q.strokeStyle = 'rgba(70,86,100,.35)';
    for (let r = 14; r < 128; r += 9) {
      q.beginPath();
      q.arc(128, 128, r, 0, 7);
      q.stroke();
    }
    q.fillStyle = '#2D68FF';
    q.beginPath();
    q.moveTo(128, 128);
    q.arc(128, 128, 128, -0.2, 0.2);
    q.closePath();
    q.fill();
  }).t;

export type Meter3 = {
  group: Group;
  hit: Object3D[];
  /** `flat` is 1 when the page lies flat. Then the meter looks like the drawing in Gauge.tsx, which takes over. */
  set(j: number, lever: number, dt: number, flat: number): void;
};
export function buildMeter(shiny: Texture | null): Meter3 {
  const plain = { value: 0 },
    /** Shiny things lose their shine as the page lies down, until only their own color is left. */
    shine = (o: MeshStandardMaterialParameters) => {
      const m = new MeshStandardMaterial({ envMap: shiny, toneMapped: false, ...o });
      m.onBeforeCompile = (s) => {
        s.uniforms.uPlain = plain;
        s.fragmentShader = s.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform float uPlain;')
          .replace(
            '#include <opaque_fragment>',
            'outgoingLight=mix(outgoingLight,diffuseColor.rgb,uPlain);\n#include <opaque_fragment>',
          );
      };
      m.customProgramCacheKey = () => 'shine';
      return m;
    },
    group = new Group(),
    metal = (c: string, rough = 0.3) => shine({ color: c, metalness: 0.85, roughness: rough, envMapIntensity: 1 }),
    enamel = (c: string) =>
      shine({
        color: c,
        metalness: 0,
        roughness: 0.42,
        envMapIntensity: 0.4,
      }),
    brass = metal('#EFFF66', 0.26),
    red = enamel(C.cobalt),
    dark = lit('#0A1A86'),
    add = (
      g: ConstructorParameters<typeof Mesh>[0],
      m: ConstructorParameters<typeof Mesh>[1],
      p: Object3D = group,
      cast = true,
    ) => {
      const o = new Mesh(g, m);
      o.castShadow = cast;
      o.receiveShadow = true;
      p.add(o);
      return o;
    };
  const { body: B, foot: F, head: H, disc: D, count: N, lever: L } = M;
  add(new RoundedBoxGeometry(F.w, F.h, B.d + 70, 3, 9).translate(0, F.h / 2, 0), dark);
  add(new RoundedBoxGeometry(F.w - 26, 9, B.d + 48, 2, 4).translate(0, F.h + 2, 0), brass);
  add(new RoundedBoxGeometry(B.w, B.h, B.d, 4, 18).translate(0, B.y + B.h / 2, 0), red);
  add(
    new RoundedBoxGeometry(B.w - 44, B.h - 72, 8, 3, 4).translate(0, B.y + B.h / 2 - 28, B.d / 2 + 1),
    enamel('#F2F8FF'),
  );
  for (const x of [-1, 1])
    for (const y of [0, 1])
      add(
        new SphereGeometry(5, 10, 8).translate(x * (B.w / 2 - 36), B.y + 24 + y * 100, B.d / 2 + 6),
        brass,
        group,
        false,
      );
  // The can, the brass collar and the plate.
  const can = add(new CylinderGeometry(H.r - 8, H.r - 8, 86, 56).rotateX(Math.PI / 2).translate(0, H.y, -12), dark);
  add(new TorusGeometry(H.r - 4, 13, 14, 72).translate(0, H.y, 32), brass);
  add(new CircleGeometry(H.r - 14, 56).translate(0, H.y, 32), printed(plate(), 0.4), group, false);
  // Weather pipe at the top, where the wires come in.
  add(new CylinderGeometry(15, 15, 40, 18).translate(0, H.y + H.r + 14, -14), metal('#85BAFF', 0.4));
  // The silver wheel.
  const wheel = add(new CylinderGeometry(D.r, D.r, 7, 72), [
    shine({ map: rim(), metalness: 0.4, roughness: 0.4 }),
    shine({ map: top(), metalness: 0.5, roughness: 0.42, envMapIntensity: 0.5 }),
    shine({ map: top(), metalness: 0.5, roughness: 0.42, envMapIntensity: 0.5 }),
  ]);
  wheel.position.set(0, D.y, 46);
  add(new CylinderGeometry(4, 4, 58, 10).translate(0, D.y, 46), brass, group, false);
  for (const x of [-1, 1])
    add(new RoundedBoxGeometry(26, 34, 30, 2, 4).translate(x * 131, D.y, 48), dark, group, false);
  // The four small hands.
  const needles = [-1.5, -0.5, 0.5, 1.5].map((k) => {
    const g = new Group();
    g.position.set(k * M.dials.gap, M.dials.y, 37);
    add(new BoxGeometry(3.6, M.dials.r - 8, 2).translate(0, (M.dials.r - 14) / 2, 0), lit(C.cobalt), g, false);
    add(new CylinderGeometry(5, 5, 4, 14).rotateX(Math.PI / 2), brass, g, false);
    group.add(g);
    return g;
  });
  // The counter: six white numbers on black wheels.
  let shown = -1;
  const digits = sheet(N.w, N.h, 3, () => {}),
    write = (j: number) => {
      const q = digits.q,
        s = String(Math.min(999999, j)).padStart(6, '0'),
        w = N.w / 6;
      q.fillStyle = '#04061E';
      q.fillRect(0, 0, N.w, N.h);
      q.textAlign = 'center';
      q.font = `38px ${WORD}`;
      [...s].forEach((c, i) => {
        const g = q.createLinearGradient(0, 0, 0, N.h);
        g.addColorStop(0, i > 4 ? '#0B33E2' : '#03051A');
        g.addColorStop(0.5, i > 4 ? '#2D68FF' : '#0B2DD0');
        g.addColorStop(1, i > 4 ? '#0B33E2' : '#03051A');
        q.fillStyle = g;
        q.fillRect(i * w + 2, 3, w - 4, N.h - 6);
        q.fillStyle = '#F5FAFF';
        q.fillText(c, (i + 0.5) * w, N.h / 2 + 14);
      });
      digits.t.needsUpdate = true;
    };
  add(new RoundedBoxGeometry(N.w + 18, N.h + 18, 14, 3, 5).translate(0, N.y, B.d / 2 + 4), brass);
  const count = add(
    new BoxGeometry(N.w, N.h, 2).translate(0, N.y, B.d / 2 + 12),
    new MeshLambertMaterial({
      map: digits.t,
      emissive: '#FFFFFF',
      emissiveMap: digits.t,
      emissiveIntensity: 0.25,
      toneMapped: false,
    }),
    group,
    false,
  );
  void count;
  const label = sheet(236, 104, 3, (q) => {
    q.clearRect(0, 0, 236, 104);
    q.fillStyle = C.ink;
    q.textAlign = 'center';
    q.font = `800 19px ${FONT}`;
    q.fillText('Used by this page', 118, 26);
    q.font = `650 15px ${FONT}`;
    q.fillText('since you opened it', 118, 46);
    q.lineWidth = 2;
    q.strokeStyle = C.ink;
    q.strokeRect(76, 60, 84, 25);
    q.font = `700 15px ${FONT}`;
    q.fillText('Estimate', 118, 78);
  });
  add(
    new BoxGeometry(236, 104, 0.5).translate(0, 96, B.d / 2 + 6),
    [0, 1, 2, 3, 4, 5].map((i) => (i === 4 ? lit('#fff', { map: label.t, transparent: true }) : flatNone)),
    group,
    false,
  ).renderOrder = 2;
  // The lever: up runs a loop that never rests, down lets it wait.
  const side = new Group();
  side.position.set(L.x, L.y, 6);
  add(new RoundedBoxGeometry(18, 148, 74, 3, 7).translate(-4, 0, 0), dark, side);
  add(new CylinderGeometry(23, 23, 20, 24).rotateZ(Math.PI / 2).translate(8, 0, 0), brass, side);
  const arm = new Group(),
    ball = enamel('#EEFF00');
  add(new CylinderGeometry(6.5, 8.5, L.long, 14).translate(0, L.long / 2, 0), metal('#BADAFF', 0.25), arm);
  add(new SphereGeometry(L.ball, 22, 16).translate(0, L.long, 0), ball, arm);
  const grip = new Mesh(
    new BoxGeometry(70, L.long + 60, 90).translate(0, L.long / 2 + 10, 0),
    new MeshLambertMaterial({ visible: false }),
  );
  grip.userData.lever = true;
  arm.add(grip);
  arm.position.x = 18;
  side.add(arm);
  group.add(side);
  // Lamps round the collar.
  const N2 = 28,
    at = (i: number) => {
      const a = ((i + 0.5) / N2) * Math.PI * 2;
      return [Math.sin(a) * (H.r - 4), H.y + Math.cos(a) * (H.r - 4)] as const;
    },
    bulbs = new Mesh(
      painted(
        Array.from({ length: N2 }, (_, i) => {
          const [x, y] = at(i);
          return [new SphereGeometry(5.2, 10, 8).translate(x, y, 45), '#D4E7FF'];
        }),
        true,
      ),
      lit('#fff', { vertexColors: true, emissive: '#F1FF80', emissiveIntensity: 0.4 }),
    );
  group.add(
    bulbs,
    glow(Array.from({ length: N2 }, (_, i) => ({ x: at(i)[0], y: at(i)[1], z: 52, r: 30, p: i * 0.45 }))),
    glow([{ x: 0, y: H.y - 10, z: 30, r: 460, c: '#1F5AFF', p: 0 }]),
  );
  // The glass. It is clear in the middle and shines at the edge, with the reflection of a window in it.
  const glass = new Mesh(
    new SphereGeometry(H.r - 15, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.5),
    new ShaderMaterial({
      uniforms: { uGlow: U.uGlow, uShow: { value: 1 } },
      vertexShader:
        'varying vec3 n,e,o;void main(){vec4 m=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);e=normalize(-m.xyz);o=position/163.;gl_Position=projectionMatrix*m;}',
      fragmentShader: `uniform float uGlow,uShow;varying vec3 n,e,o;void main(){vec3 N=normalize(n);float f=pow(1.-abs(dot(N,normalize(e))),2.6);
vec2 r=o.xy;float rim=length(r-vec2(.07,-.07));
// Two soft streaks near the edge, the way a dome catches a window.
float turn=dot(normalize(r+1e-4),normalize(vec2(-.75,.66)));float pane=(1.-smoothstep(.0,.05,abs(rim-.95)))*smoothstep(.72,.97,turn);
float arc=(1.-smoothstep(.0,.04,abs(length(r+vec2(.05,-.05))-.86)))*smoothstep(.8,.99,-turn);
float a=f*.4+pane*.75+arc*.45;vec3 c=mix(vec3(.93,.98,1.),vec3(.95,1.,.62),uGlow*.6);gl_FragColor=vec4(c*a*uShow,a*.55*uShow);
#include <colorspace_fragment>
gl_FragColor.rgb*=1.;}`,
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
      side: FrontSide,
    }),
  );
  glass.position.set(0, H.y, 34);
  glass.renderOrder = 12;
  group.add(glass);
  const cool = new Color('#EEFF00'),
    hot = new Color('#EEFF00');
  let is = 0;
  return {
    group,
    hit: [grip],
    set(j, lever, dt, flat) {
      plain.value = flat;
      // Pressed flat, the can would shimmer through the white plate in front of it.
      can.visible = bulbs.visible = flat < 1;
      (glass.material as ShaderMaterial).uniforms.uShow!.value = 1 - flat;
      wheel.rotation.y = (j / 10) * Math.PI * 2;
      hands(j).forEach((h, i) => {
        needles[i]!.rotation.z = -h * Math.PI * 2;
      });
      is += (lever - is) * Math.min(1, dt * 13);
      // The arm swings toward you when it's down, and away when it's up.
      arm.rotation.x = (L.up * 0.1 + (1 - is) * 2.0 - 0.2) * (1 - flat);
      arm.rotation.z = (-LEVER_FLAT(is) * Math.PI * flat) / 180;
      ball.color.lerpColors(cool, hot, is);
      ball.emissive.copy(hot).multiplyScalar(is * 0.5);
      const n = Math.floor(j);
      if (n !== shown) {
        shown = n;
        write(n);
      }
    },
  };
}
const flatNone = new MeshLambertMaterial({ visible: false });
