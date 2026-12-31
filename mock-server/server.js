/* Test double for the API contract. SAMPLE DATA ONLY. Never deploy. No npm install needed. */
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 5000;
const edge = (n, source, target, amount, min) =>
  ({ id: `TXN${n}`, source, target, amount, timestamp: `2026-12-20T10:${String(min).padStart(2, '0')}:00+05:30` });
const edges = [
  edge(101, 'ACC_V', 'ACC_A', 50000, 30), edge(102, 'ACC_A', 'ACC_B', 20000, 31), edge(103, 'ACC_A', 'ACC_C', 18000, 33),
  edge(104, 'ACC_A', 'ACC_D', 12000, 34), edge(105, 'ACC_B', 'ACC_E', 19500, 40), edge(106, 'ACC_C', 'ACC_E', 17500, 42),
  edge(107, 'ACC_E', 'ACC_F', 36000, 50),
];
const accounts = [['ACC_A', 87, 'HIGH', ['Money split into 3 accounts within 5 minutes']],
  ['ACC_E', 76, 'HIGH', ['Received funds from 2 accounts and forwarded them in a layering pattern']],
  ['ACC_B', 58, 'MEDIUM', ['Funds forwarded within 9 minutes']], ['ACC_C', 55, 'MEDIUM', ['Funds forwarded within 9 minutes']],
  ['ACC_F', 41, 'MEDIUM', []], ['ACC_D', 22, 'LOW', []], ['ACC_V', 8, 'LOW', []]]
  .map(([accountId, riskScore, riskLevel, reasons]) => ({ accountId, riskScore, riskLevel, reasons }));
const datasets = { DS001: { status: 'COMPLETED' } };
// Smallest useful PDF, so preview and download can be tried.
function samplePdf(text) {
  const stream = `BT /F1 16 Tf 60 760 Td (${text}) Tj ET`;
  const objs = ['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Kids[3 0 R]/Count 1>>',
    '<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</Font<</F1 4 0 R>>>>/Contents 5 0 R>>',
    '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>', `<</Length ${stream.length}>>stream\n${stream}\nendstream`];
  let out = '%PDF-1.4\n';
  const offsets = objs.map((o, i) => { const at = out.length; out += `${i + 1} 0 obj\n${o}\nendobj\n`; return at; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
  return `${out}trailer\n<</Size ${objs.length + 1}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`;
}
const notes = [{ id: 'NTF001', message: 'CMP001 is under review', read: false }, { id: 'NTF002', message: 'New complaint received', read: false }];
let next = 2;
// PROPOSED profile extension (not in Draft v1). Used only with ?proposed=1.
const me = { investigatorId: 'DEMO-INV', fullName: 'Demo Investigator', email: 'demo@example.com', mobile: '+91 90000 00000',
  department: 'Sample Unit', designation: 'Sample Investigator', employeeId: 'EMP-DEMO', officeLocation: 'Sample City',
  joinedAt: '2026-12-01', verified: true, twoFactorEnabled: false, lastLoginAt: '2026-12-26T10:24:00+05:30',
  stats: { assignedCases: 4, completedCases: 3, activeInvestigations: 1 } };

const send = (res, code, body, type = 'application/json') => {
  res.writeHead(code, { 'Content-Type': type, 'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET,POST,PATCH' });
  res.end(type === 'application/json' ? JSON.stringify(body) : body);
};

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  const chunks = [];
  req.on('data', (c) => chunks.push(c));
  req.on('end', () => {
    if (req.method === 'OPTIONS') return send(res, 204, null);
    const statics = { '/': ['index.html', 'text/html'], '/bundle.js': ['bundle.js', 'text/javascript'], '/bundle.css': ['bundle.css', 'text/css'] };
    if (statics[url.pathname]) {
      const [file, type] = statics[url.pathname];
      return send(res, 200, fs.readFileSync(path.join(__dirname, '../demo', file)), `${type}; charset=utf-8`);
    }
    if (!/^Bearer .+/.test(req.headers.authorization || '')) return send(res, 401, { error: 'Not logged in' });
    const p = url.pathname.split('/').slice(2);
    const body = Buffer.concat(chunks).toString();
    const route = `${req.method} ${p[0]}`;
    if (route === 'GET notifications') return send(res, 200, { notifications: notes });
    if (route === 'PATCH notifications') {
      const n = notes.find((x) => x.id === p[1]);
      if (!n) return send(res, 404, { error: 'Not found' });
      n.read = true; return send(res, 200, { id: n.id, read: true });
    }
    if (route === 'GET dashboard') return send(res, 200, { openCases: 3, newComplaints: 5, highRiskAccounts: 7 });
    if (p[0] === 'investigator' && p[1] === 'me') {
      if (p[2] === 'password') {
        return JSON.parse(body).currentPassword === 'Demo@1234' ? send(res, 200, { changed: true })
          : send(res, 400, { error: 'Current password is incorrect' });
      }
      if (p[2] === 'login-activity') return send(res, 200, { activity: [{ at: me.lastLoginAt, device: 'Sample browser', success: true }] });
      if (req.method === 'PATCH') {
        const changes = JSON.parse(body);
        ['fullName', 'mobile', 'officeLocation'].forEach((k) => { if (k in changes) me[k] = changes[k]; });
      }
      return send(res, 200, me);
    }
    if (route === 'GET investigator') return send(res, 200, { complaints: [{ complaintId: 'CMP001', userName: 'Asha', amount: 50000, status: 'UNDER_REVIEW' }] });
    if (route === 'GET cases') {
      if (p[1] !== 'CASE001') return send(res, 404, { error: 'Case not found' });
      if (p[2] === 'report') return send(res, 200, samplePdf('DigiTrace SAMPLE case report - CASE001'), 'application/pdf');
      return send(res, 200, { caseId: 'CASE001', status: 'OPEN', history: [{ action: 'CASE_CREATED', by: 'INV001', at: '2026-12-28T15:00:00+05:30' }] });
    }
    if (route === 'POST cases') return send(res, 201, { caseId: 'CASE001', status: 'OPEN' });
    if (p[0] !== 'datasets') return send(res, 404, { error: 'Not found' });
    if (req.method === 'POST' && !p[1]) {
      const csv = body.split('\r\n\r\n')[1]?.split('\r\n--')[0] || '';
      const id = `DS00${next++}`;
      datasets[id] = { status: 'UPLOADED' };
      return send(res, 201, { datasetId: id, rows: Math.max(0, csv.trim().split(/\r?\n/).length - 1) });
    }
    const d = datasets[p[1]];
    if (!d) return send(res, 404, { error: 'Dataset not found' });
    if (p[2] === 'analyze') {
      if (d.status === 'PROCESSING') return send(res, 409, { error: 'Already processing' });
      d.status = 'PROCESSING';
      setTimeout(() => { d.status = 'COMPLETED'; }, 4000);
      return send(res, 202, { datasetId: p[1], status: 'PROCESSING' });
    }
    if (!p[2]) return send(res, 200, { datasetId: p[1], status: d.status,
      ...(d.status === 'COMPLETED' && { flaggedAccounts: accounts.filter((a) => a.riskLevel === 'HIGH').length }) });
    const done = d.status === 'COMPLETED';
    if (p[2] === 'graph') return send(res, 200, { nodes: done ? accounts.map((a) => ({ id: a.accountId, riskLevel: a.riskLevel })) : [], edges: done ? edges : [] });
    if (p[2] === 'accounts' && !p[3]) return send(res, 200, { accounts: done ? accounts.filter((a) => a.riskLevel === url.searchParams.get('risk'))
      .map(({ reasons, ...a }) => a) : [] });
    const a = done && accounts.find((x) => x.accountId === decodeURIComponent(p[3] || ''));
    if (!a) return send(res, 404, { error: 'Account not found' });
    const sum = (key) => edges.filter((e) => e[key] === a.accountId).reduce((s, e) => s + e.amount, 0);
    return send(res, 200, { ...a, totalIn: sum('target'), totalOut: sum('source') });
  });
}).listen(PORT, () => console.log(`Demo: http://localhost:${PORT}`));
