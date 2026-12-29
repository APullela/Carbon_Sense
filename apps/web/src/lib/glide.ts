/** How quickly the page follows the wheel, a second. */
const FOLLOWS = 11;
/** Does something between the page and what the mouse is on scroll by itself, and is there room left in it? */
const takes = (e: WheelEvent) =>
  e.composedPath().some((n) => {
    if (!(n instanceof HTMLElement) || n === document.body || n === document.documentElement) return false;
    if (n.matches('dialog, [popover], textarea, select')) return true;
    if (n.scrollHeight <= n.clientHeight + 1 || !/auto|scroll/.test(getComputedStyle(n).overflowY)) return false;
    return e.deltaY < 0 ? n.scrollTop > 0 : n.scrollTop + n.clientHeight < n.scrollHeight - 1;
  });
/**
 * On the road of the first page the wheel and the trackpad move the page a bit with every picture, and the same picture lays the words, the lights and the
 * road. When the browser scrolls, it moves the words first and only then lets us lay them again, and that trembles.
 * The page still goes exactly as far as it would by itself, and a finger, the keys and the scroll bar work as everywhere.
 */
export function glider(on: () => boolean) {
  let at = 0,
    to: number | null = null,
    /** Where the page really stopped after the last step. A browser can round it. */
    set = 0;
  const end = () => document.documentElement.scrollHeight - innerHeight,
    wheel = (e: WheelEvent) => {
      if (e.defaultPrevented || !e.cancelable || e.ctrlKey || e.metaKey || e.shiftKey || !e.deltaY) return;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || !on() || takes(e)) return;
      e.preventDefault();
      if (to === null) at = to = set = scrollY;
      const by = e.deltaY * (e.deltaMode === 1 ? 20 : e.deltaMode === 2 ? innerHeight * 0.9 : 1);
      to = Math.min(end(), Math.max(0, to + by));
    };
  addEventListener('wheel', wheel, { passive: false });
  return {
    /** One picture further. True: the page is where it belongs already, so nobody has to guess where it goes next. */
    step(dt: number) {
      if (to === null) return false;
      // A link, a key or the scroll bar moved the page since. That counts more.
      if (Math.abs(scrollY - set) > 2 || !on()) {
        to = null;
        return false;
      }
      at += (to - at) * (1 - Math.exp(-dt * FOLLOWS));
      const there = Math.abs(to - at) < 0.4;
      scrollTo({ top: there ? to : at, behavior: 'instant' });
      set = scrollY;
      if (there) to = null;
      return true;
    },
    busy: () => to !== null,
  };
}
