import React, { useEffect, useState } from 'react';
import Modal from './Modal';

export default function ReportModal({ caseId, blob, onClose }) {
  const [url, setUrl] = useState('');

  useEffect(() => {
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);

  return (
    <Modal title={`Report – ${caseId}`} onClose={onClose} wide>
      {url && <iframe title={`Report for case ${caseId}`} src={url} />}
      <footer>
        <button type="button" className="ic-btn" onClick={onClose}>Close</button>
        <a className="ic-btn ic-primary" href={url} download={`DigiTrace_Case_${caseId}_Report.pdf`}>Download PDF</a>
      </footer>
    </Modal>
  );
}
