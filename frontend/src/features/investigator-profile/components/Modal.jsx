import React, { useEffect, useRef } from 'react';
import Icon from '../../mule-detection/components/Icon';

export default function Modal({ title, onClose, children }) {
  const box = useRef(null);
  useEffect(() => {
    const opener = document.activeElement;
    (box.current.querySelector('input') || box.current.querySelector('button')).focus();
    return () => opener?.focus?.();
  }, []);
  function onKeyDown(e) {
    if (e.key === 'Escape') onClose();
    if (e.key !== 'Tab') return;
    const items = box.current.querySelectorAll('button:not(:disabled), input:not(:disabled)');
    const [first, last] = [items[0], items[items.length - 1]];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  return (
    <div className="mdd-overlay prf-overlay" onKeyDown={onKeyDown}>
      <div ref={box} className="prf-modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="prf-title"><h3>{title}</h3>
          <button type="button" className="mdd-icon-btn prf-end" onClick={onClose} aria-label="Close"><Icon name="close" /></button></div>
        {children}
      </div>
    </div>
  );
}
