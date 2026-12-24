import { cell, store } from './env';
/** Everything you hear is made here with the Web Audio API. Off until someone rings the bell. */
export const soundCell = cell(false);
let ctx: AudioContext | null = null;
export function setSound(on: boolean) {
  soundCell.set(on);
  store.set('cs-sound', on ? '1' : '');
  if (on) {
    ctx ??= new AudioContext();
    void ctx.resume();
    bell();
  }
}
const tone = (f: number, at: number, len: number, vol: number, type: OscillatorType = 'sine') => {
  if (!ctx) return;
  const o = ctx.createOscillator(),
    g = ctx.createGain(),
    t = ctx.currentTime + at;
  o.type = type;
  o.frequency.value = f;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + len);
};
export function bell() {
  if (!soundCell.get()) return;
  for (const [k, v] of [
    [1, 0.12],
    [2.76, 0.05],
    [5.4, 0.025],
  ] as const)
    tone(660 * k, 0, 1.6 / k ** 0.4, v);
}
export function click() {
  if (soundCell.get()) tone(1900, 0, 0.03, 0.03, 'triangle');
}
/** Wood on wood, sharper when the hour is dirtier. */
export function rattle(level: number) {
  if (soundCell.get()) for (let i = 0; i < 3; i++) tone(170 + level * 260, i * 0.05, 0.05, 0.05, 'square');
}
/** A soft tick, as when a light lands. */
export function tick(k = 0) {
  if (soundCell.get()) tone(1300 + k * 500, 0, 0.05, 0.018, 'sine');
}
/** One low note: the gate has closed. */
export function low() {
  if (!soundCell.get()) return;
  tone(110, 0, 1.4, 0.16);
  tone(165, 0.02, 0.9, 0.05);
}
