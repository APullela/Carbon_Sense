'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
/** The source, the time, the formula with your numbers in it, and what could be wrong (SPEC 9.8). */
export function HowWeKnow({
  title,
  children,
  label = 'How we know',
}: {
  title: string;
  children: ReactNode;
  label?: string;
}) {
  const d = useRef<HTMLDialogElement>(null),
    [on, set] = useState(false);
  useEffect(() => {
    if (on) d.current?.showModal();
  }, [on]);
  return (
    <>
      <button
        type="button"
        className="how"
        onClick={(e) => {
          e.currentTarget.focus();
          if (on) d.current?.showModal();
          else set(true);
        }}
      >
        {label}
        <span className="vh">: {title}</span>
      </button>
      {on &&
        createPortal(
          <dialog
            ref={d}
            className="sheet"
            aria-label={title}
            data-flat=""
            onClick={(e) => {
              if (e.target === d.current) d.current.close();
            }}
          >
            <h2>{title}</h2>
            {children}
            <p style={{ marginTop: 22 }}>
              <button type="button" className="btn small" onClick={() => d.current?.close()}>
                Close
              </button>
            </p>
          </dialog>,
          document.body,
        )}
    </>
  );
}
