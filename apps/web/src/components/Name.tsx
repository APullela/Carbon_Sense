import { Fragment } from 'react';
/** Where a name may break. */
export const parts = (of: string) => of.split(/(?<=[_\-./])|(?<=[a-z])(?=[A-Z])/);
/** A project's or a file's name. When it's too long for one line it breaks between its words: Yahtzee-Display.java and not YahtzeeDispla-y.java. */
export function Name({ of }: { of: string }) {
  return (
    <bdi translate="no">
      {parts(of).map((x, i) => (
        <Fragment key={i}>
          {i > 0 && <wbr />}
          {x}
        </Fragment>
      ))}
    </bdi>
  );
}
