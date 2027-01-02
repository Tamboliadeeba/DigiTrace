// Dashboard figures, notifications, profile, password and support requests.
import { AppError } from '../utils/AppError.js';
import { hashPassword, verifyPassword } from '../utils/password.js';
import { checkName, checkNewPassword } from '../validators/auth.js';

const invalid = (message) => new AppError(400, 'VALIDATION_ERROR', message);

// Table and column names come from this list only, never from the request.
const ROLES = {
  user: { table: 'users', ref: 'user_id', profile: 'user_profiles', fk: 'user_id', owner: 'user_id',
    fields: { mobile: 20, gender: 30, city: 100, state: 100, country: 100 }, dob: true },
  investigator: { table: 'investigators', ref: 'investigator_id', profile: 'investigator_profiles', fk: 'investigator_id', owner: 'investigator_id',
    fields: { mobile: 20, department: 100, designation: 100, location: 100 } },
};

async function accountKey(db, user) {
  const r = ROLES[user.role];
  const row = (await db.query(`SELECT id, password_hash, name FROM ${r.table} WHERE ${r.ref} = $1`, [user.id])).rows[0];
  if (!row) throw new AppError(401, 'INVALID_TOKEN', 'Please log in again.');
  return { ...row, ...r };
}

export async function dashboard(db, user) {
  if (user.role === 'investigator') {
    return (await db.query(
      `SELECT (SELECT count(*)::int FROM cases WHERE status = 'OPEN') AS "openCases",
              (SELECT count(*)::int FROM complaints WHERE status = 'SUBMITTED') AS "newComplaints",
              (SELECT count(*)::int FROM latest_account_risk WHERE risk_level = 'HIGH') AS "highRiskAccounts"`)).rows[0];
  }
  const { id } = await accountKey(db, user);
  return (await db.query(
    `SELECT count(*)::int AS "totalComplaints",
            (count(*) FILTER (WHERE status IN ('SUBMITTED', 'UNDER_REVIEW')))::int AS open,
            (count(*) FILTER (WHERE status = 'RESOLVED'))::int AS resolved
     FROM complaints WHERE user_id = $1`, [id])).rows[0];
}

export async function notifications(db, user) {
  const { id, owner } = await accountKey(db, user);
  return {
    notifications: (await db.query(
      `SELECT n.notification_id AS id, n.title, n.message, n.severity, n.is_read AS read,
              c.complaint_id AS "complaintId", n.created_at AS "createdAt",
              n.type, n.occurrences, n.last_occurred_at AS "lastOccurredAt"
       FROM notifications n LEFT JOIN complaints c ON c.id = n.complaint_id
       WHERE n.${owner} = $1 AND NOT n.hidden
       ORDER BY COALESCE(n.last_occurred_at, n.created_at) DESC, n.id DESC LIMIT 500`, [id])).rows,
  };
}

export async function markRead(db, user, notificationId) {
  const { id, owner } = await accountKey(db, user);
  const { rowCount } = await db.query(
    `UPDATE notifications SET is_read = true, read_at = COALESCE(read_at, now())
     WHERE notification_id = $1 AND ${owner} = $2`, [notificationId, id]);
  if (!rowCount) throw new AppError(404, 'NOT_FOUND', 'Notification not found.');
  return { id: notificationId, read: true };
}

export async function profile(db, user) {
  const a = await accountKey(db, user);
  const extra = Object.keys(a.fields).map((f) => `p.${f}`).join(', ');
  const email = user.role === 'user' ? 'u.email' : 'p.email';
  const dob = a.dob ? ", to_char(p.dob, 'YYYY-MM-DD') AS dob" : '';
  const row = (await db.query(
    `SELECT u.${a.ref} AS "${user.role === 'user' ? 'userId' : 'investigatorId'}", u.name, ${email} AS email,
            to_char(u.created_at, 'YYYY-MM-DD') AS "joinedAt", ${extra}${dob}
     FROM ${a.table} u LEFT JOIN ${a.profile} p ON p.${a.fk} = u.id WHERE u.id = $1`, [a.id])).rows[0];
  return { ...Object.fromEntries(Object.entries(row).map(([k, v]) => [k, v ?? ''])), role: user.role };
}

export async function saveProfile(db, user, body = {}) {
  const a = await accountKey(db, user);
  const name = 'name' in body ? checkName(body.name) : null;
  const values = {};
  for (const [field, max] of Object.entries(a.fields)) {
    if (!(field in body)) continue;
    const value = String(body[field] ?? '').trim();
    if (value.length > max || value.includes('\u0000')) throw invalid(`${field} can be up to ${max} characters.`);
    values[field] = value || null;
  }
  if (a.dob && 'dob' in body) {
    const value = String(body.dob ?? '').trim();
    if (value && (!/^\d{4}-\d{2}-\d{2}$/.test(value) || new Date(`${value}T00:00:00Z`).toJSON()?.slice(0, 10) !== value)) throw invalid('Enter a real date of birth.');
    values.dob = value || null;
  }
  if (name) await db.query(`UPDATE ${a.table} SET name = $1 WHERE id = $2`, [name, a.id]);
  const cols = Object.keys(values);
  if (cols.length) {
    await db.query(
      `INSERT INTO ${a.profile} (${a.fk}, ${cols.join(', ')}) VALUES ($1, ${cols.map((_, i) => `$${i + 2}`).join(', ')})
       ON CONFLICT (${a.fk}) DO UPDATE SET ${cols.map((c) => `${c} = EXCLUDED.${c}`).join(', ')}`,
      [a.id, ...cols.map((c) => values[c])]);
  }
  return profile(db, user);
}

export async function changePassword(db, user, body = {}) {
  const a = await accountKey(db, user);
  if (typeof body.currentPassword !== 'string' || !await verifyPassword(body.currentPassword, a.password_hash)) {
    throw invalid('Current password is incorrect.');
  }
  await db.query(`UPDATE ${a.table} SET password_hash = $1 WHERE id = $2`,
    [await hashPassword(checkNewPassword(body.newPassword)), a.id]);
  return { changed: true };
}

export async function createSupportRequest(db, user, body = {}) {
  const a = await accountKey(db, user);
  const subject = String(body.subject ?? '').trim();
  const message = String(body.message ?? '').trim();
  if (!subject || subject.length > 200) throw invalid('Enter a subject (up to 200 characters).');
  if (!message || message.length > 5000) throw invalid('Enter a message (up to 5000 characters).');
  const category = ['Complaint', 'Evidence', 'Account', 'Other'].includes(body.category) ? body.category : 'Other';
  let complaintKey = null;
  if (body.complaintId && user.role === 'user') {
    complaintKey = (await db.query('SELECT id FROM complaints WHERE complaint_id = $1 AND user_id = $2', [String(body.complaintId), a.id])).rows[0]?.id;
    if (!complaintKey) throw new AppError(404, 'NOT_FOUND', 'Complaint not found.');
  }
  const { rows } = await db.query(
    `INSERT INTO support_requests (${a.owner}, subject, category, complaint_id, message)
     VALUES ($1, $2, $3, $4, $5) RETURNING ticket_id AS "ticketId"`, [a.id, subject, category, complaintKey, message]);
  return rows[0];
}
