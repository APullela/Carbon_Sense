/**
 * Google Translate takes each text out of the page and puts its own <font> in that place. React doesn't know, so a page would break when a
 * text goes away, and keep an old number when a text changes. This remembers which <font> stands for which text. When React wants to move
 * or remove a text, its <font> is moved or removed. When React changes one, the new text goes back into the page, where it gets translated again.
 */
export function copeWithTranslation() {
  const stands = new WeakMap<Node, ChildNode>(),
    /** The <font> for a text that React takes for its child. */
    of = (parent: Node, n: Node | null) => {
      const f = n && n.parentNode !== parent ? stands.get(n) : undefined;
      return f?.parentNode === parent ? f : undefined;
    },
    isFont = (n: Node | null | undefined): n is HTMLElement => n?.nodeName === 'FONT';
  let patched = false;
  const patch = () => {
    patched = true;
    const { removeChild, insertBefore, appendChild } = Node.prototype;
    Node.prototype.removeChild = function <T extends Node>(this: Node, n: T) {
      const f = of(this, n);
      if (!f) return removeChild.call(this, n) as T;
      stands.delete(n);
      removeChild.call(this, f);
      return n;
    };
    Node.prototype.insertBefore = function <T extends Node>(this: Node, n: T, before: Node | null) {
      const old = of(this, n),
        at = of(this, before) ?? before;
      if (old) {
        stands.delete(n);
        // It is only moved, so what's translated already moves along.
        insertBefore.call(this, n, old);
        removeChild.call(this, old);
      }
      return insertBefore.call(this, n, at) as T;
    };
    Node.prototype.appendChild = function <T extends Node>(this: Node, n: T) {
      const old = of(this, n);
      if (old) {
        stands.delete(n);
        removeChild.call(this, old);
      }
      return appendChild.call(this, n) as T;
    };
  };
  const seen = new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'characterData') {
        const f = stands.get(m.target);
        if (!f?.parentNode) continue;
        stands.delete(m.target);
        f.replaceWith(m.target);
        continue;
      }
      for (const n of m.removedNodes) {
        if (n.nodeType !== Node.TEXT_NODE || n.isConnected) continue;
        const f = [...m.addedNodes, m.previousSibling, m.nextSibling].find(isFont);
        if (!f) continue;
        if (!patched) patch();
        stands.set(n, f);
        seen.observe(n, { characterData: true });
      }
    }
  });
  seen.observe(document, { childList: true, subtree: true });
}
