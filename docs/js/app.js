import { DEFAULTS, load, save, isRules, isSettings, isSignalLog, isDrawings, isWatchlist, isChartVisibility } from './core/storage.js';
import { results } from './core/results.js';
import { evaluate } from './core/rules.js';
import { mergeSignals, ruleKey, newAlerts } from './core/signal-log.js';
import { isClosed } from './data/candles.js';
import { fetchCandles } from './data/api.js';
import { createChart } from './ui/chart.js';
import { renderResults } from './ui/panel.js';
import { ruleEditor, parseNumbers } from './ui/rule-editor.js';

const $ = (id) => document.getElementById(id);
const LABELS = { '1m': '1dk', '5m': '5dk', '15m': '15dk', '30m': '30dk', '1h': '1s', '4h': '4s', '1d': 'G', '1w': 'H', '1mo': 'A' };
const TOOLS = { segment: 'Çizgi', straightLine: 'Uzun çizgi', rayLine: 'Işın', horizontalStraightLine: 'Yatay', parallelStraightLine: 'Kanal', fibonacciLine: 'Fibonacci' };
const keep = (key, value) => {
  if (!save(localStorage, key, value)) $('storageWarning').textContent = 'Tarayıcıya kaydedilemiyor: ayarlar ve sinyaller korunmayabilir.';
};
const state = Object.fromEntries(Object.entries(DEFAULTS).map(([k, v]) => [k, load(localStorage, k, v, { rules: isRules, settings: isSettings, watchlist: isWatchlist, chartVisibility: isChartVisibility }[k])]));
if (!LABELS[state.period]) state.period = DEFAULTS.period;

let candles = [], shown = null, request = 0, previous = { key: '', log: null };
const chart = createChart($('chart'), { onDrawingsChange: (list) => keep(`drawings:${shown?.symbol ?? state.symbol}`, list) });
chart.setIndicators({ ...state.settings, visible: state.chartVisibility });

const button = (text, onclick) => Object.assign(document.createElement('button'), { type: 'button', textContent: text, onclick });
const time = (ts) => new Date(ts).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', dateStyle: 'short', timeStyle: 'short' });

function showDetail(s) {
  const title = document.createElement('h3');
  title.textContent = `${s.side} · ${time(s.timestamp)}`;
  $('detailBody').replaceChildren(title, ...s.reasons.map((r) => Object.assign(document.createElement('p'), { textContent: r })));
  $('detail').showModal();
}

function alertUser(signals) {
  if (!signals.length) return;
  const s = signals.at(-1);
  $('toast').textContent = `${state.symbol} ${LABELS[state.period]}: ${s.side} sinyali (${time(s.timestamp)})`;
  setTimeout(() => { $('toast').textContent = ''; }, 15000);
}

function renderWatchlist() {
  $('watchCount').textContent = state.watchlist.length;
  const containsCurrent = state.watchlist.includes(state.symbol);
  $('addCurrent').disabled = containsCurrent;
  $('addCurrent').textContent = containsCurrent ? 'Listede' : '+ açık hisse';
  const items = state.watchlist.map((symbol) => {
    const item = document.createElement('li');
    item.className = `watch-item${symbol === state.symbol ? ' selected' : ''}`;
    const open = button(symbol, () => select({ symbol }));
    open.className = 'watch-symbol';
    const remove = button('×', () => updateWatchlist(state.watchlist.filter((s) => s !== symbol)));
    remove.className = 'watch-remove';
    remove.setAttribute('aria-label', `${symbol} izleme listesinden çıkar`);
    item.append(open, remove);
    return item;
  });
  if (!items.length) items.push(Object.assign(document.createElement('li'), { className: 'empty-watchlist', textContent: 'Takip için hisse ekleyin.' }));
  $('watchlist').replaceChildren(...items);
}

function updateWatchlist(watchlist) {
  state.watchlist = watchlist;
  keep('watchlist', watchlist);
  renderWatchlist();
}

function analyse() {
  renderResults($('results'), results(candles, state.settings));
  const key = ruleKey(state.symbol, state.period, state.rules, state.settings);
  const now = Date.now();
  const closed = candles.filter((c, i) => isClosed(c, state.period, now, i < candles.length - 1));
  let log = { signals: [], evaluatedTo: 0 };
  if (closed.length) {
    log = mergeSignals(load(localStorage, key, null, isSignalLog), evaluate(candles, state.rules, state.settings, state.period, now), closed.at(-1).timestamp);
    keep(key, log);
  }
  chart.setSignals(log.signals, showDetail);
  $('signals').replaceChildren(...log.signals.slice(-15).reverse().map((s) => {
    const li = document.createElement('li');
    li.append(button(`${s.side} · ${time(s.timestamp)}`, () => showDetail(s)));
    return li;
  }));
  if (!state.rules.buy.length && !state.rules.sell.length) $('signals').textContent = 'Henüz kural yok. "Kuralım" düğmesinden ekle.';
  alertUser(newAlerts(previous.key === key ? previous.log : null, log));
  previous = { key, log };
}

async function refresh() {
  if (!state.workerUrl) {
    $('status').textContent = 'Önce "Veri adresi" ile Worker adresini gir.';
    $('chartMessage').textContent = 'Grafik verisi için üstteki “Veri adresi” düğmesinden Worker adresini ekleyin.';
    $('chartMessage').hidden = false;
    return;
  }
  const id = ++request;
  const { symbol, period } = state;
  try {
    const data = await fetchCandles(state.workerUrl, symbol, period);
    if (id !== request) return;
    if (!data.candles.length) throw new Error('Bu sembol ve süre için veri yok');
    const isNew = shown?.symbol !== symbol || shown?.period !== period;
    candles = data.candles;
    chart.setData(candles, symbol, period);
    if (isNew) chart.loadDrawings(load(localStorage, `drawings:${symbol}`, [], isDrawings));
    shown = { symbol, period };
    $('chart').classList.remove('stale');
    document.querySelector('aside').classList.remove('stale');
    $('chartMessage').hidden = true;
    $('status').textContent = '';
    $('updated').textContent = `${symbol} · son güncelleme ${time(data.fetchedAt)} · son mum ${time(candles.at(-1).timestamp)}`;
    analyse();
  } catch (e) {
    if (id !== request) return;
    $('chart').classList.add('stale');
    document.querySelector('aside').classList.add('stale');
    $('chartMessage').textContent = `${symbol} için grafik verisi alınamadı. Veri adresini ve sembolü kontrol edin.`;
    $('chartMessage').hidden = Boolean(shown);
    $('status').textContent = `${symbol}: ${e.message}.${shown ? ` Ekrandaki grafik güncel değil (${shown.symbol} ${LABELS[shown.period]}).` : ''}`;
  }
}

function select(patch) {
  Object.assign(state, patch);
  for (const k of Object.keys(patch)) keep(k, state[k]);
  mark();
  renderWatchlist();
  refresh();
}

function mark() {
  $('symbol').value = state.symbol;
  for (const b of $('periods').children) b.classList.toggle('on', b.dataset.period === state.period);
  $('ranges').hidden = !['1d', '1w'].includes(state.period);
}

for (const [period, label] of Object.entries(LABELS)) {
  const b = button(label, () => select({ period }));
  b.dataset.period = period;
  $('periods').append(b);
}
for (const [name, label] of Object.entries(TOOLS)) $('tools').append(button(label, () => chart.draw(name)));
$('tools').append(button('Çizimleri sil', () => chart.clearDrawings()));
for (const range of ['6A', '1Y', '5Y']) $('ranges').append(button(range, () => chart.setRange(range)));

$('symbolForm').onsubmit = (e) => {
  e.preventDefault();
  const symbol = $('symbol').value.trim().toUpperCase();
  if (symbol) select({ symbol });
};
$('watchForm').onsubmit = (e) => {
  e.preventDefault();
  const symbol = $('watchSymbol').value.trim().toUpperCase();
  if (!/^[A-Z0-9]{2,6}$/.test(symbol)) return;
  $('watchSymbol').value = '';
  if (!state.watchlist.includes(symbol)) updateWatchlist([...state.watchlist, symbol]);
};
$('addCurrent').onclick = () => {
  if (!state.watchlist.includes(state.symbol)) updateWatchlist([...state.watchlist, state.symbol]);
};
$('openSource').onclick = () => { $('workerUrl').value = state.workerUrl; $('source').showModal(); };
$('sourceForm').onsubmit = (e) => {
  e.preventDefault();
  $('source').close();
  select({ workerUrl: $('workerUrl').value.trim() });
};
$('openRules').onclick = () => {
  ruleEditor($('ruleBody'), state.rules, (rules) => { $('rules').close(); select({ rules }); });
  $('rules').showModal();
};

const form = $('settingsForm');
$('openSettings').onclick = () => {
  const s = state.settings;
  Object.assign(form.elements.ema, { value: s.ema.join(', ') });
  form.elements.sma.value = s.sma.join(', ');
  form.elements.macd.value = s.macd.join(', ');
  form.elements.rsiPeriod.value = s.rsi.period;
  form.elements.low.value = s.rsi.low;
  form.elements.high.value = s.rsi.high;
  form.elements.volumePeriod.value = s.volumePeriod;
  form.elements.showVolume.checked = state.chartVisibility.volume;
  form.elements.showEma.checked = state.chartVisibility.ema;
  form.elements.showSma.checked = state.chartVisibility.sma;
  $('settingsError').textContent = '';
  $('settings').showModal();
};
form.onsubmit = (e) => {
  e.preventDefault();
  const read = (name) => parseNumbers(form.elements[name].value);
  const [ema, sma, macd, rsiPeriod, volume] = ['ema', 'sma', 'macd', 'rsiPeriod', 'volumePeriod'].map(read);
  const low = Number(form.elements.low.value), high = Number(form.elements.high.value);
  if (!ema || !sma || macd?.length !== 3 || macd[0] >= macd[1] || rsiPeriod?.length !== 1 || volume?.length !== 1 || !(low > 0 && low < high && high < 100)) {
    $('settingsError').textContent = 'Geçersiz değer var.';
    return;
  }
  const settings = { ema: [...new Set(ema)], sma: [...new Set(sma)], macd, rsi: { period: rsiPeriod[0], low, high }, volumePeriod: volume[0] };
  const chartVisibility = { volume: form.elements.showVolume.checked, ema: form.elements.showEma.checked, sma: form.elements.showSma.checked };
  $('settings').close();
  chart.setIndicators({ ...settings, visible: chartVisibility });
  select({ settings, chartVisibility });
};

window.addEventListener('resize', () => chart.resize());
mark();
renderWatchlist();
refresh();
setInterval(refresh, 60000);
