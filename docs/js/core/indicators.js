// Giriş ile aynı uzunlukta dizi döner; yetersiz veride null.
export function sma(values, n) {
  let sum = 0;
  return values.map((v, i) => {
    sum += v;
    if (i >= n) sum -= values[i - n];
    return i >= n - 1 ? sum / n : null;
  });
}

// İlk değer SMA; baştaki null'lar atlanır.
export function ema(values, n) {
  const out = Array(values.length).fill(null);
  let prev = null, sum = 0, count = 0;
  values.forEach((v, i) => {
    if (v == null) return;
    if (prev == null) {
      sum += v;
      if (++count === n) out[i] = prev = sum / n;
    } else out[i] = prev = prev + (v - prev) * (2 / (n + 1));
  });
  return out;
}

// Wilder
export function rsi(closes, n) {
  const out = Array(closes.length).fill(null);
  let gain = 0, loss = 0;
  for (let i = 1; i < closes.length; i++) {
    const d = closes[i] - closes[i - 1];
    const k = Math.min(i, n);
    gain = (gain * (k - 1) + Math.max(d, 0)) / k;
    loss = (loss * (k - 1) + Math.max(-d, 0)) / k;
    if (i >= n) out[i] = loss === 0 ? (gain === 0 ? 50 : 100) : 100 - 100 / (1 + gain / loss);
  }
  return out;
}

export function macd(closes, fast, slow, signalN) {
  const f = ema(closes, fast), s = ema(closes, slow);
  const line = closes.map((_, i) => (f[i] == null || s[i] == null ? null : f[i] - s[i]));
  const signal = ema(line, signalN);
  return { macd: line, signal, hist: line.map((v, i) => (v == null || signal[i] == null ? null : v - signal[i])) };
}
