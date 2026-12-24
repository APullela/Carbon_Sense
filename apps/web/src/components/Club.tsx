'use client';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ANIMALS, cleanCode, COLORS, stickerName, type Animal, type Color } from '@/content/stickers';
import { ask, DOWN } from '@/lib/ask';
import { store } from '@/lib/env';
import type { ClubTicket, ClubView } from '@/lib/server/clubs';
import { gramWords, kwhWords, less, pct, ruleName, shown, yearly } from '@/lib/ticket';
import { Comb } from './Comb';
import { Command } from './Copy';
import { Hold } from './Hold';
import { HowWeKnow } from './HowWeKnow';
import { Sticker, StickerPicker } from './Sticker';

type Who = { color: Color; animal: Animal };
type Mine = { key: string; owner?: string; sticker: Who };
const mineOf = (code: string): Mine | null => {
  try {
    return JSON.parse(store.get(`cs-club:${code}`) ?? 'null') as Mine | null;
  } catch {
    return null;
  }
};
const pickAny = (): Who => ({
  color: (Object.keys(COLORS) as Color[])[Math.floor(Math.random() * 6)]!,
  animal: (Object.keys(ANIMALS) as Animal[])[Math.floor(Math.random() * 8)]!,
});

export function Club() {
  const [on, setOn] = useState<'wait' | 'on' | 'off' | 'down'>('wait');
  const [code, setCode] = useState('');
  useEffect(() => {
    const read = () => setCode(cleanCode(location.hash.slice(1)));
    read();
    addEventListener('hashchange', read);
    void ask<{ on: boolean }>('/api/club').then((r) =>
      setOn(r.ok ? (r.value.on ? 'on' : 'off') : r.status === 404 ? 'off' : 'down'),
    );
    return () => removeEventListener('hashchange', read);
  }, []);
  const open = useCallback((c: string) => {
    location.hash = c;
    store.set('cs-club', c);
    window.scrollTo(0, 0);
  }, []);
  const leave = useCallback(() => {
    history.replaceState(null, '', location.pathname);
    store.set('cs-club', '');
    setCode('');
  }, []);
  if (on === 'wait') return <p aria-live="polite">Asking if clubs are open.</p>;
  if (on === 'off')
    return (
      <div className="two">
        <section className="stack">
          <h2>Clubs aren’t open yet</h2>
          <p>They need a small database, and this site doesn’t have one yet. Everything else here works without it.</p>
          <p>
            A club is a page for a coding club, a class or a team. You open it with six letters and pick a sticker.
            Nobody types a name.
          </p>
          <p>If you opened this from the helper, look at the Clubs page on the website instead.</p>
          <p>
            <Link href="/scan">Find a fix to prove</Link>
          </p>
        </section>
        <section className="stack">
          <Example />
        </section>
      </div>
    );
  if (on === 'down')
    return (
      <p className="warn" role="alert">
        {DOWN}
      </p>
    );
  return code.length === 6 ? <Board key={code} code={code} leave={leave} /> : <Door open={open} />;
}

/** Made up, to show what a club looks like. The page says Sample next to it. */
const LOOKS: Who[] = [
  { color: 'yellow', animal: 'owl' },
  { color: 'blue', animal: 'crab' },
  { color: 'yellow', animal: 'owl' },
  { color: 'white', animal: 'fox' },
  { color: 'blue', animal: 'crab' },
];
const Example = () => (
  <>
    <Comb cells={LOOKS} words="What a club can look like: a honeycomb with five cells filled by three stickers." />
    <p>
      <span className="tag">Sample</span> Every proved fix fills a cell with its owner’s sticker.
    </p>
  </>
);
function Door({ open }: { open: (code: string) => void }) {
  const [who, setWho] = useState<Who>({ color: 'yellow', animal: 'fox' }),
    [typed, setTyped] = useState(''),
    [said, say] = useState(''),
    [busy, setBusy] = useState(false),
    [last, setLast] = useState('');
  useEffect(() => {
    setWho(pickAny());
    setLast(cleanCode(store.get('cs-club') ?? ''));
  }, []);
  const make = async () => {
    if (busy) return;
    setBusy(true);
    const r = await ask<{ code: string; key: string; owner: string }>('/api/club', { sticker: who });
    setBusy(false);
    if (!r.ok) {
      say(r.words);
      return;
    }
    store.set(
      `cs-club:${r.value.code}`,
      JSON.stringify({ key: r.value.key, owner: r.value.owner, sticker: who } satisfies Mine),
    );
    open(r.value.code);
  };
  return (
    <>
      {last.length === 6 && (
        <p className="good">
          You were in club {last}.{' '}
          <button type="button" className="how" onClick={() => open(last)}>
            Go back to it
          </button>
        </p>
      )}
      <div className="two">
        <section className="stack">
          <h2>Start a club</h2>
          <p>For a coding club, a class or a hackathon team. You get a code with six letters to share.</p>
          <div className="line" style={{ gap: 24, alignItems: 'center' }}>
            <Sticker {...who} size={150} />
            <p style={{ flex: '1 1 200px' }}>
              You’re the <b>{stickerName(who).toLowerCase()}</b>. Nobody types a name here.
            </p>
          </div>
          <StickerPicker name="make" value={who} onChange={setWho} />
          <p>
            <button type="button" className="btn" aria-disabled={busy} onClick={make}>
              {busy ? 'Making it' : 'Make the club'}
            </button>
          </p>
        </section>
        <section className="stack">
          <h2>Open a club</h2>
          <form
            className="stack"
            style={{ gap: 14 }}
            onSubmit={(e) => {
              e.preventDefault();
              const c = cleanCode(typed);
              if (c.length === 6) open(c);
              else say('A club code has six letters.');
            }}
          >
            <label className="field">
              The six letters
              <input
                className="text code-in"
                value={typed}
                onChange={(e) => setTyped(cleanCode(e.target.value))}
                maxLength={12}
                spellCheck={false}
                autoCapitalize="characters"
                autoComplete="off"
              />
            </label>
            <p>
              <button type="submit" className="btn" data-kind="line">
                Open it
              </button>
            </p>
          </form>
          <p aria-live="polite">{said}</p>
          <Example />
        </section>
      </div>
      <Front />
    </>
  );
}

function Front() {
  const [t, setT] = useState(''),
    [said, say] = useState('');
  return (
    <form
      className="stack night burn"
      style={{ gap: 14 }}
      onSubmit={async (e) => {
        e.preventDefault();
        if (!t.trim()) return;
        const r = await ask('/api/tickets', { ticket: t.trim() });
        say(r.ok ? 'Thanks. The site’s owner looks at it first, and then it can show on the front page.' : r.words);
        if (r.ok) setT('');
      }}
    >
      <h2>
        <label htmlFor="front">Or show a ticket on the front page</label>
      </h2>
      <p>
        Paste a ticket code. It has no names and no code in it. The site’s owner looks at it first, and then everyone
        can see its numbers.
      </p>
      <div className="line">
        <input
          id="front"
          className="text"
          value={t}
          onChange={(e) => setT(e.target.value)}
          placeholder="CS1."
          spellCheck={false}
          autoComplete="off"
        />
        <button type="submit" className="btn small">
          Send it
        </button>
      </div>
      <p aria-live="polite">{said}</p>
    </form>
  );
}

function Board({ code, leave }: { code: string; leave: () => void }) {
  const [club, setClub] = useState<ClubView | null>(null),
    [gone, setGone] = useState(''),
    [mine, setMine] = useState<Mine | null>(null),
    [said, say] = useState(''),
    [ticket, setTicket] = useState(''),
    [who, setWho] = useState<Who>({ color: 'yellow', animal: 'fox' }),
    busy = useRef(false);
  const load = useCallback(async () => {
    const r = await ask<ClubView>(`/api/club/${code}`);
    if (r.ok) {
      setClub(r.value);
      setGone('');
    } else setGone(r.words);
  }, [code]);
  useEffect(() => {
    setMine(mineOf(code));
    setWho(pickAny());
    void load();
    const t = setInterval(() => {
      if (document.visibilityState === 'visible') void load();
    }, 30_000);
    return () => clearInterval(t);
  }, [code, load]);
  /** One change at a time, so pressing twice can't do it twice. */
  const change = async <T,>(body: { do: string; [k: string]: unknown }, words: string) => {
    if (busy.current) return null;
    busy.current = true;
    const r = await ask<T>(`/api/club/${code}`, body);
    busy.current = false;
    say(r.ok ? words : r.words);
    if (r.ok && body.do !== 'remove-club') await load();
    return r.ok ? r.value : null;
  };
  const total = useMemo(
    () =>
      (club?.tickets ?? [])
        .map((t) => yearly(shown(t)))
        .reduce(
          (a, y) => ({ kl: a.kl + y.kwh.low, kh: a.kh + y.kwh.high, gl: a.gl + y.grams.low, gh: a.gh + y.grams.high }),
          { kl: 0, kh: 0, gl: 0, gh: 0 },
        ),
    [club],
  );
  if (!club)
    return (
      <section className="stack">
        <p className={gone ? 'warn' : undefined} role={gone ? 'alert' : undefined}>
          {gone || 'Opening the club.'}
        </p>
        {gone && (
          <p>
            <button type="button" className="btn small" onClick={leave}>
              Try another code
            </button>
          </p>
        )}
      </section>
    );
  const n = club.tickets.length;
  return (
    <>
      {gone && (
        <p className="warn" role="alert">
          {gone} This is the club as we last saw it.
        </p>
      )}
      <section className="two wide">
        <div className="stack">
          <h2 className="repo clubcode" aria-label={`Club code ${[...code].join(' ')}`}>
            {code}
          </h2>
          <p>Share these six letters, or the link. Anyone who has them can see this board and join.</p>
          <Command text={`${location.origin}/club#${code}`} />
          <p>
            <button type="button" className="how" onClick={leave}>
              Leave this page
            </button>
          </p>
        </div>
        <div className="stack">
          <h2>{n === 0 ? 'No proved fixes yet' : `${n} proved ${n === 1 ? 'fix' : 'fixes'}`}</h2>
          {n > 0 && (
            <p style={{ fontSize: 26, fontWeight: 700 }} className="num">
              Together they save {kwhWords(total.kl, total.kh)} a year. That’s {gramWords(total.gl, total.gh)} of CO₂.
            </p>
          )}
          <Comb
            cells={[...club.tickets].reverse().map((t) => t.by)}
            words={`A honeycomb with ${n} filled ${n === 1 ? 'cell' : 'cells'}, one for each proved fix.`}
          />
          {n === 0 && <p>Every proved fix fills a cell with its owner’s sticker. The first one is still free.</p>}
          <p hidden={n === 0}>
            <span className="tag">Estimate</span>{' '}
            <HowWeKnow title="The club’s total">
              <dl>
                <dt>The formula</dt>
                <dd>
                  Energy saved in one run × runs in a year, added up for {n} {n === 1 ? 'ticket' : 'tickets'}. CO₂ uses
                  EPA’s yearly average for our region, 270 grams for each kWh.
                </dd>
                <dt>What we check</dt>
                <dd>
                  Our server works every answer out again from the 24 measurements in the ticket, and only takes proved
                  ones. The same fix can’t count twice.
                </dd>
                <dt>What could be wrong</dt>
                <dd>
                  We can’t see anyone’s computer, so somebody could make up measurements. How often each one runs is
                  that person’s own answer.
                </dd>
              </dl>
            </HowWeKnow>
          </p>
          <ul className="stickers" aria-label="Members">
            {club.members.map((m) => (
              <li key={stickerName(m)}>
                <Sticker color={m.color} animal={m.animal} />
                {mine?.owner && stickerName(m) !== stickerName(mine.sticker) && (
                  <button
                    type="button"
                    className="how"
                    onClick={() => void change({ do: 'remove-member', key: mine.owner, id: m.id }, 'Removed.')}
                  >
                    Remove<span className="vh"> the {stickerName(m).toLowerCase()}</span>
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      </section>
      {!mine ? (
        <section className="box fillc stack">
          <h2>Join in</h2>
          <div className="line" style={{ gap: 24, alignItems: 'center' }}>
            <Sticker {...who} size={130} />
            <div style={{ flex: '1 1 300px' }}>
              <StickerPicker name="join" value={who} onChange={setWho} />
            </div>
          </div>
          <p>
            <button
              type="button"
              className="btn"
              onClick={async () => {
                const r = await change<{ key: string }>({ do: 'join', sticker: who }, 'You’re in.');
                if (r) {
                  const m = { key: r.key, sticker: who };
                  store.set(`cs-club:${code}`, JSON.stringify(m));
                  setMine(m);
                  requestAnimationFrame(() => document.getElementById('addticket')?.focus({ preventScroll: true }));
                }
              }}
            >
              Join as the {stickerName(who).toLowerCase()}
            </button>
          </p>
        </section>
      ) : (
        <form
          className="box fillc stack"
          onSubmit={async (e) => {
            e.preventDefault();
            if (ticket.trim() && (await change({ do: 'add', key: mine.key, ticket: ticket.trim() }, 'Added.')))
              setTicket('');
          }}
        >
          <h2 id="addticket" tabIndex={-1}>
            <label htmlFor="ticket">Add a ticket</label>
          </h2>
          <p>
            Prove a fix on the <Link href="/scan">Scan page</Link>, tear off the ticket and copy its code. You’re the{' '}
            {stickerName(mine.sticker).toLowerCase()} here.
          </p>
          <div className="line">
            <input
              id="ticket"
              className="text"
              value={ticket}
              onChange={(e) => setTicket(e.target.value)}
              placeholder="CS1."
              spellCheck={false}
              autoComplete="off"
            />
            <button type="submit" className="btn small">
              Add it
            </button>
          </div>
        </form>
      )}
      <p aria-live="polite">{said}</p>
      {n > 0 && (
        <section>
          <h2>The tickets</h2>
          <ul className="tickets">
            {club.tickets.map((t) => (
              <Row
                key={t.id}
                t={t}
                by={t.by}
                remove={
                  mine?.owner
                    ? () => void change({ do: 'remove-ticket', key: mine.owner, id: t.id }, 'Removed.')
                    : undefined
                }
              />
            ))}
          </ul>
        </section>
      )}
      <section className="stack">
        <p className="hint">
          A club deletes itself, with everything in it, a year after its last visit. We don’t rank people here.{' '}
          {mine && !mine.owner && 'Whoever made the club can remove tickets.'}
        </p>
        {mine?.owner && (
          <div className="line" style={{ alignItems: 'center' }}>
            <Hold
              onDone={async () => {
                if (await change({ do: 'remove-club', key: mine.owner }, 'Deleted.')) leave();
              }}
            >
              Hold to delete this club
            </Hold>
            <span>This removes it for everyone, for good.</span>
          </div>
        )}
      </section>
    </>
  );
}

function Row({ t, by, remove }: { t: ClubTicket; by: Who | null; remove?: () => void }) {
  const s = shown(t),
    y = yearly(s);
  return (
    <li>
      {by ? <Sticker {...by} size={72} peel={false} /> : <span style={{ width: 72 }} />}
      <div>
        <h3>{ruleName(t.rule)}</h3>
        <p className="num">
          {less(s.proof)}. {pct(t.percent)} saved in each run, on {t.machine}. That’s{' '}
          {gramWords(y.grams.low, y.grams.high)} of CO₂ a year.{' '}
          <span className="tag">{t.how === 'measured' ? 'Measured' : 'Estimated'}</span>
        </p>
      </div>
      {remove && (
        <button type="button" className="btn small" data-kind="line" onClick={remove}>
          Remove
        </button>
      )}
    </li>
  );
}
