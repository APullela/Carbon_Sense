'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { MEETING, readMeeting, STEPS, where, type Meeting } from '@/content/meeting';
import { store } from '@/lib/env';

/** While a club's meeting runs, its clock goes along in a corner of the other pages. The talk has the whole window. */
export function MeetingSign() {
  const path = usePathname(),
    [plan, setPlan] = useState<Meeting | null>(null),
    [now, setNow] = useState(0);
  useEffect(() => {
    const t = Date.now(),
      m = readMeeting(store.get(MEETING), t);
    setNow(t);
    setPlan(m.from && path !== '/club' && path !== '/demo' ? m : null);
  }, [path]);
  const at = plan && where(plan.length, plan.ran + Math.max(0, now - plan.from)),
    over = at?.step === STEPS.length;
  useEffect(() => {
    if (!plan || over) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [plan, over]);
  if (!at) return null;
  return (
    <Link href="/club#meeting" prefetch={false} className="meet-sign">
      <i aria-hidden="true" />
      <span className="vh">Your meeting: </span>
      <span>{over ? 'Time is up' : STEPS[at.step]!.name}</span>
      {!over && (
        <b className="num">
          {Math.floor(at.left / 60)}:{String(at.left % 60).padStart(2, '0')}
        </b>
      )}
    </Link>
  );
}
