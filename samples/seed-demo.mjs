// Fills a DigiTrace website with made-up demo data through its normal API.
// Run:  node samples/seed-demo.mjs            (the deployed site)
//       node samples/seed-demo.mjs <api-url>  (another copy, e.g. http://localhost:5000/api)
import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';

const API = (process.argv[2] || 'https://digitrace-api.onrender.com/api').replace(/\/+$/, '');
const EMAIL = 'demo.user@example.com';

let hidden = false;
const output = new Writable({ write(chunk, encoding, done) { if (!hidden) process.stdout.write(chunk, encoding); done(); } });
const reader = createInterface({ input: process.stdin, output, terminal: process.stdin.isTTY });
const lines = reader[Symbol.asyncIterator]();
async function ask(label, secret = false) {
  process.stdout.write(label);
  hidden = secret;
  const { value = '' } = await lines.next();
  hidden = false;
  if (secret) process.stdout.write('\n');
  return value.trim();
}

async function call(path, { method = 'GET', token, body, ok = [] } = {}) {
  const form = body instanceof FormData;
  const res = await fetch(API + path, {
    method,
    headers: { ...(token && { Authorization: `Bearer ${token}` }), ...(body && !form && { 'Content-Type': 'application/json' }) },
    body: body && (form ? body : JSON.stringify(body)),
    signal: AbortSignal.timeout(180000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok && !ok.includes(res.status)) {
    throw new Error(`${method} ${path} failed (${res.status}): ${data.error?.message || data.error || data.message || 'no details'}`);
  }
  return { status: res.status, data };
}

const daysAgo = (n) => new Date(Date.now() - n * 86400000).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

// A small one-page PDF, clearly marked as demo material.
function pdf(text) {
  const stream = `BT /F1 14 Tf 60 760 Td (DEMO EVIDENCE - not a real record) Tj 0 -28 Td (${text}) Tj ET`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let out = '%PDF-1.4\n';
  const offsets = objects.map((o, i) => { const at = out.length; out += `${i + 1} 0 obj\n${o}\nendobj\n`; return at; });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  out += offsets.map((at) => `${String(at).padStart(10, '0')} 00000 n \n`).join('');
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new Blob([out], { type: 'application/pdf' });
}

// Money collected by one account and moved on quickly, a circular flow, and ordinary payments.
function transactions() {
  const rows = ['transaction_id,from_account,to_account,amount,timestamp'];
  let n = 0;
  const add = (from, to, amount, day, time) =>
    rows.push(`DTX${String(++n).padStart(3, '0')},${from},${to},${amount},${daysAgo(day)}T${time}:00+05:30`);
  [49000, 48500, 47000, 49900, 45000, 46500, 48000, 49500].forEach((amt, i) =>
    add(`ACC_VICTIM${i + 1}`, 'ACC_MULE1', amt, 5, `10:${String(i * 2).padStart(2, '0')}`));
  [95000, 92000, 90000, 88000].forEach((amt, i) => add('ACC_MULE1', `ACC_LAYER${i + 1}`, amt, 5, `10:${20 + i}`));
  [1, 2, 3, 4].forEach((i) => add(`ACC_LAYER${i}`, 'ACC_CASHOUT', 85000 - i * 1000, 5, `10:${30 + i}`));
  add('ACC_RING_A', 'ACC_RING_B', 75000, 4, '14:00');
  add('ACC_RING_B', 'ACC_RING_C', 73000, 4, '14:05');
  add('ACC_RING_C', 'ACC_RING_A', 71000, 4, '14:10');
  for (let i = 1; i <= 14; i++) add(`ACC_CUST${i}`, `ACC_SHOP${(i % 4) + 1}`, 200 + i * 135, 1 + (i % 6), `${10 + (i % 8)}:15`);
  return new Blob([rows.join('\n') + '\n'], { type: 'text/csv' });
}

// transactionId matches a row in the demo CSV, so a case links to its receiving account by itself.
const complaint = (title, category, amount, day, bank, description, transactionId = `DEMO-UPI-${day}${amount}`) => ({
  title, category, amount, bank, description: `[DEMO] ${description}`,
  incidentDate: daysAgo(day), transactionDate: daysAgo(day), paymentMethod: 'UPI',
  transactionId, recipient: 'ACC_MULE1',
});

const COMPLAINTS = [
  complaint('Money sent to a fake KYC agent', 'UPI Fraud', 49000, 5, 'State Bank of India', 'A caller asked for a payment to update KYC and then stopped answering.', 'DTX001'),
  complaint('Payment request posing as a refund', 'Fake Payment Request', 48500, 5, 'PhonePe', 'A collect request was sent as a refund and money left my account.', 'DTX002'),
  complaint('Phishing link took money from account', 'Phishing', 47000, 5, 'HDFC Bank', 'I opened a link about an electricity bill and then saw a debit.', 'DTX003'),
  complaint('Unknown debit from my account', 'Unauthorized Transaction', 12500, 8, 'ICICI Bank', 'A debit appeared that I did not make.'),
  complaint('Online seller never delivered', 'Other', 3200, 12, 'Google Pay', 'I paid for an item that never arrived.'),
];

async function main() {
  console.log(`Adding demo data to ${API}\n`);
  const investigatorId = (await ask('Your investigator ID [INV001]: ')) || 'INV001';
  const investigatorPassword = await ask('Your investigator password (hidden): ', true);
  const userPassword = await ask('Choose a password for the demo user (8+ characters, letters and numbers): ');

  console.log('\nWaking the services (can take a minute or two)...');
  await call('/health');
  if (API.includes('digitrace-api.onrender.com')) {
    await fetch('https://digitrace-analysis.onrender.com/health', { signal: AbortSignal.timeout(180000) });
  }

  const staff = (await call('/auth/login', { method: 'POST', body: { investigatorId, password: investigatorPassword } })).data.token;
  await call('/auth/register', { method: 'POST', body: { name: 'Demo User', email: EMAIL, password: userPassword }, ok: [409] });
  const user = (await call('/auth/login', { method: 'POST', body: { email: EMAIL, password: userPassword } })).data.token;

  console.log('Adding complaints and evidence...');
  const existing = (await call('/complaints', { token: user })).data.complaints;
  const ids = [];
  for (const item of COMPLAINTS) {
    const found = existing.find((c) => c.title === item.title);
    if (found) { ids.push(found.complaintId); continue; }
    const id = (await call('/complaints', { method: 'POST', token: user, body: item })).data.complaintId;
    const form = new FormData();
    form.append('file', pdf(`Payment screenshot for ${id}`), `demo_evidence_${id}.pdf`);
    await call(`/complaints/${id}/evidence`, { method: 'POST', token: user, body: form });
    ids.push(id);
  }

  console.log('Uploading and analysing transactions...');
  const form = new FormData();
  form.append('file', transactions(), 'demo_transactions.csv');
  const { datasetId } = (await call('/datasets', { method: 'POST', token: staff, body: form })).data;
  await call(`/datasets/${datasetId}/analyze`, { method: 'POST', token: staff });
  let status = 'PROCESSING';
  for (let i = 0; i < 90 && status === 'PROCESSING'; i++) {
    await new Promise((done) => setTimeout(done, 2000));
    status = (await call(`/datasets/${datasetId}`, { token: staff })).data.status;
  }
  if (status !== 'COMPLETED') throw new Error(`The analysis ended as ${status}. Run this script again.`);

  console.log('Reviewing complaints and creating cases...');
  const review = (id, state, remark) =>
    call(`/investigator/complaints/${id}`, { method: 'PATCH', token: staff, body: { status: state, remark } });
  const queue = (await call('/investigator/complaints', { token: staff })).data.complaints;
  const untouched = (id) => queue.find((c) => c.complaintId === id)?.status === 'SUBMITTED';
  // The fifth complaint stays SUBMITTED so it can be reviewed live during the demo.
  const plan = [
    ['UNDER_REVIEW', 'Linked to a suspected mule account. Case opened.'],
    ['UNDER_REVIEW', 'Same receiving account as another complaint.'],
    ['RESOLVED', 'Bank confirmed the amount was frozen and returned.'],
    ['REJECTED', 'The bank showed this was an approved auto-payment.'],
  ];
  for (const [i, [state, remark]] of plan.entries()) if (untouched(ids[i])) await review(ids[i], state, remark);

  const cases = (await call('/cases', { token: staff })).data.cases;
  // The second complaint gets no case, so a case can be created live.
  for (const i of [0, 2]) {
    if (cases.some((c) => c.complaintId === ids[i])) continue;
    const { caseId } = (await call('/cases', { method: 'POST', token: staff, body: { complaintId: ids[i], datasetId, accountReference: 'ACC_MULE1' } })).data;
    const state = i === 2 ? 'CLOSED' : 'OPEN';
    const remark = i === 2 ? 'Money recovered. Closing the case.' : 'Tracing where the money went next.';
    await call(`/cases/${caseId}`, { method: 'PATCH', token: staff, body: { status: state, remark } });
  }

  const alerts = (await call('/investigator/alerts?status=NEW&limit=100', { token: staff })).data.alerts;
  for (const a of alerts.slice(0, 2)) {
    await call(`/investigator/alerts/${a.id}/status`, { method: 'PATCH', token: staff, body: { status: 'ACKNOWLEDGED', remarks: 'Checking this one.' } });
  }

  console.log(`\nDone. Demo user: ${EMAIL} (with the password you just chose).`);
  console.log(`Demo transactions are saved as ${datasetId}.`);
}

try {
  await main();
} catch (err) {
  console.error(`\nStopped: ${err.message}`);
  process.exitCode = 1;
} finally {
  reader.close();
}
