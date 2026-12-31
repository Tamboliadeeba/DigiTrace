'use strict';
const { HttpError } = require('./errors.cjs');

/**
 * repository      - see graph.repository.cjs
 * pythonUrl       - base URL of the existing Python service
 * internalHeaders - whatever your Node -> Python calls already send
 * canAccessDataset(user, dataset) - your access policy (default: any investigator)
 */
function createGraphService({
  repository,
  pythonUrl,
  internalHeaders = {},
  canAccessDataset = () => true,
  timeoutMs = 60000,
}) {
  if (!repository || !pythonUrl) throw new Error('repository and pythonUrl are required');
  const endpoint = `${pythonUrl.replace(/\/+$/, '')}/internal/graph`;

  async function callPython(payload) {
    let response;
    let body;
    try {
      response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...internalHeaders },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(timeoutMs),
      });
      body = await response.json();
    } catch (cause) {
      throw new Error('Graph service unreachable or returned invalid data', { cause });
    }
    if (response.status === 404 && body.code === 'ACCOUNT_NOT_FOUND') {
      throw new HttpError(404, body.error);
    }
    if (!response.ok) {
      throw new Error(`Graph service returned ${response.status}: ${body.error || 'unknown'}`);
    }
    return body;
  }

  function assertValidGraph(graph) {
    if (!Array.isArray(graph.nodes) || !Array.isArray(graph.edges)) {
      throw new Error('Graph service response has no nodes/edges');
    }
    const ids = new Set(graph.nodes.map((n) => n.id));
    if (ids.size !== graph.nodes.length) throw new Error('Duplicate node IDs in graph');
    if (!graph.edges.every((e) => ids.has(e.source) && ids.has(e.target))) {
      throw new Error('Edge refers to a missing node');
    }
  }

  return {
    async getGraph({ datasetId, user, filters }) {
      const dataset = await repository.findDataset(datasetId);
      if (!dataset) throw new HttpError(404, 'Dataset not found');
      if (!(await canAccessDataset(user, dataset))) {
        throw new HttpError(403, 'You do not have access to this dataset');
      }
      if (dataset.status !== 'COMPLETED') {
        throw new HttpError(409, 'Dataset analysis is not completed yet');
      }
      const accounts = await repository.findAccountResults(datasetId);
      if (accounts.length === 0) {
        throw new HttpError(409, 'No analysis results found. Analyse the dataset again');
      }
      const transactions = await repository.findTransactions(datasetId);
      if (transactions.length === 0) {
        throw new HttpError(409, 'Dataset has no transactions to graph');
      }
      const graph = await callPython({ datasetId, transactions, accounts, filters });
      assertValidGraph(graph);
      return graph;
    },
  };
}

module.exports = { createGraphService };
