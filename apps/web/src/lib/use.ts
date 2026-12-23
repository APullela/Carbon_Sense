'use client';
import { useSyncExternalStore } from 'react';
import type { cell } from './env';
export function useCell<T>(c: ReturnType<typeof cell<T>>, first?: T): T {
  return useSyncExternalStore(c.on, c.get, () => (first !== undefined ? first : c.get()));
}
