import React, { useEffect, useRef, useState } from 'react';
import Icon from '../../mule-detection/components/Icon';
import { formatMoney, formatTime } from '../../mule-detection/services/muleDetectionService';
import { typeOf } from '../services/reportTemplates';
import { getCaseReportPdf } from '../services/casesService';

const Unavailable = ({ children }) => <p className="rpt-na">{children}</p>;
const NO_DATA = 'Unavailable: no dataset is linked to this report.';

function Table({ head, rows }) {
  if (!rows.length) return <Unavailable>No records for this selection.</Unavailable>;
  return (
    <div className="mdd-table-wrap"><table>
      <thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
      <tbody>{rows.map((r) => <tr key={r[0]}>{r.map((c, i) => <td key={i}>{c}</td>)}</tr>)}</tbody>
    </table></div>
  );
}

// Simple circular layout of the real transaction links.
function Network({ edges, nodes, focus }) {
  const all = [...new Set(edges.flatMap((e) => [e.source, e.target]))];
  if (!all.length) return <Unavailable>No transaction links for this selection.</Unavailable>;
  const ids = all.sort((a, b) => (b === focus) - (a === focus)).slice(0, 30);
  const pos = new Map(ids.map((n, i) => {
    const t = (i / ids.length) * 2 * Math.PI - Math.PI / 2;
    return [n, [300 + 220 * Math.cos(t), 180 + 135 * Math.sin(t)]];
  }));
  const level = new Map(nodes.map((n) => [n.id, n.riskLevel]));
  return (
    <>
      <svg className="rpt-graph" viewBox="0 0 600 370" role="img" aria-label="Account network">
        <defs><marker id="rpt-arrow" viewBox="0 0 10 10" refX="26" refY="5" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M0 0L10 5L0 10z" fill="#27C5F5" /></marker></defs>
        {edges.filter((e) => pos.has(e.source) && pos.has(e.target)).map((e) => {
          const [a, b] = [pos.get(e.source), pos.get(e.target)];
          return <line key={e.id} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#27C5F5" strokeWidth="1.500" markerEnd="url(#rpt-arrow)" />;
        })}
        {ids.map((n) => {
          const [x, y] = pos.get(n);
          return (
            <g key={n}>
              <circle cx={x} cy={y} r={n === focus ? 16 : 12} fill={level.get(n) === 'HIGH' ? '#F5C84C' : '#1769AA'} stroke="#27C5F5" strokeWidth="2" />
              <text x={x} y={y + 29} textAnchor="middle">{n}{level.get(n) ? ` (${level.get(n)})` : ''}</text>
            </g>
          );
        })}
      </svg>
      {all.length > ids.length && <Unavailable>Diagram shows 30 of {all.length} accounts.</Unavailable>}
    </>
  );
}

export default function ReportPreview({ report, investigator, onClose, onDownload, downloading }) {
  const [pdf, setPdf] = useState({});
  const url = useRef(null);
  const back = useRef(null);
  useEffect(() => {
    back.current.focus();
    const esc = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => { window.removeEventListener('keydown', esc); if (url.current) URL.revokeObjectURL(url.current); url.current = null; };
  }, []);

  async function showPdf() {
    setPdf({ loading: true });
    try {
      const blob = await getCaseReportPdf(report.caseInfo.caseId);
      url.current = URL.createObjectURL(blob);
      setPdf({ url: url.current });
    } catch (e) { setPdf({ error: e.status === 404 ? 'The server has no PDF for this case.' : e.message }); }
  }

  const { caseInfo, dataset, accounts, edges, findings, account, sections, accountId } = report;
  const type = typeOf(report.type);
  const has = (s) => sections.includes(s);
  const total = (edges || []).reduce((s, e) => s + Number(e.amount || 0), 0);
  let n = 0;
  const H = ({ children }) => <h4>{++n}. {children}</h4>;

  return (
    <div className="mdd-overlay rpt-overlay">
      <div className="rpt-modal" role="dialog" aria-modal="true" aria-label="Investigation Report Preview">
        <div className="rpt-bar">
          <button ref={back} className="mdd-btn ghost small" onClick={onClose}>Back to reports</button>
          <h3>Investigation Report Preview</h3>
          <button className="mdd-btn small" onClick={() => window.print()}>Save draft as PDF</button>
          <button className="mdd-btn small ghost" onClick={showPdf} disabled={pdf.loading}>{pdf.loading ? 'Loading…' : 'View case PDF'}</button>
          <button className="mdd-btn small ghost" onClick={() => onDownload(caseInfo.caseId)} disabled={downloading === caseInfo.caseId}>
            <Icon name="download" size={14} /> Download case PDF</button>
        </div>
        {pdf.error && <p className="rpt-error">⚠ {pdf.error}</p>}
        {pdf.url && <iframe className="rpt-pdf" title="Official case PDF" src={pdf.url} />}
        <article className="rpt-doc">
          <header>
            <h2>DigiTrace: {type.label}</h2>
            <p className="rpt-na">Draft compiled in the browser from server data. It is not the official case PDF.</p>
            <dl>
              <dt>Report ID</dt><dd>Not assigned</dd>
              <dt>Case ID</dt><dd>{caseInfo.caseId}</dd>
              <dt>Account Reference</dt><dd>{accountId || 'All accounts'}{accountId && !account ? ' (not verified)' : ''}</dd>
              <dt>Compiled</dt><dd>{formatTime(report.compiledAt)}</dd>
              <dt>Investigator</dt><dd>{investigator || 'Not available'}</dd>
              <dt>Date range</dt><dd>{report.from || report.to ? `${report.from || 'start'} to ${report.to || 'latest'}` : 'All dates'}</dd>
            </dl>
          </header>

          <H>Investigation Overview</H>
          <p>{dataset ? `Dataset ${dataset.datasetId}: ${dataset.status}${dataset.flaggedAccounts !== undefined ? `, ${dataset.flaggedAccounts} flagged accounts` : ''}.` : NO_DATA}</p>

          <H>Case Information</H>
          <p>Status: {caseInfo.status}{report.complaintId ? ` · Complaint: ${report.complaintId}` : ''}</p>
          <Table head={['Time', 'Action', 'By']} rows={(caseInfo.history || []).map((h) => [formatTime(h.at), h.action, h.by])} />

          {has('TRANSACTION_ANALYSIS') && (<>
            <H>Transaction Analysis</H>
            {!edges ? <Unavailable>{NO_DATA}</Unavailable> : (<>
              <p>{edges.length} transactions, total {formatMoney(total)}.
                {account && ` Account totals for all dates: in ${formatMoney(account.totalIn)}, out ${formatMoney(account.totalOut)}.`}</p>
              <Table head={['ID', 'From', 'To', 'Amount', 'Time']} rows={edges.map((e) => [e.id, e.source, e.target, formatMoney(e.amount), formatTime(e.timestamp)])} />
            </>)}
          </>)}

          {type.mule && (<>
            <H>Mule Account Detection</H>
            <p>The system has no official mule classification. High-risk accounts below require review.</p>
            {!accounts ? <Unavailable>{NO_DATA}</Unavailable>
              : <Table head={['Account', 'Risk score']} rows={accounts.filter((a) => a.riskLevel === 'HIGH').map((a) => [a.accountId, a.riskScore])} />}
          </>)}

          {has('NETWORK_VISUALIZATION') && (<>
            <H>Network Visualization</H>
            {!edges ? <Unavailable>{NO_DATA}</Unavailable> : <Network edges={edges} nodes={report.nodes} focus={accountId} />}
          </>)}

          {has('RISK_ASSESSMENT') && (<>
            <H>Risk Assessment</H>
            <p>Scores cover the whole dataset; the date range does not change them.</p>
            {!accounts ? <Unavailable>{NO_DATA}</Unavailable>
              : <Table head={['Account', 'Score', 'Level']} rows={accounts.map((a) => [a.accountId, a.riskScore, a.riskLevel])} />}
          </>)}

          <H>Detection Findings</H>
          {!findings ? <Unavailable>{NO_DATA}</Unavailable> : !findings.length ? <p>No high-risk accounts were returned.</p>
            : findings.map((a) => (
              <div key={a.accountId}><b>{a.accountId}</b> ({a.riskLevel}, {a.riskScore})
                <ul>{a.reasons?.length ? a.reasons.map((r) => <li key={r}>{r}</li>) : <li>No reasons returned.</li>}</ul></div>
            ))}
          {report.omitted > 0 && <Unavailable>{report.omitted} more high-risk accounts are not detailed here.</Unavailable>}

          <H>Investigation Summary</H>
          <p>Case {caseInfo.caseId} is {caseInfo.status}.
            {edges && ` This draft covers ${edges.length} transactions and ${accounts.length} accounts; high-risk accounts: ${accounts.filter((a) => a.riskLevel === 'HIGH').length}.`}
            {' '}Conclusions are for the investigator to record.</p>
        </article>
      </div>
    </div>
  );
}
