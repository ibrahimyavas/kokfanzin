import type { Prisma } from "@prisma/client";
import Link from "next/link";
import { FORMAT_LABEL } from "@/components/ArticleCard";
import { btnPrimary, inputCls } from "@/components/admin/styles";
import { articlePublicationLabels, articlePublicationState } from "@/lib/article-publication";
import { db } from "@/lib/db";
import { publishedArticleWhere } from "@/lib/queries";
import { fold, formatDate } from "@/lib/text";
import { can, requireAdmin } from "@/lib/auth";

type SP = Promise<{ q?: string; durum?: string; yetki?: string }>;

export default async function AdminArticles({ searchParams }: { searchParams: SP }) {
  const me = await requireAdmin();
  const { q, durum, yetki } = await searchParams;
  const own = !can(me.role, "allArticles");
  const now = new Date();
  const publication: Prisma.ArticleWhereInput =
    durum === "PUBLISHED" ? publishedArticleWhere(now)
    : durum === "SCHEDULED" ? { status: "PUBLISHED", publishedAt: { gt: now } }
    : durum === "DRAFT" ? { OR: [{ status: "DRAFT" }, { status: "PUBLISHED", publishedAt: null }] }
    : {};
  const articles = await db.article.findMany({
    where: {
      // Yazar yalnızca kendi yazılarını görür
      ...(own ? { authors: { some: { authorId: me.authorId ?? "-" } } } : {}),
      ...(q ? { searchText: { contains: fold(q) } } : {}),
      ...publication,
    },
    orderBy: [{ updatedAt: "desc" }],
    include: {
      issue: { select: { number: true } },
      authors: { include: { author: { select: { name: true } } }, orderBy: { order: "asc" } },
      _count: { select: { views: true } },
    },
    take: 200,
  });

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-text text-4xl">{own ? "Yazılarım" : "Yazılar"}</h1>
          {own ? <p className="mt-1 text-sm text-jet/60">Yazdıklarınız taslak olarak kaydedilir; editör inceleyip yayımlar.</p> : null}
        </div>
        <Link href="/admin/yazilar/yeni" className={btnPrimary}>+ Yeni yazı</Link>
      </div>
      {yetki ? (
        <p className="mb-4 border-l-2 border-kok bg-kok/10 px-4 py-3 text-sm">Bu bölüme erişim yetkiniz yok. Yazılarınızla devam edebilirsiniz.</p>
      ) : null}
      <form className="mb-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="Başlık / yazar ara" className={`${inputCls} max-w-xs`} />
        <select name="durum" defaultValue={durum ?? ""} className={`${inputCls} max-w-[160px]`}>
          <option value="">Tümü</option>
          <option value="PUBLISHED">Yayında</option>
          <option value="SCHEDULED">Planlandı</option>
          <option value="DRAFT">Taslak</option>
        </select>
        <button className="border border-jet px-4 text-xs font-bold uppercase">Süz</button>
      </form>
      <div className="overflow-x-auto border border-jet bg-paper">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="bg-jet text-left text-[11px] uppercase tracking-[0.12em] text-ivory">
            <tr>
              <th className="p-3">Başlık</th>
              <th className="p-3">Yazar</th>
              <th className="p-3">Sayı</th>
              <th className="p-3">Biçim</th>
              <th className="p-3">Durum</th>
              <th className="p-3">Tarih</th>
              <th className="p-3 text-right">Okunma</th>
            </tr>
          </thead>
          <tbody>
            {articles.map((a) => (
              <tr key={a.id} className="border-t border-jet/20 hover:bg-ivory-dim">
                <td className="p-3">
                  <Link href={`/admin/yazilar/${a.id}`} className="font-text text-lg hover:text-kok">{a.title}</Link>
                </td>
                <td className="p-3">{a.authors.map((x) => x.author.name).join(", ")}</td>
                <td className="p-3">{a.issue ? a.issue.number : "—"}</td>
                <td className="p-3">{FORMAT_LABEL[a.format]}</td>
                <td className="p-3">
                  <span className={`px-2 py-0.5 text-[10px] font-bold uppercase ${a.status === "PUBLISHED" ? "bg-kok text-ivory" : "border border-jet"}`}>
                    {articlePublicationLabels[articlePublicationState(a, now)]}
                  </span>
                </td>
                <td className="p-3 whitespace-nowrap">{formatDate(a.publishedAt)}</td>
                <td className="p-3 text-right tabular-nums">{a._count.views}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {articles.length === 0 ? <p className="p-6 text-jet/60">Yazı bulunamadı.</p> : null}
      </div>
    </div>
  );
}
