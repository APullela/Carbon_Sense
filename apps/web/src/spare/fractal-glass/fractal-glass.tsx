/** Stands in for the ribbed glass of the laboratory (`src/lab`, not in this repo): the picture under a soft blur. */
export function FractalGlass({ src, alt }: { src: string; alt: string; [more: string]: unknown }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="glass-soft" src={src} alt={alt} />;
}
