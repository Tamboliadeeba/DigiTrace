import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

export default function Modal({ title, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog.open) dialog.showModal(); // native focus trap and Escape handling
  }, []);
  return (
    <dialog ref={ref} className="al-modal" onClose={onClose} aria-label={title}>
      <header>
        <h3>{title}</h3>
        <button className="dt-icon-btn" aria-label="Close" onClick={onClose}><X size={20} /></button>
      </header>
      {children}
    </dialog>
  );
}
