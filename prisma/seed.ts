/**
 * Örnek içerik: 2 sayı, 3 yazar, metin/fotoğraf/PDF biçiminde yazılar, 1 admin ve
 * istatistik panelini denemek için son 60 güne yayılmış sahte ziyaretler.
 * Çalıştırma: npm run db:seed
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { mkdirSync, writeFileSync } from "node:fs";
import crypto from "node:crypto";
import { isWeakPasswordPlaceholder } from "../lib/security";
import { fold, readingMinutes } from "../lib/text";

const db = new PrismaClient();

/** Elle yazılmış, bağımlılıksız çok sayfalı basit bir PDF üretir. */
function makePdf(pages: string[][]): Buffer {
  const objs: string[] = [];
  const add = (s: string) => objs.push(s) && objs.length;
  const catalog = add("");
  const pagesObj = add("");
  const font = add("<< /Type /Font /Subtype /Type1 /BaseFont /Times-Roman >>");
  const kids: number[] = [];
  for (const lines of pages) {
    const body = [
      "0.168 0.482 0.518 rg 0 792 612 -60 re f",
      "BT /F1 30 Tf 1 1 0.94 rg 40 748 Td (KOK) Tj ET",
      ...lines.map((l, i) => `BT /F1 ${i === 0 ? 28 : 14} Tf 0.04 0.04 0.04 rg 60 ${660 - i * (i === 0 ? 0 : 22) - (i ? 30 : 0)} Td (${l}) Tj ET`),
    ].join("\n");
    const content = add(`<< /Length ${body.length} >>\nstream\n${body}\nendstream`);
    kids.push(add(`<< /Type /Page /Parent ${pagesObj} 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${font} 0 R >> >> /Contents ${content} 0 R >>`));
  }
  objs[catalog - 1] = `<< /Type /Catalog /Pages ${pagesObj} 0 R >>`;
  objs[pagesObj - 1] = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(" ")}] /Count ${kids.length} >>`;
  let out = "%PDF-1.4\n";
  const offsets: number[] = [];
  objs.forEach((o, i) => {
    offsets.push(Buffer.byteLength(out));
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = Buffer.byteLength(out);
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`;
  out += `trailer\n<< /Size ${objs.length + 1} /Root ${catalog} 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(out, "latin1");
}

const P = (...ps: string[]) => ps.map((p) => `<p>${p}</p>`).join("\n");

async function main() {
  // Admin
  const email = (process.env.SEED_ADMIN_EMAIL ?? "admin@kokfanzin.local").toLowerCase();
  const isProd = Boolean(process.env.VERCEL) || process.env.NODE_ENV === "production";
  const password = process.env.SEED_ADMIN_PASSWORD ?? (isProd ? undefined : "kok-admin-2026");
  if (password) {
    if (isProd && (password.length < 10 || isWeakPasswordPlaceholder(password))) {
      console.warn("SEED_ADMIN_PASSWORD üretimde en az 10 karakter ve örnek değerden farklı olmalıdır; admin hesabı oluşturulmadı.");
    } else {
      await db.adminUser.upsert({
        where: { email },
        update: {},
        create: { email, passwordHash: await bcrypt.hash(password, 12), mustChangePassword: isProd },
      });
    }
  } else {
    console.warn("SEED_ADMIN_PASSWORD tanımlı değil; admin hesabı oluşturulmadı.");
  }

  if (isProd && process.env.ALLOW_SAMPLE_SEED !== "1") {
    console.log("Üretim ortamında örnek içerik atlandı (eklemek için ALLOW_SAMPLE_SEED=1).");
    return;
  }

  if (await db.article.count()) {
    console.log("İçerik zaten var, örnek veri eklenmedi. Admin:", email);
    return;
  }

  // Örnek PDF
  mkdirSync("public/seed", { recursive: true });
  writeFileSync(
    "public/seed/ornek-sayi.pdf",
    makePdf([
      ["Sayi 1: Kok", "Bagimsiz fanzin.", "Bu dosya ornek bir PDF'tir; yerine gercek sayinizi yukleyin."],
      ["Icindekiler", "1. Bozkirda bir sabah", "2. Tas ve soz", "3. Kilim desenleri", "4. Okur mektuplari"],
      ["Bozkirda bir sabah", "Ruzgar otlari yatirdi, sonra kaldirdi.", "Gok her yerdeydi."],
      ["Tas ve soz", "Ebedi tasi diktirdim, der yazit.", "Biz de kagida yaziyoruz."],
      ["Son soz", "Gorusmek uzere, sonraki sayida."],
    ]),
  );
  writeFileSync(
    "public/seed/fotokopi.pdf",
    makePdf([["Fotokopi Manifestosu"], ["Bir: Kes."], ["Iki: Yapistir."], ["Uc: Cogalt."]]),
  );

  const [ayse, deniz, bora] = await Promise.all([
    db.author.create({ data: { name: "Ayşe Bozkurt", slug: "ayse-bozkurt", bio: "Şiir ve deneme yazıyor. Bozkırın sesini kâğıda geçirmeye çalışıyor." } }),
    db.author.create({ data: { name: "Deniz Ötüken", slug: "deniz-otuken", bio: "Fotoğrafçı, kolajcı. Fanzinlerin fotokopi dokusuna âşık." } }),
    db.author.create({ data: { name: "Bora Kağan", slug: "bora-kagan", bio: "Eski Türk yazıtları üzerine okuyor, bugüne tercüme ediyor." } }),
  ]);

  const day = (n: number) => new Date(Date.now() - n * 86_400_000);
  const issue1 = await db.issue.create({
    data: {
      number: 1, title: "Kök", slug: "sayi-1-kok", status: "PUBLISHED", publishedAt: day(75),
      description: "İlk sayı: köklere, toprağa, söze dair. Yazıtlardan bugüne uzanan bir hat.",
    },
  });
  const issue2 = await db.issue.create({
    data: {
      number: 2, title: "Gök", slug: "sayi-2-gok", status: "PUBLISHED", publishedAt: day(12),
      description: "İkinci sayı: üstte mavi gök. Yukarı bakmak, uzağa yazmak.",
      coverImage: "/seed/kilim-1.svg",
    },
  });
  await db.article.create({
    data: {
      title: "Kök Sayı 1 — Kök", slug: "kok-sayi-1-kok", format: "PDF", pdfUrl: "/seed/ornek-sayi.pdf",
      status: "PUBLISHED", publishedAt: issue1.publishedAt, issueId: issue1.id,
      position: 4, publishWithIssue: true, searchText: fold("Kök Sayı 1 Kök Ayşe Bozkurt Deniz Ötüken Bora Kağan"),
      authors: { create: [ayse.id, deniz.id, bora.id].map((authorId, order) => ({ authorId, order })) },
    },
  });

  const lorem = P(
    "Sabah, rüzgâr otları yatırdı, sonra yeniden kaldırdı. Bozkırda her şey böyle olur: eğilir ama kırılmaz. Biz de bu sayıyı öyle hazırladık; eğilerek, ama kırılmadan.",
    "Kök, bir fanzin olarak başladı. Fotokopi makinesinin sıcağı, makasın sesi, zımbanın tıkırtısı… Sonra fark ettik ki kökler yalnızca toprağın altında değil; dilde, desende, sözde de duruyor.",
    "Bu sayfalarda yazıtlardan kilimlere, şiirden fotoğrafa uzanan bir hat çizmeye çalışıyoruz. Her yazı bir düğüm; hepsi birlikte bir halı.",
    "Okurlarımızdan gelen metinlere de yer açtık. Sen de yazabilirsin: sayfanın en altında seni bekleyen bir kutu var.",
  );

  const articles = [
    { title: "Bozkırda Bir Sabah", excerpt: "Rüzgâr otları yatırdı, sonra kaldırdı. Eğilmek ve kırılmamak üzerine.", format: "TEXT" as const, content: lorem, issueId: issue1.id, authors: [ayse.id], days: 74, tags: ["deneme", "bozkır"], cover: "/seed/kilim-3.svg" },
    { title: "Taş ve Söz: Yazıtları Bugün Okumak", excerpt: "“Ebedî taşı diktirdim” diyen bir sesle konuşmak.", format: "TEXT" as const, content: P("Kül Tigin yazıtının ilk satırı göğü ve yeri anar. Bin üç yüz yıl sonra o satırı okurken, kendi sesimizi de duyarız.", "Yazıt bir anıt olduğu kadar bir mektuptur: geleceğe, yani bize yazılmış.", "<strong>Üze kök teŋri asra yagız yer kılıntukda…</strong> Gök ve yer ayrılırken insan da arada bir yer bulur kendine."), issueId: issue1.id, authors: [bora.id], days: 73, tags: ["yazıt", "tarih"] },
    { title: "Kilim Desenleri", excerpt: "Elibelinde, koçboynuzu, göz: bir fotoğraf dizisi.", format: "PHOTO" as const, content: P("Anadolu kilimlerinden ilhamla hazırlanan dijital desenler."), images: ["/seed/kilim-1.svg", "/seed/kilim-2.svg", "/seed/kilim-3.svg", "/seed/kilim-4.svg"], captions: ["Göz — nazar", "Bereket", "Su yolu", "Koçboynuzu"], issueId: issue1.id, authors: [deniz.id], days: 72, tags: ["fotoğraf", "kilim"] },
    { title: "Fotokopi Manifestosu", excerpt: "Kes, yapıştır, çoğalt. Dört sayfalık bir PDF.", format: "PDF" as const, pdfUrl: "/seed/fotokopi.pdf", issueId: issue1.id, authors: [deniz.id, ayse.id], days: 71, tags: ["manifesto"] },
    { title: "Üstte Mavi Gök", excerpt: "Yukarı bakmanın politikası üzerine kısa bir şiir.", format: "TEXT" as const, content: P("üstte mavi gök<br>altta yağız yer<br>arada biz,<br>bir ip gibi gerilmiş"), issueId: issue2.id, authors: [ayse.id], days: 11, tags: ["şiir"] },
    { title: "Ötüken'e Mektup", excerpt: "Bir yerde oturmak, bir yeri yurt edinmek.", format: "TEXT" as const, content: lorem, issueId: issue2.id, authors: [bora.id], days: 10, tags: ["deneme", "mektup"], cover: "/seed/kilim-2.svg" },
    { title: "Gök Fotoğrafları", excerpt: "Şehirden görünen gök, dört kare.", format: "PHOTO" as const, images: ["/seed/kilim-4.svg", "/seed/kilim-2.svg"], captions: ["Sabah", "Akşam"], issueId: issue2.id, authors: [deniz.id], days: 9, tags: ["fotoğraf"] },
    { title: "Taslak: Henüz Yayımlanmadı", excerpt: "Bu yazı taslak durumda; sitede görünmez.", format: "TEXT" as const, content: P("Taslak metin."), issueId: issue2.id, authors: [bora.id], days: 1, draft: true, tags: [] },
  ];

  const created: { id: string; issueId: string; path: string; days: number }[] = [];
  for (const [i, a] of articles.entries()) {
    const slug = fold(a.title).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const row = await db.article.create({
      data: {
        title: a.title,
        slug,
        excerpt: a.excerpt,
        format: a.format,
        content: "content" in a && a.content ? a.content : "",
        images: "images" in a ? a.images : [],
        imageCaptions: "captions" in a ? a.captions : [],
        pdfUrl: "pdfUrl" in a ? a.pdfUrl : null,
        coverImage: "cover" in a ? a.cover : null,
        tags: a.tags,
        status: "draft" in a && a.draft ? "DRAFT" : "PUBLISHED",
        publishedAt: day(a.days),
        position: i,
        issueId: a.issueId,
        readingMinutes: "content" in a && a.content ? readingMinutes(a.content) : 1,
        searchText: fold([a.title, a.excerpt, a.tags.join(" ")].join(" ")),
        authors: { create: a.authors.map((authorId, order) => ({ authorId, order })) },
      },
      include: { authors: { include: { author: true } } },
    });
    await db.article.update({
      where: { id: row.id },
      data: { searchText: fold([row.title, row.excerpt, row.tags.join(" "), row.authors.map((x) => x.author.name).join(" ")].join(" ")) },
    });
    if (row.status === "PUBLISHED") created.push({ id: row.id, issueId: a.issueId, path: `/yazi/${slug}`, days: a.days });
  }

  // Sahte ziyaretler (son 60 gün)
  const refs = [null, null, null, "instagram.com", "l.instagram.com", "google.com", "t.co"];
  const views: { path: string; articleId: string | null; issueId: string | null; visitorHash: string; referrer: string | null; createdAt: Date }[] = [];
  for (let d = 60; d >= 0; d--) {
    const daily = 8 + Math.round(Math.random() * 25 + (60 - d) * 0.4);
    for (let k = 0; k < daily; k++) {
      const visitor = crypto.createHash("sha256").update(`${d}-${Math.floor(Math.random() * daily * 0.7)}`).digest("hex").slice(0, 32);
      const at = new Date(day(d).getTime() - Math.random() * 86_400_000);
      const pool = created.filter((c) => c.days >= d);
      const r = Math.random();
      if (r < 0.25 || !pool.length) views.push({ path: "/", articleId: null, issueId: null, visitorHash: visitor, referrer: refs[k % refs.length], createdAt: at });
      else if (r < 0.35) views.push({ path: "/arsiv", articleId: null, issueId: null, visitorHash: visitor, referrer: null, createdAt: at });
      else {
        const a = pool[Math.floor(Math.pow(Math.random(), 1.6) * pool.length)];
        views.push({ path: a.path, articleId: a.id, issueId: a.issueId, visitorHash: visitor, referrer: refs[(k + 3) % refs.length], createdAt: at });
      }
    }
  }
  await db.pageView.createMany({ data: views });

  await db.submission.create({
    data: { name: "Okur Bir", email: "okur@example.com", title: "Bozkır şiiri", body: "Merhaba Kök,\n\nSize kısa bir şiir gönderiyorum. Umarım beğenirsiniz.\n\nrüzgâr\notları yatırır\nkaldırır" },
  });

  console.log(`Örnek veri eklendi: ${created.length} yayında yazı, ${views.length} ziyaret. Admin: ${email}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
