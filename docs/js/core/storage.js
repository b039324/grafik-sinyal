import { KINDS, OPS } from './rules.js';

export const DEFAULTS = {
  symbol: 'AKBNK',
  period: '1d',
  settings: { ema: [21, 50, 100, 200], sma: [50, 200], macd: [12, 26, 9], rsi: { period: 14, low: 30, high: 70 }, volumePeriod: 20 },
  chartVisibility: { volume: true, ema: false, sma: false },
  rules: { buy: [], sell: [] },
  watchlist: [],
  workerUrl: '',
};

const sameShape = (v, f) => {
  if (f === null || typeof f !== 'object') return typeof v === typeof f || f === null;
  if (Array.isArray(f)) return Array.isArray(v);
  return v !== null && typeof v === 'object' && Object.keys(f).every((k) => sameShape(v[k], f[k]));
};

const isObject = (v) => v !== null && typeof v === 'object';
const positive = (list) => Array.isArray(list) && list.every((n) => Number.isInteger(n) && n > 0);
const operand = (o) => isObject(o) && Object.hasOwn(KINDS, o.kind) && (o.kind !== 'number' || Number.isFinite(o.value))
  && (!['ema', 'sma'].includes(o.kind) || positive([o.param]));
const condition = (c) => isObject(c) && Object.hasOwn(OPS, c.op) && operand(c.left) && operand(c.right);

export const isRules = (v) => isObject(v) && [v.buy, v.sell].every((l) => Array.isArray(l) && l.every(condition));
export const isSettings = (v) => sameShape(v, DEFAULTS.settings) && positive(v.ema) && positive(v.sma)
  && v.macd.length === 3 && positive(v.macd) && positive([v.rsi.period, v.volumePeriod]);
export const isChartVisibility = (v) => sameShape(v, DEFAULTS.chartVisibility)
  && Object.values(v).every((visible) => typeof visible === 'boolean');
export const isWatchlist = (v) => Array.isArray(v) && v.every((s) => typeof s === 'string' && /^[A-Z0-9]{2,6}$/.test(s)) && new Set(v).size === v.length;
export const isSignalLog = (v) => isObject(v) && Number.isFinite(v.evaluatedTo) && Array.isArray(v.signals)
  && v.signals.every((s) => isObject(s) && Number.isFinite(s.timestamp) && ['AL', 'SAT'].includes(s.side) && Array.isArray(s.reasons));
export const isDrawings = (v) => Array.isArray(v) && v.every((d) => isObject(d) && typeof d.name === 'string'
  && Array.isArray(d.points) && d.points.every((p) => isObject(p) && Number.isFinite(p.value)));

export function load(store, key, fallback, valid = (v) => sameShape(v, fallback)) {
  try {
    const raw = store.getItem(key);
    if (raw == null) return fallback;
    const value = JSON.parse(raw);
    return valid(value) ? value : fallback;
  } catch {
    return fallback;
  }
}

export function save(store, key, value) {
  try {
    store.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
