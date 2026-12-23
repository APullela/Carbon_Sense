/** Two ways to wait for the same signal. Every number the page shows is counted here, on this computer. */
type Box = { ready: boolean };
const box: Box = { ready: false };
let wake: (() => void) | null = null,
  checks = 0,
  busy = 0;
const breath = () =>
  new Promise<void>((ok) => {
    const c = new MessageChannel();
    c.port1.onmessage = () => {
      c.port1.close();
      ok();
    };
    c.port2.postMessage(0);
  });
/** Before: asks "ready yet?" as fast as it can. It lets go for a moment every few thousandths of a second, or it would never hear the answer. */
async function neverRests() {
  checks = 0;
  busy = 0;
  while (!box.ready) {
    const t = performance.now();
    while (!box.ready && performance.now() - t < 5) checks++;
    busy += performance.now() - t;
    await breath();
  }
}
/** After: sleeps until the signal arrives, then looks once. */
async function waits() {
  checks = 0;
  busy = 0;
  await new Promise<void>((ok) => {
    wake = ok;
    if (box.ready) ok();
  });
  const t = performance.now();
  if (box.ready) checks++;
  busy += performance.now() - t;
}
onmessage = async (e: MessageEvent<'before' | 'after' | 'signal'>) => {
  if (e.data === 'signal') {
    box.ready = true;
    wake?.();
    return;
  }
  box.ready = false;
  wake = null;
  const t = performance.now();
  await (e.data === 'before' ? neverRests() : waits());
  postMessage({ kind: e.data, checks, busy, total: performance.now() - t });
};
export {};
