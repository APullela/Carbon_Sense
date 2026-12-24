import type { Metadata } from 'next';
import Link from 'next/link';
import { Page } from '@/components/Band';
import { LessonPicture } from '@/components/LessonPicture';
import { CHECKED, LESSONS } from '@/content/learn';
export const metadata: Metadata = {
  title: 'Learn',
  description: 'Five short lessons about computers and the power they use. Each takes less than a minute.',
};
export default function Learn() {
  return (
    <Page word="Learn" lead="Five short lessons. Each one takes less than a minute, and ends with something to try.">
      <nav aria-label="Lessons">
        <ol className="lessonlist">
          {LESSONS.map((l) => (
            <li key={l.id}>
              <a href={`#${l.id}`}>{l.title}</a>
            </li>
          ))}
        </ol>
      </nav>
      {LESSONS.map((l, i) => (
        <article key={l.id} id={l.id} className={`lesson ${i % 2 ? 'night' : ''}`} data-side={i % 2 ? 'right' : 'left'}>
          <h2 className="word" style={{ background: l.color }}>
            <LessonPicture n={i} />
            <span>{l.title}</span>
          </h2>
          <div className="stack">
            {
              <div style={{ fontSize: 23 }}>
                {l.words.map((w) => (
                  <p key={w}>{w}</p>
                ))}
              </div>
            }
            <div className="line" style={{ alignItems: 'center', gap: 20 }}>
              <Link href={l.try.href} className="btn small">
                {l.try.label}
              </Link>
              <span style={{ fontWeight: 650 }}>{l.try.text}</span>
            </div>
            <p className="hint">
              Checked {CHECKED}.{' '}
              {l.sources.map((s, k) => (
                <span key={s.url}>
                  {k > 0 && ' and '}
                  <a href={s.url}>{s.name}</a>
                </span>
              ))}
            </p>
          </div>
        </article>
      ))}
    </Page>
  );
}
