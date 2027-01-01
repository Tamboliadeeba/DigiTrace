import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Eye, FileText, Folder, Inbox, PieChart, Plus, Search, Share2 } from 'lucide-react';
import { api } from '../../api/index.js';
import { useLoad } from '../../hooks.js';
import { useNotes } from '../../components/Layout.jsx';
import { Badge, Banner, Card, Details, Field, Modal, Msg, Score, Select, Stats, Table } from '../../components/ui.jsx';
import { Bars, Donut, Lines } from '../../components/charts.jsx';
import { latestDataset } from '../../dataset.js';
import { ago, date, dateTime, money, save } from '../../format.js';
import { paymentItems } from '../../complaint.js';

const levels = (accounts) => ['HIGH', 'MEDIUM', 'LOW'].map((l) => ({ name: `${l[0]}${l.slice(1).toLowerCase()} Risk`, value: accounts.filter((a) => a.riskLevel === l).length }));

export function Dashboard() {
  const summary = useLoad(api.dashboard);
  const cases = useLoad(() => api.cases().then((d) => d.cases));
  const accounts = useLoad(() => api.allAccounts(latestDataset()).then((d) => d.accounts));
  const { items } = useNotes();
  const list = cases.data || [];
  const byDay = Object.entries(list.reduce((m, c) => {
    const d = c.createdAt?.slice(0, 10);
    if (d) { m[d] ||= { total: 0, high: 0 }; m[d].total += 1; if (c.riskScore >= 70) m[d].high += 1; }
    return m;
  }, {})).sort().map(([d, v]) => ({ day: date(d).slice(0, 6), ...v }));
  const n = (f) => (cases.data ? list.filter(f).length : null);
  return (
    <>
      <Banner icon={PieChart} title="Investigation" accent="Overview" text="Monitor suspicious financial activity, analyse connected accounts and uncover money trails.">
        <span>{date(new Date())}</span>
      </Banner>
      <Msg error={summary.error} />
      <Stats items={[[Folder, cases.data && list.length, 'Total Cases'], [Search, summary.data?.openCases, 'Under Investigation'], [CheckCircle2, n((c) => c.status === 'CLOSED'), 'Resolved'], [AlertTriangle, n((c) => c.riskScore >= 70), 'High Risk Cases', true]]} />
      <p className="hint">{summary.data?.newComplaints ?? '—'} new complaints waiting · {summary.data?.highRiskAccounts ?? '—'} high-risk accounts · <Link to="/investigator/complaints">Review complaints →</Link></p>
      <div className="grid two-one">
        <Card title="Case Analytics"><Lines data={byDay} x="day" keys={[['total', 'Total cases'], ['high', 'High risk']]} /></Card>
        <Card title="Risk Distribution"><Donut data={levels(accounts.data || [])} /></Card>
        <Card title="Recent Activity" action={<Link to="/investigator/notifications">View All →</Link>}>
          <ul className="list">{items.slice(0, 4).map((x) => <li key={x.id} className="row"><i className="dot" /><span>{x.message}</span><small>{ago(x.createdAt)}</small></li>)}</ul>
        </Card>
        <Card title="Top Suspicious Accounts" icon={Share2} action={<Link to="/investigator/network">View Network →</Link>}>
          <Bars horizontal x="accountId" y="riskScore" data={[...(accounts.data || [])].sort((a, b) => b.riskScore - a.riskScore).slice(0, 4)} />
        </Card>
      </div>
    </>
  );
}

export function ComplaintReview() {
  const [params] = useSearchParams();
  const [status, setStatus] = useState('');
  const list = useLoad(() => api.reviewQueue(status), [status]);
  const [item, setItem] = useState(null);
  const [next, setNext] = useState('');
  const [remark, setRemark] = useState('');
  const [msg, setMsg] = useState({});
  const q = (params.get('q') || '').toLowerCase();
  const rows = (list.data?.complaints || []).filter((c) => !q || `${c.complaintId} ${c.userName}`.toLowerCase().includes(q));
  const open = (id) => api.complaint(id).then((c) => { setItem(c); setNext(c.status); setRemark(''); setMsg({}); }, (e) => setMsg({ error: e.message }));
  async function update() {
    try {
      await api.reviewComplaint(item.complaintId, { status: next, remark: remark.trim() });
      setItem({ ...item, status: next });
      setMsg({ ok: 'Status updated. The user has been notified.' });
      list.reload();
    } catch (e) { setMsg({ error: e.message }); }
  }
  return (
    <>
      <Banner icon={Inbox} title="Complaint" accent="Review" text="Review user complaints, check evidence and update their status." />
      <div className="filters">
        <Select aria-label="Status" value={status} onChange={setStatus} options={[['', 'All Status'], ['SUBMITTED', 'Submitted'], ['UNDER_REVIEW', 'Under Review'], ['RESOLVED', 'Resolved'], ['REJECTED', 'Rejected']]} />
      </div>
      <Msg error={list.error || (!item && msg.error)} />
      <Card title="User Complaints" icon={FileText}>
        <Table head={['Complaint ID', 'User', 'Amount', 'Status', 'Action']} empty={list.loading ? 'Loading…' : 'No complaints.'}
          rows={rows.map((c) => [c.complaintId, c.complaintId, c.userName, money(c.amount), <Badge value={c.status} />, <button className="btn small" onClick={() => open(c.complaintId)}>Review →</button>])} />
      </Card>
      {item && (
        <Modal title={`Review ${item.complaintId}`} onClose={() => setItem(null)}>
          <Details items={[['Title', item.title], ['Description', item.description], ['Amount', money(item.amount)], ['Transaction ID', item.transactionId], ...paymentItems(item), ['Incident Date', date(item.incidentDate)], ['Evidence', item.evidence?.map((e) => e.fileName).join(', ') || 'None']]} />
          <div className="stack">
            <Field label="Status"><Select value={next} onChange={setNext} options={[['SUBMITTED', 'Submitted'], ['UNDER_REVIEW', 'Under Review'], ['RESOLVED', 'Resolved'], ['REJECTED', 'Rejected']]} /></Field>
            <Field label="Remark"><textarea rows="2" value={remark} onChange={(e) => setRemark(e.target.value)} /></Field>
            <Msg {...msg} />
            <button className="btn primary" onClick={update}>Update Status</button>
          </div>
        </Modal>
      )}
    </>
  );
}
