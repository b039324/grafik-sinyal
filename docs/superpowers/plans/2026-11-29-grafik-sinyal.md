# Grafik ve Sinyal Uygulaması Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bilgisayarda çalışan, BIST için grafik, gösterge sonuçları ve kullanıcının kuralına göre AL/SAT etiketleri veren web uygulaması.

**Architecture:** Statik sayfa (GitHub Pages, `docs/`) + yeni Cloudflare Worker (Yahoo vekili). Hesaplar `docs/js/core/` içinde saf fonksiyonlardır; grafik ve panel aynı fonksiyonları kullanır.

**Tech Stack:** Düz ES modülleri (derleme yok), KLineChart 10.1.1 (`docs/vendor/klinecharts.min.js`), Cloudflare Workers, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-29-grafik-sinyal-design.md`

## Global Constraints
- Yalnız bilgisayar, yalnız BIST. Eski repolarda değişiklik yok.
- Mum süreleri: `1m,5m,15m,30m,1h,4h,1d,1w,1mo`. Görünüm düğmeleri: 6A, 1Y, 5Y.
- Varsayılanlar: EMA 21/50/100/200, SMA 50/200, MACD 12/26/9, RSI 14 (30/70), hacim ortalaması 20.
- Arayüz Türkçe. "Yatırım tavsiyesi değildir", veri gecikmesi ve son güncelleme saati görünür.
- TradingView adı, logosu, tasarımı kopyalanmaz. Kazanç vaadi yok.
- Teslim tek pakette, tüm testler geçerek.
- Yeni fikirler `NOTLAR.md`'ye.

## Review Focus
1. Geçmişi kısa hisse (yeni halka arz): EMA 200 `null` kalır, sonuç "—", kural tetiklenmez (Task 2, 3).
2. Boş veya `null` alanlı mum, işlemsiz gün: mum atlanır, hesap `NaN` olmaz (Task 1).
3. Geçersiz sembol veya kaynak hatası: Türkçe hata, eski grafik "güncel değil" diye işaretlenir (Task 5).
4. Henüz kapanmamış mum: sinyal üretmez (Task 3).
5. Bozuk veya dolu tarayıcı deposu: varsayılanlarla açılır (Task 4).

## Ortak tipler
- `Candle = {timestamp:number /*ms*/, open, high, low, close, volume:number}`
- `Settings = {ema:number[], sma:number[], macd:[number,number,number], rsi:{period,low,high}, volumePeriod:number}`
- `Operand = {kind:'price'|'ema'|'sma'|'macd'|'macdSignal'|'rsi'|'volume'|'volumeAvg'|'number', param?:number, value?:number, multiplier?:number}`
- `Condition = {left:Operand, op:'>'|'<'|'crossUp'|'crossDown', right:Operand}`; `Rules = {buy:Condition[], sell:Condition[]}` (koşullar "ve")
- `Signal = {timestamp:number, side:'AL'|'SAT', reasons:string[]}`

---

### Task 1: Worker ve veri hazırlığı
**Files:** Create `package.json`, `worker/worker.js`, `worker/wrangler.toml`, `docs/js/data/candles.js`; Test `test/candles.test.js`, `test/worker.test.js`

**Interfaces — Produces:**
- Worker: `GET /candles?symbol=AKBNK&period=1d` → `{symbol, candles:Candle[], fetchedAt}`; hata `{error}` (400/404/502)
- `parseYahoo(json): Candle[]`, `to4h(oneHour: Candle[]): Candle[]`, `isClosed(candle, period, nowMs, hasNext): boolean`

- [ ] **Step 1: Kaynağı doğrula.** `AKBNK.IS` için 9 sürenin her birinde Yahoo'nun verdiği geçmiş uzunluğu, gecikme ve bölünme/bedelsiz düzeltmesi gerçek yanıtla kontrol edilir; sonuç `NOTLAR.md`'ye yazılır. Buluttan erişilemezse kullanıcıdan örnek yanıt istenir. Düzeltme yoksa veya süre desteklenmiyorsa dur, kullanıcıya sor.
- [ ] **Step 2: Başarısız testleri yaz.**
  - `parseYahoo drops null bars`: 3 mumdan ortadaki `close:null` ise 2 mum döner.
  - `to4h buckets by session`: İstanbul 10,11,12,13,14,15 saatlik mumları → 2 mum (10:00 ve 14:00); open=ilk, close=son, high=en yüksek, low=en düşük, volume=toplam; günler birleşmez.
  - `isClosed`: sonraki mum varsa true; yoksa `now >= bitiş + 20 dk` ise true. Günlük bitiş 18:15 İstanbul (UTC+3).
  - `worker rejects bad input`: `symbol=../x` ve `period=3m` → 400.
- [ ] **Step 3:** `node --test` → FAIL.
- [ ] **Step 4: Uygula.** Başlangıç eşlemesi (Step 1 sonucuna göre düzeltilir): `1m`:5d, `5m/15m/30m`:1mo, `1h` ve `4h`:2y/1h, `1d`:10y, `1w`:10y/1wk, `1mo`:max. Sembole `.IS` eklenir; kalıp `^[A-Z0-9]{2,6}$`. Önbellek: dakikalık/saatlik 30 sn, diğer 300 sn. CORS yalnız `ALLOWED_ORIGIN`.
- [ ] **Step 5:** `node --test` → PASS. Commit `feat: veri worker ve mum hazırlığı`.

### Task 2: Göstergeler ve sağdaki sonuçlar
**Files:** Create `docs/js/core/indicators.js`, `docs/js/core/results.js`; Test `test/indicators.test.js`

**Interfaces — Produces:** `sma(values,n)`, `ema(values,n)`, `rsi(closes,n)` (Wilder), `macd(closes,f,s,sig) → {macd,signal,hist}`; hepsi girişle aynı uzunlukta, yetersiz veride `null`. `results(candles, settings) → {label:string, value:string, signal:'AL'|'SAT'|'NÖTR'|'—'|''}[]`

- [ ] **Step 1: Testler.** `sma([1,2,3,4,5],3)` → `[null,null,2,3,4]`; `ema([1,2,3,4,5],3)` (ilk değer SMA) → `[null,null,2,3,4]`; sürekli yükselen seride `rsi` = 100; `macd` için `hist === macd - signal`; 50 mumda EMA 200 sonucu `—`; kapanış > ortalama `AL`, altı `SAT`, eşit `NÖTR`; MACD > sinyal `AL`; RSI <30 `AL`, >70 `SAT`; hacim satırı `1,8×` biçiminde, `signal:''`.
- [ ] **Step 2:** `node --test` → FAIL.
- [ ] **Step 3:** İmzalara göre uygula.
- [ ] **Step 4:** `node --test` → PASS. Commit `feat: göstergeler`.

### Task 3: Kural motoru ve sinyal kaydı
**Files:** Create `docs/js/core/rules.js`, `docs/js/core/signal-log.js`; Test `test/rules.test.js`

**Interfaces — Consumes:** Task 1 `isClosed`, Task 2 fonksiyonları. **Produces:** `evaluate(candles, rules, settings, period, nowMs): Signal[]`; `mergeSignals(saved:{signals,evaluatedTo}|null, fresh:Signal[], lastClosed:number): {signals,evaluatedTo}`; `ruleKey(symbol,period,rules,settings): string`

- [ ] **Step 1: Testler.** Koşul yanlıştan doğruya geçtiği mumda tek sinyal; doğru kaldığı sürece yenisi yok; `crossUp` yalnız kesişen mumda; `volume > 1.5 × volumeAvg` çarpanı uygulanır; `null` değerli koşul yanlış sayılır; kapanmamış son mum sinyal vermez; boş kural listesi sinyal vermez; `reasons` rakam içerir (`"RSI 38,0 < 40"`); `mergeSignals` kayıtlı sinyali veri değişse de korur ve yalnız `evaluatedTo` sonrasını ekler; kural veya ayar değişince `ruleKey` değişir.
- [ ] **Step 2:** `node --test` → FAIL.
- [ ] **Step 3:** Uygula.
- [ ] **Step 4:** `node --test` → PASS. Commit `feat: kural motoru`.

### Task 4: Saklama
**Files:** Create `docs/js/core/storage.js`; Test `test/storage.test.js`

**Interfaces — Produces:** `DEFAULTS` (`{symbol:'AKBNK', period:'1d', settings, rules:{buy:[],sell:[]}, workerUrl:''}`), `load(store, key, fallback)`, `save(store, key, value): boolean`

- [ ] **Step 1: Testler.** Bozuk JSON → `fallback`; `setItem` hata fırlatırsa `false`; `DEFAULTS.settings` Global Constraints değerlerine eşit.
- [ ] **Step 2:** FAIL gör. **Step 3:** Uygula. **Step 4:** PASS. Commit `feat: saklama`.

### Task 5: Ekran: grafik, zaman dilimi, çizim
**Files:** Create `docs/index.html`, `docs/css/app.css`, `docs/js/app.js`, `docs/js/ui/chart.js`, `docs/js/data/api.js`, `docs/vendor/klinecharts.min.js` (+ lisans); Test `test/api.test.js`

**Interfaces — Consumes:** Task 1, 2, 4. **Produces:** `fetchCandles(workerUrl,symbol,period,fetchFn)`; `createChart(el) → {setData(candles,period), setIndicators(settings), setSignals(signals,onClick), setRange('6A'|'1Y'|'5Y'), draw(name), clearDrawings(), saveDrawings(), loadDrawings(list)}`

- [ ] **Step 1: Test.** `fetchCandles` 404'te `"Sembol bulunamadı"`, 502 veya ağ hatasında `"Veri alınamadı"` fırlatır. FAIL gör, uygula, PASS gör.
- [ ] **Step 2: Grafik.** `setDataLoader` / `setSymbol` / `setPeriod`. Göstergeler `registerIndicator` ile Task 2 fonksiyonlarından çizilir (kütüphanenin `SMA`/`MACD` formülleri kullanılmaz). Hacim paneli + ortalaması.
- [ ] **Step 3: Araçlar.** `segment`, `straightLine`, `rayLine`, `horizontalStraightLine`, `parallelStraightLine`, `fibonacciLine`, tümünü sil. Çizimler sembol bazında saklanır.
- [ ] **Step 4: Çerçeve.** Üstte sembol ve 9 süre; altta 6A/1Y/5Y (yalnız `1d`,`1w`; veri kısaysa olan gösterilir); gecikme, son güncelleme, uyarı notu; ilk açılışta Worker adresi sorulur. Hata olursa eski grafik "güncel değil" olarak işaretlenir.
- [ ] **Step 5: Kontrol.** Sahte veriyle tarayıcıda aç: konsol hatası 0, 9 süre ve 3 aralık çalışır, çizim yenilemeden sonra durur. Ekran görüntüsünü kullanıcıya göster. Commit `feat: grafik ekranı`.

### Task 6: Sinyal paneli, kural düzenleyici, uyarı
**Files:** Create `docs/js/ui/panel.js`, `docs/js/ui/rule-editor.js`, `KURULUM.md`, `README.md`; Modify `docs/js/app.js`; Test `test/alerts.test.js`

**Interfaces — Consumes:** `results`, `evaluate`, `mergeSignals`, `ruleKey`, `createChart`. **Produces:** `newAlerts(previous:{signals}|null, next:{signals}): Signal[]`

- [ ] **Step 1: Test.** İlk yüklemede (`previous=null`) uyarı yok; sonradan eklenen sinyal bir kez döner. FAIL gör, uygula, PASS gör.
- [ ] **Step 2:** Sağ panel, gösterge değeri düzenleme, AL ve SAT kural düzenleyici, mum üzerinde AL/SAT etiketi (dokununca `reasons`), ekranda uyarı. Yenileme: 60 sn.
- [ ] **Step 3:** `KURULUM.md`: Worker'ı panelden kurma, `ALLOWED_ORIGIN`, Pages'i `/docs` ile açma.
- [ ] **Step 4:** `node --test` tümü PASS; tarayıcıda örnek kuralla etiket, ayrıntı ve uyarı kontrolü; ekran görüntüsü. Commit `feat: sinyal paneli`.

## Kullanıcıdan gerekecekler
- Yeni, boş bir GitHub reposu (veya oluşturma izni) ve push izni.
- Cloudflare panelinde yeni Worker'ın yayınlanması.
