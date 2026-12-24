import type { Metadata } from 'next';
import { Page } from '@/components/Band';
import { PRIVACY } from '@/content/privacy';
export const metadata: Metadata = { title: 'Privacy' };
export default function Privacy() {
  return (
    <Page word="Privacy" lead="Your code stays on your computer, and we don’t want to know who you are.">
      {[PRIVACY.slice(0, 2), PRIVACY.slice(2, 5), PRIVACY.slice(5)].map((part, i) => (
        <dl key={part[0]!.q} className={`qa ${i === 1 ? 'night' : ''}`}>
          {part.map((x) => (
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
