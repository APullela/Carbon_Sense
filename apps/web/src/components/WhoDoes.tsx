/** The one step where the AI is, between the steps where it isn't. */
export function WhoDoes() {
  return (
    <ol className="steps4">
      <li>
        <b>Code finds</b> the repeats by comparing git’s own numbers for the files.
      </li>
      <li data-ai="">
        <b>AI reads</b> the check and says which jobs only look at files, and which do something in the world.
      </li>
      <li>
        <b>Code checks</b> that answer, then writes the lines itself.
      </li>
      <li>
        <b>You decide</b> whether they go into your project.
      </li>
    </ol>
  );
}
