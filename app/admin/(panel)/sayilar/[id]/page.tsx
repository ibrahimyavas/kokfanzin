import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteIssue } from "@/app/admin/actions";
import { ConfirmDelete } from "@/components/admin/ConfirmDelete";
import { IssueForm, type IssueContentOption } from "@/components/admin/Forms";
import { articlePublicationLabels, articlePublicationState, issueIsPublished } from "@/lib/article-publication";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

export default async function EditIssue({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin("issues");
  const { id } = await params;
  const isNew = id === "yeni";
  const [issue, last, articles, submissions, authors, fullPdf] = await Promise.all([
    isNew ? null : db.issue.findUnique({ where: { id } }),
    isNew ? db.issue.findFirst({ orderBy: { number: "desc" }, select: { number: true } }) : null,
    db.article.findMany({
      where: {
        isIssuePdf: false,
        OR: [{ issueId: null }, ...(!isNew ? [{ issueId: id }] : []), { status: "DRAFT" }, { publishedAt: null }],
      },
      orderBy: [{ position: "asc" }, { publishedAt: "asc" }, { title: "asc" }],
      select: {
        id: true, title: true, issueId: true, status: true, publishedAt: true, publishWithIssue: true,
        issue: { select: { number: true } },
        authors: { select: { author: { select: { name: true } } }, orderBy: { order: "asc" } },
        submission: { select: { status: true } },
      },
    }),
    db.submission.findMany({
      where: { articleId: null, status: { not: "REJECTED" } },
      select: { id: true, title: true, name: true },
      orderBy: { createdAt: "desc" },
    }),
    db.author.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
    isNew ? null : db.article.findFirst({
      where: { issueId: id, isIssuePdf: true },
      select: { title: true, pdfUrl: true, authors: { select: { authorId: true }, orderBy: { order: "asc" } } },
    }),
  ]);
  if (!isNew && !issue) notFound();
  const now = new Date();
  const options: IssueContentOption[] = [
    ...articles
      .filter((a) => a.submission?.status !== "REJECTED" || a.issueId === id)
      .map((a) => ({
        key: `${a.issueId && a.issueId !== id ? "move" : "article"}:${a.id}`,
        title: a.title,
        authors: a.authors.map(({ author }) => author.name).join(", "),
        state: a.submission?.status === "REJECTED" ? "Gönderi reddedildi"
          : a.issue && a.issueId !== id ? `Sayı ${a.issue.number} · Taslak`
          : a.publishWithIssue && articlePublicationState(a, now) !== "PUBLISHED" ? "Sayıyla yayımlanacak"
          : articlePublicationLabels[articlePublicationState(a, now)],
        editUrl: `/admin/yazilar/${a.id}`,
      })),
    ...submissions.map((s) => ({ key: `submission:${s.id}`, title: s.title, authors: s.name, state: "Okur gönderisi" })),
  ];
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-text text-4xl">{issue ? `Sayı ${issue.number}` : "Yeni sayı"}</h1>
        <div className="flex gap-3">
          {issue && issueIsPublished(issue, now) ? (
            <Link href={`/sayilar/${issue.number}`} target="_blank" className="border border-jet px-3 py-2 text-xs font-bold uppercase tracking-[0.12em] hover:bg-jet hover:text-ivory">
              Sitede gör ↗
            </Link>
          ) : null}
          {issue ? <ConfirmDelete action={deleteIssue} id={issue.id} label="Sayıyı sil" /> : null}
        </div>
      </div>
      {issue ? <LinkedSummary items={articles.filter((a) => a.issueId === id)} live={issueIsPublished(issue, now)} now={now} /> : null}
      <IssueForm
        key={issue?.updatedAt.toISOString() ?? "new"}
        value={issue ?? { number: (last?.number ?? 0) + 1 }}
        options={options}
        contents={articles.filter((a) => a.issueId === id).map((a) => `article:${a.id}`)}
        authors={authors}
        pdf={fullPdf ? { title: fullPdf.title, url: fullPdf.pdfUrl, authorIds: fullPdf.authors.map((a) => a.authorId) } : undefined}
      />
    </div>
  );
}

type LinkedItem = {
  id: string;
  title: string;
  status: string;
  publishedAt: Date | null;
  publishWithIssue: boolean;
  authors: { author: { name: string } }[];
  submission: { status: string } | null;
};

/**
 * Bu sayıya bağlanmış yazıların özeti: okur gönderilerinden dahil edilenler ve
 * yazarların bu sayı için yazdıkları. Sayı yayımlanınca hepsi birlikte çıkar.
 */
function LinkedSummary({ items, live, now }: { items: LinkedItem[]; live: boolean; now: Date }) {
  if (!items.length) {
    return (
      <p className="mb-6 max-w-4xl border-l-2 border-jet/30 bg-paper px-4 py-3 text-sm text-jet/70">
        Bu sayıya henüz yazı bağlanmadı. Gönderiler bölümünden &quot;Sayıya dahil et&quot; ile ya da yazı düzenlerken bu sayıyı seçerek ekleyebilirsiniz.
      </p>
    );
  }
  const waiting = items.filter((a) => articlePublicationState(a, now) !== "PUBLISHED" || (a.publishWithIssue && !live));
  const fromReaders = items.filter((a) => a.submission).length;
  return (
    <section className="mb-6 max-w-4xl border border-kok bg-kok/5 p-4">
      <h2 className="text-[11px] font-bold uppercase tracking-[0.15em]">Bu sayıya bağlanan yazılar ({items.length})</h2>
      <p className="mt-1 text-sm text-jet/70">
        {fromReaders ? `${fromReaders} okur gönderisi, ` : ""}
        {items.length - fromReaders} yazar/editör yazısı.{" "}
        {waiting.length
          ? `${waiting.length} yazı sayıyla birlikte yayımlanmayı bekliyor; "Sayıyı ve seçili içerikleri yayımla" dediğinizde sayının içinde ve her biri ayrı yazı olarak yayına çıkar.`
          : "Hepsi yayında."}
      </p>
      <ul className="mt-3 grid gap-1 text-sm">
        {items.map((a) => {
          const state = articlePublicationState(a, now);
          const pending = state !== "PUBLISHED" || (a.publishWithIssue && !live);
          return (
            <li key={a.id} className="flex flex-wrap items-baseline gap-x-2">
              <Link href={`/admin/yazilar/${a.id}`} className="font-text text-base underline decoration-kok underline-offset-2">{a.title}</Link>
              <span className="text-xs text-jet/60">
                {a.authors.map((x) => x.author.name).join(", ")}
                {a.submission ? " · okur gönderisi" : ""}
                {" · "}
                {pending ? "sayıyla yayımlanacak" : articlePublicationLabels[state].toLocaleLowerCase("tr")}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
