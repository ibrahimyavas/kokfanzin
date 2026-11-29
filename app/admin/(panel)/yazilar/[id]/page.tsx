import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { deleteArticle } from "@/app/admin/actions";
import { ArticleForm } from "@/components/admin/Forms";
import { ConfirmDelete } from "@/components/admin/ConfirmDelete";
import { articlePublicationState, issueIsPublished } from "@/lib/article-publication";
import { can, requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { hasVisibleText, stripHtml } from "@/lib/text";

type P = { params: Promise<{ id: string }>; searchParams: Promise<{ kaydedildi?: string }> };

export default async function EditArticle({ params, searchParams }: P) {
  const me = await requireAdmin();
  const { id } = await params;
  const { kaydedildi } = await searchParams;
  const editor = can(me.role, "allArticles");
  const [issues, authors] = await Promise.all([
    db.issue.findMany({ orderBy: { number: "desc" }, select: { id: true, number: true, title: true } }),
    db.author.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  const formProps = { issues, authors, canPublish: editor, ownAuthorId: editor ? null : me.authorId };

  if (id === "yeni") {
    return (
      <div>
        <h1 className="mb-6 font-text text-4xl">Yeni yazı</h1>
        <ArticleForm {...formProps} value={editor ? {} : { authorIds: me.authorId ? [me.authorId] : [] }} />
      </div>
    );
  }

  const a = await db.article.findUnique({
    where: { id },
    include: {
      authors: { orderBy: { order: "asc" } },
      _count: { select: { views: true } },
      submission: { select: { body: true } },
      issue: { select: { status: true, publishedAt: true } },
    },
  });
  if (!a) notFound();
  const mine = a.authors.some((x) => x.authorId === me.authorId);
  if (!editor && !mine) redirect("/admin/yazilar?yetki=yok");
  if (a.isIssuePdf && a.issueId) {
    redirect(editor ? `/admin/sayilar/${a.issueId}` : "/admin/yazilar");
  }
  const locked = !editor && a.status === "PUBLISHED";
  const publicationState = articlePublicationState(a);
  const { submission, ...article } = a;
  const originalText = editor && article.format === "TEXT" && !hasVisibleText(stripHtml(article.content)) && submission && hasVisibleText(submission.body)
    ? submission.body
    : undefined;

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-text text-4xl">Yazıyı düzenle</h1>
        <div className="flex items-center gap-3 text-xs font-bold uppercase tracking-[0.12em]">
          <span className="text-jet/60">{a._count.views} okunma</span>
          {publicationState === "PUBLISHED" && (!a.publishWithIssue || (a.issue && issueIsPublished(a.issue))) ? (
            <Link href={`/yazi/${a.slug}`} target="_blank" className="border border-jet px-3 py-2 hover:bg-jet hover:text-ivory">Sitede gör ↗</Link>
          ) : null}
          {editor || a.status === "DRAFT" ? <ConfirmDelete action={deleteArticle} id={a.id} label="Yazıyı sil" /> : null}
        </div>
      </div>
      {locked ? (
        <p className="mb-6 border-l-2 border-kok bg-kok/10 px-4 py-3 text-sm">
          Bu yazıyı düzenlemek veya taslağa almak için bir editöre başvurun.
        </p>
      ) : null}
      <ArticleForm
        key={a.updatedAt.toISOString()}
        saved={kaydedildi === "1"}
        {...formProps}
        readOnly={locked}
        publicationState={publicationState}
        issueManaged={a.publishWithIssue}
        originalText={originalText}
        value={{ ...article, authorIds: a.authors.map((x) => x.authorId) }}
      />
    </div>
  );
}
