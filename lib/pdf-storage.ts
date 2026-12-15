import { randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { get } from "@vercel/blob";
import { can, type CurrentUser } from "./auth";

export const PDF_LIMIT = 60 * 1024 * 1024;
export const PDF_TYPE = "application/pdf";
const PDF_HEADER = Buffer.from("%PDF-");

export function pdfAsset(owner: string, name: string) {
  if (!/^(?:c[a-z0-9]{24}|legacy)$/.test(owner) || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\.pdf$/.test(name)) return null;
  return { owner, name, url: `/api/pdf/${owner}/${name}`, pathname: `pdf/${owner}/${name}` };
}

type PdfAsset = NonNullable<ReturnType<typeof pdfAsset>>;

export function newPdfAsset(owner: string) {
  const asset = pdfAsset(owner, `${randomUUID()}.pdf`);
  if (!asset) throw new Error("PDF depolama yolu oluşturulamadı.");
  return asset;
}

function localPath(asset: PdfAsset) {
  return path.join(process.cwd(), ".private-uploads", asset.pathname);
}

export async function saveLocalPdf(file: File, owner: string) {
  if (process.env.VERCEL || process.env.BLOB_PRIVATE_READ_WRITE_TOKEN) throw new Error("Özel PDF yükleme yolunu kullanın.");
  if (file.type !== PDF_TYPE || file.size > PDF_LIMIT || !PDF_HEADER.equals(Buffer.from(await file.slice(0, 5).arrayBuffer()))) {
    throw new Error("Geçerli ve en fazla 60 MB boyutunda bir PDF yükleyin.");
  }
  const asset = newPdfAsset(owner);
  const target = localPath(asset);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, Buffer.from(await file.arrayBuffer()), { flag: "wx" });
  return asset.url;
}

async function hasPdfHeader(stream: ReadableStream<Uint8Array>) {
  const reader = stream.getReader();
  const bytes = Buffer.alloc(5);
  let offset = 0;
  try {
    while (offset < bytes.length) {
      const { value, done } = await reader.read();
      if (done) return false;
      offset += Buffer.from(value.subarray(0, bytes.length - offset)).copy(bytes, offset);
    }
    return bytes.equals(PDF_HEADER);
  } finally {
    void reader.cancel().catch(() => undefined);
  }
}

export async function openPdf(asset: PdfAsset) {
  const token = process.env.BLOB_PRIVATE_READ_WRITE_TOKEN;
  let stream: ReadableStream<Uint8Array>;
  let size: number;
  if (token) {
    const blob = await get(asset.pathname, { access: "private", token });
    if (!blob || blob.statusCode !== 200) return null;
    stream = blob.stream;
    size = blob.blob.size;
  } else if (!process.env.VERCEL) {
    const file = localPath(asset);
    const meta = await stat(file).catch(() => null);
    if (!meta?.isFile()) return null;
    stream = Readable.toWeb(createReadStream(file)) as ReadableStream<Uint8Array>;
    size = meta.size;
  } else {
    return null;
  }
  if (size < 5 || size > PDF_LIMIT) {
    await stream.cancel();
    return null;
  }
  const [probe, body] = stream.tee();
  try {
    if (await hasPdfHeader(probe)) return { body, size };
  } catch (error) {
    void body.cancel().catch(() => undefined);
    throw error;
  }
  await body.cancel();
  return null;
}

export async function canAttachPdf(url: string, user: CurrentUser, previous?: string | null) {
  if (url === previous) return true;
  const [root, api, pdf, owner, name, extra] = url.split("/");
  if (root !== "" || api !== "api" || pdf !== "pdf" || !owner || !name || extra !== undefined) return false;
  const asset = pdfAsset(owner, name);
  if (!asset || (owner !== user.id && !can(user.role, "allArticles"))) return false;
  const file = await openPdf(asset).catch(() => null);
  if (!file) return false;
  await file.body.cancel();
  return true;
}
