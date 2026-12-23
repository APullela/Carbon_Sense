'use client';
import { useEffect } from 'react';
import { refresh } from '@/lib/grid';
/** Swaps the last good numbers for new ones when they arrive. */
export function Fresh() { useEffect(() => { refresh(); if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production' && !/^(127\.0\.0\.1|localhost)$/.test(location.hostname) || ('serviceWorker' in navigator && process.env.NEXT_PUBLIC_TEST)) navigator.serviceWorker.register('/sw.js').catch(() => { /* works without it */ }); }, []); return null; }
