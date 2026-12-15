import { NextResponse, type NextRequest } from "next/server";
import { apiAdmin } from "@/lib/auth";
import { saveLocalPdf } from "@/lib/pdf-storage";
import { takeRateLimit } from "@/lib/rate-limit";
import { saveImage } from "@/lib/upload";

const SAFE_UPLOAD_ERRORS = new Set([
  "Dosya 15 MB sınırını aşıyor.",
  "Geçerli bir görsel yükleyin.",
  "Görsel depolaması yapılandırılmamış.",
  "Geçerli ve en fazla 60 MB boyutunda bir PDF yükleyin.",
  "Özel PDF yükleme yolunu kullanın.",
]);

export const runtime = "nodejs";

/** Admin dosya yükleme: fotoğraf ya da PDF. Yanıt: { url } */
export async function POST(req: NextRequest) {
  const auth = await apiAdmin();
  if (!auth.user) return NextResponse.json({ error: "Yetkisiz" }, { status: auth.status });
  if (req.headers.get("origin") !== req.nextUrl.origin) {
    return NextResponse.json({ error: "Yetkisiz istek." }, { status: 403 });
  }
  if (!(await takeRateLimit("media-upload", auth.user.id, 60, 10 * 60_000))) {
    return NextResponse.json({ error: "Yükleme sınırına ulaşıldı. Biraz sonra tekrar deneyin." }, { status: 429 });
  }

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  const kind = form?.get("kind");
  if (!(file instanceof File) || (kind !== "image" && kind !== "pdf")) {
    return NextResponse.json({ error: "Dosya bulunamadı" }, { status: 400 });
  }
  try {
    const url = kind === "pdf" ? await saveLocalPdf(file, auth.user.id) : await saveImage(file);
    return NextResponse.json({ url });
  } catch (e) {
    if (e instanceof Error && SAFE_UPLOAD_ERRORS.has(e.message)) {
      return NextResponse.json({ error: e.message }, { status: 400 });
    }
    console.error("Dosya yükleme hatası:", e);
    return NextResponse.json({ error: "Yükleme başarısız." }, { status: 500 });
  }
}
