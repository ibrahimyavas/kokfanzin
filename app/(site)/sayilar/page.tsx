import type { Metadata } from "next";
import Link from "next/link";
import KilimArt from "@/components/KilimArt";
import ViewTracker from "@/components/ViewTracker";
import { db } from "@/lib/db";
import { publishedArticleWhere, publishedIssueWhere } from "@/lib/queries";
import { formatDate } from "@/lib/text";

export const metadata: Metadata = { title: "Sayılar" };
export const dynamic = "force-dynamic";

export default async function IssuesPage() {
  const now = new Date();
  const published = publishedArticleWhere(now);
  const issues = await db.issue.findMany({
    where: publishedIssueWhere(now),
    orderBy: { number: "desc" },
    include: {
      _count: { select: { articles: { where: { ...published, isIssuePdf: false } } } },
      articles: { where: { ...published, isIssuePdf: true }, select: { id: true } },
    },
  });

  return (
    <div className="pt-10">
      <ViewTracker />
      <h1 className="font-text text-6xl leading-none">Sayılar</h1>
      <div className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
        {issues.map((i) => (
          <Link key={i.id} href={`/sayilar/${i.number}`} className="group block border border-jet hover:shadow-[3px_3px_0_0_var(--color-kok)]">
            <div className="aspect-[3/4] border-b border-jet bg-kok">
              {i.coverImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={i.coverImage} alt={`Sayı ${i.number} kapağı`} className="h-full w-full object-cover" />
              ) : (
                <div className="relative h-full">
                  <KilimArt seed={i.id} />
                  <span className="absolute bottom-4 left-5 bg-jet px-3 py-1 font-text text-6xl leading-none text-ivory">{i.number}</span>
                </div>
              )}
            </div>
            <div className="p-4">
              <p className="font-ui text-[11px] font-bold uppercase tracking-[0.12em] text-kok">
                Sayı {i.number} · {formatDate(i.publishedAt)}
              </p>
              <h2 className="mt-1 font-text text-3xl leading-tight group-hover:text-kok">{i.title}</h2>
              <p className="mt-2 font-ui text-xs uppercase tracking-[0.1em] text-jet/60">
                {i._count.articles} yazı{i.articles.length ? " · PDF" : ""}
              </p>
            </div>
          </Link>
        ))}
      </div>
      {issues.length === 0 ? <p className="mt-10 font-text text-2xl text-jet/60">Henüz yayımlanmış sayı yok.</p> : null}
    </div>
  );
}
