'use strict';
const { HttpError } = require('./errors.cjs');

const LEVELS = ['LOW', 'MEDIUM', 'HIGH'];
const DIRECTIONS = ['in', 'out', 'both'];

function text(query, name) {
  const value = query[name];
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || value === '' || value.length > 200) {
    throw new HttpError(400, `Invalid ${name}`);
  }
  return value;
}

function number(query, name, { min, max, integer = false }) {
  const raw = text(query, name);
  if (raw === undefined) return undefined;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < min || value > max
      || (integer && !Number.isInteger(value))) {
    throw new HttpError(400, `Invalid ${name}`);
  }
  return value;
}

/** All filters are optional. No filters = the whole graph (up to the edge limit). */
function parseFilters(query) {
  const filters = {
    accountId: text(query, 'accountId'),
    depth: number(query, 'depth', { min: 1, max: 3, integer: true }),
    direction: text(query, 'direction'),
    minAmount: number(query, 'minAmount', { min: 0, max: 1e15 }),
    maxAmount: number(query, 'maxAmount', { min: 0, max: 1e15 }),
    limit: number(query, 'limit', { min: 1, max: 20000, integer: true }),
  };

  const risk = text(query, 'risk');
  if (risk !== undefined) {
    filters.risk = risk.split(',').map((s) => s.trim().toUpperCase());
    if (!filters.risk.every((level) => LEVELS.includes(level))) {
      throw new HttpError(400, 'risk must be LOW, MEDIUM or HIGH');
    }
  }
  if (filters.direction !== undefined && !DIRECTIONS.includes(filters.direction)) {
    throw new HttpError(400, 'direction must be in, out or both');
  }
  if ((filters.direction !== undefined || filters.depth !== undefined) && !filters.accountId) {
    throw new HttpError(400, 'direction and depth need accountId');
  }
  if (filters.minAmount > filters.maxAmount) {
    throw new HttpError(400, 'minAmount cannot exceed maxAmount');
  }
  return filters;
}

module.exports = { parseFilters };
