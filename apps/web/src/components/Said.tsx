import { Fragment } from 'react';
/** A headline of more than one sentence. A line breaks between two sentences before it breaks inside one. */
export function Said({ children }: { children: string | (string | number)[] }) {
  const all = Array.isArray(children) ? children.join('') : children;
  return all.split(/(?<=[.?]) (?=\S)/).map((s, i) => (
    <Fragment key={i}>
      {i > 0 && ' '}
      <span className="said">{s}</span>
    </Fragment>
  ));
}
