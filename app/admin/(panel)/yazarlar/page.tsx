import Link from "next/link";
import { btnPrimary } from "@/components/admin/styles";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

export default async function AdminAuthors() {
  await requireAdmin("authors");
  const authors = await db.author.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { articles: true } } } });
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-text text-4xl">Yazarlar</h1>
        <Link href="/admin/yazarlar/yeni" className={btnPrimary}>+ Yeni yazar</Link>
      </div>
      <ul className="grid border-l border-t border-jet bg-paper sm:grid-cols-2 xl:grid-cols-3">
        {authors.map((a) => (
          <li key={a.id} className="border-b border-r border-jet">
            <Link href={`/admin/yazarlar/${a.id}`} className="flex items-center justify-between gap-3 p-4 hover:bg-ivory-dim">
              <span className="font-text text-xl">
                {a.name}
                {a.guest ? <span className="ml-2 align-middle font-ui text-[10px] uppercase tracking-[0.12em] text-jet/50">misafir</span> : null}
              </span>
              <span className="text-xs text-jet/60">{a._count.articles} yazı</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
