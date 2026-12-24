/**
 * Puts words on the clipboard. Browsers hide the newer way on a plain http address, such as this computer's address opened on a phone, so
 * there the old way does it: a hidden box, chosen and copied.
 */
export async function copyText(text: string) {
  if (navigator.clipboard) return navigator.clipboard.writeText(text);
  const box = document.createElement('textarea'),
    was = document.activeElement as HTMLElement | null;
  box.value = text;
  box.readOnly = true;
  box.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px';
  document.body.append(box);
  box.select();
  const ok = document.execCommand('copy');
  box.remove();
  was?.focus({ preventScroll: true });
  if (!ok) throw new Error('The browser didn’t copy it.');
}
