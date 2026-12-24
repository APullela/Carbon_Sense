'use client';
import { useState } from 'react';
import { copyText } from '@/lib/copy';
export function Command({ text }: { text: string }) {
  const [done, set] = useState('');
  return (
    <div className="cmd">
      <code>{text}</code>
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
