import { createHmac } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { publishedArticleWhere, publishedIssueWhere } from "@/lib/queries";
import { requestIp, takeRateLimit } from "@/lib/rate-limit";
import { getVisitorSalt } from "@/lib/security";

const BOT = /bot|crawl|spider|slurp|facebookexternalhit|preview|headless|lighthouse/i;
const STATIC_PATHS = new Set(["/", "/arsiv", "/sayilar", "/yazarlar"]);
const DETAIL_PATH = /^\/(yazi|sayilar|yazarlar)\/([a-z0-9-]{1,100})$/;
const MAX_BODY = 4096;
const schema = z.object({
  path: z.string().max(120).regex(/^\/(?!\/)/),
  referrer: z.string().max(2048).nullish(),
});

async function parseBody(req: NextRequest) {
  const reader = req.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BODY) {
        void reader.cancel().catch(() => undefined);
        return null;
      }
      chunks.push(value);
    }
    const parsed = schema.safeParse(JSON.parse(Buffer.concat(chunks, size).toString("utf8")));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

export async function POST(req: NextRequest) {
  const ua = (req.headers.get("user-agent") ?? "").slice(0, 512);
  const origin = req.headers.get("origin");
  if (origin && origin !== req.nextUrl.origin) return new NextResponse(null, { status: 403 });
  if (BOT.test(ua)) return new NextResponse(null, { status: 204 });
  const data = await parseBody(req);
  if (!data) return new NextResponse(null, { status: 400 });
  const path = data.path.replace(/\/$/, "") || "/";
  const detail = DETAIL_PATH.exec(path);
  if (!STATIC_PATHS.has(path) && !detail) return new NextResponse(null, { status: 204 });
  const ip = requestIp(req.headers);
  if (!(await takeRateLimit("page-view", ip, 180, 60_000))) return new NextResponse(null, { status: 429 });

  const now = new Date();
  const day = now.toISOString().slice(0, 10);
  const visitorHash = createHmac("sha256", getVisitorSalt())
    .update(`${ip}|${ua}|${day}`)
    .digest("hex")
    .slice(0, 32);

  let articleId: string | null = null;
  let issueId: string | null = null;
  if (detail?.[1] === "yazi") {
    const article = await db.article.findFirst({
      where: { ...publishedArticleWhere(now), slug: detail[2] },
      select: { id: true, issueId: true },
    });
    if (!article) return new NextResponse(null, { status: 204 });
    articleId = article.id;
    issueId = article.issueId;
  } else if (detail?.[1] === "sayilar") {
    const number = Number(detail[2]);
    if (!/^\d+$/.test(detail[2]) || number > 2147483647) return new NextResponse(null, { status: 204 });
    const issue = await db.issue.findFirst({ where: { ...publishedIssueWhere(now), number }, select: { id: true } });
    if (!issue) return new NextResponse(null, { status: 204 });
    issueId = issue.id;
  } else if (detail?.[1] === "yazarlar") {
    const author = await db.author.findUnique({ where: { slug: detail[2] }, select: { id: true } });
    if (!author) return new NextResponse(null, { status: 204 });
  }

  let referrer: string | null = null;
  try {
    if (data.referrer) {
      const url = new URL(data.referrer);
      if (["https:", "http:"].includes(url.protocol) && url.hostname && url.hostname !== req.nextUrl.hostname) {
        referrer = url.hostname.replace(/^www\./, "").slice(0, 253);
      }
    }
  } catch {}

  await db.$transaction(async (tx) => {
    // Kontrol ve kayıt, aynı ziyaretçi/sayfa için eşzamanlı isteklerde birlikte sıralanır.
    const key = `${visitorHash}:${path}`;
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
    const dup = await tx.pageView.findFirst({
      where: { visitorHash, path, createdAt: { gte: new Date(now.getTime() - 30 * 60_000) } },
      select: { id: true },
    });
    if (!dup) await tx.pageView.create({ data: { path, visitorHash, referrer, articleId, issueId } });
  });
  return new NextResponse(null, { status: 204 });
}
