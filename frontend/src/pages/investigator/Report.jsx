import { useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FileText, Pencil, Save } from 'lucide-react';
import { api } from '../../api/index.js';
import { useLoad, useUnsavedWarning } from '../../hooks.js';
import { Banner, Card, Details, Field, Msg, Table } from '../../components/ui.jsx';
import { date, dateTime, label, money } from '../../format.js';
import { PdfButton } from '../../components/PdfButton.jsx';
import { EditReport, UNSAVED } from '../../components/EditReport.jsx';

const show = (v) => v || 'Not available';
const rupees = (v) => (v == null ? 'Not available' : money(v));
const Written = ({ text }) => <p className="written">{text || 'Not recorded yet.'}</p>;

export function Report() {
  const [params, setParams] = useSearchParams();
  const caseId = params.get('caseId') || '';
  const [typed, setTyped] = useState(null);
  const cases = useLoad(() => api.cases().then((d) => d.cases));
  const load = useLoad(() => (caseId ? api.reportPreview(caseId) : Promise.resolve(null)), [caseId]);
  const report = load.data?.caseId === caseId ? load.data : null;
  // Remarks typed but not saved, with the report version they were started from.
  const [draft, setDraft] = useState(null);
  const [editing, setEditing] = useState('');
  const [notice, setNotice] = useState({ caseId: '' });
  const [saving, setSaving] = useState(false);
  const sending = useRef(false);
  const pending = draft && draft.caseId === caseId ? draft : null;
  const dirty = Boolean(pending && report && pending.text !== report.form.remarks);
  useUnsavedWarning(dirty || editing === caseId, UNSAVED);
  const say = (where, result) => setNotice({ caseId, where, ...result });
  const note = (where) => (notice.caseId === caseId && notice.where === where ? <Msg error={notice.error} ok={notice.ok} /> : null);
  // A slow reply for a case that is no longer open is ignored.
  const showSaved = (next) => load.setData((old) => (old?.caseId === next.caseId ? next : old));

  async function saveRemarks() {
    if (sending.current || !dirty) return;
    sending.current = true;
    setSaving(true); setNotice({ caseId: '' });
    try {
      showSaved(await api.saveReport(caseId, { version: pending.version, remarks: pending.text }));
      setDraft((now) => (now === pending ? null : now));
      say('remarks', { ok: 'Remarks saved.' });
    } catch (e) { say('remarks', { error: e.message }); }
    sending.current = false;
    setSaving(false);
  }
  function choose(value) {
    const id = value.trim().toUpperCase();
    const match = cases.data?.some((c) => c.caseId === id);
    if (match && id !== caseId) {
      if (dirty && !window.confirm(UNSAVED)) return;
      setDraft(null); setEditing(''); setNotice({ caseId: '' });
    }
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
            <PdfButton key={caseId} caseId={caseId} className="btn primary"
              confirmFirst={dirty ? 'Your remarks are not saved, so the PDF will not include the new text. Download anyway?' : undefined}>
              <button className="btn navy" onClick={() => { setNotice({ caseId: '' }); setEditing(caseId); }}><Pencil size={16} />Edit Report</button>
            </PdfButton>
          </div>
          {note('report')}
          {editing === caseId && (
            <EditReport key={caseId} caseId={caseId} initial={report.form} version={report.revision.version}
              draftRemarks={dirty ? pending : null} onClose={() => setEditing('')} onConflict={load.reload}
              onSaved={(next) => { showSaved(next); setDraft(null); setEditing(''); say('report', { ok: 'Report saved.' }); }} />
          )}
          <Card title="Report Information">
            <Details items={[['Report ID', report.reportId], ['Case ID', report.caseId], ['Generated on', date(report.generatedOn)], ['Investigation status', label(report.status)], ['Report title', report.title], ...(report.revision.updatedBy ? [['Last edited', `${dateTime(report.revision.updatedAt)} by ${report.revision.updatedBy}`]] : [])]} />
          </Card>
          <Card title="Complaint Details">
            <Details items={[['Complaint ID', show(report.complaint.complaintId)], ['Complainant', show(report.complaint.complainant)], ['Email', show(report.complaint.email)], ['Mobile', show(report.complaint.mobile)], ['Title', show(report.complaint.title)], ['Category', show(report.complaint.category)], ['Incident date', date(report.complaint.incidentDate)], ['Reported amount', rupees(report.complaint.amount)], ['Transaction ID', show(report.complaint.transactionId)]]} />
          </Card>
          <Card title="Suspect Account">
            <Details items={[['Account', show(report.suspect.account)], ['Risk score', report.suspect.riskScore == null ? 'Not scored' : `${report.suspect.riskScore} / 100`], ['Risk level', report.suspect.riskLevel ? label(report.suspect.riskLevel) : 'Not Scored']]} />
          </Card>
          <Card title="Reason For Suspicion">
            <ul className="reasons">{report.reasons.map((r, i) => <li key={i}>{r}</li>)}</ul>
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
            <ul className="reasons">{report.findings.map((r, i) => <li key={i}>{r}</li>)}</ul>
          </Card>
          <Card title="Investigator Remarks">
            <textarea aria-label="Investigator remarks" rows={5} maxLength={5000} disabled={saving}
              placeholder="Enter your investigation observations, findings and additional remarks..."
              value={pending ? pending.text : report.form.remarks}
              onChange={(e) => { setNotice({ caseId: '' }); setDraft({ caseId, version: pending ? pending.version : report.revision.version, text: e.target.value }); }} />
            <div className="actions remarks-actions">
              {dirty && <span className="hint">Unsaved changes</span>}
              {dirty && <button className="btn" disabled={saving} onClick={() => { setDraft(null); setNotice({ caseId: '' }); load.reload(); }}>Discard</button>}
              <button className="btn primary" disabled={saving || !dirty} onClick={saveRemarks}><Save size={16} />{saving ? 'Saving…' : 'Save Remarks'}</button>
            </div>
            {note('remarks')}
          </Card>
          <Card title="Recommended Action"><Written text={report.recommendedAction} /></Card>
          <Card title="Investigation Conclusion"><Written text={report.conclusion} /></Card>
          <Card title="Transaction Analysis">
            <Details items={[['Money received', money(report.analysis.received.amount)], ['Money sent', money(report.analysis.sent.amount)], ['Transfers in', report.analysis.received.count], ['Transfers out', report.analysis.sent.count]]} />
          </Card>
          <Card title="Case History">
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
