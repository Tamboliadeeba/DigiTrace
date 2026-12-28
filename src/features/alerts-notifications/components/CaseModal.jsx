import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '../../transaction-analysis/config';
import { dateTime } from '../../transaction-analysis/utils/format';
import { casesService } from '../services/casesService';
import { CASE_DEEPLINK_SUPPORTED } from '../config';
import Modal from './Modal';

export default function CaseModal({ caseId, onClose }) {
  const navigate = useNavigate();
  const [state, setState] = useState({ loading: true });

  useEffect(() => {
    const ctrl = new AbortController();
    setState({ loading: true });
    casesService.get(caseId, ctrl.signal)
      .then((data) => {
        if (CASE_DEEPLINK_SUPPORTED) navigate(ROUTES.cases, { state: { caseId: data.caseId } });
        else setState({ data });
      })
      .catch((e) => e.name !== 'AbortError' && setState({ error: e.status === 404 ? 'Case not found.' : e.message }));
    return () => ctrl.abort();
  }, [caseId, navigate]);

  const c = state.data;
  return (
    <Modal title={`Case ${caseId}`} onClose={onClose}>
      {state.loading && <p className="dt-muted">Loading case…</p>}
      {state.error && <p className="dt-warn">{state.error}</p>}
      {c && (
        <>
          <dl><dt>Status</dt><dd>{c.status}</dd></dl>
          <h4>History</h4>
          {c.history?.length ? (
            <ul>{c.history.map((h, i) => <li key={i}>{h.action} · {h.by} · {dateTime(h.at)}</li>)}</ul>
          ) : <p className="dt-muted">No history recorded.</p>}
        </>
      )}
      <footer>
        {c && <button className="dt-btn" onClick={() => navigate(ROUTES.cases, { state: { caseId } })}>Go to Investigation Cases →</button>}
        <button className="dt-btn ghost" onClick={onClose}>Close</button>
      </footer>
    </Modal>
  );
}
