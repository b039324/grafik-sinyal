import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS, load, save, isSignalLog, isDrawings, isRules, isSettings } from '../docs/js/core/storage.js';

const store = (v) => ({ getItem: () => v, setItem() { throw new Error('full'); } });

test('broken or wrong-shaped data falls back', () => {
  assert.equal(load(store('{bozuk'), 'k', 7), 7);
  assert.equal(load(store(null), 'k', 7), 7);
  assert.equal(load(store('"x"'), 'k', DEFAULTS.rules), DEFAULTS.rules);
  assert.equal(load(store('{"buy":1}'), 'k', DEFAULTS.rules), DEFAULTS.rules);
});
test('full storage returns false', () => assert.equal(save(store(), 'k', 1), false));
test('default settings', () => {
  assert.deepEqual(DEFAULTS.settings, { ema: [21, 50, 100, 200], sma: [50, 200], macd: [12, 26, 9], rsi: { period: 14, low: 30, high: 70 }, volumePeriod: 20 });
});

test('wrong-shaped logs, drawings, rules and settings fall back', () => {
  const bad = (raw, fallback, valid) => assert.equal(load(store(raw), 'k', fallback, valid), fallback, raw);
  bad('{}', null, isSignalLog);
  bad('{"signals":[null],"evaluatedTo":1}', null, isSignalLog);
  bad('[null]', DEFAULTS.rules.buy, isDrawings);
  bad('{"buy":[null],"sell":[]}', DEFAULTS.rules, isRules);
  bad('{"buy":[{"left":{"kind":"x"},"op":">","right":{"kind":"price"}}],"sell":[]}', DEFAULTS.rules, isRules);
  bad(JSON.stringify({ ...DEFAULTS.settings, ema: ['a'] }), DEFAULTS.settings, isSettings);
  const ok = { buy: [{ left: { kind: 'rsi' }, op: '<', right: { kind: 'number', value: 40 } }], sell: [] };
  assert.deepEqual(load(store(JSON.stringify(ok)), 'k', DEFAULTS.rules, isRules), ok);
});
