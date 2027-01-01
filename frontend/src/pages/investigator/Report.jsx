import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Download, FileText } from 'lucide-react';
import { api } from '../../api/index.js';
import { useLoad } from '../../hooks.js';
import { Banner, Card, Details, Field, Msg, Table } from '../../components/ui.jsx';
import { date, label, money, save } from '../../format.js';

const show = (v) => v || 'Not available';
const rupees = (v) => (v == null ? 'Not available' : money(v));

export function Report() {
  const [params, setParams] = useSearchParams();
  const caseId = params.get('caseId') || '';
  const [typed, setTyped] = useState(null);
  const cases = useLoad(() => api.cases().then((d) => d.cases));
  const load = useLoad(() => (caseId ? api.reportPreview(caseId) : Promise.resolve(null)), [caseId]);
  const report = load.data?.caseId === caseId ? load.data : null;
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState({ caseId: '', message: '' });

  function choose(value) {
    const id = value.trim().toUpperCase();
    const match = cases.data?.some((c) => c.caseId === id);
    setTyped(match ? null : value);
    if (match) setParams({ caseId: id });
  }
  async function download() {
    setBusy(true); setFailed({ caseId: '', message: '' });
    try { save(await api.casePdf(caseId), `DigiTrace_${caseId}_Report.pdf`); }
    catch (e) { setFailed({ caseId, message: e.message }); }
    setBusy(false);
  }

  return (
    <>
      <Banner icon={FileText} title="Investigation" accent="Report" text="Preview and download a short report for a case." />
      <Card title="Select A Case">
        <Field label="Search by Case ID or suspect account">
          <input list="report-cases" value={typed ?? caseId} placeholder={cases.loading ? 'Loading cases…' : 'Type or choose a case'}
            onChange={(e) => choose(e.target.value)} onFocus={(e) => e.target.select()} />
        </Field>
        <datalist id="report-cases">{(cases.data || []).map((c) => <option key={c.caseId} value={c.caseId}>{c.caseId} – {c.accountReference || 'No suspect account'}</option>)}</datalist>
        <Msg error={cases.error} />
        {cases.data && !cases.data.length && <p className="hint">There are no cases yet.</p>}
      </Card>
      {!caseId ? <p className="empty">Select a case to preview its report.</p>
        : load.error ? <><Msg error={load.error} /><button className="btn" onClick={load.reload}>Try again</button></>
        : !report ? <p className="empty" role="status">Loading report…</p>
        : <>
          <div className="filters">
            <button className="btn primary" disabled={busy} onClick={download}><Download size={16} />{busy ? 'Preparing PDF…' : 'Download PDF'}</button>
          </div>
          {failed.caseId === caseId && <Msg error={failed.message} />}
          <Card title="Report Information">
            <Details items={[['Report ID', report.reportId], ['Case ID', report.caseId], ['Generated on', date(report.generatedOn)], ['Investigation status', label(report.status)]]} />
          </Card>
          <Card title="Complaint Details">
            <Details items={[['Complaint ID', show(report.complaint.complaintId)], ['Complainant', show(report.complaint.complainant)], ['Reported amount', rupees(report.complaint.amount)], ['Transaction ID', show(report.complaint.transactionId)]]} />
          </Card>
          <Card title="Suspect Account">
            <Details items={[['Account', show(report.suspect.account)], ['Risk score', report.suspect.riskScore == null ? 'Not scored' : `${report.suspect.riskScore} / 100`], ['Risk level', report.suspect.riskLevel ? label(report.suspect.riskLevel) : 'Not Scored']]} />
          </Card>
          <Card title="Reason For Suspicion">
            <ul className="reasons">{report.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
          </Card>
          <Card title="Money Trail">
            {!report.trail.length && <p>No transfers are available for the suspect account.</p>}
            {report.trail.map((stage) => (
              <div key={stage.title}>
                <h4>{stage.title}</h4>
                <Table head={['From', '', 'To', 'Amount', 'Transfers']}
                  rows={stage.rows.map((r) => [`${r.from}>${r.to}`, r.from, '→', r.to, money(r.amount), `${r.count}${r.reported ? ' (includes reported)' : ''}`])} />
                {stage.more > 0 && <p className="hint">{stage.more} more account links are not shown.</p>}
              </div>
            ))}
          </Card>
          <p className="hint">{report.disclaimer}</p>
        </>}
    </>
  );
}
