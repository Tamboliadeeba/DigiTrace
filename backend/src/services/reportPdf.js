// Draws the case report as a PDF. It only lays out what services/report.js supplies.
import PDFDocument from 'pdfkit';

const NAVY = '#0B2345', CYAN = '#27C5F5', INK = '#111827', MUTED = '#5b6472', LINE = '#d5dde8', STRIPE = '#f1f5fa';
const LEFT = 48, TOP = 88, BOTTOM = 56;

// The built-in PDF fonts cover Latin text only; anything else is shown as "?".
const clean = (value) => (value == null || value === '' ? 'Not available' : String(value)
  .replaceAll('\u20b9', 'Rs. ').replaceAll('\u2192', '->').replace(/\r/g, '')
  .replace(/[^\n\x20-\x7e\xa0-\xff\u2013\u2014\u2018\u2019\u201c\u201d\u2022\u2026\u20ac]/g, '?'));
const money = (n) => (n == null ? 'Not available' : `Rs. ${Number(n).toLocaleString('en-IN')}`);
const label = (s) => (s ? String(s).toLowerCase().replaceAll('_', ' ').replace(/^\w/, (c) => c.toUpperCase()) : 'Not available');
const when = (value) => (!value ? 'Not available' : new Date(value).toLocaleString('en-IN', {
  timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric',
  ...(String(value).length > 10 || value instanceof Date ? { hour: '2-digit', minute: '2-digit' } : {}),
}));

export function renderReport(r) {
  const doc = new PDFDocument({
    size: 'A4', bufferPages: true, margins: { top: TOP, bottom: BOTTOM, left: LEFT, right: LEFT },
    info: { Title: `DigiTrace ${r.title ?? 'Investigation Report'} ${r.caseId}`, Author: 'DigiTrace' },
  });
  const chunks = [];
  const done = new Promise((resolve, reject) => {
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });
  const width = doc.page.width - LEFT * 2;
  const room = (height) => { if (doc.y + height > doc.page.height - BOTTOM) doc.addPage(); };

  const heading = (title) => {
    room(70);
    doc.moveDown(0.8).font('Helvetica-Bold').fontSize(12.5).fillColor(NAVY).text(title, LEFT, doc.y, { width });
    doc.moveTo(LEFT, doc.y + 2).lineTo(LEFT + width, doc.y + 2).lineWidth(1.2).strokeColor(CYAN).stroke();
    doc.y += 8;
  };
  const text = (value, { color = INK, size = 9.5 } = {}) => {
    doc.font('Helvetica').fontSize(size).fillColor(color).text(clean(value), LEFT, doc.y, { width, lineGap: 2 });
    doc.y += 3;
  };
  const bullets = (items) => items.forEach((item) => text(`\u2022  ${item}`));

  // Rows break onto new pages and the header row is repeated.
  const table = (head, rows, widths) => {
    const draw = (cells, isHead, shade) => {
      doc.font(isHead ? 'Helvetica-Bold' : 'Helvetica').fontSize(8.8);
      const values = cells.map(clean);
      const height = Math.max(...values.map((v, i) => doc.heightOfString(v, { width: widths[i] - 10 }))) + 9;
      if (doc.y + height > doc.page.height - BOTTOM) {
        doc.addPage();
        if (!isHead && head) draw(head, true);
        doc.font(isHead ? 'Helvetica-Bold' : 'Helvetica').fontSize(8.8);
      }
      const y = doc.y;
      if (isHead) doc.rect(LEFT, y, width, height).fill(NAVY);
      else if (shade) doc.rect(LEFT, y, width, height).fill(STRIPE);
      let x = LEFT;
      values.forEach((value, i) => {
        doc.fillColor(isHead ? '#ffffff' : INK).text(value, x + 5, y + 5, { width: widths[i] - 10 });
        x += widths[i];
      });
      doc.moveTo(LEFT, y + height).lineTo(LEFT + width, y + height).lineWidth(0.5).strokeColor(LINE).stroke();
      doc.y = y + height;
    };
    if (head) { room(50); draw(head, true); }
    rows.forEach((row, i) => draw(row, false, i % 2));
    doc.x = LEFT;
    doc.y += 6;
  };
  const fields = (pairs) => table(null, pairs, [140, width - 140]);

  // Text the investigator typed, one paragraph per line.
  const written = (value) => text(value || 'Not recorded.');

  const c = r.complaint;
  if (r.title && r.title !== 'Investigation Report') {
    doc.font('Helvetica-Bold').fontSize(16).fillColor(NAVY).text(clean(r.title), LEFT, doc.y, { width });
  }
  const edit = r.revision?.updatedBy ? [['Last edited', `${when(r.revision.updatedAt)} by ${r.revision.updatedBy}`]] : [];
  heading('Report information');
  fields([['Report ID', r.reportId], ['Case ID', r.caseId], ['Generated on', when(r.generatedOn)], ['Investigation status', label(r.status)],
    ['Case created', when(r.createdAt)], ['Assigned investigator', r.investigator], ['Fraud category', r.fraudCategory], ['Dataset', r.datasetId], ...edit]);

  heading('Complainant');
  fields([['Name', c.complainant], ['Email', c.email], ['Mobile', c.mobile]]);

  heading('Complaint details');
  fields([['Complaint ID', c.complaintId], ['Title', c.title], ['Category', c.category], ['Reported amount', money(c.amount)],
    ['Transaction ID', c.transactionId], ['Incident date', when(c.incidentDate)], ['Complaint status', label(c.status)],
    ['Description', c.description]]);

  heading('Suspect account and risk');
  fields([['Account', r.suspect.account], ['Risk score', r.suspect.riskScore == null ? 'Not scored' : `${r.suspect.riskScore} / 100`],
    ['Risk classification', r.suspect.riskLevel ?? 'Not scored']]);

  heading('Reasons for suspicion');
  bullets(r.reasons);

  heading('Investigation findings');
  bullets(r.findings);

  heading('Transaction analysis');
  const a = r.analysis;
  fields([['Money received', `${money(a.received.amount)} (${a.received.count} transfers)`],
    ['Money sent', `${money(a.sent.amount)} (${a.sent.count} transfers)`],
    ['Activity period', a.first ? `${when(a.first)} to ${when(a.last)}` : 'Not available']]);
  if (a.transfers.length) {
    table(['Date and time', 'Reference', 'From', 'To', 'Amount'],
      a.transfers.map((t) => [when(t.timestamp), `${t.id}${t.reported ? ' (reported)' : ''}`, t.from, t.to, money(t.amount)]),
      [105, 110, 100, 100, width - 415]);
    if (a.more) text(`${a.more} later transfers are not listed.`, { color: MUTED, size: 8.5 });
  }

  heading('Money trail');
  if (!r.trail.length) text('No transfers are available for the suspect account.');
  r.trail.forEach((stage) => {
    room(70);
    doc.font('Helvetica-Bold').fontSize(10).fillColor(NAVY).text(stage.title, LEFT, doc.y, { width });
    doc.y += 4;
    table(['From', 'To', 'Amount', 'Transfers'],
      stage.rows.map((row) => [row.from, row.to, money(row.amount), `${row.count}${row.reported ? ' (includes reported)' : ''}`]),
      [140, 140, 110, width - 390]);
    if (stage.more) text(`${stage.more} more account links are not shown.`, { color: MUTED, size: 8.5 });
  });

  heading('Investigator remarks');
  written(r.remarks);
  heading('Recommended action');
  written(r.recommendedAction);
  heading('Investigation conclusion');
  written(r.conclusion);

  heading('Case history');
  if (r.history.length) {
    table(['Date and time', 'Action', 'By', 'Remark'],
      r.history.map((h) => [when(h.at), label(h.action), h.by, h.remark || '-']), [105, 95, 60, width - 260]);
  } else text('No history is recorded for this case.');

  heading('Evidence references');
  if (r.evidence.length) {
    table(['Evidence ID', 'File name', 'Type', 'Size', 'Uploaded'],
      r.evidence.map((e) => [e.evidenceId, e.description ? `${e.fileName}\n${e.description}` : e.fileName,
        e.fileType.split('/')[1].toUpperCase(), `${Math.ceil(e.size / 1024)} KB`, when(e.uploadedAt)]),
      [70, width - 285, 45, 55, 115]);
  } else text('No evidence is attached to this complaint.');

  doc.y += 10;
  room(40);
  text(r.disclaimer, { color: MUTED, size: 8.5 });

  // Header and page numbers, once the number of pages is known.
  const { start, count } = doc.bufferedPageRange();
  for (let i = start; i < start + count; i += 1) {
    doc.switchToPage(i);
    const { width: w, height: h } = doc.page;
    doc.page.margins.bottom = 0; // writing in the footer must not add a page
    doc.rect(0, 0, w, 60).fill(NAVY);
    doc.rect(0, 60, w, 3).fill(CYAN);
    doc.font('Helvetica-Bold').fontSize(18).fillColor('#ffffff').text('DigiTrace', LEFT, 22, { lineBreak: false });
    doc.font('Helvetica').fontSize(10).text('Investigation Report', LEFT, 27, { width, align: 'right', lineBreak: false });
    doc.fontSize(7.5).fillColor(MUTED).text(`CONFIDENTIAL  |  ${r.caseId}`, LEFT, h - 32, { lineBreak: false });
    doc.text(`Page ${i + 1} of ${count}`, LEFT, h - 32, { width, align: 'right', lineBreak: false });
  }
  doc.end();
  return done;
}
