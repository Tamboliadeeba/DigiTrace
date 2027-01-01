// Account Scoring Results. Everything shown comes from GET /datasets/:id/results.
import { useState } from 'react';
import { Users } from 'lucide-react';
import { api } from '../../api/index.js';
import { useLoad } from '../../hooks.js';
import { Badge, Card, Details, Modal, Msg, Table } from '../../components/ui.jsx';
import { dateTime, money } from '../../format.js';

const PAGE = 50;
// One transaction is never shown with a score.
const scored = (a) => a.riskScore != null && a.summary.transactionCount > 1;
const score = (a) => (scored(a) ? `${a.riskScore}/100` : '—');
const level = (a) => (scored(a) ? <Badge value={a.riskLevel} text={a.riskLevel} /> : <Badge value="NOT_SCORED" text="NOT SCORED" />);

function explain(a) {
  if (a.summary.transactionCount <= 1) return 'Not scored: this account has only one transaction.';
  if (!scored(a)) return 'Not scored: this analysis returned no score for the account.';
  if (a.reasons.length) return `Scored ${a.riskScore} out of 100 (${a.riskLevel.toLowerCase()} risk). The reasons below explain the score.`;
  return `Scored ${a.riskScore} out of 100 (${a.riskLevel.toLowerCase()} risk). The analysis returned no specific reasons.`;
}

function ResultDetails({ account: a, onClose }) {
  const s = a.summary;
  return (
    <Modal title={a.accountId} onClose={onClose}>
      <Details items={[['Final risk score', score(a)], ['Risk level', level(a)], ['Transactions', s.transactionCount],
        ['Money received', money(s.totalIn)], ['Money sent', money(s.totalOut)]]} />
      <h4>Explanation</h4>
      <p>{explain(a)}</p>
      {a.reasons.length > 0 && <ul className="reasons">{a.reasons.map((r) => <li key={r}>{r}</li>)}</ul>}
      <h4>Matched fraud rules</h4>
      {a.businessRules?.length > 0 && <ul className="reasons">{a.businessRules.map((r) => <li key={r.ruleId}><b>{r.ruleId}:</b> {r.explanation}</li>)}</ul>}
      {a.ruleFindings.length
        ? <ul className="reasons">{a.ruleFindings.map((f) => <li key={f.code}><b>{f.code.replace(/_/g, ' ')}:</b> {f.reason}</li>)}</ul>
        : !a.businessRules?.length && <p>No fraud rules matched.</p>}
      <h4>Activity</h4>
      <Details items={[['Incoming transactions', s.incomingCount], ['Outgoing transactions', s.outgoingCount],
        ['Counterparties', s.uniqueCounterparties], ['First transaction', dateTime(s.firstTransactionAt)], ['Last transaction', dateTime(s.lastTransactionAt)]]} />
    </Modal>
  );
}

export default function AccountResults({ info, busy, loading }) {
  const datasetId = info?.datasetId;
  const ready = info?.status === 'COMPLETED';
  const [shown, setShown] = useState(PAGE);
  const [open, setOpen] = useState(null);
  // `info` is a new object after every load, so a new run refetches the results.
  const result = useLoad(async () => (ready ? { datasetId, ...(await api.results(datasetId)) } : null), [info]);
  const accounts = result.data && result.data.datasetId === datasetId ? result.data.accounts : null;

  let message = '';
  if (busy) message = busy;
  else if (loading || (ready && result.loading)) message = 'Loading account results…';
  else if (!info) message = 'Upload a CSV file or load a dataset to see account results.';
  else if (info.status === 'FAILED') message = 'The analysis failed, so there are no results. Run the analysis again.';
  else if (!ready) message = 'Results appear here after the analysis completes.';

  return (
    <Card title="Account Scoring Results" icon={Users}>
      {message ? <p className="empty" role="status">{message}</p>
        : result.error ? <><Msg error={result.error} /><button className="btn" onClick={result.reload}>Try again</button></>
        : accounts && <>
          <Table empty="This analysis returned no accounts."
            head={['Account ID', 'Risk score', 'Risk level', 'Transactions', 'Money received', 'Money sent', 'Action']}
            rows={accounts.slice(0, shown).map((a) => [a.accountId, a.accountId, score(a), level(a), a.summary.transactionCount,
              money(a.summary.totalIn), money(a.summary.totalOut),
              <button className="btn small" onClick={() => setOpen(a)}>View Details</button>])} />
          {accounts.length > shown && <button className="btn" onClick={() => setShown(shown + PAGE)}>Show more ({accounts.length - shown} left)</button>}
        </>}
      {open && <ResultDetails account={open} onClose={() => setOpen(null)} />}
    </Card>
  );
}
