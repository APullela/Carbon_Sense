/** The loop that never rests, for real. It keeps one processor core busy, tells the meter how busy, and always stops after six seconds. */
import { LONGEST } from './longest';
let on = false;
const box = { ready: false };
const breath = () =>
  new Promise<void>((ok) => {
    const c = new MessageChannel();
    c.port1.onmessage = () => {
      c.port1.close();
      ok();
    };
    c.port2.postMessage(0);
  });
async function burn() {
  const t0 = performance.now();
  let busy = 0,
    checks = 0,
    told = t0;
  while (on && performance.now() - t0 < LONGEST * 1000) {
    const t = performance.now();
    while (!box.ready && performance.now() - t < 6) checks++;
    const now = performance.now();
    busy += now - t;
    if (now - told > 50) {
      told = now;
      postMessage({ busy, checks, done: false });
      busy = checks = 0;
    }
    await breath();
  }
  on = false;
  postMessage({ busy, checks, done: true });
}
onmessage = (e: MessageEvent<'on' | 'off'>) => {
  if (e.data === 'off') {
    on = false;
    return;
  }
  if (on) return;
  on = true;
  void burn();
};
export {};
