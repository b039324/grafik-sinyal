// Oluşmuş sinyal değişmez: yalnız evaluatedTo sonrasındakiler eklenir.
export function mergeSignals(saved, fresh, lastClosed) {
  if (!saved) return { signals: fresh, evaluatedTo: lastClosed };
  return {
    signals: saved.signals.concat(fresh.filter((s) => s.timestamp > saved.evaluatedTo)),
    evaluatedTo: Math.max(saved.evaluatedTo, lastClosed),
  };
}

export const ruleKey = (symbol, period, rules, settings) => `signals:${symbol}:${period}:${JSON.stringify([rules, settings])}`;

export function newAlerts(previous, next) {
  if (!previous) return [];
  const seen = new Set(previous.signals.map((s) => `${s.timestamp}${s.side}`));
  return next.signals.filter((s) => !seen.has(`${s.timestamp}${s.side}`));
}
