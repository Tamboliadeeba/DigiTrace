// The money trail of one case: the complaint's transaction, then the transfers that carried
// that money onward. The rest of the dataset is never returned.
import { findDatasetRow, graph } from '../repositories/analysisViews.js';

const HOURS = 72;   // a transfer later than this after the money arrived is not followed
const MAX_HOPS = 5;

// seeds: references of the case's own transactions. others: references belonging to other complaints.
export function traceMoney(edges, seeds, others = new Set()) {
  const own = new Set(seeds.map((s) => s.toLowerCase()));
  const start = edges.filter((e) => own.has(e.id.toLowerCase()));
  const kept = new Map(start.map((e) => [e.id, e]));
  const layer = new Map();
  start.forEach((e) => { layer.set(e.source, 0); layer.set(e.target, 1); });
  const payers = new Set(start.map((e) => e.source)); // the victim's other payments are not part of the trail
  let arrived = start.map((e) => ({ account: e.target, at: Date.parse(e.timestamp) }));
  const earliest = new Map(arrived.map((a) => [a.account, a.at]));
  for (let hop = 1; hop <= MAX_HOPS && arrived.length; hop += 1) {
    const next = [];
    for (const { account, at } of arrived) {
      if (payers.has(account)) continue;
      for (const e of edges) {
        const when = Date.parse(e.timestamp);
        if (e.source !== account || when < at || when - at > HOURS * 3600e3 || others.has(e.id.toLowerCase())) continue;
        kept.set(e.id, e);
        if (!layer.has(e.target)) layer.set(e.target, hop + 1);
        if (!earliest.has(e.target) || when < earliest.get(e.target)) {
          earliest.set(e.target, when);
          next.push({ account: e.target, at: when });
        }
      }
    }
    arrived = next;
  }
  return { edges: edges.filter((e) => kept.has(e.id)), layer };
}

export async function moneyTrail(db, item) {
  const empty = (reason) => ({ nodes: [], edges: [], reason });
  if (!item.datasetId) return empty('No dataset is linked to this case.');
  const dataset = await findDatasetRow(db, item.datasetId);
  const complaint = (await db.query('SELECT transaction_id FROM complaints WHERE complaint_id = $1', [item.complaintId])).rows[0];
  const seeds = [item.transactionId, complaint?.transaction_id?.trim()].filter(Boolean);
  const others = new Set((await db.query(
    `SELECT lower(btrim(transaction_id)) AS ref FROM complaints WHERE complaint_id <> $1 AND btrim(coalesce(transaction_id, '')) <> ''`,
    [item.complaintId])).rows.map((r) => r.ref));
  seeds.forEach((s) => others.delete(s.toLowerCase()));
  const all = await graph(db, dataset.id);
  const { edges, layer } = traceMoney(all.edges, seeds, others);
  if (!edges.length) {
    return empty(seeds.length ? `The complaint's transaction (${seeds.join(', ')}) is not in dataset ${item.datasetId}.`
      : 'This complaint has no transaction ID, so no money trail can be traced.');
  }
  return { nodes: all.nodes.filter((n) => layer.has(n.id)).map((n) => ({ ...n, layer: layer.get(n.id) })), edges };
}
