import { forwardRef, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Crosshair, Info } from 'lucide-react';
import CardHeader from './CardHeader';
import { RiskPill } from './SuspiciousTransactions';
import { datasetService } from '../services/datasetService';
import { ROUTES, TRACE_SUPPORTED } from '../config';
import { date, money, time } from '../utils/format';

function Account({ datasetId, accountId, role }) {
  const [state, setState] = useState({ loading: true });
  useEffect(() => {
    const ctrl = new AbortController();
    setState({ loading: true });
    datasetService.account(datasetId, accountId, ctrl.signal)
      .then((data) => setState({ data }))
      .catch((e) => e.name !== 'AbortError' && setState({ error: e.message }));
    return () => ctrl.abort();
  }, [datasetId, accountId]);
  const a = state.data;

  return (
    <div className="dt-account">
      <h4>{role} account: {accountId}</h4>
      {state.loading && <p className="dt-muted">Loading account details…</p>}
      {state.error && <p className="dt-warn">Account details unavailable: {state.error}</p>}
      {a && (
        <dl>
          <dt>Account Risk Score</dt><dd className="dt-gold"><b>{a.riskScore} / 100</b></dd>
          <dt>Account Risk Level</dt><dd><RiskPill level={a.riskLevel} /></dd>
          <dt>Total Incoming</dt><dd>{money(a.totalIn)}</dd>
          <dt>Total Outgoing</dt><dd>{money(a.totalOut)}</dd>
          <dt>Detection Reasons</dt>
          <dd>{a.reasons?.length ? <ul>{a.reasons.map((r) => <li key={r}>{r}</li>)}</ul> : 'None reported'}</dd>
        </dl>
      )}
    </div>
  );
}

const TransactionDetails = forwardRef(function TransactionDetails({ edge, datasetId }, ref) {
  const navigate = useNavigate();
  const [notice, setNotice] = useState('');
  useEffect(() => setNotice(''), [edge?.id]);

  const trace = () => {
    if (!TRACE_SUPPORTED) {
      setNotice('Transaction tracing is not connected yet. The details above come directly from the dataset.');
      return;
    }
    navigate(ROUTES.network, { state: { datasetId, transactionId: edge.id, source: edge.source, target: edge.target } });
  };

  return (
    <aside className="dt-card dt-details" ref={ref}>
      <CardHeader Icon={Info} title="Transaction Details" />
      {!edge ? <div className="dt-empty">Select “View Transaction” to see its details.</div> : (
        <>
          <dl>
            <dt>Transaction Reference</dt><dd>{edge.id}</dd>
            <dt>Sender</dt><dd>{edge.source}</dd>
            <dt>Receiver</dt><dd>{edge.target}</dd>
            <dt>Amount</dt><dd>{money(edge.amount)}</dd>
            <dt>Date</dt><dd>{date(edge.timestamp)}</dd>
            <dt>Time (IST)</dt><dd>{time(edge.timestamp)}</dd>
            <dt>Timestamp</dt><dd>{edge.timestamp}</dd>
          </dl>
          <Account datasetId={datasetId} accountId={edge.source} role="Sender" />
          {edge.target !== edge.source && <Account datasetId={datasetId} accountId={edge.target} role="Receiver" />}
          <button className="dt-btn wide" onClick={trace}><Crosshair size={18} /> Trace Transaction <ArrowRight size={18} /></button>
          {notice && <p className="dt-warn" role="status">{notice}</p>}
        </>
      )}
    </aside>
  );
});
export default TransactionDetails;
