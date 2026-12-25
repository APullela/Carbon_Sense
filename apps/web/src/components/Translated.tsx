'use client';
import { copeWithTranslation } from '@/lib/translated';
// Right away, and not after the first drawing: a browser that translates by itself has often begun by then.
if (typeof document !== 'undefined') copeWithTranslation();
/** Lets a browser translate the site without breaking it. */
export const Translated = () => null;
