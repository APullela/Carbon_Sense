/**
 * The light. One sun (or moon) that throws soft shadows, the glow of the sky, and lamps that come on when it gets dark.
 * All of it follows the hour you are riding through, using the real height of the sun over Richmond, Virginia.
 */
import { AmbientLight, Color, DirectionalLight, HemisphereLight, Vector3, type Scene } from 'three';
import type { Grid } from '@cs/grid';
import { clamp, lerp } from '@/lib/env';
import { sunHeight } from '@/lib/sun';
import { U } from './shape';

/** What the world looks like when the sun stands `at` degrees high. Between two rows it blends. */
const ROWS = [
  {
    at: -14,
    top: '#03051A',
    low: '#0A1C9C',
    band: '#0A3CFF',
    sun: '#EAF2FF',
    power: 1.62,
    up: '#C4DAFF',
    down: '#141C4A',
    fill: 0.93,
    lamp: 1,
  },
  {
    at: -5,
    top: '#070B2B',
    low: '#0A3CFF',
    band: '#F3FF93',
    sun: '#FFFFFF',
    power: 1.78,
    up: '#DCEBFF',
    down: '#20285A',
    fill: 1.02,
    lamp: 1,
  },
  {
    at: 2,
    top: '#0A1C9C',
    low: '#0A3CFF',
    band: '#FCFFEB',
    sun: '#FFFFFF',
    power: 2.75,
    up: '#F2F8FF',
    down: '#4B5580',
    fill: 1.05,
    lamp: 0.75,
  },
  {
    at: 13,
    top: '#0A1C9C',
    low: '#0A3CFF',
    band: '#A9D2FF',
    sun: '#FFFFFF',
    power: 2.43,
    up: '#FFFFFF',
    down: '#7D86A8',
    fill: 1.08,
    lamp: 0.08,
  },
  {
    at: 32,
    top: '#0A3CFF',
    low: '#2D68FF',
    band: '#A9D2FF',
    sun: '#FFFFFF',
    power: 2.43,
    up: '#FFFFFF',
    down: '#7D86A8',
    fill: 1.12,
    lamp: 0,
  },
].map((r) => ({
  ...r,
  top: new Color(r.top),
  low: new Color(r.low),
  band: new Color(r.band),
  sun: new Color(r.sun),
  up: new Color(r.up),
  down: new Color(r.down),
}));
const SMOG = new Color('#F3FF93'),
  WHITE = new Color('#FFFFFF'),
  DEEP = new Color('#070B2B');
/** How dirty an hour is next to the other 23, from 0 to 1. On a day when all hours are alike it stays small. */
export function haze(grid: Grid, hour: number) {
  const v = grid.next24.map((h) => h.grams),
    lo = Math.min(...v),
    hi = Math.max(...v),
    i = Math.min(22, Math.max(0, Math.floor(hour))),
    g = lerp(v[i]!, v[i + 1]!, clamp(hour - i));
  return hi > lo ? ((g - lo) / (hi - lo)) * clamp((hi - lo) / lo / 0.25, 0.3, 1) : 0;
}
export class Light {
  sun = new DirectionalLight('#fff', 0);
  private sky = new HemisphereLight('#fff', '#fff', Math.PI);
  /** Light from the fair itself, from the front, so nothing you read ever goes dark. */
  private fair = new DirectionalLight('#FBFFE2', 0);
  private plain = new AmbientLight('#fff', 0);
  top = new Color();
  low = new Color();
  band = new Color();
  /** The color of the haze far away. */
  fog = new Color();
  /** Degrees above the ground. */
  high = 0;
  lamp = 0;
  dirty = 0;
  /** True on a slow computer: no shadows. */
  cheap = false;
  private first = true;
  private to = {
    sun: new Color(),
    up: new Color(),
    down: new Color(),
    top: new Color(),
    low: new Color(),
    band: new Color(),
  };
  private is = { sun: new Color(), up: new Color(), down: new Color(), power: 0.0, fill: 1.6 };
  constructor(scene: Scene) {
    const s = this.sun;
    s.castShadow = true;
    s.shadow.mapSize.set(2048, 2048);
    s.shadow.radius = 5;
    // The mirror picture (look.ts) only sees layer 1, and it needs the same light.
    for (const l of [s, this.sky, this.fair, this.plain]) l.layers.enable(1);
    scene.add(s, s.target, this.sky, this.fair, this.plain);
  }
  /** The shadow camera covers the near part of the road, where you can see shadows. */
  fit(G: number, W: number, small: boolean) {
    const c = this.sun.shadow.camera,
      r = Math.max(1.55 * G, W * 0.62);
    c.left = -r;
    c.right = r;
    c.top = r;
    c.bottom = -r;
    c.near = 10;
    c.far = 6 * G;
    c.updateProjectionMatrix();
    this.sun.target.position.set(0, 0, -1.15 * G);
    this.sun.userData.far = 3 * G;
    this.sun.shadow.normalBias = (r / 1024) * 1.4;
    this.sun.shadow.bias = -0.0006;
    const n = small ? 1024 : 2048;
    if (this.sun.shadow.mapSize.x !== n) {
      this.sun.shadow.mapSize.set(n, n);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
  }
  step(grid: Grid, hour: number, e: number, dt: number, still: boolean) {
    const at = new Date(grid.next24[0]!.at).getTime() + hour * 3600e3,
      k = still || this.first ? 1 : 1 - Math.exp(-dt * 3),
      high = (this.high = sunHeight(at)),
      i = clamp(ROWS.findIndex((r) => r.at > high) - 1, 0, ROWS.length - 2),
      n = high >= ROWS.at(-1)!.at ? ROWS.length - 2 : i,
      a = ROWS[n]!,
      b = ROWS[n + 1]!,
      f = clamp((high - a.at) / (b.at - a.at)),
      t = this.to;
    this.first = false;
    this.dirty = haze(grid, hour);
    for (const c of ['sun', 'up', 'down', 'top', 'low', 'band'] as const) t[c].lerpColors(a[c], b[c], f);
    t.low.lerp(SMOG, this.dirty * 0.34);
    t.band.lerp(SMOG, this.dirty * 0.28);
    this.top.lerp(t.top, k);
    this.low.lerp(t.low, k);
    this.band.lerp(t.band, k);
    this.is.sun.lerp(t.sun, k);
    this.is.up.lerp(t.up, k);
    this.is.down.lerp(t.down, k);
    this.is.power += (lerp(a.power, b.power, f) - this.is.power) * k;
    this.is.fill += (lerp(a.fill, b.fill, f) - this.is.fill) * k;
    this.lamp += (lerp(a.lamp, b.lamp, f) - this.lamp) * k;
    // Lying flat, every color has to be exactly the page's color, so the light turns plain white and even.
    const q = clamp(e * 1.15 - 0.1),
      clock = ((at / 3600e3 - 5) % 24) - 12;
    this.sun.color.copy(this.is.sun);
    this.sun.intensity = this.is.power * q;
    this.sun.shadow.intensity = q * lerp(0.86, 0.6, this.lamp);
    // Turning a shadow on or off makes every material build its program again, which stops the picture. So it only fades.
    this.sun.castShadow = !this.cheap;
    const d = new Vector3(-0.62 * Math.sin((clock * Math.PI) / 12) - 0.18, 0.95, 0.52).normalize();
    this.sun.position.copy(this.sun.target.position).addScaledVector(d, this.sun.userData.far ?? 2000);
    this.sky.color.lerpColors(WHITE, this.is.up, q);
    this.sky.groundColor.lerpColors(WHITE, this.is.down, q);
    this.sky.intensity = lerp(Math.PI, this.is.fill, q);
    this.fair.intensity = this.lamp * 0.95 * q;
    this.fair.position.set(0.25, 0.75, 1);
    this.plain.intensity = 0;
    // Far away it gets deep blue, so the lit columns glow there and what is near stands out.
    this.fog.copy(this.top).lerp(DEEP, 0.55);
    U.uGlow.value = this.lamp * q;
  }
}
