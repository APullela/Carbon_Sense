/** Things that stand beside the road: houses, power plants, data centers, solar panels, trees. Made of simple shapes, no pictures. */
import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  PlaneGeometry,
  SphereGeometry,
  SRGBColorSpace,
  Vector2,
} from 'three';
import type { Fuel } from '@cs/grid';
import { glow } from './glow';
import { dice, lit, painted, printed } from './paper';
import { onRoad, U } from './shape';

export const LIT_WINDOWS =
  'float yel=smoothstep(.55,.8,vColor.r)*smoothstep(.45,.7,vColor.g)*(1.-smoothstep(.12,.3,vColor.b));outgoingLight=mix(outgoingLight,vec3(.79,1.,.02)*2.1,yel*uGlow*(1.-.5*uLoad*step(.5,fract(sin(floor(uTime*13.)+floor(vRoad.x*.02)*7.)*91.))));';
const WINDOW = '#E9FF3B';

function gable(w: number, h: number, d: number, up: number, out = 0.06) {
  // A roof: a triangle pushed along the house.
  const a = w / 2 + out,
    b = d / 2 + out,
    g = new BufferGeometry(),
    p = [
      [-a, 0, b, a, 0, b, 0, up, b],
      [a, 0, -b, -a, 0, -b, 0, up, -b],
      [-a, 0, b, 0, up, b, 0, up, -b],
      [-a, 0, b, 0, up, -b, -a, 0, -b],
      [a, 0, b, a, 0, -b, 0, up, -b],
      [a, 0, b, 0, up, -b, 0, up, b],
      [-a, 0, -b, a, 0, -b, a, 0, b],
      [-a, 0, -b, a, 0, b, -a, 0, b],
    ].flat();
  g.setAttribute('position', new Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new Float32BufferAttribute(new Float32Array((p.length / 3) * 2), 2));
  g.computeVertexNormals();
  return g.translate(0, h, 0);
}
const pane = (x: number, y: number, z: number, w = 0.16, h = 0.2, side = false) =>
  new BoxGeometry(side ? 0.03 : w, h, side ? w : 0.03).translate(x, y, z);
export const homeShape = () =>
  painted([
    [new BoxGeometry(1, 0.62, 0.8).translate(0, 0.31, 0), '#FFFFFF'],
    [gable(1, 0.62, 0.8, 0.42), '#3A78FF'],
    [new BoxGeometry(0.15, 0.42, 0.15).translate(0.26, 0.92, 0.1), '#407FFF'],
    [pane(-0.26, 0.36, 0.41), WINDOW],
    [pane(0.26, 0.36, 0.41), WINDOW],
    [new BoxGeometry(0.16, 0.36, 0.03).translate(0, 0.18, 0.41), '#0B3FFF'],
    [pane(-0.51, 0.36, 0.18, 0.18, 0.2, true), WINDOW],
    [pane(-0.51, 0.36, -0.18, 0.18, 0.2, true), WINDOW],
    [pane(0.51, 0.36, 0, 0.18, 0.2, true), WINDOW],
    [pane(-0.2, 0.36, -0.41), WINDOW],
    [pane(0.2, 0.36, -0.41), WINDOW],
  ]);
export const solid = (list: [BufferGeometry, string | Color][], smooth = false) => {
  const m = new Mesh(painted(list, smooth), lit('#fff', { vertexColors: true, flatShading: !smooth }));
  m.castShadow = m.receiveShadow = true;
  return m;
};
/** One power plant. About 200 dots wide and standing on its own ground. */
export function plant(f: Fuel) {
  const g = new Group(),
    add = (...o: Object3D[]) => g.add(...o),
    /** Where smoke or steam comes out. The plumes themselves are drawn all at once, in land.ts. */
    stacks: { x: number; h: number; z: number; r: number; dark: number }[] = [],
    puff = (x: number, h: number, z: number, r: number, dark: number) => stacks.push({ x, h, z, r, dark }),
    wheel: Object3D[] = [];
  const chimney = (x: number, z: number, h: number, w: number): [BufferGeometry, string][] => [
    [new CylinderGeometry(w * 0.72, w, h, 12).translate(x, h / 2, z), '#D8E9FF'],
    [new CylinderGeometry(w * 0.78, w * 0.82, h * 0.13, 12).translate(x, h * 0.9, z), '#2D68FF'],
    [new CylinderGeometry(w * 0.86, w * 0.89, h * 0.13, 12).translate(x, h * 0.62, z), '#2D68FF'],
  ];
  if (f === 'nuclear') {
    const tower = (x: number, z: number, k: number): [BufferGeometry, string] => [
      new LatheGeometry(
        Array.from({ length: 13 }, (_, i) => {
          const t = i / 12;
          return new Vector2((34 + 26 * (1 - t) ** 2.2 + 7 * Math.max(0, t - 0.75) * 4) * k, t * 128 * k);
        }),
        22,
      ).translate(x, 0, z),
      '#D9EAFF',
    ];
    add(
      solid([tower(-50, -14, 1), tower(56, 14, 0.94)], true),
      solid([
        [new CylinderGeometry(22, 22, 40, 14).translate(2, 20, 62), '#D0E5FF'],
        [new SphereGeometry(22, 14, 7, 0, 6.3, 0, 1.57).translate(2, 40, 62), '#A2CEFF'],
        [new BoxGeometry(70, 24, 34).translate(-46, 12, 74), '#7BB4FF'],
      ]),
    );
    puff(-50, 128, -14, 30, 0);
    puff(56, 120, 14, 28, 0);
  } else if (f === 'gas') {
    add(
      solid([
        [new BoxGeometry(128, 44, 62).translate(0, 22, 0), '#EEFF62'],
        [new BoxGeometry(134, 6, 68).translate(0, 46, 0), '#3370FF'],
        [new BoxGeometry(44, 66, 48).translate(38, 33, 36), '#C4DFFF'],
        ...chimney(-42, -8, 134, 11),
        ...chimney(-8, -8, 116, 11),
        [new CylinderGeometry(20, 20, 26, 14).translate(-70, 13, 58), '#E7F2FF'],
        [new CylinderGeometry(20, 20, 26, 14).translate(-22, 13, 62), '#E7F2FF'],
      ]),
    );
    puff(-42, 136, -8, 14, 0.35);
    puff(-8, 118, -8, 14, 0.35);
  } else if (f === 'coal' || f === 'oil') {
    add(
      solid([
        [new BoxGeometry(118, 60, 64).translate(-10, 30, 0), '#3876FF'],
        [gable(40, 60, 64, 20, 0).translate(-49, 0, 0), '#164FFF'],
        [gable(40, 60, 64, 20, 0).translate(-9, 0, 0), '#164FFF'],
        [gable(38, 60, 64, 20, 0).translate(30, 0, 0), '#164FFF'],
        ...chimney(66, -10, 168, 14),
        [new ConeGeometry(38, 30, 9).translate(48, 15, 62), '#0A1FA4'],
        [new ConeGeometry(28, 22, 9).translate(0, 11, 70), '#0A1879'],
      ]),
    );
    puff(66, 170, -10, 20, 1);
  } else if (f === 'solar') {
    const list: [BufferGeometry, string][] = [];
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 3; j++) {
        const x = -72 + i * 48,
          z = -40 + j * 46;
        list.push(
          [new BoxGeometry(40, 3, 30).rotateX(0.55).translate(x, 20, z), '#144DFF'],
          [new BoxGeometry(43, 2, 33).rotateX(0.55).translate(x, 18, z), '#D0E5FF'],
          [new BoxGeometry(1.5, 3.6, 30).rotateX(0.55).translate(x, 20.3, z), '#68A7FF'],
          [new BoxGeometry(40, 3.6, 1.5).rotateX(0.55).translate(x, 20.3, z), '#68A7FF'],
          [new CylinderGeometry(2, 2, 18, 5).translate(x, 8, z), '#7BB3FF'],
        );
      }
    add(solid(list));
  } else if (f === 'wind') {
    for (const [x, z, h] of [
      [-44, -20, 176],
      [46, 26, 148],
    ] as const) {
      add(
        solid([
          [new CylinderGeometry(3.4, 6.5, h, 10).translate(x, h / 2, z), '#EFF6FF'],
          [new BoxGeometry(11, 11, 24).translate(x, h, z + 3), '#D6E8FF'],
        ]),
      );
      const s = new Group(),
        blades: [BufferGeometry, string][] = [[new SphereGeometry(6.5, 10, 8), '#2D68FF']];
      for (let i = 0; i < 3; i++)
        blades.push([
          new ConeGeometry(6, 74, 4)
            .scale(1, 1, 0.3)
            .translate(0, 40, 0)
            .rotateZ((i * Math.PI * 2) / 3),
          '#FFFFFF',
        ]);
      s.add(solid(blades));
      s.position.set(x, h, z + 18);
      s.userData.rate = 1.1 + x / 300;
      add(s);
      wheel.push(s);
    }
  } else if (f === 'hydro') {
    add(
      solid([
        [new CylinderGeometry(120, 132, 70, 20, 1, false, -0.7, 1.4).translate(0, 35, -112), '#BADAFF'],
        [new BoxGeometry(150, 5, 14).translate(0, 72, -2), '#70ACFF'],
        [new BoxGeometry(170, 6, 60).translate(0, 3, 52), '#609FFF'],
        [new BoxGeometry(16, 56, 4).translate(-38, 28, 14), '#C8E1FF'],
        [new BoxGeometry(16, 56, 4).translate(0, 28, 20), '#C8E1FF'],
        [new BoxGeometry(16, 56, 4).translate(38, 28, 14), '#C8E1FF'],
      ]),
    );
  } else {
    add(
      solid([
        [new CylinderGeometry(30, 30, 64, 16).translate(-30, 32, 0), '#65A4FF'],
        [new SphereGeometry(30, 16, 7, 0, 6.3, 0, 1.57).translate(-30, 64, 0), '#86BBFF'],
        [new BoxGeometry(70, 38, 50).translate(38, 19, 6), '#CAE2FF'],
        ...chimney(52, -8, 92, 9),
      ]),
    );
    puff(52, 94, -8, 13, 0.3);
  }
  return {
    g,
    stacks,
    spin: (_: Group, now: number, dt: number) => {
      for (const w of wheel) w.rotation.z -= dt * (w.userData.rate as number);
    },
  };
}
/** A long hall full of computers. Wasting, every row is lit and the fans race. After the fix most of it is dark and the fans turn slowly. */
export function hall(hot: boolean, seed: number) {
  const g = new Group(),
    r = dice(40 + seed),
    body: [BufferGeometry, string][] = [
      [new BoxGeometry(214, 54, 88).translate(0, 27, 0), '#E7F1FF'],
      [new BoxGeometry(220, 7, 94).translate(0, 57, 0), '#3674FF'],
      [new BoxGeometry(220, 6, 94).translate(0, 3, 0), '#7BB3FF'],
    ],
    on: [BufferGeometry, string][] = [],
    fans: Object3D[] = [];
  for (let i = 0; i < 12; i++)
    for (let j = 0; j < 3; j++) {
      const lit_ = hot || r() < 0.14,
        x = -96 + i * 17.4,
        pane_ = (z: number): BufferGeometry => new BoxGeometry(11, 8.5, 2.4).translate(x, 15 + j * 14, z);
      (lit_ ? on : body).push([pane_(45), lit_ ? '#EEFF00' : '#2A65FF'], [pane_(-45), lit_ ? '#EEFF00' : '#2A65FF']);
    }
  for (let i = 0; i < 4; i++) {
    const x = -78 + i * 52;
    body.push(
      [new BoxGeometry(38, 14, 42).translate(x, 67, 0), '#FFFFFF'],
      [new CylinderGeometry(15, 15, 3, 16).translate(x, 75, 0), '#0B31DE'],
    );
    const f = solid([
      [new BoxGeometry(27, 1.6, 4), '#C9E2FF'],
      [new BoxGeometry(4, 1.6, 27), '#C9E2FF'],
    ]);
    f.position.set(x, 77.5, 0);
    fans.push(f);
  }
  g.add(solid(body), ...fans);
  if (on.length) {
    const m = new Mesh(painted(on), lit('#fff', { vertexColors: true, emissive: '#EEFF00', emissiveIntensity: 0.75 }));
    g.add(m);
  }
  return {
    g,
    spin: (_: Group, now: number, dt: number, load: number) => {
      for (const f of fans) f.rotation.y += dt * (hot ? 15 + load * 12 : 1.3);
    },
  };
}
/** A name on two posts, turned a little toward you. */
/** A name on two posts. `lift` makes the posts longer, where something tall stands in front. */
export function board(text: string, lift = 0) {
  const g = new Group(),
    cv = document.createElement('canvas'),
    q = cv.getContext('2d')!,
    font = '700 46px "Atkinson Hyperlegible Next Variable",Arial,sans-serif';
  q.font = font;
  const w = Math.ceil(q.measureText(text).width) + 56;
  cv.width = w;
  cv.height = 78;
  q.fillStyle = '#070B2B';
  q.fillRect(0, 0, w, 78);
  q.fillStyle = '#FFFFFF';
  q.fillRect(4, 4, w - 8, 70);
  q.fillStyle = '#070B2B';
  q.font = font;
  q.textAlign = 'center';
  q.textBaseline = 'middle';
  q.fillText(text, w / 2, 41);
  const t = new CanvasTexture(cv);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  const face = new Mesh(new PlaneGeometry(w * 0.62, 78 * 0.62).translate(0, 24, 0), printed(t, 0.3));
  face.position.set(0, 34 + lift, 0);
  face.rotation.x = -0.5;
  g.add(
    solid([
      [new CylinderGeometry(2.4, 2.4, 44 + lift, 6).translate(-w * 0.2, 20 + lift / 2, -4), '#3673FF'],
      [new CylinderGeometry(2.4, 2.4, 44 + lift, 6).translate(w * 0.2, 20 + lift / 2, -4), '#3673FF'],
    ]),
    face,
  );
  // Half as wide and half as high as it looks, so the ride can keep two signs from covering each other.
  g.userData.sign = [w * 0.31, 24];
  return { g, spin: () => {} };
}
