'use client';
import { useEffect, useRef } from 'react';
import { stillPlease } from '@/lib/env';
import { isLit } from '@/lib/lit';
import { useCell } from '@/lib/use';
import { gateCell, viewCell } from '@/ride/state';
/** What one stop looks like: its ground, the lines on it, and the color of a lit cell. */
const SKIN = {
  blue: { ground: '#0A3CFF', line: '#2D68FF', lit: '#EEFF00' },
  paper: { ground: '#DCEBFF', line: '#A9D2FF', lit: '#EEFF00' },
  ember: { ground: '#EEFF00', line: '#BFD300', lit: '#070B2B' },
} as const;
const soft = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/**
 * The same six-sided land as in 3D, for the flat view. One color doesn't end in a line: its cells shrink while the next color's grow. One
 * cell in twelve is lit, where nothing else stands, and the gate puts those out. Cells under the pointer lift off. Nothing moves by itself.
 */
export function FlatField() {
  const on = useCell(viewCell) === 'flat',
    ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!on) return;
    const el = ref.current!,
      q = el.getContext('2d')!,
      still = stillPlease(),
      warm = new Map<number, number>();
    let W = 0,
      H = 0,
      raf = 0,
      last = 0,
      top = 0,
      gate = gateCell.get() ? 1 : 0,
      mouse = { x: -1e4, y: -1e4 },
      stops: { y: number; skin: (typeof SKIN)[keyof typeof SKIN] }[] = [],
      full: { x: number; y: number; r: number; b: number }[] = [];
    const corner = Array.from(
        { length: 6 },
        (_, k) => [Math.sin((k * Math.PI) / 3), Math.cos((k * Math.PI) / 3)] as const,
      ),
      hex = (x: number, y: number, r: number) => {
        corner.forEach(([a, b], k) => (k ? q.lineTo(x + a * r, y + b * r) : q.moveTo(x + a * r, y + b * r)));
        q.closePath();
      };
    const fit = () => {
      const main = document.getElementById('main')!,
        d = Math.min(2, devicePixelRatio);
      W = document.documentElement.clientWidth;
      H = innerHeight;
      el.width = Math.round(W * d);
      el.height = Math.round(H * d);
      q.setTransform(d, 0, 0, d, 0, 0);
      stops = [...main.querySelectorAll<HTMLElement>('[data-stop]')].map((s) => ({
        y: s.getBoundingClientRect().top + scrollY,
        skin: SKIN[s.dataset.ground as keyof typeof SKIN],
      }));
      // Lit cells keep away from everything you read.
      full = [...main.querySelectorAll<HTMLElement>('.stop > *')].map((e) => {
        const r = e.getBoundingClientRect();
        // A sentence slides through the whole window, so its row stays free from side to side.
        if (e.classList.contains('lay')) return { x: -1e4, y: r.top + scrollY, r: 1e5, b: r.bottom + scrollY };
        return { x: r.left, y: r.top + scrollY, r: r.right, b: r.bottom + scrollY };
      });
      wake();
    };
    const draw = (now: number) => {
      raf = 0;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const S = Math.min(84, Math.max(50, W / 18)),
        R = S / Math.sqrt(3),
        row = S * 0.8660254,
        band = row * 2.6,
        to = gateCell.get() ? 1 : 0;
      top = scrollY;
      gate += (to - gate) * (still ? 1 : 1 - Math.exp(-dt * 4));
      if (Math.abs(to - gate) < 0.004) gate = to;
      let busy = gate !== to;
      // The grounds first, as plain blocks.
      stops.forEach((s, i) => {
        const a = s.y - top,
          b = (stops[i + 1]?.y ?? 1e9) - top;
        if (b < 0 || a > H) return;
        q.fillStyle = s.skin.ground;
        q.fillRect(0, a - 1, W, b - a + 2);
      });
      const lines = new Map<string, Path2D>();
      const j0 = Math.floor(top / row) - 1,
        j1 = Math.ceil((top + H) / row) + 1;
      for (let j = j0; j <= j1; j++)
        for (let i = -1; i <= W / S + 1; i++) {
          const x = i * S + (j & 1 ? S / 2 : 0),
            py = j * row,
            y = py - top,
            n = stops.findLastIndex((s) => s.y <= py),
            here = stops[Math.max(0, n)]!,
            next = stops[n + 1],
            r01 = Math.abs(Math.sin(i * 127.1 + j * 311.7) * 43758.5453) % 1,
            key = j * 4096 + i,
            near = Math.max(0, 1 - Math.hypot(x - mouse.x, y - mouse.y) / (S * 2.6));
          let w = warm.get(key) ?? 0;
          if (near > w) w += (near - w) * (still ? 1 : 1 - Math.exp(-dt * 16));
          else w *= still ? 0 : Math.exp(-dt * 2.6);
          if (w > 0.01) {
            warm.set(key, w);
            busy = true;
          } else warm.delete(key);
          // The next color grows in from small cells.
          const grow = next ? soft(next.y - band * (0.75 + 0.5 * r01), next.y - row * 0.6, py) : 0,
            skin = grow > 0.98 && next ? next.skin : here.skin;
          let l = lines.get(skin.line);
          if (!l) lines.set(skin.line, (l = new Path2D()));
          corner.forEach(([a, b], k) => (k ? l.lineTo(x + a * R, y + b * R) : l.moveTo(x + a * R, y + b * R)));
          l.closePath();
          if (grow > 0.01 && next) {
            q.beginPath();
            hex(x, y, (R + 0.7) * grow);
            q.fillStyle = next.skin.ground;
            q.fill();
          }
          const lit = isLit(i, j),
            free = lit && !full.some((f) => x > f.x - R && x < f.r + R && py > f.y - R && py < f.b + R);
          if (free) {
            // It comes in from the edge of the window as you scroll.
            const edge = soft(-R, S * 1.6, Math.min(y, H - y)),
              out = soft(0, 0.4, gate * 1.4 - Math.abs(x / W - 0.5) * 2),
              r = R * 0.9 * edge * (1 - out);
            if (r > 1) {
              q.beginPath();
              hex(x, y, r);
              q.fillStyle = skin.lit;
              q.fill();
            }
          }
          if (w > 0.01) {
            q.beginPath();
            hex(x + 5 * w, y + 7 * w, R * 0.94);
            q.fillStyle = '#070B2B';
            q.globalAlpha = Math.min(1, w * 1.6);
            q.fill();
            q.beginPath();
            hex(x - 5 * w, y - 7 * w, R * 0.94);
            q.fillStyle = lit && free ? skin.lit : skin.line;
            q.fill();
            q.globalAlpha = 1;
          }
        }
      q.lineWidth = 1.5;
      for (const [c, p] of lines) {
        q.strokeStyle = c;
        q.stroke(p);
      }
      if (busy) wake();
    };
    const wake = () => {
        if (raf) return;
        raf = requestAnimationFrame(draw);
      },
      move = (e: PointerEvent) => {
        if (e.pointerType !== 'mouse') return;
        mouse = { x: e.clientX, y: e.clientY };
        wake();
      },
      away = () => {
        mouse = { x: -1e4, y: -1e4 };
        wake();
      },
      size = new ResizeObserver(fit),
      stop = gateCell.on(wake);
    size.observe(document.getElementById('main')!);
    addEventListener('resize', fit);
    addEventListener('scroll', wake, { passive: true });
    addEventListener('pointermove', move, { passive: true });
    document.documentElement.addEventListener('pointerleave', away);
    last = performance.now();
    fit();
    return () => {
      cancelAnimationFrame(raf);
      size.disconnect();
      stop();
      removeEventListener('resize', fit);
      removeEventListener('scroll', wake);
      removeEventListener('pointermove', move);
      document.documentElement.removeEventListener('pointerleave', away);
    };
  }, [on]);
  return on ? <canvas ref={ref} className="flatfield" aria-hidden="true" /> : null;
}
