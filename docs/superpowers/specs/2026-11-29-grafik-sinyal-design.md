# Grafik ve sinyal uygulaması: tasarım (onaylandı, 29.11.2026)

## Niyet
TradingView'da zaman dilimi değiştirmek dahil birçok şey ücret istiyor. Kullanıcı kendi uygulamasında grafiği istediği zaman diliminde açmak, kendi değerleriyle EMA, SMA, MACD, RSI ve AL/SAT sonuçlarını görmek istiyor.

## Hedefler (kullanıcının söyledikleri)
- Yeni proje; eski repolarda değişiklik yok.
- Zaman dilimi serbest.
- EMA, SMA, MACD, RSI; değerleri kullanıcı verir.
- Sağda gösterge sonuçları, grafikte kendi kuralının okları.
- Mum üzerinde AL / SAT uyarı butonu.
- TradingView'da alıştığı his.

- Cihaz: yalnız bilgisayar (telefon düzeni yok).
- Piyasa: yalnız BIST.
- Hacim önemli.
- Hacim ana fiyat grafiğinin içinde görünür ve kapatılıp açılabilir; EMA/SMA çizgileri de isteğe bağlıdır.
- RSI ve MACD alt grafik olarak gösterilmez; sonuç panelinde ve kurallarda kullanılabilir.
- Sağ tarafta kişisel hisse izleme listesi bulunur.
- Site erişimi Cloudflare Access ile kısıtlanır; GitHub Pages kullanılmaz.
- Grafikte 6 ay, 1 yıl ve mümkünse 5 yıllık görünüm.

## Hedef olmayanlar (öneri)
Emir gönderme, üyelik, sosyal özellikler, tarama, kendi script dili, kapalıyken telefon bildirimi.

## Başarısızlık sayılır (öneri)
- Aynı veride gösterge değeri standart formülden farklı çıkarsa.
- Geçmişte çizilmiş bir ok sonradan kaybolur veya yer değiştirirse.
- Gecikmeli veri anlıkmış gibi görünürse.

## Kısıtlar
- TradingView'ın tasarımı, adı, logosu kopyalanmaz. Genel düzen (koyu tema, sol araçlar, üst zaman dilimleri) kullanılır.
- Kazanç vaadi yok; "yatırım tavsiyesi değildir" notu görünür.
- Değişiklikler tek pakette ve testleri bozmadan sunulur.
- Yeni fikirler NOTLAR.md'ye yazılır.
- BIST verisini dağıtmak lisans ister; uygulama kişisel kullanım içindir.

## Yaklaşımlar
- A) KLineChart: hazır gösterge ve çizim araçları; yeni kütüphane. **Seçilen** (çizim araçları hazır).
- B) Lightweight Charts: kullanıcının tanıdığı; çizim araçları sıfırdan yazılır.

## Nasıl (bana ait kararlar; düzeltilebilir)
- Tarayıcıda çalışan statik web uygulaması, yeni repo. Veri için yeni, ayrı bir Cloudflare Worker (Yahoo).
- Örnek ilk sembol: AKBNK.
- Zaman dilimleri: 1dk, 5dk, 15dk, 30dk, 1s, 4s, G, H, A. 4s, 1s mumlarından üretilir (BIST seans saatine göre). Dakikalık geçmiş ücretsiz kaynakta sınırlıdır (sınırlar henüz doğrulanmadı).
- Altta 6A / 1Y / 5Y görünüm düğmeleri (bana ait yorum: bunlar mum süresi değil, görünen tarih aralığı). Günlük ve haftalık mumla kullanılır; kaynakta o kadar geçmiş yoksa olan gösterilir.
- Fiyatlar bölünme/bedelsiz düzeltmeli kullanılır (kaynağın düzeltmesi doğrulanacak). Kural veya gösterge değeri değişince oklar yeniden hesaplanır; veri düzeltmesinden etkilenmemesi için oluşan sinyaller saklanır.
- Ekranda veri gecikmesi ve son güncelleme saati yazar.

```
┌ Sembol │ zaman dilimleri │ Göstergeler │ Kural ─────┐
│ Çizim  │ mumlar + EMA/SMA + AL/SAT      │ Sinyaller │
│ araçları│ hacim / MACD / RSI            │           │
└────────┴────────────────────────────────┴───────────┘
```

### Göstergeler
Varsayılanlar: EMA 21/50/100/200, SMA 50/200, MACD 12/26/9, RSI 14. Hepsi değiştirilebilir.

KLineChart 10.1.1 notu:
- Basit ortalama için kütüphanenin `MA` göstergesi kullanılır; kütüphanedeki `SMA` farklı bir (yumuşatılmış) formüldür.
- MACD histogramı TradingView alışkanlığına göre MACD − sinyal olmalı; kütüphanenin ölçeği kontrol edilip gerekirse özel gösterge yazılır.

### Sağdaki panel

İzleme listesi, gösterge sonuçları ve sinyal geçmişini aynı sağ panelde gösterir. İzleme listesine açık sembol tek hareketle eklenebilir ve seçilen hisse grafikte açılır. Liste yalnız tarayıcıda saklanır.

### Sağdaki sonuçlar (öneri)
- EMA/SMA: kapanış ortalamanın üstünde AL, altında SAT (her periyot ayrı).
- MACD: MACD > sinyal AL, < SAT.
- RSI: < 30 AL, > 70 SAT, arası NÖTR. Eşikler değiştirilebilir.

### Hacim (ayrıntılar öneri)
- Grafiğin altında ayrı hacim paneli ve 20 mumluk hacim ortalaması (değiştirilebilir).
- Sağda: hacim / ortalama oranı (ör. 1,8×). Hacim tek başına AL/SAT demez.
- Kuralda koşul olabilir: ör. hacim > 1,5 × ortalama.

### Kendi kuralı (öneri)
- Bir AL kuralı, bir SAT kuralı; her biri "ve" ile bağlı koşullar.
- Koşul: fiyat / gösterge / hacim / sayı (bir çarpanla, ör. 1,5 × ortalama); >, <, yukarı keser, aşağı keser.
- Yalnız kapanmış mumda değerlendirilir. Koşul yanlıştan doğruya geçtiği mumda tek etiket çıkar.
- Etikete dokununca sağlanan koşullar rakamlarıyla görünür.
- Sayfa açıkken yeni sinyalde ekranda uyarı.

### Saklama
Ayarlar, kurallar, çizimler tarayıcıda saklanır; cihazlar arası eşitleme yok.

## Yapana bırakılanlar
Kod yapısı, derleme aracı, renk ve yazı tipi, test aracı, yenileme sıklığı.
