import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { put } from "@vercel/blob";

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"];
const PDF_TYPES = ["application/pdf"];

export type UploadKind = "image" | "pdf";

/**
 * Dosyayı saklar ve herkese açık URL döndürür.
 * BLOB_READ_WRITE_TOKEN tanımlıysa Vercel Blob'a, değilse public/uploads klasörüne yazar.
 */
export async function saveUpload(file: File, kind: UploadKind): Promise<string> {
  const allowed = kind === "image" ? IMAGE_TYPES : PDF_TYPES;
  if (!allowed.includes(file.type)) throw new Error(`Desteklenmeyen dosya türü: ${file.type}`);
  const max = kind === "image" ? 15 : 60;
  if (file.size > max * 1024 * 1024) throw new Error(`Dosya ${max} MB sınırını aşıyor`);

  const ext = (file.name.split(".").pop() ?? (kind === "pdf" ? "pdf" : "jpg")).toLowerCase().replace(/[^a-z0-9]/g, "");
  const name = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${ext}`;

  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const blob = await put(`${kind}/${name}`, file, { access: "public", contentType: file.type });
    return blob.url;
  }

  const dir = path.join(process.cwd(), "public", "uploads", kind);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, name), Buffer.from(await file.arrayBuffer()));
  return `/uploads/${kind}/${name}`;
}
