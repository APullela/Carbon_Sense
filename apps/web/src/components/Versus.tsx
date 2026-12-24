/** Two bars, drawn to scale from zero, so a small difference looks small. */
export type Side = { grams: number; name: string };
export function Versus({ a, b }: { a: Side; b: Side }) {
  const top = Math.max(a.grams, b.grams, 1),
    cleaner = a.grams <= b.grams ? a : b;
  return (
    <figure className="versus">
      <div role="img" aria-label={`${a.name}, ${Math.round(a.grams)} grams. ${b.name}, ${Math.round(b.grams)} grams.`}>
        {[a, b].map((s, i) => (
          <div key={i} className="versus-one" aria-hidden="true">
            <b className="num">{Math.round(s.grams)} g</b>
            <i data-clean={s === cleaner || undefined} style={{ height: `${(s.grams / top) * 200}px` }} />
            <span>{s.name}</span>
          </div>
        ))}
      </div>
      <figcaption>Drawn to scale, from zero.</figcaption>
    </figure>
  );
}
