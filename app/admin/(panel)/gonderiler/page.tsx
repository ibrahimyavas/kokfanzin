import Link from "next/link";
import { deleteSubmission, setSubmissionStatus } from "@/app/admin/actions";
import { ConfirmDelete } from "@/components/admin/ConfirmDelete";
import { articlePublicationLabels, articlePublicationState } from "@/lib/article-publication";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/text";

const STATUS = { NEW: "Yeni", READ: "Okundu", ACCEPTED: "Kabul", REJECTED: "Ret" } as const;
type S = keyof typeof STATUS;
import { requireAdmin } from "@/lib/auth";

export default async function Submissions({ searchParams }: { searchParams: Promise<{ durum?: string }> }) {
  await requireAdmin("submissions");
  const { durum } = await searchParams;
  const filter = durum && durum in STATUS ? (durum as S) : undefined;
  const [items, counts] = await Promise.all([
    db.submission.findMany({
      where: filter ? { status: filter } : {},
      orderBy: { createdAt: "desc" },
      take: 200,
      include: { article: { select: { id: true, status: true, publishedAt: true } } },
    }),
    db.submission.groupBy({ by: ["status"], _count: true }),
  ]);
  const count = (s: S) => counts.find((c) => c.status === s)?._count ?? 0;
  const mailConfigured = Boolean(process.env.SUBMISSION_MAIL_TO && process.env.RESEND_API_KEY);

  return (
    <div>
      <h1 className="mb-2 font-text text-4xl">Okur gönderileri</h1>
      <p className="mb-6 text-sm text-jet/60">
        {mailConfigured
          ? `Yeni gönderiler ${process.env.SUBMISSION_MAIL_TO} adresine de iletiliyor.`
          : "Mail adresi henüz ayarlanmadı (SUBMISSION_MAIL_TO). Gönderiler yalnızca burada saklanıyor."}{" "}
        Kabul edilen gönderi, gönderenin adıyla misafir yazar olarak <strong>Yazılar</strong>a taslak düşer; düzenleyip yayımlayabilirsiniz.
      </p>
      <nav className="mb-6 flex flex-wrap gap-1 text-xs font-bold uppercase tracking-[0.12em]">
        <a href="/admin/gonderiler" className={`border border-jet px-3 py-1.5 ${!filter ? "bg-jet text-ivory" : ""}`}>Tümü</a>
        {(Object.keys(STATUS) as S[]).map((s) => (
          <a key={s} href={`?durum=${s}`} className={`border border-jet px-3 py-1.5 ${filter === s ? "bg-jet text-ivory" : ""}`}>
            {STATUS[s]} ({count(s)})
          </a>
        ))}
      </nav>
      <div className="grid gap-4">
        {items.map((s) => (
          <details key={s.id} className={`border border-jet bg-paper ${s.status === "NEW" ? "border-l-4 border-l-kok" : ""}`}>
            <summary className="flex cursor-pointer flex-wrap items-center gap-x-4 gap-y-1 p-4">
              <span className="font-text text-xl">{s.title}</span>
              <span className="text-xs text-jet/60">{s.name} · {formatDate(s.createdAt)}</span>
              {s.article ? (
                <span className="ml-auto text-[10px] font-bold uppercase tracking-[0.1em] text-kok">
                  Yazı · {articlePublicationLabels[articlePublicationState(s.article)].toLocaleLowerCase("tr")}
                </span>
              ) : null}
              <span className={`${s.article ? "" : "ml-auto "}bg-jet px-2 py-0.5 text-[10px] font-bold uppercase text-ivory`}>{STATUS[s.status]}</span>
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
              <div className="mt-4 flex flex-wrap gap-2">
                {(Object.keys(STATUS) as S[]).filter((x) => x !== s.status).map((x) => (
                  <form key={x} action={setSubmissionStatus}>
                    <input type="hidden" name="id" value={s.id} />
                    <input type="hidden" name="status" value={x} />
                    <button className="border border-jet px-3 py-1.5 text-xs font-bold uppercase tracking-[0.1em] hover:bg-jet hover:text-ivory">
                      {x === "ACCEPTED" ? (s.article ? "Kabul et" : "Kabul et → taslak yazı oluştur") : `${STATUS[x]} olarak işaretle`}
                    </button>
                  </form>
                ))}
                <div className="ml-auto">
                  <ConfirmDelete action={deleteSubmission} id={s.id} />
                </div>
              </div>
            </div>
          </details>
        ))}
        {items.length === 0 ? <p className="text-jet/60">Gönderi yok.</p> : null}
      </div>
    </div>
  );
}
