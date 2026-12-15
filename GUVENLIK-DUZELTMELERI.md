# Kök Fanzin yayın öncesi güvenlik düzeltmeleri

15 Aralık 2026 · İnceleme tabanı `0bbc207` · Yerel dal `codex/yayin-oncesi-guvenlik`

## Yapılan değişiklikler

| Aşama | Sonuç |
| --- | --- |
| Yönetici girişi ve oturumlar | Giriş denemeleri PostgreSQL üzerinde IP ve hesap bazında sınırlandırılıyor. Parola değişikliği diğer oturumları kapatıyor ve işlemi yapan oturumu yeniliyor. Yönetici tarafından parola sıfırlandığında veya hesap kapatıldığında eski oturumlar geçersizleşiyor. Zorunlu parola değişikliği tamamlanana kadar dosya yükleme, abone CSV’si ve bülten önizlemesi kapalı. |
| PDF ve görsel yükleme | Yeni PDF’ler özel depoda saklanıyor. Oturumsuz okurlar PDF’yi yazı yayındayken ve sayıyla birlikte yayınlanan içerikte sayı da yayındayken açabiliyor. Taslak önizlemesi, dosyayı yükleyen kullanıcıya ve yazıya yetkili panel kullanıcılarına açık. PDF ve görsellerin dosya imzası ve boyutu doğrulanıyor. |
| Bağımlılıklar | Üretim taramasındaki 10 yüksek ve 1 orta önem bulgusu giderildi. `npm audit --omit=dev` ve `npm audit` güncel kilit dosyasında 0 bulgu raporladı. Next.js ve Prisma’nın mevcut ana sürümleri korundu. |
| Formlar ve ziyaret sayımı | Okur gönderisi, bülten başvurusu ve ziyaret uçları süreçler arasında ortak kota kullanıyor. Makale ve sayı ilişkilendirmesi sunucuda sayfa yolundan hesaplanıyor. Aynı ziyaretçi ve sayfa için eşzamanlı istekler tek görüntüleme olarak kaydediliyor. Çerez tercihinden bağımsız ziyaret sayımı devam ediyor. |
| Bülten ve abone verisi | Yeni abonelik ve yeniden abonelik, e-postadaki 24 saatlik tek kullanımlık bağlantı ile tamamlanıyor. Mevcut aktif kayıtların durumu korunuyor. Kişisel gönderim kayıtları ve CSV yönetici rolüyle sınırlı. CSV hücreleri formül olarak yorumlanmaya karşı korunuyor. |
| HTTP başlıkları | Yönetim ekranlarına nonce kullanan CSP ve çerçeveleme koruması eklendi. Bülten önizlemesi panel içinden `sandbox=""` çerçevesiyle açılıyor. Genel yanıtlarda HSTS, içerik türü koruması, yönlendiren adres politikası ve temel tarayıcı izinleri tanımlı; Next.js görsel uzak desenleri yalnızca `*.public.blob.vercel-storage.com` ile sınırlı. |
| SQL, sorgu ve Vercel+Neon sertleştirmesi | Tüm ham SQL çağrıları parametreli Prisma şablonları ile doğrulandı; arşiv araması kelime/uzunluk/sayfa/tarih sınırlarıyla sorgu şişirmesine karşı korundu. Üretimde `SESSION_SECRET` (en az 32 karakter) ve `VISITOR_SALT` eksik veya örnek değerdeyse fail-closed davranıyor. `seed.ts` üretimde ilk admini zorunlu parola değişimiyle açıyor, zayıf/örnek parolaları reddediyor ve `ALLOW_SAMPLE_SEED=1` olmadan sahte veri eklemiyor. |
| XSS, URL ve yetki sınırları | `sanitize-html` içinden `img` `data:` şeması kaldırıldı; kapak/galeri/yazar görsel URL’leri ve bülten CTA bağlantıları sunucuda doğrulanıyor. `AUTHOR` rolünün yazar/sayı/sıra manipülasyonu ve taslak silme yarış durumu kapatıldı; çıkış ve rol değişikliği `sessionVersion` artışıyla sunucuda oturumu sonlandırıyor. Abonelik onay/iptal uçlarına rate-limit, yeni abonelere 256-bit rastgele token ve iptal sayfasında maskeli e-posta eklendi; dahili hata ayrıntıları API/form yanıtlarından gizlendi. |

## Yerel doğrulama

- TypeScript kontrolü ve Next.js üretim derlemesi başarılı.
- İki yeni Prisma göçü, mevcut göçlerle birlikte izole PostgreSQL veritabanına uygulandı.
- Tarayıcıda yönetici girişi, zorunlu parola değiştirme ve ikinci oturumun kapanması doğrulandı. Parola değişmeden önce üç korumalı yönetim ucu erişimi reddetti.
- Test PDF’si taslak sayıda oturumsuz kullanıcıya kapalıydı. Sayı yayımlandığında PDF aynı dosya içeriğiyle açıldı, tarayıcıda çizildi ve İçindekiler, Arşiv ve yazar profilinde göründü. Sayı geri çekildiğinde PDF tekrar kapandı.
- Çerez kutusunda **Reddet** seçildikten sonra site ve PDF açıldı. Aynı makale için paralel ziyaret bildirimleri mükerrer görüntüleme oluşturmadı.
- Otomatik bağlantı açılışı aboneliği etkinleştirmedi. Onay düğmesi aboneliği etkinleştirdi ve aynı bağlantının ikinci kullanımı reddedildi.

Yerel senaryolar izole veritabanı ve örnek PDF ile çalıştırıldı. Vercel’in özel Blob erişimi, eski dosyaların taşınması ve Resend’in gerçek e-posta teslimi önizleme ortamında doğrulanmalı.

## Vercel yayınına geçiş

1. Paylaşılmış yönetici parolasını yenileyin. Yeni oturum biçimi devreye girdiğinde mevcut panel oturumları yeniden giriş ister.
2. PDF için ayrı bir **Private** Blob deposu bağlayın ve anahtarını `BLOB_PRIVATE_READ_WRITE_TOKEN` olarak tanımlayın. Görseller için mevcut `BLOB_READ_WRITE_TOKEN` kullanılır. [Vercel Private Storage](https://vercel.com/docs/vercel-blob/private-storage)
3. `RESEND_API_KEY`, doğrulanmış `NEWSLETTER_FROM` ve ilgili ortamın `SITE_URL` değerini kontrol edin. `SESSION_SECRET` ve `VISITOR_SALT` için her ortamda ayrı, rastgele değerler kullanın.
4. Bir önizleme veritabanında göçleri çalıştırın. Önizlemede gerçek Blob yüklemesini, PDF’nin taslak ve yayın durumlarını, e-posta teslimini ve yönetici girişini doğrulayın. Üretim derlemesi repo içindeki `vercel-build` komutuyla Prisma göçlerini uygular.
5. Daha önce herkese açık Blob deposuna yüklenen PDF’leri yeni uygulama yayına alındıktan sonra taşıyın. Betik önce mevcut kayıtlara bağlı ve depodaki `pdf/` altında bulunan dosyaları listeler. `--apply` ile özel kopyayı doğruladıktan sonra veritabanı bağlantılarını değiştirir. Eski herkese açık dosyaları, bağlı kayıtları ve yeni bağlantıları doğruladıktan sonra Blob panelinden kaldırın. Bir dosyayı özel depoya kopyalamak, eski bağlantının erişimini kendiliğinden kapatmaz.

```sh
npx tsx scripts/move-legacy-pdfs.ts
npx tsx scripts/move-legacy-pdfs.ts --apply
```

Taşıma komutunu çalıştırmadan önce veritabanı ve her iki Blob anahtarının hedef ortamı gösterdiğini kontrol edin.
