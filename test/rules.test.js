import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluate } from '../docs/js/core/rules.js';
import { mergeSignals, ruleKey } from '../docs/js/core/signal-log.js';
import { DEFAULTS } from '../docs/js/core/storage.js';

const H = 3600e3, s = DEFAULTS.settings;
const bars = (closes, vol = () => 100) => closes.map((c, i) => ({ timestamp: i * 24 * H, open: c, high: c, low: c, close: c, volume: vol(i) }));
const price = { kind: 'price' }, num = (value) => ({ kind: 'number', value });
const buy = (...c) => ({ buy: c, sell: [] });
const run = (c, rules, now = 1e12) => evaluate(c, rules, s, '1d', now);
const days = (out) => out.map((x) => x.timestamp / (24 * H));

test('one signal when condition turns true', () => {
  assert.deepEqual(days(run(bars([1, 6, 7, 2, 8]), buy({ left: price, op: '>', right: num(5) }))), [1, 4]);
});
test('crossDown only on the crossing bar', () => {
  const out = run(bars([9, 4, 3, 9]), { buy: [], sell: [{ left: price, op: 'crossDown', right: num(5) }] });
  assert.deepEqual(days(out), [1]);
  assert.equal(out[0].side, 'SAT');
});
test('volume multiplier applies and reasons carry numbers', () => {
  const c = bars(Array(30).fill(10), (i) => (i === 25 ? 400 : 100));
  const out = run(c, buy({ left: { kind: 'volume' }, op: '>', right: { kind: 'volumeAvg', multiplier: 1.5 } }));
  assert.deepEqual(days(out), [25]);
  assert.match(out[0].reasons[0], /Hacim 400 > 1,5 × Hacim ort\. 115/);
});
test('missing values are false and empty rules are silent', () => {
  assert.deepEqual(run(bars([1, 2, 3]), buy({ left: price, op: '>', right: { kind: 'ema', param: 200 } })), []);
  assert.deepEqual(run(bars([1, 2, 3]), { buy: [], sell: [] }), []);
});
test('open candle gives no signal', () => {
  const c = bars([1, 9]);
  assert.deepEqual(run(c, buy({ left: price, op: '>', right: num(5) }), c[1].timestamp + H), []);
});
test('saved signals survive data changes; only newer ones are added', () => {
  const saved = { signals: [{ timestamp: 2, side: 'AL', reasons: [] }], evaluatedTo: 5 };
  const merged = mergeSignals(saved, [{ timestamp: 3, side: 'SAT', reasons: [] }, { timestamp: 7, side: 'AL', reasons: [] }], 8);
  assert.deepEqual(merged.signals.map((x) => x.timestamp), [2, 7]);
  assert.equal(merged.evaluatedTo, 8);
});
test('rule key changes with rules or settings', () => {
  const r = buy({ left: price, op: '>', right: num(5) });
  const k = ruleKey('AKBNK', '1d', r, s);
  assert.notEqual(k, ruleKey('AKBNK', '1d', buy({ left: price, op: '>', right: num(6) }), s));
  assert.notEqual(k, ruleKey('AKBNK', '1d', r, { ...s, volumePeriod: 10 }));
});

test('no signal when already true at the first known value', () => {
  assert.deepEqual(run(bars([1, 2, 3, 4, 5]), buy({ left: price, op: '>', right: { kind: 'sma', param: 3 } })), []);
});
