import type { Metadata } from "next";
import Link from "next/link";
import ViewTracker from "@/components/ViewTracker";
import { db } from "@/lib/db";
import { publishedArticleWhere } from "@/lib/queries";

export const metadata: Metadata = { title: "Yazarlar" };
export const dynamic = "force-dynamic";

export default async function AuthorsPage() {
  const authors = await db.author.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { articles: { where: { article: publishedArticleWhere() } } } } },
  });
  const visible = authors.filter((a) => a._count.articles > 0);

  return (
    <div className="pt-10">
      <ViewTracker />
      <h1 className="font-text text-6xl font-medium leading-[1.04] tracking-[-0.025em]">Yazarlar</h1>
      <ul className="mt-10 grid border-l border-t border-jet sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((a) => (
          <li key={a.id} className="border-b border-r border-jet">
            <Link href={`/yazarlar/${a.slug}`} className="flex h-full items-center justify-between gap-4 p-5 hover:bg-kok hover:text-ivory">
              <span className="font-text text-2xl font-medium tracking-[-0.015em]">{a.name}</span>
              <span className="font-ui text-xs font-bold uppercase tracking-[0.1em]">{a._count.articles} yazı</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
