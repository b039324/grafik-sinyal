// Yahoo vekili: GET /candles?symbol=AKBNK&period=1d
// Tek dosya: Cloudflare paneline olduğu gibi yapıştırılır.
const HOUR = 3600e3, DAY = 24 * HOUR, TR = 3 * HOUR;

// [aralık, kaynak süresi, önbellek sn] — kaynak sınırları gerçek yanıtla doğrulanmalı
const PERIODS = {
  '1m': ['5d', '1m', 30], '5m': ['1mo', '5m', 30], '15m': ['1mo', '15m', 30], '30m': ['1mo', '30m', 30],
  '1h': ['2y', '1h', 30], '4h': ['2y', '1h', 30], '1d': ['10y', '1d', 300], '1w': ['10y', '1wk', 300], '1mo': ['max', '1mo', 300],
};

function parseYahoo(json) {
  const r = json?.chart?.result?.[0];
  const q = r?.indicators?.quote?.[0];
  if (!r?.timestamp || !q) return [];
  const out = [];
  r.timestamp.forEach((t, i) => {
    const c = { timestamp: t * 1000, open: q.open[i], high: q.high[i], low: q.low[i], close: q.close[i], volume: q.volume?.[i] ?? 0 };
    if ([c.open, c.high, c.low, c.close].every(Number.isFinite)) out.push(c);
  });
  return out;
}

function to4h(bars) {
  const out = [];
  let key = null;
  for (const b of bars) {
    const local = b.timestamp + TR;
    const day = Math.floor(local / DAY);
    const k = `${day}-${local - day * DAY < 14 * HOUR ? 0 : 1}`;
    if (k !== key) { out.push({ ...b }); key = k; continue; }
    const last = out.at(-1);
    last.high = Math.max(last.high, b.high);
    last.low = Math.min(last.low, b.low);
    last.close = b.close;
    last.volume += b.volume;
  }
  return out;
}

// Canlı satır son işlem saatiyle gelir: mum kendi döneminin başına alınır, aynı dönem birleşir.
const STEP = { '1m': 1, '5m': 5, '15m': 15, '30m': 30, '1h': 60 };

function periodStart(ts, period) {
  const local = ts + TR;
  if (STEP[period]) return local - (local % (STEP[period] * 60e3)) - TR;
  const d = new Date(local);
  let day = d.getUTCDate();
  if (period === '1w') day -= (d.getUTCDay() + 6) % 7; // pazartesi
  if (period === '1mo') day = 1;
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), day) - TR + 10 * HOUR;
}

function align(bars, period) {
  const out = [];
  for (const b of bars) {
    const timestamp = periodStart(b.timestamp, period);
    const last = out.at(-1);
    if (last?.timestamp !== timestamp) { out.push({ ...b, timestamp }); continue; }
    last.high = Math.max(last.high, b.high);
    last.low = Math.min(last.low, b.low);
    last.close = b.close;
    last.volume = Math.max(last.volume, b.volume); // canlı satır hacmi ikinci kez sayılmasın
  }
  return out;
}

export default {
  async fetch(request, env) {
    const headers = { 'access-control-allow-origin': env.ALLOWED_ORIGIN || 'null' };
    const reply = (body, status = 200, extra = {}) => Response.json(body, { status, headers: { ...headers, ...extra } });
    const url = new URL(request.url);
    const symbol = url.searchParams.get('symbol') || '';
    const period = url.searchParams.get('period') || '';
    if (url.pathname !== '/candles') return reply({ error: 'Bulunamadı' }, 404);
    if (!/^[A-Z0-9]{2,6}$/.test(symbol) || !Object.hasOwn(PERIODS, period)) return reply({ error: 'Geçersiz parametre' }, 400);
    const [range, interval, ttl] = PERIODS[period];
    try {
      const res = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${symbol}.IS?range=${range}&interval=${interval}`,
        { headers: { 'user-agent': 'Mozilla/5.0' }, cf: { cacheTtl: ttl, cacheEverything: true } });
      if (res.status === 404) return reply({ error: 'Sembol bulunamadı' }, 404);
      if (!res.ok) return reply({ error: 'Veri alınamadı' }, 502);
      const payload = await res.json();
      const sourceError = payload?.chart?.error;
      if (sourceError) {
        const missing = sourceError.code === 'Not Found' || /no data found|symbol may be delisted/i.test(sourceError.description || '');
        return reply({ error: missing ? 'Sembol bulunamadı' : 'Veri alınamadı' }, missing ? 404 : 502);
      }
      let candles = parseYahoo(payload);
      candles = period === '4h' ? to4h(align(candles, '1h')) : align(candles, period);
      return reply({ symbol, candles, fetchedAt: Date.now() }, 200, { 'cache-control': `max-age=${ttl}` });
    } catch {
      return reply({ error: 'Veri alınamadı' }, 502);
    }
  },
};
