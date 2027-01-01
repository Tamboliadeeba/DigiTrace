import { useEffect, useState } from 'react';
import { api } from './api';
import './support.css';

const STATUSES = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'];
const label = (s) => s[0] + s.slice(1).toLowerCase().replace('_', ' ');
const code = (id) => `SUP-${String(id).padStart(6, '0')}`;
const date = (d) => new Date(d).toLocaleString();

export function HelpSupportPage() {
  const [form, setForm] = useState({ subject: '', description: '' });
  const [note, setNote] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setNote(null);
    try {
      const t = await api('/tickets', 'POST', form);
      setForm({ subject: '', description: '' });
      setNote({ ok: true, text: `Request ${code(t.id)} submitted. Track it in My Support Requests.` });
    } catch (err) {
      setNote({ text: err.message });
    }
    setBusy(false);
  }

  return (
    <section className="sp">
      <h2>Help & Support</h2>
      <form onSubmit={submit}>
        <label>Subject<input required maxLength={150} value={form.subject} onChange={set('subject')} /></label>
        <label>Description<textarea required rows={6} maxLength={5000} value={form.description} onChange={set('description')} /></label>
        <button disabled={busy}>{busy ? 'Submitting…' : 'Submit request'}</button>
      </form>
      {note && <p role="status" className={note.ok ? 'sp-ok' : 'sp-error'}>{note.text}</p>}
    </section>
  );
}

function Ticket({ id, staff, onBack }) {
  const [ticket, setTicket] = useState(null);
  const [reply, setReply] = useState('');
  const [error, setError] = useState('');
  useEffect(() => { api(`/tickets/${id}`).then(setTicket, (e) => setError(e.message)); }, [id]);

  async function update(body) {
    setError('');
    try {
      setTicket(await api(`/tickets/${id}`, 'PATCH', body));
      if (body.response) setReply('');
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section className="sp">
      <button onClick={onBack}>Back to list</button>
      {error && <p role="alert" className="sp-error">{error}</p>}
      {!ticket ? !error && <p>Loading…</p> : (
        <>
          <h2>{ticket.subject}</h2>
          <p>{code(ticket.id)}, {label(ticket.status)}, submitted {date(ticket.created_at)}</p>
          <p>Assigned to: {ticket.assigned_to || 'Not yet assigned'}</p>
          {staff && <p>User ID: {ticket.user_id}</p>}
          <p className="sp-text">{ticket.description}</p>
          <h3>Responses</h3>
          {!ticket.responses.length && <p>No responses yet.</p>}
          {ticket.responses.map((r) => (
            <article key={r.id}>
              <strong>{r.from_owner ? 'Requester' : 'Support team'}</strong> <small>{date(r.created_at)}</small>
              <p className="sp-text">{r.message}</p>
            </article>
          ))}
          {staff && (
            <>
              <label>Status
                <select value={ticket.status} onChange={(e) => update({ status: e.target.value })}>
                  {STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
                </select>
              </label>
              <button onClick={() => update({ assignToMe: true })}>Assign to me</button>
              <label>Response<textarea rows={4} maxLength={5000} value={reply} onChange={(e) => setReply(e.target.value)} /></label>
              <button disabled={!reply.trim()} onClick={() => update({ response: reply })}>Send response</button>
            </>
          )}
        </>
      )}
    </section>
  );
}

function TicketList({ staff }) {
  const [tickets, setTickets] = useState(null);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [open, setOpen] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) return;
    let current = true;
    setError('');
    const path = staff ? `/tickets?${new URLSearchParams({ search, status })}` : '/tickets/mine';
    api(path).then((d) => current && setTickets(d), (e) => current && setError(e.message));
    return () => { current = false; };
  }, [staff, search, status, open]);

  if (open) return <Ticket id={open} staff={staff} onBack={() => setOpen(null)} />;

  return (
    <section className="sp">
      <h2>{staff ? 'Support management' : 'My Support Requests'}</h2>
      {staff && (
        <div className="sp-filters">
          <input aria-label="Search tickets" placeholder="Search ID, subject, text or user" value={search} onChange={(e) => setSearch(e.target.value)} />
          <select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            {STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
          </select>
        </div>
      )}
      {error ? <p role="alert" className="sp-error">{error}</p>
        : !tickets ? <p>Loading…</p>
        : !tickets.length ? <p>No tickets found.</p>
        : tickets.map((t) => (
          <button key={t.id} className="sp-row" onClick={() => setOpen(t.id)}>
            <strong>{t.subject}</strong>
            <span>{code(t.id)}</span>
            <span>{label(t.status)}</span>
            <small>{date(t.created_at)}</small>
          </button>
        ))}
    </section>
  );
}

export const MySupportRequests = () => <TicketList key="mine" />;
export const SupportDesk = () => <TicketList key="staff" staff />;
