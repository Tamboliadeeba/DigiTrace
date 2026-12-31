import { dateTime } from '../../transaction-analysis/utils/format';
import { typeInfo, severityOf } from '../utils/alerts';
import Modal from './Modal';

const SHOWN = ['id', 'message', 'read', 'severity', 'type', 'caseId', 'createdAt', 'status'];

export default function NotificationDetailsModal({ alert: n, busy, error, onMarkRead, onViewCase, onClose }) {
  const extra = Object.entries(n).filter(([k, v]) => !SHOWN.includes(k) && v != null && typeof v !== 'object');
  return (
    <Modal title="Notification Details" onClose={onClose}>
      <dl>
        <dt>Notification ID</dt><dd>{n.id}</dd>
        <dt>Message</dt><dd>{n.message}</dd>
        <dt>Status</dt><dd>{n.read ? 'Read' : 'Unread'}</dd>
        {severityOf(n) && <><dt>Severity</dt><dd>{severityOf(n)}</dd></>}
        {n.type && <><dt>Alert type</dt><dd>{typeInfo(n)[0]}</dd></>}
        {n.caseId && <><dt>Case ID</dt><dd>{n.caseId}</dd></>}
        {n.createdAt && <><dt>Created</dt><dd>{dateTime(n.createdAt)}</dd></>}
        {n.status && <><dt>Alert status</dt><dd>{n.status}</dd></>}
        {extra.map(([k, v]) => <div key={k} className="al-extra"><dt>{k}</dt><dd>{String(v)}</dd></div>)}
      </dl>
      {error && <p className="dt-warn">{error}</p>}
      {!n.caseId && <p className="dt-muted">No associated investigation case available.</p>}
      <footer>
        <button className="dt-btn" disabled={n.read || busy} onClick={() => onMarkRead([n.id])}>Mark as Read</button>
        <button className="dt-btn ghost" disabled={!n.caseId} onClick={() => onViewCase(n.caseId)}>View Case →</button>
        <button className="dt-btn ghost" onClick={onClose}>Close</button>
      </footer>
    </Modal>
  );
}
