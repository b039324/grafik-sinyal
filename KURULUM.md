# Kurulum

## Uygulamayı yayınlama ve erişimi kısıtlama

Uygulamayı GitHub Pages'te yayınlamayın: o adres herkese açık kalır ve Access korumasını atlayabilir. Kaynak kodu GitHub'da tutabilirsiniz; canlı siteyi Cloudflare Pages'te yayınlayın.

1. Cloudflare > Workers & Pages > Create application > Pages > Connect to Git. Bu depoyu seçin.
2. Framework preset `None`, build command boş, build output directory `docs` olsun. Deploy edin.
3. Cloudflare Pages projesinde Settings > General > Enable access policy seçeneğini açın. Bu, önizleme dağıtımlarını korur.
4. Üretim `*.pages.dev` adresini de koruyun: Pages projesindeki Access uygulamasını açın, Public hostname içindeki `*` alt alanını proje adresiyle değiştirip kaydedin. Preview korumasını tekrar etkinleştirin; böylece hem üretim hem önizleme adresleri için ayrı kurallar oluşur.
5. Zero Trust > Access > Applications içinde izin politikasını belirleyin. Yalnızca sizin e-posta adresinizi (ve paylaşmak istediğiniz kişileri) Allow listesine ekleyin. E-posta tek kullanımlık kodla giriş, siteye gerçek kimlik doğrulama uygular.
6. GitHub Pages daha önce açıldıysa kapatın. Eski `github.io` adresinin herkese açık kalması, korunan siteyi atlamaya izin verir.
7. Worker'ı Cloudflare > Workers & Pages > yeni Worker yoluyla yayınlayın. `ALLOWED_ORIGIN` değişkenine korunan Pages adresini girin; sonuna `/` koymayın.
8. Siteye giriş yaptıktan sonra "Veri adresi" alanına Worker adresini girin.

Cloudflare Access'i ayarlamak için Cloudflare hesabı gerekir. Sadece sayfaya PIN koymak gerçek güvenlik sağlamaz; PIN ve kontrol kodu tarayıcıdan okunabilir. Uygulama özel ayarları ve izleme listesini bu tarayıcının yerel deposunda tutar; hesabın sunucusunda saklamaz.

## İlk açılışta veri kontrolü

Tarayıcıda `WORKER_ADRESI/candles?symbol=AKBNK&period=1d` aç.

- 9 zaman diliminin hepsi veri döndürüyor mu?
- Fiyat ve hacim aracı kurum ekranıyla tutuyor mu?
- Bedelsiz veya bölünme yaşamış hissede eski fiyatlar düzeltilmiş mi?
- Veri gecikmesi ne kadar?
