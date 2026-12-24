'use client';
import { clock, day, weekday, type Hour } from '@cs/grid';
import { aheadLabel, gridCell, nowOf } from '@/lib/grid';
import { useCell } from '@/lib/use';
import { HowWeKnow } from './HowWeKnow';
import { Strip, Stretched } from './Strip';
export function GridTable({ hours, label }: { hours?: Hour[]; label?: string }) {
  const s = useCell(gridCell),
    list = hours ?? s.grid.next24,
    v = list.map((h) => h.grams),
    lo = Math.min(...v),
    hi = Math.max(...v);
  return (
    <table className="plain">
      <caption className="vh">Grams of CO₂ per kWh for the next {list.length > 24 ? 'three days' : '24 hours'}</caption>
      <thead>
        <tr>
          <th scope="col">Hour</th>
          <th scope="col">Grams per kWh</th>
          <th scope="col">Note</th>
        </tr>
      </thead>
      <tbody>
        {list.map((h) => (
          <tr key={h.at}>
            <td>
              {list.length > 24 && `${weekday(h.at)}, `}
              {clock(h.at)}
            </td>
            <td className="num">{Math.round(h.grams)}</td>
            <td>{h.grams === lo ? 'Cleanest' : h.grams === hi ? 'Dirtiest' : (label ?? aheadLabel(s))}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
/** The day ahead as a chart, with the same numbers in a table under it. */
export function NextDay() {
  const s = useCell(gridCell);
  return (
    <div className="stack">
      <h2>The next 24 hours</h2>
      <Strip grid={s.grid} />
      <Stretched grid={s.grid} />
      <p>
        <span className="tag">{aheadLabel(s)}</span>
      </p>
      <details>
        <summary style={{ fontWeight: 700 }}>Show it as a table</summary>
        <div style={{ marginTop: 12 }}>
          <GridTable />
        </div>
      </details>
    </div>
  );
}
export function GridWhy() {
  const s = useCell(gridCell),
    n = nowOf(s);
  return (
    <HowWeKnow title={`${Math.round(n.grams)}\u00a0g per kWh`}>
      <p>
        <span className="tag">{n.label}</span>
      </p>
      <dl>
        <dt>Where it comes from</dt>
        <dd>
          An API for Virginia by the 804 Hacks CarbonSense team. It says itself that this number is an estimate from a
          model, not a reading from the grid.
        </dd>
        <dt>When</dt>
        <dd>
          {day(s.grid.madeAt)}, {clock(s.grid.madeAt)}, Virginia time. We ask once in each hour.
        </dd>
        <dt>What it means</dt>
        <dd>Making one kilowatt-hour right now puts about {Math.round(n.grams)} grams of CO₂ in the air.</dd>
        <dt>Why the fuels don’t add up to it</dt>
        <dd>
          Our API gives the same mix of fuels every time we ask, so read “What powers it in Virginia” as a typical day.
          It doesn’t explain this hour’s number.
        </dd>
        <dt>Why the hills look so big</dt>
        <dd>
          The coaster and the charts start at the cleanest hour, not at zero. The real differences are smaller than they
          look, so read the numbers too.
        </dd>
        <dt>What could be wrong</dt>
        <dd>
          {n.other !== null &&
            `The API has a second number for this hour, ${Math.round(n.other)} grams, from another model. We use its forecast, because every choice here compares one hour with another. `}
          Nobody has checked the forecast against what really happened, so we can’t tell you its usual error. Moving a
          job to a cleaner hour lowers its share of the average. What it really changes depends on which power plant
          turns down, and only the grid operator can see that.
        </dd>
      </dl>
      <h3 style={{ fontSize: 22, fontWeight: 750, margin: '20px 0 6px' }}>The next 24 hours as a table</h3>
      <GridTable />
    </HowWeKnow>
  );
}
