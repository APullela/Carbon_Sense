// Draws the land beside the first page as thin lines that stand still, for the calm flat page: apps/web/public/land.svg.
// Only needed again when beside.ts makes another land: npx vite-node tools/still-land.mts
import { writeFileSync } from 'node:fs';
import { map } from '../apps/web/src/lib/lights/beside';
const g = map();
let q = g.next();
while (!q.done) q = g.next();
const { w, data } = q.value,
  S = 6,
  W = w / 6,
  H = data.length / 2 / w / 6,
  f = (x: number, y: number) => data[(((y * S) % (H * S)) * w + ((x * S) % w)) * 2]!;
// Lines of the same height, joined to long ones.
const paths: string[] = [];
for (let level = 0.36; level < 0.86; level += 0.075) {
  const seg = new Map<string, [number, number][]>(),
    k = (p: [number, number]) => p.map((v) => v.toFixed(2)).join();
  const add = (a: [number, number], b: [number, number]) => {
    for (const [p, r] of [
      [a, b],
      [b, a],
    ] as const)
      seg.set(k(p), [...(seg.get(k(p)) ?? []), r]);
  };
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const v = [f(x, y), f(x + 1, y), f(x + 1, y + 1), f(x, y + 1)],
        c: [number, number][] = [
          [x, y],
          [x + 1, y],
          [x + 1, y + 1],
          [x, y + 1],
        ],
        hit: [number, number][] = [];
      for (let i = 0; i < 4; i++) {
        const a = v[i]!,
          b = v[(i + 1) % 4]!;
        if (a < level !== b < level) {
          const t = (level - a) / (b - a),
            p = c[i]!,
            r = c[(i + 1) % 4]!;
          hit.push([p[0] + (r[0] - p[0]) * t, p[1] + (r[1] - p[1]) * t]);
        }
      }
      for (let i = 0; i + 1 < hit.length; i += 2) add(hit[i]!, hit[i + 1]!);
    }
  const done = new Set<string>();
  const starts = [...seg.keys()].sort((a, b) => seg.get(a)!.length - seg.get(b)!.length);
  for (const s of starts) {
    if (done.has(s)) continue;
    let at = s.split(',').map(Number) as [number, number];
    const line = [at];
    done.add(s);
    for (;;) {
      const n = seg.get(k(at))?.find((p) => !done.has(k(p)));
      if (!n) break;
      done.add(k(n));
      line.push(n);
      at = n;
    }
    if (line.length < 8) continue;
    const closed = seg.get(k(at))!.some((p) => k(p) === s),
      t = line.filter((_, i) => i % 2 === 0),
      z = (p: [number, number]) => `${(p[0] * 9).toFixed(0)} ${(p[1] * 9).toFixed(0)}`;
    let d = `M${z(t[0]!)}`;
    for (let i = 1; i < t.length - 1; i++) {
      const m: [number, number] = [(t[i]![0] + t[i + 1]![0]) / 2, (t[i]![1] + t[i + 1]![1]) / 2];
      d += `Q${z(t[i]!)} ${z(m)}`;
    }
    paths.push(d + (closed ? 'Z' : ''));
  }
}
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W * 9} ${H * 9}" fill="none" stroke="#6d818b" stroke-width="1.6"><path d="${paths.join('')}"/></svg>`;
writeFileSync('apps/web/public/land.svg', svg);
console.log(svg.length);
