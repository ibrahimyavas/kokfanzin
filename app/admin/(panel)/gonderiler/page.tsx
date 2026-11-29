import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { deleteSubmission, setSubmissionStatus } from "@/app/admin/actions";
import { ConfirmDelete } from "@/components/admin/ConfirmDelete";
import { SubmissionPublishForm } from "@/components/admin/Forms";
import { articlePublicationLabels, articlePublicationState, issueIsPublished } from "@/lib/article-publication";
import { db } from "@/lib/db";
import { publishedArticleWhere, publishedIssueWhere } from "@/lib/queries";
import { formatDate } from "@/lib/text";

const STATUS = { NEW: "Yeni", READ: "Okundu", ACCEPTED: "Kabul", REJECTED: "Ret" } as const;
type S = keyof typeof STATUS;
import { requireAdmin } from "@/lib/auth";

export default async function Submissions({ searchParams }: { searchParams: Promise<{ durum?: string }> }) {
  await requireAdmin("submissions");
  const { durum } = await searchParams;
  const filter = durum === "BEKLIYOR" || (durum && Object.hasOwn(STATUS, durum)) ? (durum as S | "BEKLIYOR") : undefined;
  const now = new Date();
  const accepted: Prisma.SubmissionWhereInput = { status: "ACCEPTED", article: { is: publishedArticleWhere(now) } };
  const pending: Prisma.SubmissionWhereInput = {
    OR: [{ status: "ACCEPTED" }, { status: { not: "REJECTED" }, article: { is: { publishWithIssue: true } } }],
    NOT: accepted,
  };
  const where = filter === "ACCEPTED" ? accepted : filter === "BEKLIYOR" ? pending : filter ? { status: filter } : {};
  const [items, counts, acceptedCount, pendingCount, issues, allIssues] = await Promise.all([
    db.submission.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 200,
      include: { article: { select: {
        id: true, slug: true, status: true, publishedAt: true, publishWithIssue: true, issueId: true,
        issue: { select: { status: true, publishedAt: true, number: true } },
      } } },
    }),
    db.submission.groupBy({ by: ["status"], _count: true }),
    db.submission.count({ where: accepted }),
    db.submission.count({ where: pending }),
    db.issue.findMany({ where: publishedIssueWhere(now), select: { id: true, number: true, title: true }, orderBy: { number: "desc" } }),
    db.issue.findMany({ select: { id: true, number: true, title: true, status: true, publishedAt: true }, orderBy: { number: "desc" } }),
  ]);
  // Henüz yayımlanmamış sayılar: gönderi bunlara "sayıyla birlikte yayımlanmak üzere" eklenebilir
  const upcoming = allIssues
    .filter((i) => !issueIsPublished(i, now))
    .map((i) => ({ id: i.id, number: i.number, title: i.title, scheduled: i.status === "PUBLISHED" }));
  const count = (s: S) => s === "ACCEPTED" ? acceptedCount : counts.find((c) => c.status === s)?._count ?? 0;
  const mailConfigured = Boolean(process.env.SUBMISSION_MAIL_TO && process.env.RESEND_API_KEY);

  return (
    <div>
      <h1 className="mb-2 font-text text-4xl">Okur gönderileri</h1>
      <p className="mb-6 text-sm text-jet/60">
        {mailConfigured
          ? `Yeni gönderiler ${process.env.SUBMISSION_MAIL_TO} adresine de iletiliyor.`
          : "Mail adresi henüz ayarlanmadı (SUBMISSION_MAIL_TO). Gönderiler yalnızca burada saklanıyor."}{" "}
        Gönderiyi hemen yayımlayabilir ya da hazırlanan bir sayıya dahil edebilirsiniz; dahil edilen gönderiler o sayı yayımlanınca hem sayının içinde hem ayrı yazı olarak çıkar.
      </p>
      <nav className="mb-6 flex flex-wrap gap-1 text-xs font-bold uppercase tracking-[0.12em]">
        <a href="/admin/gonderiler" className={`border border-jet px-3 py-1.5 ${!filter ? "bg-jet text-ivory" : ""}`}>Tümü</a>
        {(Object.keys(STATUS) as S[]).map((s) => (
          <a key={s} href={`?durum=${s}`} className={`border border-jet px-3 py-1.5 ${filter === s ? "bg-jet text-ivory" : ""}`}>
            {STATUS[s]} ({count(s)})
          </a>
        ))}
        <a href="?durum=BEKLIYOR" className={`border border-jet px-3 py-1.5 ${filter === "BEKLIYOR" ? "bg-jet text-ivory" : ""}`}>Yayın bekliyor ({pendingCount})</a>
      </nav>
      <div className="grid gap-4">
        {items.map((s) => {
          const article = s.article;
          const state = article ? articlePublicationState(article, now) : null;
          const issueLive = !article?.issue || issueIsPublished(article.issue, now);
          const live = state === "PUBLISHED" && (!article?.publishWithIssue || issueLive);
          const waitsForIssue = Boolean(article?.issue && (!issueLive || (article.publishWithIssue && !live)));
          const label = s.status === "REJECTED" ? STATUS.REJECTED
            : waitsForIssue ? "Sayıyla yayımlanacak" : s.status === "ACCEPTED" && !live ? "Yayın bekliyor" : STATUS[s.status];
          return (
            <details key={s.id} className={`border border-jet bg-paper ${s.status === "NEW" ? "border-l-4 border-l-kok" : ""}`}>
              <summary className="flex cursor-pointer flex-wrap items-center gap-x-4 gap-y-1 p-4">
                <span className="font-text text-xl">{s.title}</span>
                <span className="text-xs text-jet/60">{s.name} · {formatDate(s.createdAt)}</span>
                {state && !waitsForIssue ? (
                  <span className="ml-auto text-[10px] font-bold uppercase tracking-[0.1em] text-kok">
                    Yazı · {articlePublicationLabels[state].toLocaleLowerCase("tr")}
                  </span>
                ) : null}
                <span className={`${state && !waitsForIssue ? "" : "ml-auto "}bg-jet px-2 py-0.5 text-[10px] font-bold uppercase text-ivory`}>{label}</span>
              </summary>
              <div className="border-t border-jet/20 p-4">
                <p className="mb-3 text-sm">
                  <a href={`mailto:${s.email}?subject=${encodeURIComponent(`Kök: ${s.title}`)}`} className="text-kok underline">{s.email}</a>
                  {s.mailedAt ? <span className="ml-3 text-xs text-jet/50">mail ile iletildi</span> : null}
                  {s.article ? (
                    <Link href={`/admin/yazilar/${s.article.id}`} className="ml-3 border-b border-kok text-xs font-bold uppercase tracking-[0.1em] text-kok hover:text-jet">
                      Yazıyı düzenle →
                    </Link>
                  ) : null}
                </p>
                <div className="max-h-[60vh] overflow-auto whitespace-pre-wrap border-l-2 border-jet/20 pl-4 font-text text-lg">{s.body}</div>
                {live && article ? (
                  <Link href={`/yazi/${article.slug}`} className="mt-4 inline-block text-sm text-kok underline">Sitede gör ↗</Link>
                ) : s.status !== "REJECTED" && !waitsForIssue ? (
                  <SubmissionPublishForm id={s.id} issues={issues} upcoming={upcoming} issueId={article?.issueId ?? null} />
                ) : waitsForIssue && article?.issueId ? (
                  <Link href={`/admin/sayilar/${article.issueId}`} className="mt-4 inline-block text-sm text-kok underline">Sayıda düzenle →</Link>
                ) : null}
                <div className="mt-4 flex flex-wrap gap-2">
                  {(!article || article.status === "DRAFT") && (Object.keys(STATUS) as S[]).filter((x) => x !== s.status && x !== "ACCEPTED").map((x) => (
                    <form key={x} action={setSubmissionStatus}>
                      <input type="hidden" name="id" value={s.id} />
                      <input type="hidden" name="status" value={x} />
                      <button className="border border-jet px-3 py-1.5 text-xs font-bold uppercase tracking-[0.1em] hover:bg-jet hover:text-ivory">
                        {`${STATUS[x]} olarak işaretle`}
                      </button>
                    </form>
                  ))}
                  <div className="ml-auto">
                    <ConfirmDelete action={deleteSubmission} id={s.id} />
                  </div>
                </div>
              </div>
            </details>
          );
        })}
        {items.length === 0 ? <p className="text-jet/60">Gönderi yok.</p> : null}
      </div>
    </div>
  );
}
