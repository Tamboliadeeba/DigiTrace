import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FileText } from 'lucide-react';
import { api } from '../../api/index.js';
import { useLoad } from '../../hooks.js';
import { Banner, Card, Details, Field, Msg, Table } from '../../components/ui.jsx';
import { date, dateTime, label, money } from '../../format.js';
import { PdfButton } from '../../components/PdfButton.jsx';
import { EditReport } from '../../components/EditReport.jsx';

const show = (v) => v || 'Not available';
const rupees = (v) => (v == null ? 'Not available' : money(v));

export function Report() {
  const [params, setParams] = useSearchParams();
  const caseId = params.get('caseId') || '';
  const [typed, setTyped] = useState(null);
  const cases = useLoad(() => api.cases().then((d) => d.cases));
  const load = useLoad(() => (caseId ? api.reportPreview(caseId) : Promise.resolve(null)), [caseId]);
  const [saved, setSaved] = useState(null); // the report returned by the last save
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(null); // remarks typed on the page but not saved
  const [note, setNote] = useState({});
  const [busy, setBusy] = useState(false);
  const report = saved?.caseId === caseId ? saved : load.data?.caseId === caseId ? load.data : null;
  const typedRemarks = draft?.caseId === caseId ? draft : null;

  function keep(next) {
    setSaved(next); setDraft(null); setEditing(false); setNote({ caseId, ok: 'Report saved.' });
  }
  const reload = () => { setSaved(null); load.reload(); };

  async function saveRemarks() {
    setBusy(true); setNote({});
    try { keep(await api.saveReport(caseId, { version: typedRemarks.version, remarks: typedRemarks.text })); }
    catch (e) { setNote({ caseId, error: e.message }); if (e.status === 409) reload(); }
    setBusy(false);
  }
  function choose(value) {
    const id = value.trim().toUpperCase();
    const match = cases.data?.some((c) => c.caseId === id);
    setTyped(match ? null : value);
    if (match) setParams({ caseId: id });
  }
  return (
    <>
      <Banner icon={FileText} title="Investigation" accent="Report" text="Preview and download the report for a case." />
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
            <PdfButton key={caseId} caseId={caseId} className="btn primary" />
            {report.form && <button className="btn" onClick={() => { setNote({}); setEditing(true); }}>Edit Report</button>}
          </div>
          {note.caseId === caseId && <Msg error={note.error} ok={note.ok} />}
          {editing && <EditReport caseId={caseId} initial={report.form} version={report.revision.version} draftRemarks={typedRemarks}
            onSaved={keep} onClose={() => setEditing(false)} onConflict={reload} />}
          <Card title="Report Information">
            <Details items={[['Report ID', report.reportId], ['Case ID', report.caseId], ['Generated on', date(report.generatedOn)], ['Investigation status', label(report.status)]]} />
          </Card>
          <Card title="Complaint Details">
            <Details items={[['Complaint ID', show(report.complaint.complaintId)], ['Complainant', show(report.complaint.complainant)], ['Email', show(report.complaint.email)], ['Mobile', show(report.complaint.mobile)], ['Title', show(report.complaint.title)], ['Category', show(report.complaint.category)], ['Incident date', date(report.complaint.incidentDate)], ['Reported amount', rupees(report.complaint.amount)], ['Transaction ID', show(report.complaint.transactionId)]]} />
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
          <Card title="Investigation Findings">
            <ul className="reasons">{report.findings.map((r) => <li key={r}>{r}</li>)}</ul>
          </Card>
          <Card title="Transaction Analysis">
            <Details items={[['Money received', money(report.analysis.received.amount)], ['Money sent', money(report.analysis.sent.amount)], ['Transfers in', report.analysis.received.count], ['Transfers out', report.analysis.sent.count]]} />
          </Card>
          {report.form && <Card title="Investigator Remarks">
            <div className="stack">
              <Field label="Remarks (included in the PDF)">
                <textarea rows={4} maxLength={5000} value={typedRemarks ? typedRemarks.text : report.remarks}
                  onChange={(e) => setDraft({ caseId, text: e.target.value, version: typedRemarks?.version ?? report.revision.version })} />
              </Field>
              <span className="buttons"><button className="btn primary" disabled={busy || !typedRemarks} onClick={saveRemarks}>{busy ? 'Saving…' : 'Save Remarks'}</button></span>
            </div>
          </Card>}
          {report.recommendedAction && <Card title="Recommended Action"><p>{report.recommendedAction}</p></Card>}
          {report.conclusion && <Card title="Investigation Conclusion"><p>{report.conclusion}</p></Card>}
          <Card title="Remarks And History">
            <Table head={['Date & Time', 'Action', 'By', 'Remark']} empty="No history is recorded."
              rows={report.history.map((h, i) => [i, dateTime(h.at), label(h.action), h.by, h.remark || '—'])} />
          </Card>
          <Card title="Evidence References">
            <Table head={['Evidence ID', 'File Name', 'Uploaded']} empty="No evidence is attached to this complaint."
              rows={report.evidence.map((e) => [e.evidenceId, e.evidenceId, e.fileName, dateTime(e.uploadedAt)])} />
          </Card>
          <p className="hint">{report.disclaimer}</p>
        </>}
    </>
  );
}
