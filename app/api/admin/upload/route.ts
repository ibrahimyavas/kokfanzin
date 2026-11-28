import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/lib/auth";
import { saveUpload, type UploadKind } from "@/lib/upload";

export const runtime = "nodejs";

/** Admin dosya yükleme: fotoğraf ya da PDF. Yanıt: { url } */
export async function POST(req: NextRequest) {
  const u = await currentUser();
  if (!u) return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });

  const form = await req.formData();
  const file = form.get("file");
  const kind = form.get("kind") as UploadKind;
  if (!(file instanceof File) || (kind !== "image" && kind !== "pdf")) {
    return NextResponse.json({ error: "Dosya bulunamadı" }, { status: 400 });
  }
  try {
    return NextResponse.json({ url: await saveUpload(file, kind) });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Yükleme hatası" }, { status: 400 });
  }
}
