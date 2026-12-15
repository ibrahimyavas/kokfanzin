import { createHash } from "node:crypto";
import { get, list, put } from "@vercel/blob";
import { db } from "../lib/db";
import { openPdf, pdfAsset, PDF_LIMIT, PDF_TYPE } from "../lib/pdf-storage";

async function main() {
  const publicToken = process.env.BLOB_READ_WRITE_TOKEN;
  const privateToken = process.env.BLOB_PRIVATE_READ_WRITE_TOKEN;
  if (!publicToken || !privateToken || publicToken === privateToken) {
    throw new Error("Ayrı public ve private Blob depolarının bağlantı anahtarları gerekli.");
  }
  const apply = process.argv.includes("--apply");
  const publicFiles = new Map<string, { pathname: string; size: number }>();
  let cursor: string | undefined;
  do {
    const page = await list({ token: publicToken, prefix: "pdf/", cursor });
    for (const blob of page.blobs) publicFiles.set(blob.url, blob);
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);

  const [articles, issues] = await Promise.all([
    db.article.findMany({ where: { pdfUrl: { not: null } }, select: { pdfUrl: true } }),
    db.issue.findMany({ where: { pdfUrl: { not: null } }, select: { pdfUrl: true } }),
  ]);
  const urls = new Set([...articles, ...issues].flatMap((record) => record.pdfUrl ? [record.pdfUrl] : []));
  for (const [url, source] of publicFiles) {
    if (!urls.has(url)) continue;
    console.log(`${apply ? "Kopyalanıyor" : "Taşınabilir"}: ${source.pathname}`);
    if (!apply) continue;
    if (source.size < 5 || source.size > PDF_LIMIT) throw new Error(`PDF boyutu geçersiz: ${source.pathname}`);
    const hash = createHash("sha256").update(url).digest("hex").slice(0, 32);
    const name = `${hash.slice(0, 8)}-${hash.slice(8, 12)}-${hash.slice(12, 16)}-${hash.slice(16, 20)}-${hash.slice(20)}.pdf`;
    const asset = pdfAsset("legacy", name);
    if (!asset) throw new Error("Yeni PDF yolu oluşturulamadı.");

    const previous = await openPdf(asset);
    if (previous) {
      await previous.body.cancel();
    } else {
      const file = await get(source.pathname, { access: "public", token: publicToken, useCache: false });
      if (!file || file.statusCode !== 200) throw new Error(`Orijinal PDF bulunamadı: ${source.pathname}`);
      const bytes = Buffer.from(await new Response(file.stream).arrayBuffer());
      if (bytes.length !== source.size || bytes.subarray(0, 5).toString() !== "%PDF-") {
        throw new Error(`Orijinal PDF doğrulanamadı: ${source.pathname}`);
      }
      await put(asset.pathname, bytes, { access: "private", token: privateToken, contentType: PDF_TYPE, multipart: true });
      const copied = await openPdf(asset);
      if (!copied) throw new Error(`Özel kopya açılamadı: ${source.pathname}`);
      await copied.body.cancel();
    }
    await db.$transaction([
      db.article.updateMany({ where: { pdfUrl: url }, data: { pdfUrl: asset.url } }),
      db.issue.updateMany({ where: { pdfUrl: url }, data: { pdfUrl: asset.url } }),
    ]);
    console.log(`Bağlantı taşındı: ${source.pathname}`);
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "PDF taşıma işlemi başarısız.");
  process.exitCode = 1;
}).finally(() => db.$disconnect());
