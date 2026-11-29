// KLineChart sarmalayıcısı. Gösterge hesapları core/ içindeki fonksiyonlardan gelir.
import { sma, ema, rsi, macd } from '../core/indicators.js';
import { canAppend } from '../data/candles.js';

const K = window.klinecharts;
const PERIODS = {
  '1m': [1, 'minute'], '5m': [5, 'minute'], '15m': [15, 'minute'], '30m': [30, 'minute'],
  '1h': [1, 'hour'], '4h': [4, 'hour'], '1d': [1, 'day'], '1w': [1, 'week'], '1mo': [1, 'month'],
};
const COLORS = ['#4c8dff', '#f5a623', '#a779e9', '#e5589b', '#00b8a9', '#d9c74a'];
const UP = '#16a37a', DOWN = '#e0524d';
const closes = (d) => d.map((c) => c.close);
const line = (key, title, color) => ({ key, title: `${title}: `, type: 'line', styles: () => ({ color }) });

const averages = (name, fn) => ({
  name, shortName: name.slice(3), series: 'price', precision: 2, figures: [],
  regenerateFigures: (params) => params.map((n, i) => line(`v${n}`, `${n}`, COLORS[(i + (name === 'my_SMA' ? 4 : 0)) % COLORS.length])),
  calc: (data, ind) => {
    const all = ind.calcParams.map((n) => [n, fn(closes(data), n)]);
    return data.map((_, i) => Object.fromEntries(all.map(([n, v]) => [`v${n}`, v[i] ?? undefined])));
  },
});

K.registerIndicator(averages('my_EMA', ema));
K.registerIndicator(averages('my_SMA', sma));
K.registerIndicator({
  name: 'my_VOL', shortName: 'Hacim', series: 'volume', precision: 0, shouldFormatBigNumber: true,
  figures: [
    { key: 'volume', title: 'Hacim: ', type: 'bar', baseValue: 0, styles: ({ data }) => ({ color: data.current?.up ? `${UP}99` : `${DOWN}99` }) },
    line('avg', 'Ort.', '#f5a623'),
  ],
  calc: (data, ind) => {
    const avg = sma(data.map((c) => c.volume), ind.calcParams[0]);
    return data.map((c, i) => ({ volume: c.volume, up: c.close >= c.open, avg: avg[i] ?? undefined }));
  },
});
K.registerIndicator({
  name: 'my_MACD', shortName: 'MACD', precision: 2,
  figures: [
    { key: 'hist', title: 'Fark: ', type: 'bar', baseValue: 0, styles: ({ data }) => ({ color: (data.current?.hist ?? 0) >= 0 ? `${UP}99` : `${DOWN}99` }) },
    line('macd', 'MACD', '#4c8dff'), line('signal', 'Sinyal', '#f5a623'),
  ],
  calc: (data, ind) => {
    const m = macd(closes(data), ...ind.calcParams);
    return data.map((_, i) => ({ macd: m.macd[i] ?? undefined, signal: m.signal[i] ?? undefined, hist: m.hist[i] ?? undefined }));
  },
});
K.registerIndicator({
  name: 'my_RSI', shortName: 'RSI', precision: 1, figures: [line('rsi', 'RSI', '#a779e9')],
  calc: (data, ind) => rsi(closes(data), ind.calcParams[0]).map((v) => ({ rsi: v ?? undefined })),
});

K.registerOverlay({
  name: 'signalTag', totalStep: 2, lock: true,
  needDefaultPointFigure: false, needDefaultXAxisFigure: false, needDefaultYAxisFigure: false,
  createPointFigures: ({ overlay, coordinates }) => {
    const { x, y } = coordinates[0];
    const buy = overlay.extendData.side === 'AL';
    return [{
      type: 'text',
      attrs: { x, y: buy ? y + 10 : y - 10, text: overlay.extendData.side, align: 'center', baseline: buy ? 'top' : 'bottom' },
      styles: { color: '#fff', backgroundColor: buy ? UP : DOWN, size: 11, paddingLeft: 4, paddingRight: 4, paddingTop: 3, paddingBottom: 3, borderRadius: 3 },
    }];
  },
});

K.registerLocale('tr-TR', {
  time: 'Tarih: ', open: 'A: ', high: 'Y: ', low: 'D: ', close: 'K: ', volume: 'Hacim: ', turnover: 'Tutar: ', change: 'Değişim: ',
  second: 'sn', minute: 'dk', hour: 's', day: 'G', week: 'H', month: 'A', year: 'Yıl',
});

export function createChart(el, { onDrawingsChange = () => {} } = {}) {
  const chart = K.init(el, { locale: 'tr-TR', timezone: 'Europe/Istanbul' });
  chart.setStyles('dark');
  chart.setLayoutOptions({ barSpaceLimit: { min: 0.4, max: 50 } }); // 5 yıllık günlük mum sığsın
  chart.setStyles({ candle: { bar: { upColor: UP, downColor: DOWN, upBorderColor: UP, downBorderColor: DOWN, upWickColor: UP, downWickColor: DOWN } } });

  let bars = [], key = '', push = null;
  chart.setDataLoader({
    getBars: ({ type, callback }) => callback(type === 'init' ? bars.slice() : [], false),
    subscribeBar: ({ callback }) => { push = callback; },
    unsubscribeBar: () => { push = null; },
  });

  const drawings = () => chart.getOverlays({ groupId: 'draw' })
    .filter((o) => o.points.length)
    .map((o) => ({ name: o.name, points: o.points.map(({ timestamp, value }) => ({ timestamp, value })) }));
  const changed = () => { setTimeout(() => onDrawingsChange(drawings())); return false; };
  const addDrawing = (name, points) => chart.createOverlay({ name, points, groupId: 'draw', onDrawEnd: changed, onPressedMoveEnd: changed, onRemoved: changed });

  return {
    setData(candles, symbol, period) {
      const nextKey = `${symbol}|${period}`;
      if (nextKey === key && push && canAppend(bars, candles)) {
        const from = bars.length - 1;
        bars = candles.slice();
        candles.slice(from).forEach((c) => push({ ...c }));
        return;
      }
      const same = nextKey === key;
      key = nextKey;
      bars = candles.slice();
      if (!same) {
        const [span, type] = PERIODS[period];
        chart.setSymbol({ ticker: symbol, pricePrecision: 2, volumePrecision: 0 });
        chart.setPeriod({ span, type });
      }
      chart.resetData();
    },
    setIndicators(s) {
      chart.removeIndicator();
      chart.createIndicator({ name: 'my_EMA', paneId: 'candle_pane', calcParams: s.ema }, true);
      chart.createIndicator({ name: 'my_SMA', paneId: 'candle_pane', calcParams: s.sma }, true);
      chart.createIndicator({ name: 'my_VOL', paneId: 'vol', calcParams: [s.volumePeriod] });
      chart.createIndicator({ name: 'my_MACD', paneId: 'macd', calcParams: s.macd });
      chart.createIndicator({ name: 'my_RSI', paneId: 'rsi', calcParams: [s.rsi.period] });
      for (const id of ['vol', 'macd', 'rsi']) chart.setPaneOptions({ id, height: 90 });
    },
    setSignals(signals, onClick) {
      chart.removeOverlay({ groupId: 'signal' });
      const byTime = new Map(bars.map((c) => [c.timestamp, c]));
      for (const s of signals) {
        const c = byTime.get(s.timestamp);
        if (!c) continue;
        chart.createOverlay({
          name: 'signalTag', groupId: 'signal', lock: true, extendData: s,
          points: [{ timestamp: s.timestamp, value: s.side === 'AL' ? c.low : c.high }],
          onClick: () => { onClick(s); return true; },
        });
      }
    },
    setRange(range) {
      const months = { '6A': 6, '1Y': 12, '5Y': 60 }[range];
      if (!bars.length) return;
      const from = new Date(bars.at(-1).timestamp);
      from.setMonth(from.getMonth() - months);
      const count = bars.filter((c) => c.timestamp >= from.getTime()).length;
      const width = chart.getSize('candle_pane', 'main')?.width ?? el.clientWidth;
      chart.setOffsetRightDistance(10);
      chart.setBarSpace(Math.min(50, Math.max(0.4, (width - 10) / count)));
      chart.scrollToRealTime();
    },
    draw: (name) => { addDrawing(name); },
    clearDrawings() { chart.removeOverlay({ groupId: 'draw' }); onDrawingsChange([]); },
    loadDrawings(list) {
      chart.removeOverlay({ groupId: 'draw' });
      list.forEach((d) => addDrawing(d.name, d.points));
    },
    resize: () => chart.resize(),
  };
}
