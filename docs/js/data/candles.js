// Mum hazırlığı. Zamanlar ms; BIST saati sabit UTC+3.
const HOUR = 3600e3, DAY = 24 * HOUR, TR = 3 * HOUR;
const MINUTES = { '1m': 1, '5m': 5, '15m': 15, '30m': 30, '1h': 60, '4h': 240 };
const SESSION_END = 18 * HOUR + 15 * 60e3;
const DELAY = 20 * 60e3;

function periodEnd(ts, period) {
  if (MINUTES[period]) {
    const dayStart = Math.floor((ts + TR) / DAY) * DAY - TR;
    if (period === '4h' && ts - dayStart >= 14 * HOUR) return dayStart + SESSION_END;
    return Math.min(ts + MINUTES[period] * 60e3, dayStart + SESSION_END);
  }
  const local = new Date(ts + TR);
  let y = local.getUTCFullYear(), m = local.getUTCMonth(), d = local.getUTCDate();
  if (period === '1w') d += (5 - local.getUTCDay() + 7) % 7; // cuma
  if (period === '1mo') { m += 1; d = 0; }
  return Date.UTC(y, m, d) - TR + SESSION_END;
}

export function isClosed(candle, period, nowMs, hasNext) {
  return hasNext || nowMs >= periodEnd(candle.timestamp, period) + DELAY;
}

// Grafiğe yalnız yeni mum eklenebilir mi? Geçmiş değiştiyse baştan yüklenmeli.
export function canAppend(old, next) {
  if (!old.length || next.length < old.length) return false;
  return old.every((a, i) => {
    const b = next[i];
    if (a.timestamp !== b.timestamp) return false;
    return i === old.length - 1 || ['open', 'high', 'low', 'close', 'volume'].every((k) => a[k] === b[k]);
  });
}
