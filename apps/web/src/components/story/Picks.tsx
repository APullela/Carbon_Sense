import { repeats } from '@data/repeats.json';
import { GIVE } from '@/content/give';
import { Said } from '../Said';
const DO = ['Find a first issue', 'Measure a script', 'Fix a parser'],
  BEST = ['ClimateTriage', 'CodeCarbon', 'Electricity Maps'].map((n) => GIVE.find((g) => g.name === n)!);
/** Three places that need help this week, with one thing to do at each. The others are one press away. */
export function Picks() {
  return (
    <div className="picks">
      <h2 data-calm="">
        <Said>Want to do more? Start with one of these.</Said>
      </h2>
      <ol data-calm="26">
        {BEST.map((g, i) => (
          <li key={g.name}>
            <a href={g.url} target="_blank" rel="noreferrer">
              {DO[i]}
            </a>
            <p>
              <b>{g.name}.</b> {g.week}
            </p>
          </li>
        ))}
      </ol>
      <details data-calm="">
        <summary>More</summary>
        <ul>
          {GIVE.filter((g) => !BEST.includes(g)).map((g) => (
            <li key={g.name}>
              <a href={g.url} target="_blank" rel="noreferrer">
                {g.name}
              </a>{' '}
              {g.week}
            </li>
          ))}
        </ul>
      </details>
      <p className="lightkey" data-calm="">
        <b>The green leaves</b> are the {repeats.toLocaleString('en-US')} repeats a gate can stop.
      </p>
    </div>
  );
}
