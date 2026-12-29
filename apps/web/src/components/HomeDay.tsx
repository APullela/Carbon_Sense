'use client';
import { bestWindow, clock, hourOf } from '@cs/grid';
import { twoDigits } from '@cs/energy';
import type { CSSProperties } from 'react';
import { APPLIANCES } from '@/content/appliances';
import { tick } from '@/lib/sound';
import { bestStart } from './HomeTool';
type Hour = { at: string; grams: number };
const HOUR = 3600e3,
  middle = (v: number[]) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)]!;
/** Every machine at its own cleanest time, on one line of 24 hours. Press one to see it above. */
export function HomeDay({
  hours,
  mine,
  at,
  label,
  onPick,
}: {
  hours: readonly Hour[];
  mine: Record<string, { kwh: number; hours: number }>;
  at: string;
  label: string;
  onPick: (id: string) => void;
}) {
  const grams = hours.map((h) => h.grams),
    mid = middle(grams),
    rows = APPLIANCES.flatMap((a) => {
      const use = mine[a.id] ?? a;
      if (!(use.kwh > 0 && use.kwh <= 200 && use.hours > 0 && use.hours <= 24)) return [];
      const best = bestStart(hours, use.hours, a.awake);
      if (best.start < 0) return [];
      const now = bestWindow(grams, use.hours, use.hours)!.now,
        from = hours[best.start]!.at;
      return [
        {
          a,
          use,
          start: best.start,
          from: clock(from),
          to: clock(new Date(new Date(from).getTime() + use.hours * HOUR)),
          save: Math.max(0, use.kwh * (now - best.average)),
        },
      ];
    }),
    all = rows.reduce((n, r) => n + r.save, 0);
  return (
    <section className="day" id="day">
      <h2>Your whole day</h2>
      <p>
        Each machine at its cleanest time in the next 24 hours. The gray bars are the hours. A taller one is cleaner.
      </p>
      <div className="day-in">
        <div className="day-hours" aria-hidden="true">
          {hours.map((h, i) => (
            <i
              key={h.at}
              // The scale of the ring on the first page: 15% dirtier than the middle of the day to 15% cleaner. A flat day looks flat.
              style={{ '--up': Math.min(1, Math.max(0.06, 0.5 + (1 - h.grams / mid) / 0.3)) } as CSSProperties}
            >
              {i % 6 === 0 && <span>{i ? clock(h.at) : 'Now'}</span>}
            </i>
          ))}
        </div>
        <ul>
          {rows.map((r) => (
            <li key={r.a.id}>
              <button
                type="button"
                aria-pressed={r.a.id === at}
                onClick={() => {
                  onPick(r.a.id);
                  tick();
                }}
              >
                <b>{r.a.name}</b>
                <span className="day-line" aria-hidden="true">
                  {r.a.awake &&
                    hours.map((h, i) =>
                      hourOf(h.at) < 8 || hourOf(h.at) >= 22 ? (
                        <i key={h.at} className="day-sleep" style={{ left: `${(i / 24) * 100}%` }} />
                      ) : null,
                    )}
                  <i
                    className="day-run"
                    style={{ left: `${(r.start / 24) * 100}%`, width: `${(r.use.hours / 24) * 100}%` }}
                  />
                </span>
                <span className="day-when">
                  {r.from} to {r.to}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <p>
        {all >= 1
          ? `Once each, that’s about ${twoDigits(all)} grams of CO₂ less than starting them all now. `
          : 'Right now is as clean as it gets, so there’s nothing to gain by waiting. '}
        <span className="tag">{label}</span>
      </p>
      <p className="quiet">
        Striped hours are when most people sleep. We don’t start a machine then that needs somebody awake.
      </p>
    </section>
  );
}
