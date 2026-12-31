import { useState } from 'react';
import { complaintService } from '../services/dataServices.js';
import { Icon } from './ui.jsx';

// The contract has no search endpoint, so this searches the user's own
// complaint list (ID and title) from GET /complaints.
export default function HeaderSearch() {
  const [query, setQuery] = useState('');
  const [list, setList] = useState(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);

  const load = () => {
    setOpen(true);
    setError('');
    complaintService.list()
      .then((data) => setList(data.complaints))
      .catch((err) => setError(err.message));
  };

  const q = query.trim().toLowerCase();
  const matches = q && list
    ? list.filter((c) => `${c.complaintId} ${c.title}`.toLowerCase().includes(q)).slice(0, 6)
    : [];

  return (
    <div className="header-search" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <Icon name="search" />
      <input type="search" value={query} onFocus={load} onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
        placeholder="Search cases, accounts or transactions..." aria-label="Search your complaints" />
      {open && q && (
        <div className="dropdown search-results">
          {error ? <p>{error}</p> : !list ? <p>Searching…</p> : matches.length ? matches.map((c) => (
            <a key={c.complaintId} href={`#/complaints/${encodeURIComponent(c.complaintId)}`}
              onClick={() => { setOpen(false); setQuery(''); }}>
              {c.complaintId}: {c.title}
            </a>
          )) : <p>No matching complaints.</p>}
        </div>
      )}
    </div>
  );
}
