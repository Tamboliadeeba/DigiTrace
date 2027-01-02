import { test } from 'node:test';
import assert from 'node:assert/strict';
import { traceMoney } from '../src/services/moneyTrail.js';

const t = (id, source, target, hour) => ({ id, source, target, amount: 100, timestamp: new Date(Date.UTC(2026, 0, 1, hour)).toISOString() });
const edges = [
  t('V1', 'victim1', 'mule', 10), t('V2', 'victim2', 'mule', 11),
  t('OLD', 'mule', 'landlord', 1), t('L1', 'mule', 'layer', 12), t('C1', 'layer', 'cash', 13),
  t('LATE', 'cash', 'shop', 200), t('SHOP', 'victim1', 'grocer', 14), t('X', 'stranger', 'other', 12),
];
const ids = (result) => result.edges.map((e) => e.id);

test('follows only the complaint’s money, forward in time', () => {
  const trail = traceMoney(edges, ['v1']);
  assert.deepEqual(ids(trail), ['V1', 'L1', 'C1']);
  assert.deepEqual([...trail.layer.keys()].sort(), ['cash', 'layer', 'mule', 'victim1']);
});

test('another complaint gives another trail, and an unknown reference gives none', () => {
  assert.deepEqual(ids(traceMoney(edges, ['V2'])), ['V2', 'L1', 'C1']);
  assert.deepEqual(ids(traceMoney(edges, ['NOPE'])), []);
});

test('transactions of other complaints are not followed', () => {
  assert.deepEqual(ids(traceMoney(edges, ['V1'], new Set(['l1']))), ['V1']);
});
