import type { Metadata } from 'next';
import { Page } from '@/components/Band';
import { PRIVACY } from '@/content/privacy';
export const metadata: Metadata = { title: 'Privacy' };
export default function Privacy() {
  return (
    <Page
      word="Privacy"
      color="var(--color-mint)"
      lead="Your code stays on your computer, and we don’t want to know who you are."
    >
      <dl className="qa">
        {PRIVACY.map((x) => (
          <div key={x.q}>
            <dt>
              <h2 style={{ fontSize: 28 }}>{x.q}</h2>
            </dt>
            <dd>{x.a}</dd>
          </div>
        ))}
      </dl>
    </Page>
  );
}
