/** Stands in for the flying pictures of the laboratory (`src/lab`, not in this repo), and for everybody who asked for less motion: the same pictures, lying still. */
export function DepthField({ images }: { images: readonly string[]; [more: string]: unknown }) {
  return (
    <div className="crowd-wall">
      {images.map((src) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={src} src={src} alt="" />
      ))}
    </div>
  );
}
