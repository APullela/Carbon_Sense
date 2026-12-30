import { restCell } from './page';
/** Lets an enamel badge turn a little from side to side while it's in the window. Gives back what stops it. */
export function sway(canvas: HTMLCanvasElement, turn: (degrees: number) => void) {
  let raf = 0,
    t = 0,
    last = 0;
  const run = (now: number) => {
    raf = requestAnimationFrame(run);
    const { top, bottom } = canvas.getBoundingClientRect();
    if (!restCell.get() && bottom > 0 && top < innerHeight) {
      t += Math.min(0.05, (now - last) / 1000);
      turn(Math.sin(t * 0.8) * 16);
    }
    last = now;
  };
  raf = requestAnimationFrame(run);
  return () => cancelAnimationFrame(raf);
}
