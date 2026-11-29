import test from 'node:test';
import assert from 'node:assert/strict';
import { isClosed, canAppend } from '../docs/js/data/candles.js';

const at = (d, h, m = 0) => Date.UTC(2026, 10, d, h - 3, m);

test('isClosed waits for end of period plus 20 minutes', () => {
  const c = { timestamp: at(23, 11) };
  assert.equal(isClosed(c, '1h', at(23, 12, 19), false), false);
  assert.equal(isClosed(c, '1h', at(23, 12, 20), false), true);
  assert.equal(isClosed(c, '1h', at(23, 11, 1), true), true);
  const day = { timestamp: at(23, 10) };
  assert.equal(isClosed(day, '1d', at(23, 18, 34), false), false);
  assert.equal(isClosed(day, '1d', at(23, 18, 35), false), true);
  assert.equal(isClosed(day, '1w', at(25, 19), false), false);
  assert.equal(isClosed({ timestamp: at(2, 10) }, '1mo', at(29, 19), false), false);
});

test('afternoon 4h candle stays open until the session ends', () => {
  const c = { timestamp: at(23, 14) };
  assert.equal(isClosed(c, '4h', at(23, 18, 20), false), false);
  assert.equal(isClosed(c, '4h', at(23, 18, 35), false), true);
  assert.equal(isClosed({ timestamp: at(23, 10) }, '4h', at(23, 14, 20), false), true);
});

test('refresh appends only when history is unchanged', () => {
  const k = (timestamp, close) => ({ timestamp, open: 1, high: 2, low: 1, close, volume: 1 });
  const old = [k(1, 5), k(2, 6)];
  assert.equal(canAppend(old, [k(1, 5), k(2, 7), k(3, 8)]), true);
  assert.equal(canAppend(old, [k(1, 2.5), k(2, 3)]), false);
  assert.equal(canAppend(old, [k(1, 5), k(3, 8)]), false);
  assert.equal(canAppend(old, [k(1, 5)]), false);
});
