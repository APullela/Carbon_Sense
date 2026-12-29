'use client';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import study from '@data/repeats.json';
import { projectOf } from '@cs/repeats';
import { LESSONS } from '@/content/learn';
type Item = { say: string; more: string; to: string; words?: string };
const PAGES: Item[] = [
    { say: 'Repeats', more: 'Which checks did a project run twice?', to: '/repeats', words: 'github project gate' },
    { say: 'Projects on one line', more: 'Which of them repeat most', to: '/repeats#stand' },
    { say: 'Two projects side by side', more: 'Compare any two of the ones we read', to: '/repeats#versus' },
    {
      say: 'A year of repeats',
      more: 'Two sliders: how much time could your project lose?',
      to: '/repeats#wait',
      words: 'calculator hours days',
    },
    { say: 'Write a gate', more: 'Two lines that stop repeats', to: '/repeats#gate', words: 'ai groq safe skip' },
    {
      say: 'Scan code',
      more: 'Drop a folder. Its waste lights up',
      to: '/scan',
      words: 'files python javascript java',
    },
    { say: 'Clean hours', more: 'When is Virginia’s power cleanest?', to: '/clean-hours', words: 'cron calendar grid' },
    { say: 'At home', more: 'The best hour for the dishwasher', to: '/home', words: 'dryer car washing' },
    {
      say: 'What the scanner looks for',
      more: '13 patterns, each with a small example',
      to: '/scan#looks',
      words: 'rules code waste better',
    },
    { say: 'Your whole day', more: 'Every machine at its cleanest time', to: '/home#day', words: 'home plan hours' },
    { say: 'Learn', more: 'Five questions to play with', to: '/learn', words: 'lessons school' },
    { say: 'Quiz', more: 'Five questions about the five lessons', to: '/learn#quiz', words: 'test game' },
    {
      say: 'Be the gate',
      more: 'A game: run the check, or skip it?',
      to: '/learn#be-the-gate',
      words: 'play game skip',
    },
    { say: 'How we know', more: 'Every number and where it comes from', to: '/how-we-know', words: 'sources method' },
    { say: 'Demo', more: 'The whole idea in 90 seconds', to: '/demo', words: 'slides talk' },
    { say: 'Clubs', more: 'Fix things together', to: '/club', words: 'team class sticker animal' },
    {
      say: 'Run your first meeting',
      more: 'A clock for a club or a class',
      to: '/club#meeting',
      words: 'timer lesson plan teacher print sheet paper',
    },
    { say: 'About', more: 'Who made this, and what uses AI', to: '/about' },
    { say: 'Privacy', more: 'What stays on your computer', to: '/privacy' },
    {
      say: 'What this browser remembers',
      more: 'See it, and forget it',
      to: '/privacy#kept',
      words: 'delete clear data',
    },
    {
      say: 'Can you count the repeats?',
      more: 'Dots behind ribbed glass',
      to: '/about#glass',
      words: 'picture play look',
    },
    { say: 'Start', more: 'The first page', to: '/' },
  ],
  ALL: Item[] = [
    ...PAGES,
    ...LESSONS.map((l) => ({ say: l.title, more: 'A lesson', to: `/learn#${l.id}` })),
    ...study.list
      .filter((p) => p.checks)
      .map((p) => ({
        say: p.repo,
        more: `${p.repeats.toLocaleString('en-US')} of ${p.checks.toLocaleString('en-US')} checks were repeats when we counted`,
        to: `/repeats?of=${p.repo}`,
        words: 'project',
      })),
  ];
const plain = (s: string) => s.toLowerCase().replaceAll('’', "'");
/** Every word somebody typed has to be in it. What begins with it comes first. */
export const find = (text: string): Item[] => {
  const words = plain(text).trim().split(/\s+/).filter(Boolean);
  if (!words.length) return PAGES;
  const own = projectOf(text.trim()),
    hits = ALL.filter((i) => {
      const all = plain(`${i.say} ${i.more} ${i.words ?? ''}`);
      return words.every((w) => all.includes(w));
    }).sort((a, b) => +plain(b.say).startsWith(words[0]!) - +plain(a.say).startsWith(words[0]!));
  if (own && !hits.some((h) => plain(h.say) === plain(own)))
    hits.push({ say: own, more: 'Look it up on GitHub now', to: `/repeats?of=${own}` });
  return hits.slice(0, 12);
};
/** Finds every page, lesson and project from one box. It is fetched when somebody opens it for the first time. */
export function Find({ onGo, onClose }: { onGo: (to: string) => void; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null),
    list = useRef<HTMLUListElement>(null),
    [text, type] = useState(''),
    [at, setAt] = useState(0),
    id = useId(),
    hits = useMemo(() => find(text), [text]);
  useEffect(() => {
    const el = box.current!;
    if (!el.open) el.showModal();
  }, []);
  useEffect(() => {
    list.current?.children[at]?.scrollIntoView({ block: 'nearest' });
  }, [at]);
  const go = (i: Item | undefined) => {
    if (!i) return;
    box.current?.close();
    onGo(i.to);
  };
  return (
    <dialog
      ref={box}
      className="sheet find"
      aria-label="Find anything"
      data-flat=""
      onClose={onClose}
      onClick={(e) => {
        if (e.target === box.current) box.current.close();
      }}
    >
      <input
        type="text"
        role="combobox"
        aria-label="Find a page, a lesson or a project"
        aria-expanded="true"
        aria-controls={`${id}-list`}
        aria-activedescendant={hits.length ? `${id}-${at}` : undefined}
        placeholder="A page, a lesson or a project"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        autoFocus
        value={text}
        onChange={(e) => {
          type(e.target.value);
          setAt(0);
        }}
        onKeyDown={(e) => {
          const by = { ArrowDown: 1, ArrowUp: -1 }[e.key];
          if (by && hits.length) {
            e.preventDefault();
            setAt((at + by + hits.length) % hits.length);
          } else if (e.key === 'Enter') {
            e.preventDefault();
            go(hits[at]);
          }
        }}
      />
      <ul ref={list} id={`${id}-list`} role="listbox" aria-label="Found">
        {hits.map((h, n) => (
          <li
            key={h.to + h.say}
            id={`${id}-${n}`}
            role="option"
            aria-selected={n === at}
            onPointerMove={() => setAt(n)}
            onClick={() => go(h)}
          >
            <b translate={h.say.includes('/') ? 'no' : undefined}>{h.say}</b>
            <span>{h.more}</span>
          </li>
        ))}
      </ul>
      <p role="status">
        {hits.length ? '' : 'Nothing here is called that. Type owner/project to look up any public project on GitHub.'}
      </p>
    </dialog>
  );
}
