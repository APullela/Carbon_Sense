/**
 * The sky follows the hour you are riding through: day or night by the real sun over Richmond, Virginia, and browner in dirty hours.
 * The sun, the moon and the stars are paper, and they always stay behind everything else.
 */
import {
  CircleGeometry,
  Color,
  Group,
  InstancedMesh,
  Mesh,
  Object3D,
  Path,
  PerspectiveCamera,
  Shape,
  ShapeGeometry,
  Vector3,
} from 'three';
import type { Grid } from '@cs/grid';
import { clamp, lerp } from '@/lib/env';
import { sunHeight } from '@/lib/sun';
import { C, flat } from './build';
import type { Pose } from './shape';

const DAY = new Color('#1F4FE0'),
  HAZE = new Color('#3A66A0'),
  BROWN = new Color('#7A5A48'),
  NIGHT = new Color('#1A3788'),
  CLOUD = new Color(C.paper),
  GRAY = new Color('#B7A493'),
  DIM = new Color('#7D93CF');
const smooth = (x: number) => x * x * (3 - 2 * x);
/** How dirty an hour is next to the other 23, from 0 to 1. On a day when all hours are alike it stays small. */
export function haze(grid: Grid, hour: number) {
  const v = grid.next24.map((h) => h.grams),
    lo = Math.min(...v),
    hi = Math.max(...v),
    i = Math.min(22, Math.floor(hour)),
    g = lerp(v[i]!, v[i + 1]!, clamp(hour - i));
  return hi > lo ? ((g - lo) / (hi - lo)) * clamp((hi - lo) / lo / 0.25, 0.3, 1) : 0;
}

export function buildSky() {
  const all = new Group(),
    behind = { depthTest: false, depthWrite: false },
    sun = new Group(),
    rays = new Shape(),
    moon = new Shape();
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2,
      r = i % 2 ? 1.12 : 1.55;
    if (i) rays.lineTo(Math.sin(a) * r, Math.cos(a) * r);
    else rays.moveTo(0, r);
  }
  const r0 = new Mesh(new ShapeGeometry(rays), flat(C.coral, behind)),
    r1 = new Mesh(new CircleGeometry(1, 48), flat(C.sun, behind));
  r0.renderOrder = -8;
  r1.renderOrder = -7;
  sun.add(r0, r1);
  moon.setFromPoints([
    ...new Path().absarc(0, 0, 1, 0.75, 0.75 + 4.4, false).getPoints(40),
    ...new Path().absarc(0.42, 0.06, 0.8, 0.75 + 4.15, 0.95, true).getPoints(40),
  ]);
  const m = new Mesh(new ShapeGeometry(moon), flat('#FFF3C4', behind));
  m.renderOrder = -7;
  const star = new Shape();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2,
      r = i % 2 ? 0.34 : 1;
    if (i) star.lineTo(Math.sin(a) * r, Math.cos(a) * r);
    else star.moveTo(0, r);
  }
  const stars = new InstancedMesh(new ShapeGeometry(star), flat('#FFF3C4', behind), 64);
  stars.renderOrder = -9;
  stars.frustumCulled = false;
  all.add(sun, m, stars);
  let r = 11;
  const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647,
    spots = Array.from({ length: 64 }, () => ({
      x: rnd() * 2 - 1,
      y: rnd() * 1.7 - 0.7,
      s: 0.5 + rnd() * 0.9,
      p: rnd() * 6,
    })),
    one = new Object3D(),
    eye = new PerspectiveCamera(),
    color = DAY.clone(),
    want = new Color(),
    cloud = CLOUD.clone();
  let size = 0,
    day = 1;
  const put = (x: number, y: number, o: Object3D) => o.position.copy(new Vector3(x, y, 0.5).unproject(eye));
  return {
    all,
    color,
    cloud,
    /** Finds the free corners of the sky for this window. */
    fit(W: number, H: number, pose: Pose, fov: number) {
      const slim = W < 600;
      eye.fov = fov;
      eye.aspect = W / H;
      eye.near = 1000;
      eye.far = 4000;
      eye.position.copy(pose.p);
      eye.quaternion.copy(pose.q);
      eye.updateProjectionMatrix();
      eye.updateMatrixWorld();
      for (const o of [sun, m]) {
        put(slim ? -0.76 : -0.76, slim ? 0.63 : 0.52, o);
        o.quaternion.copy(pose.q);
      }
      const far = sun.position.distanceTo(eye.position);
      size = (slim ? 0.031 : 0.056) * 2 * far * Math.tan((fov * Math.PI) / 360);
      spots.forEach((s) => put(s.x, s.y, one));
    },
    /** `e` is how far the page has stood up, `now` is in seconds. */
    step(grid: Grid, hour: number, e: number, open: number, now: number, dt: number, still: boolean) {
      const at = new Date(grid.next24[0]!.at).getTime() + hour * 3600e3,
        dirty = haze(grid, hour),
        k = still ? 1 : 1 - Math.exp(-dt * 3.2);
      day += (smooth(clamp((sunHeight(at) + 7) / 13)) - day) * k;
      if (dirty < 0.5) want.lerpColors(DAY, HAZE, dirty * 2);
      else want.lerpColors(HAZE, BROWN, dirty * 2 - 1);
      want.lerp(NIGHT, (1 - day) * 0.88);
      color.lerp(want, k);
      cloud.lerpColors(CLOUD, GRAY, clamp((dirty - 0.4) / 0.6)).lerp(DIM, (1 - day) * 0.75);
      const pop = (v: number) => Math.max(0.0001, smooth(clamp(v * 1.6 - 0.6)) * e * e * open);
      sun.scale.setScalar(size * pop(day));
      m.scale.setScalar(size * 1.05 * pop(1 - day));
      r0.rotation.z = still ? 0 : now * 0.12;
      sun.visible = day > 0.375 && e > 0.05;
      m.visible = day < 0.625 && e > 0.05;
      stars.visible = day < 0.6 && e > 0.05;
      if (stars.visible)
        spots.forEach((s, i) => {
          put(s.x, s.y, one);
          one.quaternion.copy(eye.quaternion);
          one.scale.setScalar(size * 0.15 * s.s * pop(1 - day) * (still ? 1 : 0.8 + 0.2 * Math.sin(now * 1.3 + s.p)));
          one.updateMatrix();
          stars.setMatrixAt(i, one.matrix);
        });
      stars.instanceMatrix.needsUpdate = stars.visible;
    },
  };
}
