import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { CONSENT_COOKIE } from "@/lib/cookie-consent";
import { db } from "@/lib/db";

const BOT = /bot|crawl|spider|slurp|facebookexternalhit|preview|headless|lighthouse/i;

export async function POST(req: NextRequest) {
  if (req.cookies.get(CONSENT_COOKIE)?.value !== "accepted") return new NextResponse(null, { status: 204 });

  const ua = req.headers.get("user-agent") ?? "";
  if (BOT.test(ua)) return new NextResponse(null, { status: 204 });

  let data: { path?: string; articleId?: string; issueId?: string; referrer?: string | null };
  try { data = await req.json(); } catch { return new NextResponse(null, { status: 400 }); }
  const path = typeof data.path === "string" ? data.path.slice(0, 300) : null;
  if (!path || path.startsWith("/admin")) return new NextResponse(null, { status: 204 });

  // Ham IP saklanmaz: IP + tarayıcı + gün + tuz → tek yönlü özet
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const day = new Date().toISOString().slice(0, 10);
  const visitorHash = crypto
    .createHash("sha256")
    .update(`${ip}|${ua}|${day}|${process.env.VISITOR_SALT ?? ""}`)
    .digest("hex")
    .slice(0, 32);

  // Aynı ziyaretçi aynı sayfayı 30 dk içinde tekrar açarsa sayılmaz
  const dup = await db.pageView.findFirst({
    where: { visitorHash, path, createdAt: { gte: new Date(Date.now() - 30 * 60_000) } },
    select: { id: true },
  });
  if (dup) return new NextResponse(null, { status: 204 });

  let referrer: string | null = null;
  try {
    if (data.referrer) {
      const host = new URL(data.referrer).host;
      if (host && host !== req.nextUrl.host) referrer = host.replace(/^www\./, "");
    }
  } catch {}

  const [article, issue] = await Promise.all([
    data.articleId ? db.article.findUnique({ where: { id: data.articleId }, select: { id: true, issueId: true } }) : null,
    data.issueId ? db.issue.findUnique({ where: { id: data.issueId }, select: { id: true } }) : null,
  ]);

  await db.pageView.create({
    data: { path, visitorHash, referrer, articleId: article?.id ?? null, issueId: issue?.id ?? article?.issueId ?? null },
  });
  return new NextResponse(null, { status: 204 });
}
