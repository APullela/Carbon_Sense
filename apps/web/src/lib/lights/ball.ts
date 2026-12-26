/** One light as a small ball, drawn with a pen: light from the upper left, a dark side and a soft shadow. The graphics chip draws the same in `engine.ts`. */
const KINDS = {
    hot: ['#FFC4A3', '#FF6F30', '#D2420F'],
    mint: ['#8FF0D3', '#3DCCA3', '#17654F'],
    gray: ['#EDF5F8', '#A9BAC2', '#424D53'],
  } as const,
  /** So large is one ball in its picture, from its middle. */ R = 40,
  made = new Map<Kind, HTMLCanvasElement>();
export type Kind = keyof typeof KINDS;
const draw = (kind: Kind) => {
  const c = document.createElement('canvas'),
    p = c.getContext('2d')!;
  c.width = c.height = R * 4;
  p.translate(R * 2, R * 2);
  const shade = p.createRadialGradient(R * 0.26, R * 0.42, R * 0.55, R * 0.26, R * 0.42, R * 1.45);
  shade.addColorStop(0, `rgb(0 0 0 / ${kind === 'hot' ? 0 : 0.5})`);
  shade.addColorStop(1, 'rgb(0 0 0 / 0)');
  p.fillStyle = shade;
  p.fillRect(-R * 2, -R * 2, R * 4, R * 4);
  const [high, body, low] = KINDS[kind],
    g = p.createRadialGradient(-R * 0.42, -R * 0.54, 0, -R * 0.3, -R * 0.4, R * 1.5);
  g.addColorStop(0, high);
  g.addColorStop(0.3, body);
  g.addColorStop(1, low);
  p.fillStyle = g;
  p.beginPath();
  p.arc(0, 0, R, 0, 7);
  p.fill();
  return c;
};
export function ball(p: CanvasRenderingContext2D, kind: Kind, x: number, y: number, r: number) {
  let c = made.get(kind);
  if (!c) made.set(kind, (c = draw(kind)));
  p.drawImage(c, x - r * 2, y - r * 2, r * 4, r * 4);
}
