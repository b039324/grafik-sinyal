import test from 'node:test';
import assert from 'node:assert/strict';
import { sma, ema, rsi, macd } from '../docs/js/core/indicators.js';
import { results } from '../docs/js/core/results.js';
import { DEFAULTS } from '../docs/js/core/storage.js';

const bars = (closes, vol = () => 100) => closes.map((c, i) => ({ timestamp: i, open: c, high: c, low: c, close: c, volume: vol(i) }));
const row = (rows, label) => rows.find((r) => r.label === label);

test('sma and ema', () => {
  assert.deepEqual(sma([1, 2, 3, 4, 5], 3), [null, null, 2, 3, 4]);
  assert.deepEqual(ema([1, 2, 3, 4, 5], 3), [null, null, 2, 3, 4]);
});
test('rsi of a rising series is 100, flat series is 50', () => {
  assert.equal(rsi([...Array(30).keys()], 14).at(-1), 100);
  assert.equal(rsi(Array(30).fill(5), 14).at(-1), 50);
});
test('macd histogram is macd minus signal', () => {
  const m = macd(Array.from({ length: 80 }, (_, i) => Math.sin(i / 5) * 10 + 50), 12, 26, 9);
  assert.equal(m.hist.at(-1), m.macd.at(-1) - m.signal.at(-1));
  assert.equal(m.macd[24], null);
  assert.notEqual(m.macd[25], null);
});
test('short history gives dash for EMA 200', () => {
  const r = row(results(bars(Array(50).fill(10)), DEFAULTS.settings), 'EMA 200');
  assert.equal(r.signal, '—');
});
test('signals for above, below and equal', () => {
  const up = results(bars([...Array(60).keys()].map((i) => i + 1)), DEFAULTS.settings);
  assert.equal(row(up, 'EMA 21').signal, 'AL');
  assert.equal(row(up, 'RSI 14').signal, 'SAT');
  const down = results(bars([...Array(60).keys()].map((i) => 100 - i)), DEFAULTS.settings);
  assert.equal(row(down, 'EMA 21').signal, 'SAT');
  assert.equal(row(down, 'RSI 14').signal, 'AL');
  assert.equal(row(results(bars(Array(60).fill(7)), DEFAULTS.settings), 'SMA 50').signal, 'NÖTR');
  const accel = results(bars([...Array(60).keys()].map((i) => i * i)), DEFAULTS.settings);
  assert.equal(row(accel, 'MACD 12/26/9').signal, 'AL');
});
test('volume row is a ratio without a signal', () => {
  const r = row(results(bars(Array(40).fill(10), (i) => (i === 39 ? 200 : 100)), DEFAULTS.settings), 'Hacim');
  assert.equal(r.value, '1,9×');
  assert.equal(r.signal, '');
});
