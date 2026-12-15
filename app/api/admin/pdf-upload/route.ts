import { generateClientTokenFromReadWriteToken } from "@vercel/blob/client";
import { NextResponse, type NextRequest } from "next/server";
import { apiAdmin } from "@/lib/auth";
import { newPdfAsset, PDF_LIMIT, PDF_TYPE } from "@/lib/pdf-storage";
import { takeRateLimit } from "@/lib/rate-limit";

export async function POST(request: NextRequest) {
  const auth = await apiAdmin();
  if (!auth.user) return NextResponse.json({ error: "Yetkisiz" }, { status: auth.status });
  if (request.headers.get("origin") !== request.nextUrl.origin) {
    return NextResponse.json({ error: "Yetkisiz istek." }, { status: 403 });
  }
  const token = process.env.BLOB_PRIVATE_READ_WRITE_TOKEN;
  if (!token) {
    if (!process.env.VERCEL) return NextResponse.json({ local: true });
    return NextResponse.json({ error: "Özel PDF depolaması yapılandırılmamış." }, { status: 503 });
  }
  if (!(await takeRateLimit("pdf-upload", auth.user.id, 20, 10 * 60_000))) {
    return NextResponse.json({ error: "Yükleme sınırına ulaşıldı. Biraz sonra tekrar deneyin." }, { status: 429 });
  }
  const asset = newPdfAsset(auth.user.id);
  const clientToken = await generateClientTokenFromReadWriteToken({
    token, pathname: asset.pathname, allowedContentTypes: [PDF_TYPE], maximumSizeInBytes: PDF_LIMIT,
    validUntil: Date.now() + 10 * 60_000, addRandomSuffix: false, allowOverwrite: false,
  });
  return NextResponse.json({ clientToken, pathname: asset.pathname, url: asset.url }, { headers: { "Cache-Control": "no-store" } });
}
