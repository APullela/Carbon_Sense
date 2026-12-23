'use client';
import { useEffect } from 'react';
import { refresh } from '@/lib/grid';
/** Swaps the last good numbers for new ones when they arrive. */
export function Fresh() {
  useEffect(() => refresh(), []);
  return null;
}
