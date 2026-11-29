import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker/worker.js';

const get = (q, env = {}) => worker.fetch(new Request(`https://w.example/candles?${q}`), env);

test('worker rejects bad symbol and period', async () => {
  assert.equal((await get('symbol=../x&period=1d')).status, 400);
  assert.equal((await get('symbol=AKBNK&period=3m')).status, 400);
});

test('worker maps symbol to .IS and returns candles', async (t) => {
  let url;
  t.mock.method(globalThis, 'fetch', async (u) => {
    url = u;
    return Response.json({ chart: { result: [{ timestamp: [1], indicators: { quote: [{ open: [1], high: [1], low: [1], close: [1], volume: [5] }] } }] } });
  });
  const r = await get('symbol=AKBNK&period=4h', { ALLOWED_ORIGIN: 'https://a.github.io' });
  assert.match(url, /AKBNK\.IS\?range=2y&interval=1h/);
  assert.equal(r.headers.get('access-control-allow-origin'), 'https://a.github.io');
  assert.equal((await r.json()).candles.length, 1);
});

test('worker turns source errors into 404 and 502', async (t) => {
  let status = 404;
  t.mock.method(globalThis, 'fetch', async () => new Response('x', { status }));
  assert.equal((await get('symbol=YOKYOK&period=1d')).status, 404);
  status = 500;
  assert.equal((await get('symbol=AKBNK&period=1m')).status, 502);
});

const at = (d, h) => Date.UTC(2026, 10, d, h - 3) / 1000;
const yahoo = (ts, quote) => async () => Response.json({ chart: { result: [{ timestamp: ts, indicators: { quote: [quote] } }] } });

test('null bars are dropped', async (t) => {
  t.mock.method(globalThis, 'fetch', yahoo([1, 86401, 172801], { open: [1, 1, 1], high: [2, 2, 2], low: [1, 1, 1], close: [1.5, null, 1.7], volume: [10, 20, 30] }));
  const { candles } = await (await get('symbol=AKBNK&period=1d')).json();
  assert.deepEqual(candles.map((k) => [k.timestamp, k.volume]), [[Date.UTC(1970, 0, 1, 7), 10], [Date.UTC(1970, 0, 3, 7), 30]]);
});

test('empty source gives empty list', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ chart: { result: [{ indicators: { quote: [{}] } }] } }));
  assert.deepEqual((await (await get('symbol=AKBNK&period=1d')).json()).candles, []);
});

test('4h buckets by session and never joins days', async (t) => {
  const hours = [10, 11, 12, 13, 14, 15];
  const ts = hours.map((h) => at(23, h)).concat(at(24, 10));
  const v = hours.concat(10);
  t.mock.method(globalThis, 'fetch', yahoo(ts, { open: v, high: v.map((h) => h + 1), low: v.map((h) => h - 1), close: v.map((h) => h + 0.5), volume: v.map(() => 1) }));
  const { candles } = await (await get('symbol=AKBNK&period=4h')).json();
  assert.deepEqual(candles.map((k) => k.timestamp / 1000), [at(23, 10), at(23, 14), at(24, 10)]);
  assert.deepEqual(candles[0], { timestamp: at(23, 10) * 1000, open: 10, high: 14, low: 9, close: 13.5, volume: 4 });
});

const ms = (d, h, m = 0) => Date.UTC(2026, 10, d, h - 3, m) / 1000;
const flat = (v, vol) => ({ open: v, high: v, low: v, close: v, volume: vol });
const stamps = async (t, period, ts, quote) => {
  t.mock.method(globalThis, 'fetch', yahoo(ts, quote));
  return (await (await get(`symbol=AKBNK&period=${period}`)).json()).candles;
};

test('live row merges into its week, month, day and hour', async (t) => {
  for (const [period, ts, start] of [
    ['1w', [ms(23, 0), ms(25, 11, 40)], ms(23, 10)],
    ['1mo', [ms(1, 0), ms(25, 11, 40)], ms(1, 10)],
    ['1d', [ms(25, 10), ms(25, 18, 9)], ms(25, 10)],
    ['1h', [ms(25, 11), ms(25, 11, 38)], ms(25, 11)],
  ]) {
    const c = await stamps(t, period, ts, flat([100, 130], [50, 40]));
    assert.deepEqual(c, [{ timestamp: start * 1000, open: 100, high: 130, low: 100, close: 130, volume: 50 }], period);
    t.mock.restoreAll();
  }
});
