import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { fold } from "./text";

export const articleCardInclude = {
  issue: { select: { number: true, title: true, slug: true } },
  authors: { include: { author: { select: { name: true, slug: true, guest: true } } }, orderBy: { order: "asc" } },
  _count: { select: { views: true } },
} satisfies Prisma.ArticleInclude;

export type ArticleCardData = Prisma.ArticleGetPayload<{ include: typeof articleCardInclude }>;

export function publishedIssueWhere(now = new Date()): Prisma.IssueWhereInput {
  return { status: "PUBLISHED", OR: [{ publishedAt: null }, { publishedAt: { lte: now } }] };
}

export function publishedArticleWhere(now = new Date()): Prisma.ArticleWhereInput {
  return {
    status: "PUBLISHED",
    publishedAt: { lte: now },
    AND: [{ OR: [{ publishWithIssue: false }, { issue: { is: publishedIssueWhere(now) } }] }],
  };
}

export type ArchiveFilters = {
  q?: string;
  yazar?: string;
  sayi?: string;
  bicim?: string;
  from?: string; // YYYY-MM
  to?: string; // YYYY-MM
  sirala?: "yeni" | "eski" | "cok-okunan" | "baslik";
  sayfa?: number;
};

export const PAGE_SIZE = 12;
const MAX_SEARCH_LENGTH = 200;
const MAX_SEARCH_TERMS = 8;
const MAX_PAGE = 500;

function parseYearMonth(value: string | undefined): { year: number; month: number } | null {
  if (!value || !/^\d{4}-\d{2}$/.test(value)) return null;
  const [year, month] = value.split("-").map(Number);
  if (year < 1900 || year > 2100 || month < 1 || month > 12) return null;
  return { year, month };
}

export async function searchArchive(f: ArchiveFilters, now = new Date()) {
  const and: Prisma.ArticleWhereInput[] = [];

  if (f.q?.trim()) {
    const terms = fold(f.q.slice(0, MAX_SEARCH_LENGTH)).split(" ").filter(Boolean).slice(0, MAX_SEARCH_TERMS);
    for (const term of terms) and.push({ searchText: { contains: term } });
  }
  if (f.yazar && f.yazar.length <= 120) and.push({ authors: { some: { author: { slug: f.yazar } } } });
  if (f.sayi && /^\d{1,10}$/.test(f.sayi)) {
    const num = Number(f.sayi);
    if (Number.isInteger(num) && num >= 0 && num <= 2147483647) and.push({ issue: { number: num } });
  }
  if (f.bicim && ["TEXT", "PHOTO", "PDF"].includes(f.bicim)) and.push({ format: f.bicim as "TEXT" | "PHOTO" | "PDF" });
  const range: Prisma.DateTimeNullableFilter = {};
  const from = parseYearMonth(f.from);
  if (from) range.gte = new Date(Date.UTC(from.year, from.month - 1, 1));
  const to = parseYearMonth(f.to);
  if (to) range.lt = new Date(Date.UTC(to.year, to.month, 1));
  if (range.gte || range.lt) and.push({ publishedAt: range });
  const where: Prisma.ArticleWhereInput = { AND: [publishedArticleWhere(now), ...and] };

  const orderBy: Prisma.ArticleOrderByWithRelationInput[] =
    f.sirala === "eski" ? [{ publishedAt: "asc" }]
    : f.sirala === "cok-okunan" ? [{ views: { _count: "desc" } }, { publishedAt: "desc" }]
    : f.sirala === "baslik" ? [{ title: "asc" }]
    : [{ publishedAt: "desc" }];

  const rawPage = Number.isFinite(f.sayfa) ? Math.trunc(f.sayfa ?? 1) : 1;
  const page = Math.min(MAX_PAGE, Math.max(1, rawPage));
  const [total, items] = await Promise.all([
    db.article.count({ where }),
    db.article.findMany({ where, orderBy, include: articleCardInclude, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE }),
  ]);
  return { total, items, page, pages: Math.min(MAX_PAGE, Math.max(1, Math.ceil(total / PAGE_SIZE))) };
}

export async function archiveFacets(now = new Date()) {
  const published = publishedArticleWhere(now);
  const [authors, issues, bounds] = await Promise.all([
    db.author.findMany({
      where: { articles: { some: { article: published } } },
      orderBy: { name: "asc" },
      select: { name: true, slug: true },
    }),
    db.issue.findMany({ where: publishedIssueWhere(now), orderBy: { number: "desc" }, select: { number: true, title: true } }),
    db.article.aggregate({ where: published, _min: { publishedAt: true }, _max: { publishedAt: true } }),
  ]);
  return { authors, issues, minDate: bounds._min.publishedAt, maxDate: bounds._max.publishedAt };
}

/** Yazının arama metnini (başlık + özet + yazarlar + etiketler) yeniden hesaplar. */
export async function refreshSearchText(articleId: string, client: Pick<Prisma.TransactionClient, "article"> = db) {
  const a = await client.article.findUnique({
    where: { id: articleId },
    include: { authors: { include: { author: true } }, issue: true },
  });
  if (!a) return;
  const text = fold(
    [a.title, a.excerpt ?? "", a.tags.join(" "), a.authors.map((x) => x.author.name).join(" "), a.issue?.title ?? ""].join(" "),
  );
  await client.article.update({ where: { id: articleId }, data: { searchText: text } });
}
