import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { put } from "@vercel/blob";

const IMAGE_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "image/avif": "avif",
};

export function imageMime(bytes: Buffer): string | undefined {
  const magic = bytes.toString("latin1");
  if (bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return "image/jpeg";
  if (bytes.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex"))) return "image/png";
  if (magic.startsWith("GIF87a") || magic.startsWith("GIF89a")) return "image/gif";
  if (magic.startsWith("RIFF") && magic.slice(8, 12) === "WEBP") return "image/webp";
  const boxSize = bytes.length >= 16 ? bytes.readUInt32BE(0) : 0;
  if (magic.slice(4, 8) === "ftyp" && boxSize >= 16) {
    const brands = [magic.slice(8, 12)];
    for (let i = 16; i + 4 <= Math.min(boxSize, bytes.length); i += 4) brands.push(magic.slice(i, i + 4));
    if (brands.includes("avif") || brands.includes("avis")) return "image/avif";
  }
}

export async function saveImage(file: File): Promise<string> {
  if (file.size > 15 * 1024 * 1024) throw new Error("Dosya 15 MB sınırını aşıyor.");
  const type = imageMime(Buffer.from(await file.slice(0, 128).arrayBuffer()));
  if (!type || type !== file.type) throw new Error("Geçerli bir görsel yükleyin.");
  const name = `${crypto.randomUUID()}.${IMAGE_EXTENSIONS[type]}`;

  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const blob = await put(`image/${name}`, file, { access: "public", contentType: type });
    return blob.url;
  }

  if (process.env.VERCEL) throw new Error("Görsel depolaması yapılandırılmamış.");
  const dir = path.join(process.cwd(), "public", "uploads", "image");
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, name), Buffer.from(await file.arrayBuffer()));
  return `/uploads/image/${name}`;
}
