import type { Metadata } from 'next';
import { Page } from '@/components/Band';
import { PRIVACY } from '@/content/privacy';
export const metadata: Metadata = {
  title: 'Privacy',
  description: 'What stays on your computer, the two things that can leave it, and what we never ask.',
};
export default function Privacy() {
  return (
    <Page word="Privacy" lead="Your code stays on your computer, and we don’t want to know who you are.">
      {/* The one exception to the first answer is the part to notice, so it burns. */}
      {(
        [
          ['', 0, 1],
          ['night burn', 1, 2],
          ['', 2, 5],
          ['night', 5, 9],
        ] as const
      ).map(([look, from, to]) => (
        <dl key={from} className={`qa ${look}`}>
          {PRIVACY.slice(from, to).map((x) => (
            <div key={x.q}>
              <dt>
                <h2 style={{ fontSize: 28 }}>{x.q}</h2>
              </dt>
              <dd>{x.a}</dd>
            </div>
          ))}
        </dl>
      ))}
    </Page>
  );
}
