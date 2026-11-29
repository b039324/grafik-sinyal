import test from 'node:test';
import assert from 'node:assert/strict';
import { newAlerts } from '../docs/js/core/signal-log.js';
import { parseNumbers } from '../docs/js/ui/rule-editor.js';

const a = { timestamp: 1, side: 'AL' }, b = { timestamp: 2, side: 'SAT' };
test('no alert on first load, each new signal once', () => {
  assert.deepEqual(newAlerts(null, { signals: [a] }), []);
  assert.deepEqual(newAlerts({ signals: [a] }, { signals: [a, b] }), [b]);
  assert.deepEqual(newAlerts({ signals: [a, b] }, { signals: [a, b] }), []);
});
test('period lists accept only positive whole numbers', () => {
  assert.deepEqual(parseNumbers('21, 50 100'), [21, 50, 100]);
  assert.equal(parseNumbers('21, abc'), null);
  assert.equal(parseNumbers('0'), null);
  assert.equal(parseNumbers(''), null);
});
