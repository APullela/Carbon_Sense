import { copyText } from './copy';
/** A picture of one answer, drawn in this browser: their lights, their number and the date. Nothing is sent anywhere. */
export async function picture(x: { repo: string; hot: boolean[]; day: string }): Promise<Blob> {
  const W = 1200,
    H = 630,
    c = document.createElement('canvas'),
    p = c.getContext('2d')!,
    n = x.hot.length,
    m = x.hot.filter(Boolean).length,
    font = (size: number, weight = 600) => `${weight} ${size}px "Geist Variable", Arial, sans-serif`;
  await document.fonts.load(font(100));
  c.width = W;
  c.height = H;
  const clean = !m;
  p.fillStyle = '#0D1418';
  p.fillRect(0, 0, W, H);
  const box = { x: 60, y: 54, w: W - 120, h: 270 },
    cols = Math.ceil(Math.sqrt((n * box.w) / box.h)),
    gap = Math.min(box.w / cols, box.h / Math.ceil(n / cols), 62);
  x.hot.forEach((hot, i) => {
    const X = box.x + ((i % cols) + 0.5) * gap,
      Y = box.y + (Math.floor(i / cols) + 0.5) * gap;
    if (hot) {
      const g = p.createRadialGradient(X, Y, 0, X, Y, gap * 0.95);
      g.addColorStop(0, 'rgb(255 107 43 / .55)');
      g.addColorStop(1, 'rgb(255 107 43 / 0)');
      p.fillStyle = g;
      p.fillRect(X - gap, Y - gap, gap * 2, gap * 2);
    }
    p.fillStyle = hot ? '#FF6B2B' : clean ? '#3DCCA3' : '#CCDEE6';
    p.beginPath();
    p.arc(X, Y, gap * (hot ? 0.4 : 0.24), 0, 7);
    p.fill();
  });
  p.fillStyle = '#F3F5F5';
  p.font = font(104);
  p.letterSpacing = '-5px';
  p.fillText(clean ? 'No repeats' : `${m} of ${n}`, 56, 462);
  p.letterSpacing = '0px';
  p.font = font(34, 650);
  p.fillText(clean ? `in ${n} checks of ${x.repo}` : `checks of ${x.repo} were repeats`, 60, 520, W - 120);
  p.font = font(24, 500);
  p.fillText(`Read on ${x.day}`, 60, 580);
  p.textAlign = 'right';
  p.font = font(28);
  p.fillText('CarbonSense', W - 60, 580);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('No picture'))), 'image/png'));
}
/** Hands the picture to the phone's share sheet, or saves it. */
export async function giveAway(b: Blob, repo: string): Promise<string> {
  const file = new File([b], `repeats-${repo.replace(/[^\w-]+/g, '-')}.png`, { type: 'image/png' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file] }).catch(() => {});
    return 'Done';
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(b);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  return 'Saved';
}
export const copyLink = (repo: string) => copyText(`${location.origin}/repeats?of=${repo}`);
