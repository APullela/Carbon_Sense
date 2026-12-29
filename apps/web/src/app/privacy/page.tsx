import type { Metadata } from 'next';
import { Page, Sky } from '@/components/Band';
import { Kept } from '@/components/Kept';
import { Pile, Piles } from '@/components/Pile';
import { Ripples } from '@/components/Ripples';
import { PRIVACY } from '@/content/privacy';
export const metadata: Metadata = {
  title: 'Privacy',
  description: 'What stays on your computer, the two things that can leave it, and what we never ask.',
};
export default function Privacy() {
  return (
    <Page
      sky={
        <Sky name="privacy">
          <Piles id="privacy">
            <h1>Your code stays on your computer.</h1>
            <figure>
              <div className="empty">
                <Pile n={0} />
                <Ripples />
              </div>
              <figcaption>
                <b className="num">0</b> lights. That’s everything we know about you.
              </figcaption>
            </figure>
          </Piles>
        </Sky>
      }
    >
      <dl className="qa">
        {PRIVACY.map((x) => (
          <div key={x.q}>
            <dt>
              <h2>{x.q}</h2>
            </dt>
            <dd>{x.a}</dd>
          </div>
        ))}
      </dl>
      <Kept />
    </Page>
  );
}
