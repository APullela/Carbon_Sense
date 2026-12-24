/** Two striped arms at the Repeats stop, like at a railway crossing. The gate button lets them down. */
import { BoxGeometry, CylinderGeometry, Group, IcosahedronGeometry, Mesh } from 'three';
import { Spring, stillPlease } from '@/lib/env';
import { bend, tip, U } from './shape';
import { C, lit, painted, type Piece } from './paper';

export type Boom = { group: Group; step: (closed: boolean, dt: number, show: number) => boolean };
/** `x` is how far the posts stand from the middle of the road, `y` how far along it. */
export function buildBoom(x: number, y: number, G: number, closed: boolean): Boom {
  const u = G / 900,
    group = new Group(),
    long = x / u - 16,
    parts = 9,
    arms: Group[] = [],
    lamps = lit(C.paper, { emissive: C.sky, emissiveIntensity: 0.7 }),
    // It lands with a bounce, because it's a heavy thing.
    fall = new Spring(closed ? 1 : 0, closed ? 1 : 0, 46, 5.2);
  for (const side of [-1, 1]) {
    const half = new Group(),
      post: Piece[] = [
        [new BoxGeometry(74, 12, 74).translate(0, 6, 0), C.wood],
        [new CylinderGeometry(25, 29, 92, 6).translate(0, 54, 0), C.ink],
        [new CylinderGeometry(31, 31, 10, 6).translate(0, 104, 0), C.sun],
      ],
      body = new Mesh(painted(post, true), lit('#fff', { vertexColors: true })),
      arm = new Group(),
      stripes: Piece[] = [[new BoxGeometry(64, 44, 34).translate(-46, 0, 0), C.ink]];
    for (let i = 0; i < parts; i++)
      stripes.push([
        new CylinderGeometry(14, 14, long / parts, 6).rotateZ(Math.PI / 2).translate((long * (i + 0.5)) / parts, 0, 0),
        i % 2 ? C.paper : '#0A3CFF',
      ]);
    const bar = new Mesh(painted(stripes, true), lit('#fff', { vertexColors: true, roughness: 0.3 })),
      tipLamp = new Mesh(new IcosahedronGeometry(19, 2).translate(long, 0, 0), lamps);
    arm.add(bar, tipLamp);
    arm.position.set(0, 70, 34);
    body.castShadow = bar.castShadow = true;
    half.add(body, arm);
    half.position.x = side * x;
    // The right one is the left one, turned round.
    half.rotation.y = side < 0 ? 0 : Math.PI;
    if (side > 0) arm.position.z = -34;
    half.scale.setScalar(u);
    arms.push(arm);
    group.add(half);
  }
  return {
    group,
    step(on, dt, show) {
      const s = U.uNear.value - y;
      group.visible = show > 0.01 && s > -0.6 * G && s < 2.6 * G;
      fall.to = on ? 1 : 0;
      if (stillPlease()) {
        fall.x = fall.to;
        fall.v = 0;
      }
      const busy = fall.step(dt);
      // An arm can't go through its own rest.
      if (fall.x > 1) {
        fall.x = 2 - fall.x;
        fall.v *= -0.45;
      }
      if (!group.visible) return false;
      bend(0, 0, y, group.position);
      group.rotation.x = tip(y);
      group.scale.set(1, Math.max(0.01, show), 1);
      // Standing open an arm is slid in, so it doesn't tower over the cards. It slides out as it comes down.
      for (const a of arms) {
        a.rotation.z = (1 - fall.x) * 1.5;
        a.scale.x = 1 - 0.56 * (1 - fall.x);
      }
      return busy;
    },
  };
}
