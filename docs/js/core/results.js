import { sma, ema, rsi, macd } from './indicators.js';
import { fmt } from './format.js';

const compare = (a, b) => (a == null || b == null ? '—' : a > b ? 'AL' : a < b ? 'SAT' : 'NÖTR');

export function results(candles, settings) {
  const closes = candles.map((c) => c.close);
  const price = closes.at(-1) ?? null;
  const row = (label, v, signal) => ({ label, value: v == null ? '—' : fmt(v), signal });
  const rows = [];
  for (const [name, fn, list] of [['EMA', ema, settings.ema], ['SMA', sma, settings.sma]]) {
    for (const n of list) {
      const v = fn(closes, n).at(-1) ?? null;
      rows.push(row(`${name} ${n}`, v, compare(price, v)));
    }
  }
  const m = macd(closes, ...settings.macd);
  rows.push(row(`MACD ${settings.macd.join('/')}`, m.macd.at(-1) ?? null, compare(m.macd.at(-1), m.signal.at(-1))));
  const { period, low, high } = settings.rsi;
  const r = rsi(closes, period).at(-1) ?? null;
  rows.push(row(`RSI ${period}`, r, r == null ? '—' : r < low ? 'AL' : r > high ? 'SAT' : 'NÖTR'));
  const volumes = candles.map((c) => c.volume);
  const avg = sma(volumes, settings.volumePeriod).at(-1);
  rows.push({ label: 'Hacim', value: avg ? `${fmt(volumes.at(-1) / avg, 1)}×` : '—', signal: '' });
  return rows;
}
