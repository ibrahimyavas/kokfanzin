import Link from "next/link";
import { btnPrimary } from "@/components/admin/styles";
import { db } from "@/lib/db";
import { issueIsPublished } from "@/lib/article-publication";
import { formatDate } from "@/lib/text";
import { requireAdmin } from "@/lib/auth";

export default async function AdminIssues() {
  await requireAdmin("issues");
  const now = new Date();
  const issues = await db.issue.findMany({
    orderBy: { number: "desc" },
    include: { _count: { select: { articles: { where: { isIssuePdf: false } }, views: true } } },
  });
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-text text-4xl">Sayılar</h1>
        <Link href="/admin/sayilar/yeni" className={btnPrimary}>+ Yeni sayı</Link>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {issues.map((i) => (
          <Link key={i.id} href={`/admin/sayilar/${i.id}`} className="border border-jet bg-paper hover:shadow-[3px_3px_0_0_var(--color-kok)]">
            <div className="aspect-[3/4] border-b border-jet bg-kok">
              {i.coverImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={i.coverImage} alt="" className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full items-end p-4 font-text text-7xl text-ivory">{i.number}</div>
              )}
            </div>
            <div className="p-3">
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-kok">
                Sayı {i.number} · {issueIsPublished(i, now) ? "Yayında" : i.status === "PUBLISHED" ? "Planlandı" : "Taslak"}
              </p>
              <p className="font-text text-xl">{i.title}</p>
              <p className="mt-1 text-xs text-jet/60">
                {i._count.articles} yazı · {i._count.views} görüntülenme · {formatDate(i.publishedAt)}
              </p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
