'use client';
import { clock, day } from '@cs/grid';
import { gridCell, labelOf } from '@/lib/grid';
import { useCell } from '@/lib/use';
export function NowLine() {
  const s = useCell(gridCell);
  return (
    <p className="num">
      <b style={{ fontSize: 64, lineHeight: 1, fontWeight: 800 }}>{Math.round(s.grid.now.grams)}</b> g per kWh,{' '}
      {day(s.grid.madeAt)} at {clock(s.grid.madeAt)} <span className="tag">{labelOf(s)}</span>
    </p>
  );
}
