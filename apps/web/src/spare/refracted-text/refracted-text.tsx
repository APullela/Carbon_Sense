/** Stands in for the glass letters of the laboratory (`src/lab`, not in this repo): the same word, with a plain edge. */
export function RefractedText({ text }: { text: string; [more: string]: unknown }) {
  return <span className="wordmark-still">{text}</span>;
}
