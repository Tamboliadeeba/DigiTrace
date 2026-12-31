export function applyFilters(rows, { id = '', status = '', from = '', to = '' }, query = '') {
  const has = (v, q) => String(v ?? '').toLowerCase().includes(q.trim().toLowerCase());
  return rows.filter((r) => {
    const date = r.incidentDate?.slice(0, 10);
    return has(r.complaintId, id) && (!status || r.status === status)
      && (!from || (date && date >= from)) && (!to || (date && date <= to))
      && [r.complaintId, r.title, r.transactionId].some((v) => has(v, query));
  });
}
