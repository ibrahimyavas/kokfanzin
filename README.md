# Kök Fanzin

Next.js 15 + PostgreSQL (Prisma) ile yazılmış fanzin sitesi ve yönetim paneli.

## Yerelde çalıştırma

```powershell
docker start kok-postgres   # ilk sefer: docker run -d --name kok-postgres -e POSTGRES_USER=kok -e POSTGRES_PASSWORD=kok_dev_pw -e POSTGRES_DB=kok -p 5433:5432 postgres:16
npm install
npx prisma migrate dev
npm run db:seed             # örnek içerik + ilk admin (.env içindeki SEED_ADMIN_*)
npm run dev                 # http://localhost:3100  —  panel: /admin
```

`.env.example` dosyasını `.env` olarak kopyalayıp değerleri doldurun.

## Yapı

| Yol | Ne |
| --- | --- |
| `/` | Son sayı, son yazılar, çok okunanlar |
| `/arsiv` | Başlık/anahtar sözcük (Türkçe karakter duyarsız), yazar, sayı, biçim, tarih aralığı, sıralama filtreleri; hepsi URL'de |
| `/sayilar`, `/sayilar/[no]` | Sayılar, içindekiler, sayının tamamı PDF olarak |
| `/yazi/[slug]` | Biçime göre okuma: **Metin** (Times New Roman tipografi), **Fotoğraf** (galeri + tam ekran), **PDF** (akış / tek / çift sayfa okuyucu) |
| `/admin` | İstatistikler, yazı/sayı/yazar yönetimi, okur gönderileri |

- Renkler `app/globals.css` içinde: jet `#0a0a0a`, ivory `#fffff0`, kök turkuazı `#2b7b84` (logodan alındı). Tüm köşe yuvarlatmaları kapalı.
- Yazılar Times New Roman, gezinme Helvetica.
- Logo: `components/Logo.tsx` (Instagram görselinden yeniden çizildi; gerçek SVG gelince değiştirin). Favicon: `public/icon.svg`.
- Orhun sözleri: `lib/orhun.ts` (Unicode Göktürk harfleri). Halı motifleri: `components/motifs/`.
- Ziyaret sayımı: `app/api/track` — ham IP saklanmaz, günlük anonim özet; 30 dk tekrarlar ve botlar sayılmaz.

## Sonra yapılacaklar

- **Gönderi maili:** `.env` içinde `SUBMISSION_MAIL_TO` ve `RESEND_API_KEY` doldurulunca okur gönderileri o adrese de gider. Boşken yalnızca panelde saklanır.
- **Yayın:** Vercel + Neon Postgres. Yüklenen dosyalar için Vercel Blob (`BLOB_READ_WRITE_TOKEN`); tanımlı değilse dosyalar `public/uploads` klasörüne yazılır (yalnızca kendi sunucunuzda kalıcıdır).
- Seed admin şifresini yayından önce panelden (Şifre değiştir) değiştirin.

## Yayın (Vercel)

- Canlı adres: https://kok-fanzin.vercel.app — Vercel projesi `kok-fanzin` ("İbram" takımı), veritabanı Neon (Frankfurt), dosyalar Vercel Blob (`kok-fanzin-dosyalar`).
- Vercel bu GitHub deposuna bağlı: `main` dalına yapılan her push canlıya otomatik yayınlanır. Başka dallar ve pull request'ler için ayrı önizleme adresi oluşur (yalnızca Vercel takımı açabilir).
- Önerilen akış: kendi dalında çalış → pull request aç → önizlemede kontrol et → `main`'e birleştir.
- Veritabanı değişikliği yaparken `npx prisma migrate dev --name <ad>` ile göç dosyası oluşturup onu da commit'le; yayında otomatik uygulanır.
- Her yayında `npm run vercel-build` çalışır: veritabanı göçleri uygulanır, admin hesabı (`SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`) yoksa oluşturulur, veritabanı boşsa örnek içerik eklenir.
