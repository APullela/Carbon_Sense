'use client';
import { useState } from 'react';
import { copyText } from '@/lib/copy';
export function Command({ text }: { text: string }) {
  const [done, set] = useState('');
  return (
    <div className="cmd">
      <code translate="no">{text}</code>
      <button
        type="button"
        onClick={() => {
          copyText(text).then(
            () => set('Copied'),
            () => set('Select it'),
          );
          setTimeout(() => set(''), 1800);
        }}
      >
        <span aria-live="polite">{done || 'Copy'}</span>
      </button>
    </div>
  );
}
export function CopyButton({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [done, set] = useState('');
  return (
    <button
      type="button"
      className="btn small"
      onClick={() => {
        copyText(text).then(
          () => set('Copied'),
          () => set('Your browser said no'),
        );
        setTimeout(() => set(''), 1800);
      }}
    >
      <span aria-live="polite">{done || label}</span>
    </button>
  );
}
