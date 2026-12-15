
import { db } from "./db";

export type Range = 7 | 30 | 90 | 365;
const ALLOWED_RANGES = new Set<number>([7, 30, 90, 365]);

export async function getStats(days: Range) {
  const safeDays: Range = ALLOWED_RANGES.has(days) ? days : 30;
  const since = new Date(Date.now() - safeDays * 86_400_000);
  const prevSince = new Date(since.getTime() - safeDays * 86_400_000);
  const bucket: "week" | "day" = safeDays > 90 ? "week" : "day";

  const [totals, prevTotals, series, topArticles, byIssue, byAuthor, referrers, byFormat, allTime, subs] = await Promise.all([
    db.$queryRaw<{ views: bigint; visitors: bigint }[]>`
      SELECT COUNT(*) AS views, COUNT(DISTINCT "visitorHash") AS visitors
      FROM "PageView" WHERE "createdAt" >= ${since}`,
    db.$queryRaw<{ views: bigint; visitors: bigint }[]>`
      SELECT COUNT(*) AS views, COUNT(DISTINCT "visitorHash") AS visitors
      FROM "PageView" WHERE "createdAt" >= ${prevSince} AND "createdAt" < ${since}`,
    db.$queryRaw<{ d: Date; views: bigint; visitors: bigint }[]>`
      SELECT date_trunc(${bucket}, "createdAt") AS d, COUNT(*) AS views, COUNT(DISTINCT "visitorHash") AS visitors
      FROM "PageView" WHERE "createdAt" >= ${since}
      GROUP BY 1 ORDER BY 1`,
    db.$queryRaw<{ id: string; title: string; slug: string; views: bigint; visitors: bigint }[]>`
      SELECT a.id, a.title, a.slug, COUNT(*) AS views, COUNT(DISTINCT v."visitorHash") AS visitors
      FROM "PageView" v JOIN "Article" a ON a.id = v."articleId"
      WHERE v."createdAt" >= ${since}
      GROUP BY a.id ORDER BY views DESC LIMIT 10`,
    db.$queryRaw<{ number: number; title: string; views: bigint }[]>`
      SELECT i.number, i.title, COUNT(*) AS views
      FROM "PageView" v JOIN "Issue" i ON i.id = v."issueId"
      WHERE v."createdAt" >= ${since}
      GROUP BY i.id ORDER BY i.number DESC`,
    db.$queryRaw<{ name: string; views: bigint }[]>`
      SELECT au.name, COUNT(*) AS views
      FROM "PageView" v
      JOIN "ArticleAuthor" aa ON aa."articleId" = v."articleId"
      JOIN "Author" au ON au.id = aa."authorId"
      WHERE v."createdAt" >= ${since}
      GROUP BY au.id ORDER BY views DESC LIMIT 10`,
    db.$queryRaw<{ referrer: string; views: bigint }[]>`
      SELECT COALESCE("referrer", 'Doğrudan') AS referrer, COUNT(*) AS views
      FROM "PageView" WHERE "createdAt" >= ${since}
      GROUP BY 1 ORDER BY views DESC LIMIT 8`,
    db.$queryRaw<{ format: string; views: bigint }[]>`
      SELECT a.format::text AS format, COUNT(*) AS views
      FROM "PageView" v JOIN "Article" a ON a.id = v."articleId"
      WHERE v."createdAt" >= ${since}
      GROUP BY 1`,
    db.pageView.count(),
    db.submission.count({ where: { createdAt: { gte: since } } }),
  ]);

  // Boş günleri/haftaları sıfırla doldur
  const step = bucket === "week" ? 7 : 1;
  const map = new Map(series.map((r) => [new Date(r.d).toISOString().slice(0, 10), r]));
  const start = new Date(since);
  start.setUTCHours(0, 0, 0, 0);
  if (bucket === "week") start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7));
  const points: { date: string; views: number; visitors: number }[] = [];
  for (let t = start.getTime(); t <= Date.now(); t += step * 86_400_000) {
    const key = new Date(t).toISOString().slice(0, 10);
    const r = map.get(key);
    points.push({ date: key, views: Number(r?.views ?? 0), visitors: Number(r?.visitors ?? 0) });
  }

  const n = (x: bigint | number | undefined) => Number(x ?? 0);
  return {
    bucket,
    views: n(totals[0]?.views),
    visitors: n(totals[0]?.visitors),
    prevViews: n(prevTotals[0]?.views),
    prevVisitors: n(prevTotals[0]?.visitors),
    allTime,
    submissions: subs,
    points,
    topArticles: topArticles.map((r) => ({ ...r, views: n(r.views), visitors: n(r.visitors) })),
    byIssue: byIssue.map((r) => ({ label: `Sayı ${r.number}`, title: r.title, views: n(r.views) })),
    byAuthor: byAuthor.map((r) => ({ label: r.name, views: n(r.views) })),
    referrers: referrers.map((r) => ({ label: r.referrer, views: n(r.views) })),
    byFormat: byFormat.map((r) => ({ label: r.format, views: n(r.views) })),
  };
}

export type Stats = Awaited<ReturnType<typeof getStats>>;

