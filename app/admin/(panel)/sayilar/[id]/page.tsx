import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteIssue } from "@/app/admin/actions";
import { ConfirmDelete } from "@/components/admin/ConfirmDelete";
import { IssueForm } from "@/components/admin/Forms";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

export default async function EditIssue({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin("issues");
  const { id } = await params;
  if (id === "yeni") {
    const last = await db.issue.findFirst({ orderBy: { number: "desc" }, select: { number: true } });
    return (
      <div>
        <h1 className="mb-6 font-text text-4xl">Yeni sayı</h1>
        <IssueForm value={{ number: (last?.number ?? 0) + 1 }} />
      </div>
    );
  }
  const issue = await db.issue.findUnique({
    where: { id },
    include: { articles: { orderBy: [{ position: "asc" }, { publishedAt: "asc" }], select: { id: true, title: true, status: true } } },
  });
  if (!issue) notFound();
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-text text-4xl">Sayı {issue.number}</h1>
        <div className="flex gap-3">
          {issue.status === "PUBLISHED" ? (
            <Link href={`/sayilar/${issue.number}`} target="_blank" className="border border-jet px-3 py-2 text-xs font-bold uppercase tracking-[0.12em] hover:bg-jet hover:text-ivory">
              Sitede gör ↗
            </Link>
          ) : null}
          <ConfirmDelete action={deleteIssue} id={issue.id} label="Sayıyı sil" />
        </div>
      </div>
      <div className="grid gap-10 xl:grid-cols-[1fr_320px]">
        <IssueForm key={issue.updatedAt.toISOString()} value={issue} />
        <aside>
          <h2 className="mb-2 text-[11px] font-bold uppercase tracking-[0.12em]">Bu sayıdaki yazılar</h2>
          <ol className="border border-jet bg-paper">
            {issue.articles.map((a) => (
              <li key={a.id} className="border-b border-jet/20 p-2 last:border-0">
                <Link href={`/admin/yazilar/${a.id}`} className="font-text text-lg hover:text-kok">{a.title}</Link>
                {a.status === "DRAFT" ? <span className="ml-2 text-[10px] uppercase text-jet/50">taslak</span> : null}
              </li>
            ))}
            {issue.articles.length === 0 ? <li className="p-3 text-sm text-jet/60">Henüz yazı yok.</li> : null}
          </ol>
        </aside>
      </div>
    </div>
  );
}
