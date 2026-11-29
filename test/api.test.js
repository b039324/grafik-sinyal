import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchCandles } from '../docs/js/data/api.js';

const reply = (status, body = {}) => async () => new Response(JSON.stringify(body), { status });

test('returns body and builds the url', async () => {
  let url;
  const out = await fetchCandles('https://w.dev/', 'akbnk ', '1d', async (u) => { url = u; return reply(200, { candles: [] })(); });
  assert.equal(url, 'https://w.dev/candles?symbol=AKBNK&period=1d');
  assert.deepEqual(out.candles, []);
});
test('turkish errors', async () => {
  const run = (f) => fetchCandles('https://w.dev', 'X', '1d', f);
  await assert.rejects(run(reply(404)), /Sembol bulunamadı/);
  await assert.rejects(run(reply(502)), /Veri alınamadı/);
  await assert.rejects(run(async () => { throw new TypeError('net'); }), /Veri alınamadı/);
  await assert.rejects(run(reply(200, { x: 1 })), /Veri alınamadı/);
});
