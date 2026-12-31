import React, { useEffect, useState } from 'react';
import Modal from './Modal';
import { StatusBadge } from './Badges';
import { getComplaint, getDataset } from '../casesApi';
import { DASH, formatDate } from '../utils';

// Loads a linked record only if the case response actually carries its ID.
function useLinked(loader, id) {
  const [state, setState] = useState({ data: null, error: '', loading: Boolean(id) });
  useEffect(() => {
    if (!id) return undefined;
    const c = new AbortController();
    loader(id, c.signal)
      .then((data) => setState({ data, error: '', loading: false }))
      .catch((err) => err.name !== 'AbortError' && setState({ data: null, error: err.message, loading: false }));
    return () => c.abort();
  }, [loader, id]);
  return state;
}

function Linked({ title, id, state, fields }) {
  return (
    <section>
      <h4>{title}</h4>
      {!id && <p className="ic-muted">The case API does not return this link yet.</p>}
      {state.loading && <p className="ic-muted">Loading…</p>}
      {state.error && <p className="ic-error">{state.error}</p>}
      {state.data && (
        <dl>
          {fields.map(([label, key]) => (
            <div className="ic-row" key={key}><dt>{label}</dt><dd>{state.data[key] ?? DASH}</dd></div>
          ))}
        </dl>
      )}
    </section>
  );
}

export default function DetailsModal({ data, onClose }) {
  const complaint = useLinked(getComplaint, data.complaintId);
  const dataset = useLinked(getDataset, data.datasetId);

  return (
    <Modal title={`Case ${data.caseId}`} onClose={onClose}>
      <p><StatusBadge status={data.status} /></p>
      <h4>Investigation history</h4>
      {data.history?.length ? (
        <ol className="ic-timeline">
          {data.history.map((h, i) => (
            <li key={`${h.at}-${i}`}>
              <strong>{String(h.action).replace(/_/g, ' ')}</strong>
              <span>{h.by} · {formatDate(h.at, true)}</span>
              {h.remark && <span>{h.remark}</span>}
            </li>
          ))}
        </ol>
      ) : <p className="ic-muted">No history recorded.</p>}
      <Linked title="Complaint" id={data.complaintId} state={complaint}
        fields={[['Complaint ID', 'complaintId'], ['Title', 'title'], ['Amount (₹)', 'amount'], ['Transaction ID', 'transactionId'], ['Status', 'status']]} />
      <Linked title="Dataset" id={data.datasetId} state={dataset}
        fields={[['Dataset ID', 'datasetId'], ['Analysis status', 'status'], ['Flagged accounts', 'flaggedAccounts']]} />
    </Modal>
  );
}
