/* Builds a report draft from real API responses. It calculates totals only;
   it never creates scores, classifications or findings. */
import { getDataset, getGraph } from '../../mule-detection/services/datasetService';
import { getAccount, getAllAccounts } from '../../mule-detection/services/accountService';
import { getCase } from './casesService';

const MAX_DETAIL = 25;

export function filterByDate(edges, from, to) {
  const start = from ? new Date(`${from}T00:00:00`).getTime() : -Infinity;
  const end = to ? new Date(`${to}T23:59:59.999`).getTime() : Infinity;
  if (!from && !to) return edges;
  return edges.filter((e) => { const t = new Date(e.timestamp).getTime(); return t >= start && t <= end; });
}

export async function buildReport({ caseId, datasetId, complaintId, accountId, type, from, to, sections }, onStage) {
  onStage('validating');
  const caseInfo = await getCase(caseId).catch((e) => {
    throw e.status === 404 ? new Error(`Case ${caseId} was not found.`) : e;
  });
  let dataset = null;
  if (datasetId) {
    dataset = await getDataset(datasetId).catch((e) => {
      throw e.status === 404 ? new Error(`Dataset ${datasetId} was not found.`) : e;
    });
    if (dataset.status !== 'COMPLETED') {
      throw new Error(`Dataset ${datasetId} analysis is not completed (status: ${dataset.status}).`);
    }
  }
  let account = null;
  if (accountId && datasetId) {
    account = await getAccount(datasetId, accountId).catch((e) => {
      throw e.status === 404 ? new Error(`Account ${accountId} is not in dataset ${datasetId}.`) : e;
    });
  }

  onStage('processing');
  let edges = null, nodes = [], accounts = null, findings = null;
  if (datasetId) {
    const [graph, list] = await Promise.all([getGraph(datasetId), getAllAccounts(datasetId)]);
    edges = filterByDate(graph.edges || [], from, to)
      .filter((e) => !accountId || e.source === accountId || e.target === accountId)
      .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
    nodes = graph.nodes || [];
    accounts = list;
    if (account) {
      const linked = new Set([accountId, ...edges.flatMap((e) => [e.source, e.target])]);
      accounts = list.filter((a) => linked.has(a.accountId));
      findings = [account];
    } else {
      const high = list.filter((a) => a.riskLevel === 'HIGH');
      findings = await Promise.all(high.slice(0, MAX_DETAIL).map((a) => getAccount(datasetId, a.accountId)));
    }
  }
  return {
    caseInfo, dataset, complaintId, accountId, account, type, from, to, sections, edges, nodes, accounts, findings,
    omitted: findings && !account ? accounts.filter((a) => a.riskLevel === 'HIGH').length - findings.length : 0,
    compiledAt: new Date().toISOString(),
  };
}
