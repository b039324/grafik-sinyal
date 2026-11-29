export async function fetchCandles(workerUrl, symbol, period, fetchFn = fetch) {
  const url = `${workerUrl.replace(/\/+$/, '')}/candles?symbol=${encodeURIComponent(symbol.trim().toUpperCase())}&period=${period}`;
  let res, body;
  try {
    res = await fetchFn(url);
    body = await res.json();
  } catch {
    throw new Error('Veri alınamadı');
  }
  if (res.status === 404) throw new Error('Sembol bulunamadı');
  if (!res.ok || !Array.isArray(body.candles)) throw new Error('Veri alınamadı');
  return body;
}
