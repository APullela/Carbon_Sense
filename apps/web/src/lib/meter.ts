import { cell } from './env';
import { WATTS } from './watts';
/**
 * The meter on the first page. It counts how long this page's own code kept a processor core busy, and turns that into energy.
 * We count 6 watts for a busy core; content/studies.ts says what others measured. It can't see the graphics chip, the screen or the browser itself.
 */

/** The silver wheel in the meter turns once for this many joules. */
export const TURN = 10;
export const meter = {
  /** Joules since the page opened. */
  j: 0,
  /** Joules a second, smoothed. */
  rate: 0,
  /** 0 when the page is resting, 1 when a whole core is busy. */
  load: 0,
  checks: 0,
};
export const joulesCell = cell(0);
export type Lever = 'off' | 'on' | 'done';
export const leverCell = cell<Lever>('off');
let sum = 0,
  last = 0,
  told = 0;
/** Add time that our own code just spent working. */
export function busy(ms: number) {
  if (ms > 0 && ms < 1000) sum += ms;
}
/** Call on every frame, or every so often when nothing is drawn. */
export function read(now = performance.now()) {
  const dt = (now - last) / 1000;
  if (dt < 0.03) return;
  last = now;
  if (dt < 3) {
    const k = 1 - Math.exp(-dt * 5),
      share = sum / 1000 / dt;
    meter.j += (sum / 1000) * WATTS;
    meter.rate += (share * WATTS - meter.rate) * k;
    meter.load += (Math.min(1, Math.max(0, (share - 0.3) / 0.45)) - meter.load) * k;
  }
  sum = 0;
  if (now - told > 240) {
    told = now;
    joulesCell.set(Math.floor(meter.j));
  }
}
let worker: Worker | null = null;

export { LONGEST } from './longest';
export function pull(on = leverCell.get() !== 'on') {
  if (!on) {
    worker?.postMessage('off');
    return;
  }
  if (leverCell.get() === 'on') return;
  meter.checks = 0;
  try {
    worker ??= new Worker(new URL('./burn.worker.ts', import.meta.url), { type: 'module' });
  } catch {
    return;
  }
  worker.onmessage = (e: MessageEvent<{ busy: number; checks: number; done: boolean }>) => {
    busy(e.data.busy);
    meter.checks += e.data.checks;
    if (e.data.done) leverCell.set('done');
  };
  worker.onerror = () => {
    leverCell.set('off');
    worker = null;
  };
  leverCell.set('on');
  worker.postMessage('on');
}
