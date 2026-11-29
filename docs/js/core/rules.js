import { sma, ema, rsi, macd } from './indicators.js';
import { fmt } from './format.js';
import { isClosed } from '../data/candles.js';

export const KINDS = {
  price: 'Fiyat', ema: 'EMA', sma: 'SMA', macd: 'MACD', macdSignal: 'MACD sinyal',
  rsi: 'RSI', volume: 'Hacim', volumeAvg: 'Hacim ort.', number: 'Sayı',
};
export const OPS = { '>': '>', '<': '<', crossUp: 'yukarı keser', crossDown: 'aşağı keser' };

function series(operand, candles, settings) {
  const closes = candles.map((c) => c.close);
  const volumes = candles.map((c) => c.volume);
  switch (operand.kind) {
    case 'price': return closes;
    case 'ema': return ema(closes, operand.param);
    case 'sma': return sma(closes, operand.param);
    case 'macd': return macd(closes, ...settings.macd).macd;
    case 'macdSignal': return macd(closes, ...settings.macd).signal;
    case 'rsi': return rsi(closes, operand.param || settings.rsi.period);
    case 'volume': return volumes;
    case 'volumeAvg': return sma(volumes, operand.param || settings.volumePeriod);
    default: return candles.map(() => operand.value);
  }
}

const scaled = (operand, candles, settings) => {
  const m = operand.multiplier ?? 1;
  return series(operand, candles, settings).map((v) => (v == null || !Number.isFinite(v) ? null : v * m));
};

function holds(op, l, r, i) {
  if (l[i] == null || r[i] == null) return false;
  if (op === '>') return l[i] > r[i];
  if (op === '<') return l[i] < r[i];
  if (i === 0 || l[i - 1] == null || r[i - 1] == null) return false;
  return op === 'crossUp' ? l[i - 1] <= r[i - 1] && l[i] > r[i] : l[i - 1] >= r[i - 1] && l[i] < r[i];
}

const digits = (kind) => (kind === 'volume' || kind === 'volumeAvg' ? 0 : kind === 'rsi' ? 1 : 2);

function describe(operand, value) {
  if (operand.kind === 'number') return fmt(value, Number.isInteger(value) ? 0 : 2);
  const m = operand.multiplier ?? 1;
  const name = `${KINDS[operand.kind]}${operand.param ? ` ${operand.param}` : ''}`;
  return `${m !== 1 ? `${fmt(m, 1)} × ` : ''}${name} ${fmt(value / m, digits(operand.kind))}`;
}

export function evaluate(candles, rules, settings, period, nowMs) {
  const out = [];
  for (const [key, side] of [['buy', 'AL'], ['sell', 'SAT']]) {
    const conditions = rules[key];
    if (!conditions.length) continue;
    const data = conditions.map((c) => ({ ...c, l: scaled(c.left, candles, settings), r: scaled(c.right, candles, settings) }));
    let was = null; // ilk bilinen değerde geçiş yoktur
    candles.forEach((candle, i) => {
      if (!isClosed(candle, period, nowMs, i < candles.length - 1)) return;
      // Değeri henüz olmayan koşul sağlanmamış sayılır.
      if (data.some((d) => d.l[i] == null || d.r[i] == null)) return;
      const now = data.every((d) => holds(d.op, d.l, d.r, i));
      if (now && (was === false || (was === null && data.some((d) => d.op.startsWith('cross'))))) {
        out.push({ timestamp: candle.timestamp, side, reasons: data.map((d) => `${describe(d.left, d.l[i])} ${OPS[d.op]} ${describe(d.right, d.r[i])}`) });
      }
      was = now;
    });
  }
  return out.sort((a, b) => a.timestamp - b.timestamp);
}
