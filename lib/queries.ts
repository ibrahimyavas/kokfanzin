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

export async function searchArchive(f: ArchiveFilters, now = new Date()) {
  const and: Prisma.ArticleWhereInput[] = [];

  if (f.q?.trim()) {
    for (const term of fold(f.q).split(" ").filter(Boolean)) and.push({ searchText: { contains: term } });
  }
  if (f.yazar) and.push({ authors: { some: { author: { slug: f.yazar } } } });
  if (f.sayi && /^\d+$/.test(f.sayi)) and.push({ issue: { number: Number(f.sayi) } });
  if (f.bicim && ["TEXT", "PHOTO", "PDF"].includes(f.bicim)) and.push({ format: f.bicim as "TEXT" | "PHOTO" | "PDF" });
  const range: Prisma.DateTimeNullableFilter = {};
  if (f.from && /^\d{4}-\d{2}$/.test(f.from)) range.gte = new Date(`${f.from}-01T00:00:00`);
  if (f.to && /^\d{4}-\d{2}$/.test(f.to)) {
    const [y, m] = f.to.split("-").map(Number);
    range.lt = new Date(y, m, 1);
  }
  if (range.gte || range.lt) and.push({ publishedAt: range });
  const where: Prisma.ArticleWhereInput = { AND: [publishedArticleWhere(now), ...and] };

  const orderBy: Prisma.ArticleOrderByWithRelationInput[] =
    f.sirala === "eski" ? [{ publishedAt: "asc" }]
    : f.sirala === "cok-okunan" ? [{ views: { _count: "desc" } }, { publishedAt: "desc" }]
    : f.sirala === "baslik" ? [{ title: "asc" }]
    : [{ publishedAt: "desc" }];

  const page = Math.max(1, f.sayfa ?? 1);
  const [total, items] = await Promise.all([
    db.article.count({ where }),
    db.article.findMany({ where, orderBy, include: articleCardInclude, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE }),
  ]);
  return { total, items, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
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
