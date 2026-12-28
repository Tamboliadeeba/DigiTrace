import React, { useEffect, useRef } from 'react';

// Uses the native <dialog>: focus trapping and Escape handling come built in.
export default function Modal({ title, onClose, busy, wide, children }) {
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog ref={ref} className={`ic-modal${wide ? ' is-wide' : ''}`} aria-label={title}
      onCancel={(e) => { e.preventDefault(); if (!busy) onClose(); }}>
      <header>
        <h3>{title}</h3>
        <button type="button" className="ic-link" onClick={onClose} disabled={busy} aria-label="Close">✕</button>
      </header>
      {children}
    </dialog>
  );
}
