# Notlar: yeni grafik uygulaması (29.11.2026)

- Yeni proje. Eski projelerde değişiklik yapılmayacak.
- Zaman dilimi isteğe göre seçilebilecek.
- EMA, SMA, MACD, RSI; değerleri kullanıcı verecek.
- Bu değerlere göre al/sat sinyali sonuçları görülecek.
- Tasarım TradingView hissi verecek.

- Sinyal: sağda gösterge sonuçları + grafikte kendi kuralının okları.
- Mum üzerinde AL / SAT uyarı butonu olacak.

- Grafik motoru: KLineChart (seçildi).
- Tasarım yapılırken görsel gösterilecek.
- Cihaz: bilgisayar. Piyasa: sadece BIST.
- 6 ay, 1 yıl, mümkünse 5 yıl görünümü.
- Hacim önemli.
- Tasarım onaylandı (29.11.2026). Sıradaki: yapım planı.
- Sonraya: dikdörtgen ve cetvel aracı; bağlantı zaman aşımı; hatalı sembol mesajı.
- AÇIK: veri kaynağı gerçek yanıtla doğrulanmadı (KURULUM.md).
- Sağdaki izleme listesi eklendi; semboller bu tarayıcıda saklanır.
- Hacim mum grafiğinin altında, fiyat ölçeğinden ayrı küçük bir şeritte varsayılan açık; EMA ve SMA varsayılan kapalı ve kullanıcı tarafından açılır.
- RSI/MACD çizimleri alt panellerden kaldırıldı; değerleri sağdaki sonuçlarda ve sinyal kurallarında kullanılmaya devam eder.
- Güvenli giriş için GitHub Pages yerine Cloudflare Pages + Cloudflare Access gerekir; kurulum adımları KURULUM.md içinde.
- AÇIK: AL/SAT sinyal algoritmasının koşulları kullanıcıyla ayrıca netleştirilecek.
