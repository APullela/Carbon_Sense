/**
 * What scrolls up goes out in the color of its own section before it comes to the dock, so no word shows through it, beside it or behind it.
 * Each colored section of a page has one, as its last child.
 */
export function Veil() {
  return (
    <i className="veil" aria-hidden="true">
      <b />
    </i>
  );
}
