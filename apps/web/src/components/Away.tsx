'use client';
import { virginiaAhead } from '@cs/grid';
import { useSyncExternalStore } from 'react';
const never = () => () => {};
/** Every hour on this site is Virginia's. Whoever's clock says something else is told so. */
export function Away() {
  const m = useSyncExternalStore(
    never,
    () => {
      const d = new Date();
      return virginiaAhead(d, d.getTimezoneOffset());
    },
    () => 0,
  );
  if (!m) return null;
  const n = Math.abs(m) / 60;
  return (
    <>
      The hours are Virginia time, {n} {n === 1 ? 'hour' : 'hours'} {m > 0 ? 'ahead of' : 'behind'} yours.{' '}
    </>
  );
}
