'use client';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ANIMALS, cleanCode, COLORS, stickerName, type Animal, type Color } from '@/content/stickers';
import { ask, DOWN } from '@/lib/ask';
import { stillPlease, store } from '@/lib/env';
import type { ClubTicket, ClubView } from '@/lib/server/clubs';
import { gramWords, kwhWords, less, pct, ruleName, shown, yearly } from '@/lib/ticket';
import { Command } from './Copy';
import { Crowd } from './Crowd';
import { Hold } from './Hold';
import { LightAnimal } from './LightAnimal';
import { HowWeKnow } from './HowWeKnow';
import { Main } from './Main';
import { Meeting } from './Meeting';
import { Pin } from './Pin';
import { Sticker, StickerPicker } from './Sticker';
import { Veil } from './Veil';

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

/** `ready`: there was a database when the site was built, so the page is there at once and nothing jumps when the answer comes. */
export function Club({ ready }: { ready: boolean }) {
  const [on, setOn] = useState<'wait' | 'on' | 'off' | 'down'>(ready ? 'on' : 'wait');
  const [code, setCode] = useState('');
  useEffect(() => {
    // `#meeting` is a place on this page and not a club.
    const read = () => setCode(location.hash === '#meeting' ? '' : cleanCode(location.hash.slice(1)));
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
  if (on === 'wait')
    return (
      <>
        <Top animal="fox" lit={5} sample>
          <h1>Fix things together.</h1>
          <p className="big asks" aria-live="polite">
            Asking if clubs are open.
          </p>
        </Top>
        {/* Keeps the last lines of the page where they will be, so nothing jumps when the answer comes. */}
        <div className="sheetpage soon" />
      </>
    );
  if (on === 'off')
    return (
      <>
        <Top animal="fox" lit={5} sample>
          <h1>Fix things together.</h1>
          <p className="big asks">
            {process.env.NEXT_PUBLIC_HELPER
              ? 'Clubs are on the website. The helper only works with this computer.'
              : 'Clubs aren’t open yet. They need a small database, and this site doesn’t have one yet.'}
          </p>
        </Top>
        <div className="sheetpage">
          <section className="two">
            <div className="stack">
              <h2>What a club is</h2>
              <p>
                A page for a coding club, a class or a team. You open it with six letters and pick a color and an
                animal. Nobody types a name.
              </p>
            </div>
            <div className="stack">
              <h2>What works today</h2>
              <p>Everything else {process.env.NEXT_PUBLIC_HELPER ? 'here' : 'on this site'} works without them.</p>
              <p>
                <Link href="/scan" className="btn">
                  Find a fix to prove
                </Link>
              </p>
            </div>
          </section>
          <Meeting />
          <Veil />
        </div>
      </>
    );
  if (on === 'down')
    return (
      <Top animal="fox" lit={0}>
        <h1>Fix things together.</h1>
        <p className="askbox-bad" role="alert">
          {DOWN}
        </p>
      </Top>
    );
  return code.length === 6 ? <Board key={code} code={code} leave={leave} /> : <Door open={open} />;
}

/** The dark top of the page: words on one side, and the club's animal on the other. */
function Top({
  animal,
  color = 'yellow',
  lit,
  sample,
  children,
}: {
  animal: Animal;
  color?: Color;
  lit: number;
  sample?: boolean;
  children: ReactNode;
}) {
  return (
    <header className="sky sky-club" data-lights="" data-sky="dark">
      <div className="club-words">
        {children}
        <p className="quiet">
          Every proved fix lights one more of these. {sample && <span className="tag">Sample</span>}
        </p>
      </div>
      <div className="club-picture">
        <LightAnimal animal={animal} lit={lit} />
        <Pin color={color} animal={animal} />
      </div>
      <Veil />
    </header>
  );
}
function Door({ open }: { open: (code: string) => void }) {
  const [who, setWho] = useState<Who>({ color: 'yellow', animal: 'fox' }),
    [typed, setTyped] = useState(''),
    [said, say] = useState(''),
    [wrong, setWrong] = useState(''),
    [busy, setBusy] = useState(false),
    [last, setLast] = useState('');
  useEffect(() => {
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
      <Top animal={who.animal} color={who.color} lit={5} sample>
        <h1>Fix things together.</h1>
        <p className="big">For a coding club, a class or a team. No accounts, no names, no ranking.</p>
        <StickerPicker name="make" value={who} onChange={setWho} />
        <p>
          <Main aria-disabled={busy} onClick={make}>
            {busy ? 'Making it' : `Make a club as the ${stickerName(who).toLowerCase()}`}
          </Main>
        </p>
        <p aria-live="polite">{said}</p>
      </Top>
      <div className="sheetpage">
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
            <h2>Open a club</h2>
            <form
              className="stack"
              style={{ gap: 14 }}
              onSubmit={(e) => {
                e.preventDefault();
                const c = cleanCode(typed);
                if (c.length === 6) open(c);
                else setWrong('A club code has six letters.');
              }}
            >
              <label className="field">
                The six letters
                <input
                  className="text code-in"
                  value={typed}
                  onChange={(e) => {
                    setTyped(cleanCode(e.target.value));
                    setWrong('');
                  }}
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
              <p aria-live="polite">{wrong}</p>
            </form>
          </section>
          <Front />
        </div>
        <Crowd
          make={(w) => {
            setWho(w);
            scrollTo({ top: 0, behavior: stillPlease() ? 'instant' : 'smooth' });
            document.querySelector<HTMLElement>('.club-words .main')?.focus({ preventScroll: true });
          }}
        />
        <Meeting />
        <Shared />
        <Veil />
      </div>
    </>
  );
}

/** Tickets that people chose to show to everybody. */
function Shared() {
  const [list, set] = useState<ClubTicket[]>([]);
  useEffect(() => {
    void ask<{ tickets: ClubTicket[] }>('/api/tickets').then((r) => r.ok && set(r.value.tickets));
  }, []);
  if (!list.length) return null;
  return (
    <section className="stack">
      <h2>What others proved</h2>
      <ul className="tickets">
        {list.map((t) => (
          <Row key={t.id} t={t} by={null} />
        ))}
      </ul>
      <p>Shared by visitors. Somebody looked these over, but we can’t check the measurements.</p>
    </section>
  );
}
function Front() {
  const [t, setT] = useState(''),
    [said, say] = useState(''),
    busy = useRef(false);
  return (
    <form
      className="stack"
      style={{ gap: 14 }}
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy.current) return;
        if (!t.trim()) {
          say('Paste a ticket code first.');
          return;
        }
        busy.current = true;
        const r = await ask('/api/tickets', { ticket: t.trim() });
        busy.current = false;
        say(r.ok ? 'Thanks. Somebody checks it first, and then it shows on this page.' : r.words);
        if (r.ok) setT('');
      }}
    >
      <h2>
        <label htmlFor="front">Show a ticket to everybody</label>
      </h2>
      <p>
        Paste a ticket code. It has no names and no code in it. Somebody checks it first, and then everyone can see its
        numbers.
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
      <Top animal="fox" lit={0}>
        <p className={gone ? 'askbox-bad' : undefined} role={gone ? 'alert' : undefined}>
          {gone || 'Opening the club.'}
        </p>
        {gone && (
          <p>
            <button type="button" className="btn small" onClick={leave}>
              Try another code
            </button>
          </p>
        )}
      </Top>
    );
  const n = club.tickets.length;
  return (
    <>
      <Top animal={club.members[0]?.animal ?? 'fox'} color={club.members[0]?.color} lit={n}>
        {gone && (
          <p className="askbox-bad" role="alert">
            {gone} This is the club as we last saw it.
          </p>
        )}
        <h1 aria-label={`Club ${[...code].join(' ')}`}>
          Club <span className="clubcode">{code}</span>
        </h1>
        <p className="big">
          {n === 0 ? (
            'No proved fixes yet. The first one is still free.'
          ) : (
            <>
              {n} proved {n === 1 ? 'fix' : 'fixes'}. {n === 1 ? 'It saves' : 'Together they save'}{' '}
              {kwhWords(total.kl, total.kh)} a year. That’s {gramWords(total.gl, total.gh)} of CO₂.
            </>
          )}
        </p>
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
                We can’t see anyone’s computer, so somebody could make up measurements. How often each one runs is that
                person’s own answer.
              </dd>
            </dl>
          </HowWeKnow>
        </p>
      </Top>
      <div className="sheetpage">
        <section className="two wide">
          <div className="stack">
            <h2>Share it</h2>
            <p>Anyone with these six letters, or the link, can see this board and join.</p>
            <Command text={`${location.origin}/club#${code}`} />
            <p>
              <button type="button" className="how" onClick={leave}>
                Leave this page
              </button>
            </p>
          </div>
          <div className="stack">
            <h2>Members</h2>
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
              if (!ticket.trim()) say('Paste a ticket code first.');
              else if (await change({ do: 'add', key: mine.key, ticket: ticket.trim() }, 'Added.')) setTicket('');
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
        <Meeting />
        <Veil />
      </div>
    </>
  );
}

function Row({ t, by, remove }: { t: ClubTicket; by: Who | null; remove?: () => void }) {
  const s = shown(t),
    y = yearly(s);
  return (
    <li>
      {by && <Sticker {...by} size={72} peel={false} />}
      <div>
        <h3>{ruleName(t.rule)}</h3>
        <p className="num">
          {t.percent.middle >= 50 ? `${less(s.proof)}, ${pct(t.percent)} saved` : `${pct(t.percent)} less work`} in each
          run, on {t.machine}. That’s {gramWords(y.grams.low, y.grams.high)} of CO₂ a year.{' '}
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
