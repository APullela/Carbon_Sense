// How much of the screen each of the three colors takes. Reads pictures in shots/ made by tools/shoot.mjs.
// node tools/colors.mjs shots/chrome-1440-*.png
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
const files = process.argv.slice(2),
  b = await chromium.launch(),
  p = await b.newPage(),
  all = { blue: 0, paper: 0, ember: 0 };
for (const f of files) {
  const r = await p.evaluate(
    async (src) => {
      const i = new Image();
      i.src = src;
      await i.decode();
      const c = new OffscreenCanvas(240, Math.round((240 * i.height) / i.width)),
        g = c.getContext('2d');
      g.drawImage(i, 0, 0, c.width, c.height);
      const d = g.getImageData(0, 0, c.width, c.height).data,
        n = { blue: 0, paper: 0, ember: 0 };
      for (let k = 0; k < d.length; k += 4) {
        const [r, gr, bl] = [d[k], d[k + 1], d[k + 2]],
          light = 0.2126 * r + 0.7152 * gr + 0.0722 * bl;
        // Warm and strong is ember. The rest is paper when it is light and blue when it is dark.
        n[r - bl > 60 && r > 110 ? 'ember' : light > 150 ? 'paper' : 'blue']++;
      }
      const t = d.length / 4;
      return { blue: n.blue / t, paper: n.paper / t, ember: n.ember / t };
    },
    `data:image/png;base64,${readFileSync(f).toString('base64')}`,
  );
  for (const k in all) all[k] += r[k] / files.length;
  console.log(
    f.split('/').pop().padEnd(28),
    Object.entries(r)
      .map(([k, v]) => `${k} ${Math.round(v * 100)}%`)
      .join('  '),
  );
}
console.log(
  'all together'.padEnd(28),
  Object.entries(all)
    .map(([k, v]) => `${k} ${Math.round(v * 100)}%`)
    .join('  '),
);
await b.close();
