type Card = { src: string; alt: string; href?: string };
/** Stands in for the fan of the laboratory (`src/lab`, not in this repo), and for everybody who asked for less motion: the same cards in a row. */
export function FanGallery({ items, ariaLabel }: { items: Card[]; ariaLabel?: string; [more: string]: unknown }) {
  return (
    <section className="fan-row" aria-label={ariaLabel}>
      {items.map((c) => (
        <a key={c.src.slice(-60) + c.alt} href={c.href}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={c.src} alt={c.alt} />
        </a>
      ))}
    </section>
  );
}
