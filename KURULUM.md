# Kurulum

1. GitHub'da yeni, boş bir repo aç (ör. `grafik-sinyal`) ve bu paketin içini yükle. Ücretsiz hesapta repo herkese açık olmalı.
2. Repo > Settings > Pages > "Deploy from a branch" > `main`, klasör `/docs`.
3. Cloudflare > Workers & Pages > yeni Worker > `worker/worker.js` içeriğini olduğu gibi yapıştır > Deploy.
4. Worker > Settings > Variables: `ALLOWED_ORIGIN` = `https://KULLANICI.github.io` (sonda `/` yok).
5. Siteyi aç > "Veri adresi" > Worker adresini yapıştır.

## İlk açılışta kontrol et (henüz gerçek veriyle denenmedi)
Tarayıcıda `WORKER_ADRESI/candles?symbol=AKBNK&period=1d` aç. (`ALLOWED_ORIGIN` bunu engellemez.)
- Mumlar geliyor mu, 9 sürenin hepsi çalışıyor mu?
- Fiyat ve hacim aracı kurum ekranınla tutuyor mu?
- Bedelsiz veya bölünme yaşamış bir hissede eski fiyatlar düzeltilmiş mi?
- Gecikme kaç dakika?
