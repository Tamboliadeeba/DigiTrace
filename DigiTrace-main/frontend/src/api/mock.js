// Sample backend that runs inside the browser. SAMPLE DATA ONLY.
// It is used only while VITE_USE_MOCK is not "false".
const KEY = 'digitrace.mock.v1';
const PASSWORD = 'password123';

const comp = (complaintId, title, amount, status, date, category) => ({
  complaintId, title, amount, status, incidentDate: date, createdAt: `${date}T10:00:00+05:30`, category,
  description: `${title} reported through DigiTrace.`, transactionId: `TXN${amount}`, userName: 'Asha', owner: 'asha@example.com',
  evidence: [],
});
const note = (n, to, title, message, complaintId, hours, read, severity) => ({
  id: `NTF00${n}`, to, title, message, complaintId, read, severity,
  createdAt: new Date(Date.now() - hours * 36e5).toISOString(),
});
const aCase = (n, accountReference, fraudCategory, riskScore, status, day) => ({
  caseId: `CASE00${n}`, complaintId: `CMP00${n}`, datasetId: 'DS001', accountReference, fraudCategory, riskScore, status,
  assignedInvestigator: 'INV001', transactionCount: 12 + n * 7,
  createdAt: `2026-12-${day}T09:45:00+05:30`,
  history: [{ action: 'CASE_CREATED', by: 'INV001', at: `2026-12-${day}T09:45:00+05:30` }],
});

function seed() {
  const complaints = [
    comp('CMP001', 'UPI fraud', 25000, 'UNDER_REVIEW', '2026-12-24', 'UPI Fraud'),
    comp('CMP002', 'Unauthorized transaction', 12500, 'RESOLVED', '2026-12-18', 'Unauthorized Transaction'),
    comp('CMP003', 'Phishing link payment', 8000, 'UNDER_REVIEW', '2026-12-10', 'Phishing'),
    comp('CMP004', 'Fake payment request', 5000, 'SUBMITTED', '2026-12-05', 'Fake Payment Request'),
  ];
  complaints[0].evidence = [{ evidenceId: 'EVD001', fileName: 'transaction_receipt.pdf', size: 1887436, uploadedAt: '2026-12-24T11:20:00+05:30' }];

  const t = (n, source, target, amount, day, minute, type) => ({
    id: `TXN${1000 + n}`, source, target, amount, type, timestamp: `2026-12-${String(day).padStart(2, '0')}T10:${String(minute).padStart(2, '0')}:00+05:30`,
  });
  const edges = [
    t(1, 'ACC_V', 'ACC_A', 50000, 20, 30, 'UPI'), t(2, 'ACC_A', 'ACC_B', 20000, 20, 31, 'IMPS'), t(3, 'ACC_A', 'ACC_C', 15000, 20, 33, 'UPI'),
    t(4, 'ACC_A', 'ACC_D', 15000, 20, 34, 'NEFT'), t(5, 'ACC_B', 'ACC_E', 19500, 21, 40, 'UPI'), t(6, 'ACC_C', 'ACC_E', 14500, 22, 42, 'IMPS'),
    t(7, 'ACC_E', 'ACC_F', 33000, 23, 50, 'RTGS'), t(8, 'ACC_G', 'ACC_A', 85000, 24, 5, 'UPI'), t(9, 'ACC_F', 'ACC_G', 12000, 25, 15, 'NEFT'),
    t(10, 'ACC_D', 'ACC_F', 9000, 26, 25, 'UPI'),
  ];
  const acc = (accountId, riskScore, reasons) => ({
    accountId, riskScore, riskLevel: riskScore >= 70 ? 'HIGH' : riskScore >= 40 ? 'MEDIUM' : 'LOW', reasons,
  });
  const accounts = [
    acc('ACC_A', 94, ['Money split into 3 accounts within 5 minutes', 'Unusual transaction frequency', 'Connected to multiple accounts']),
    acc('ACC_E', 87, ['Received from 2 accounts and forwarded in a layering pattern', 'Rapid fund movement']),
    acc('ACC_B', 62, ['Funds forwarded within 9 minutes']), acc('ACC_C', 55, ['Funds forwarded soon after receipt']),
    acc('ACC_F', 45, ['Unusual account activity']), acc('ACC_D', 22, []), acc('ACC_G', 18, []), acc('ACC_V', 8, []),
  ];
  return {
    next: 10,
    users: [{ userId: 'USR001', name: 'Asha', email: 'asha@example.com', password: PASSWORD, role: 'user', mobile: '', city: 'Pune', state: 'Maharashtra', country: 'India', gender: '', joinedAt: '2026-12-01' }],
    investigator: { investigatorId: 'INV001', name: 'Investigator Admin', password: PASSWORD, role: 'investigator', email: 'investigator@digitrace.com', mobile: '+91 98765 43210', department: 'Financial Investigation Unit', designation: 'Senior Financial Investigator', location: 'Mumbai, MH', joinedAt: '2026-12-01' },
    complaints,
    datasets: { DS001: { status: 'COMPLETED', edges, accounts } },
    cases: [aCase(1, 'ACC_A', 'Mule Account', 94, 'OPEN', 28), aCase(2, 'ACC_E', 'Suspicious Transfers', 87, 'OPEN', 27), aCase(3, 'ACC_B', 'Unusual Activity', 62, 'CLOSED', 26)],
    notifications: [
      note(1, 'asha@example.com', 'Complaint Under Review', 'Your complaint CMP001 is under review.', 'CMP001', 2, false),
      note(2, 'asha@example.com', 'Complaint Resolved', 'Your complaint CMP002 has been resolved.', 'CMP002', 26, true),
      note(3, 'asha@example.com', 'Complaint Submitted', 'Your complaint CMP004 was registered.', 'CMP004', 120, true),
      note(4, 'INV001', 'High-risk account detected', 'ACC_A was flagged with risk score 94.', 'CMP001', 3, false, 'HIGH'),
      note(5, 'INV001', 'Suspicious network identified', 'Connected accounts found around ACC_E.', 'CMP002', 20, false, 'MEDIUM'),
      note(6, 'INV001', 'New complaint received', 'CMP004 is waiting for review.', 'CMP004', 48, true, 'INFO'),
    ],
  };
}

let db;
const load = () => { try { db = JSON.parse(localStorage.getItem(KEY)) || seed(); } catch { db = seed(); } };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* storage full */ } };

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const fail = (status, error) => json(status, { error });
const newId = (prefix) => `${prefix}${String(db.next++).padStart(3, '0')}`;
const notify = (to, title, message, complaintId, severity) =>
  db.notifications.unshift({ id: newId('NTF'), to, title, message, complaintId, severity, read: false, createdAt: new Date().toISOString() });
const hide = ({ password, ...rest }) => rest;

function pdf(lines) {
  const text = lines.map((l, i) => `BT /F1 ${i ? 12 : 18} Tf 50 ${780 - i * 22} Td (${String(l).replace(/[^\x20-\x7e]/g, ' ').replace(/[()\\]/g, ' ')}) Tj ET`).join('\n');
  const objs = ['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Kids[3 0 R]/Count 1>>',
    '<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</Font<</F1 4 0 R>>>>/Contents 5 0 R>>',
    '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>', `<</Length ${text.length}>>stream\n${text}\nendstream`];
  let out = '%PDF-1.4\n';
  const at = objs.map((o, i) => { const p = out.length; out += `${i + 1} 0 obj\n${o}\nendobj\n`; return p; });
  const x = out.length;
  out += `xref\n0 6\n0000000000 65535 f \n${at.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<</Size 6/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`;
  return new Response(out, { status: 200, headers: { 'Content-Type': 'application/pdf' } });
}

async function readCsv(f) {
  const [head, ...rows] = (await f.text()).replace(/^\uFEFF/, '').trim().split(/\r?\n/);
  const cols = head.split(',').map((c) => c.trim());
  const need = ['transaction_id', 'from_account', 'to_account', 'amount', 'timestamp'];
  if (need.some((c) => !cols.includes(c)) || !rows.length) return null;
  const edges = rows.map((r) => {
    const v = r.split(',');
    const get = (c) => (v[cols.indexOf(c)] || '').trim();
    return { id: get('transaction_id'), source: get('from_account'), target: get('to_account'), amount: Number(get('amount')), timestamp: get('timestamp'), type: get('type') || undefined };
  });
  return edges.some((e) => !e.source || !e.target || !(e.amount > 0)) ? null : edges;
}

// Stand-in for the Python service: a simple rule based on number of connections. NOT machine learning.
function score(edges) {
  const ids = [...new Set(edges.flatMap((e) => [e.source, e.target]))];
  return ids.map((accountId) => {
    const out = edges.filter((e) => e.source === accountId);
    const inn = edges.filter((e) => e.target === accountId);
    const riskScore = Math.min(99, inn.length * 12 + out.length * 18 + (inn.length && out.length ? 20 : 0));
    const reasons = [];
    if (out.length > 1) reasons.push(`Money sent to ${out.length} accounts`);
    if (inn.length && out.length) reasons.push('Funds received and forwarded');
    return { accountId, riskScore, riskLevel: riskScore >= 70 ? 'HIGH' : riskScore >= 40 ? 'MEDIUM' : 'LOW', reasons };
  });
}

export async function mockFetch(url, { method, headers, body }) {
  load();
  const u = new URL(url, 'http://mock');
  const p = u.pathname.split('/').slice(2).map(decodeURIComponent);
  const data = typeof body === 'string' ? JSON.parse(body) : body;
  const reply = await route(method, p, u.searchParams, data, headers.Authorization?.split(' ')[1]);
  save();
  return reply;
}

async function route(method, p, query, data, token) {
  const [root, a, b, c] = p;
  if (root === 'auth' && a === 'register') {
    if (!data.name || !/\S+@\S+\.\S+/.test(data.email) || (data.password || '').length < 8) return fail(400, 'Enter a name, a valid email and a password of 8 or more characters.');
    if (db.users.some((x) => x.email === data.email.toLowerCase())) return fail(409, 'This email is already registered.');
    const user = { userId: newId('USR'), name: data.name, email: data.email.toLowerCase(), password: data.password, role: 'user', joinedAt: new Date().toISOString().slice(0, 10) };
    db.users.push(user);
    return json(201, { userId: user.userId });
  }
  if (root === 'auth') {
    const user = data.investigatorId
      ? data.investigatorId === db.investigator.investigatorId && db.investigator
      : db.users.find((x) => x.email === String(data.email).toLowerCase());
    if (!user || user.password !== data.password) return fail(401, 'Incorrect login details.');
    return json(200, { token: `mock.${user.investigatorId || user.email}`, role: user.role, name: user.name });
  }

  const who = token?.slice(5);
  const me = who === db.investigator.investigatorId ? db.investigator : db.users.find((x) => x.email === who);
  if (!me) return fail(401, 'Please log in.');
  const boss = me.role === 'investigator';
  const inbox = boss ? me.investigatorId : me.email;
  const mine = db.complaints.filter((x) => boss || x.owner === me.email);
  const onlyBoss = ['investigator', 'datasets', 'cases', 'model'];
  if (onlyBoss.includes(root) && !boss) return fail(403, 'Investigator access only.');

  if (root === 'complaints') {
    if (!a && method === 'GET') return json(200, { complaints: mine });
    if (!a) {
      if (!data.title || !data.description || !(data.amount > 0) || !data.incidentDate) return fail(400, 'Please fill in all required fields.');
      const item = { ...data, complaintId: newId('CMP'), status: 'SUBMITTED', createdAt: new Date().toISOString(), owner: me.email, userName: me.name, evidence: [] };
      db.complaints.unshift(item);
      notify(me.email, 'Complaint Submitted', `Your complaint ${item.complaintId} was registered.`, item.complaintId);
      notify(db.investigator.investigatorId, 'New complaint received', `${item.complaintId} is waiting for review.`, item.complaintId, 'INFO');
      return json(201, { complaintId: item.complaintId, status: item.status });
    }
    const item = mine.find((x) => x.complaintId === a);
    if (!item) return fail(404, 'Complaint not found.');
    if (!b) return json(200, { ...item, evidenceLock: item.status !== 'SUBMITTED' || db.cases.some((k) => k.complaintId === item.complaintId) ? 'This complaint is being investigated or is closed, so its evidence cannot be deleted.' : null });
    if (method === 'DELETE' && (item.status !== 'SUBMITTED' || db.cases.some((k) => k.complaintId === item.complaintId))) return fail(409, 'This complaint is being investigated or is closed, so its evidence cannot be deleted.');
    if (method === 'DELETE') { item.evidence = item.evidence.filter((e) => e.evidenceId !== c); return json(200, { deleted: true }); }
    const f = data.get('file');
    if (!/\.(pdf|png|jpe?g)$/i.test(f.name)) return fail(400, 'Only PDF, PNG or JPG files are allowed.');
    if (f.size > 5 * 1024 * 1024) return fail(413, 'File is larger than 5 MB.');
    const ev = { evidenceId: newId('EVD'), fileName: f.name, size: f.size, uploadedAt: new Date().toISOString(), description: data.get('description') || '' };
    item.evidence.push(ev);
    return json(201, ev);
  }
  if (root === 'investigator') {
    if (method === 'GET') return json(200, { complaints: db.complaints.filter((x) => !query.get('status') || x.status === query.get('status')) });
    const item = db.complaints.find((x) => x.complaintId === b);
    if (!item) return fail(404, 'Complaint not found.');
    if (!['SUBMITTED', 'UNDER_REVIEW', 'RESOLVED', 'REJECTED'].includes(data.status)) return fail(400, 'Invalid status.');
    item.status = data.status;
    item.remark = data.remark;
    notify(item.owner, 'Complaint Updated', `${item.complaintId} is now ${data.status.replace('_', ' ').toLowerCase()}.${data.remark ? ` Remark: ${data.remark}` : ''}`, item.complaintId);
    return json(200, { complaintId: item.complaintId, status: item.status });
  }
  if (root === 'datasets') {
    if (!a) {
      const edges = await readCsv(data.get('file'));
      if (!edges) return fail(400, 'CSV needs transaction_id, from_account, to_account, amount, timestamp with valid rows.');
      const id = newId('DS');
      db.datasets[id] = { status: 'UPLOADED', edges, accounts: [] };
      return json(201, { datasetId: id, rows: edges.length });
    }
    const d = db.datasets[a === 'latest' ? Object.keys(db.datasets).at(-1) : a];
    if (!d) return fail(404, 'Dataset not found.');
    if (b === 'analyze') {
      d.accounts = score(d.edges);
      d.status = 'COMPLETED';
      notify(me.investigatorId, 'Analysis completed', `Dataset ${a} has been analysed.`, null, 'INFO');
      return json(202, { datasetId: a, status: 'PROCESSING' });
    }
    if (!b) return json(200, { datasetId: a === 'latest' ? Object.keys(db.datasets).at(-1) : a, status: d.status, flaggedAccounts: d.accounts.filter((x) => x.riskLevel === 'HIGH').length });
    if (b === 'graph') return json(200, { nodes: d.accounts.map((x) => ({ id: x.accountId, riskLevel: x.riskLevel })), edges: d.edges });
    if (!c) return json(200, { accounts: d.accounts.filter((x) => !query.get('risk') || x.riskLevel === query.get('risk')).map(({ reasons, ...x }) => x) });
    const x = d.accounts.find((y) => y.accountId === c);
    if (!x) return fail(404, 'Account not found.');
    const sum = (k) => d.edges.filter((e) => e[k] === c).reduce((s, e) => s + e.amount, 0);
    return json(200, { ...x, totalIn: sum('target'), totalOut: sum('source') });
  }
  if (root === 'cases') {
    // Demo mode has no transaction lookup; the form keeps its manual fields.
    if (a?.startsWith('match')) return json(200, { complaintTransactionId: null, match: null });
    if (!a && method === 'GET') {
      const cases = db.cases.map((k) => ({ ...k, riskLevel: k.riskScore == null ? null : k.riskScore >= 70 ? 'HIGH' : k.riskScore >= 40 ? 'MEDIUM' : 'LOW' }));
      const count = (test) => cases.filter(test).length;
      return json(200, { cases, stats: { total: cases.length, active: count((k) => k.status === 'OPEN'), highRiskOpen: count((k) => k.status === 'OPEN' && k.riskLevel === 'HIGH'), resolved: count((k) => k.status === 'CLOSED') } });
    }
    if (!a) {
      const complaint = db.complaints.find((x) => x.complaintId === data.complaintId);
      const d = db.datasets[data.datasetId];
      if (!complaint || !d) return fail(404, 'Complaint or dataset not found.');
      const top = [...d.accounts].sort((x, y) => y.riskScore - x.riskScore)[0];
      const item = { caseId: newId('CASE'), status: 'OPEN', ...data, accountReference: top?.accountId, riskScore: top?.riskScore, fraudCategory: complaint.category || complaint.title,
        assignedInvestigator: me.investigatorId, transactionCount: d.edges.length, createdAt: new Date().toISOString(), history: [{ action: 'CASE_CREATED', by: me.investigatorId, at: new Date().toISOString() }] };
      db.cases.unshift(item);
      return json(201, { caseId: item.caseId, status: 'OPEN' });
    }
    const item = db.cases.find((x) => x.caseId === a);
    if (!item) return fail(404, 'Case not found.');
    if (b === 'report') return pdf([`DigiTrace Investigation Report - ${item.caseId}`, 'SAMPLE DATA', `Status: ${item.status}`, `Complaint: ${item.complaintId}`, `Dataset: ${item.datasetId}`, `Account: ${item.accountReference}`, `Risk score: ${item.riskScore}/100`, 'History:', ...item.history.map((h) => `${h.action} by ${h.by} at ${h.at}`)]);
    if (method === 'PATCH') {
      if (!['OPEN', 'CLOSED'].includes(data.status)) return fail(400, 'Invalid status.');
      item.status = data.status;
      item.history.push({ action: data.status === 'CLOSED' ? 'CASE_CLOSED' : 'CASE_REOPENED', by: me.investigatorId, at: new Date().toISOString(), remark: data.remark });
      return json(200, { caseId: a, status: item.status });
    }
    return json(200, item);
  }
  if (root === 'dashboard') {
    return json(200, boss
      ? { openCases: db.cases.filter((x) => x.status === 'OPEN').length, newComplaints: db.complaints.filter((x) => x.status === 'SUBMITTED').length, highRiskAccounts: Object.values(db.datasets).flatMap((d) => d.accounts).filter((x) => x.riskLevel === 'HIGH').length }
      : { totalComplaints: mine.length, open: mine.filter((x) => ['SUBMITTED', 'UNDER_REVIEW'].includes(x.status)).length, resolved: mine.filter((x) => x.status === 'RESOLVED').length, submitted: mine.filter((x) => x.status === 'SUBMITTED').length, underReview: mine.filter((x) => x.status === 'UNDER_REVIEW').length, rejected: mine.filter((x) => x.status === 'REJECTED').length });
  }
  if (root === 'notifications') {
    if (!a) return json(200, { notifications: db.notifications.filter((n) => n.to === inbox) });
    const n = db.notifications.find((x) => x.id === a && x.to === inbox);
    if (!n) return fail(404, 'Notification not found.');
    n.read = true;
    return json(200, { id: a, read: true });
  }
  if (root === 'model') return json(200, { version: 'v1', precision: null, recall: null, lastTrainedAt: null });
  if (root === 'support') return json(201, { ticketId: newId('SUP') });
  if (root === 'me') {
    if (a === 'password') {
      if (data.currentPassword !== me.password) return fail(400, 'Current password is incorrect.');
      if ((data.newPassword || '').length < 8) return fail(400, 'New password needs 8 or more characters.');
      me.password = data.newPassword;
      return json(200, { changed: true });
    }
    if (method === 'PATCH') ['name', 'mobile', 'gender', 'dob', 'city', 'state', 'country', 'location'].forEach((k) => { if (k in data) me[k] = data[k]; });
    return json(200, hide(me));
  }
  return fail(404, 'Not found.');
}
