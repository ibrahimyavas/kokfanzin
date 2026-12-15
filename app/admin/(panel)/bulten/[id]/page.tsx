import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteCampaign } from "@/app/admin/actions";
import CampaignEditor from "@/components/admin/CampaignEditor";
import { ConfirmDelete } from "@/components/admin/ConfirmDelete";
import { CAMPAIGN_STATUS_TR } from "@/components/admin/styles";
import { can, requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { mailConfig } from "@/lib/newsletter";
import { formatDate } from "@/lib/text";

// Gönderim bu sayfanın sunucu işleviyle çalışır; büyük listeler için süre tanınır
export const maxDuration = 300;

export default async function CampaignPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await requireAdmin("newsletter");
  const [c, activeCount, deliveries] = await Promise.all([
    db.campaign.findUnique({ where: { id } }),
    db.subscriber.count({ where: { unsubscribedAt: null } }),
    can(session.role, "subscribers")
      ? db.delivery.findMany({ where: { campaignId: id }, orderBy: [{ status: "asc" }, { createdAt: "asc" }], take: 1000 })
      : [],
  ]);
  if (!c) notFound();

  return (
    <div>
      <Link href="/admin/bulten" className="text-xs font-bold uppercase tracking-[0.12em] text-jet/60 hover:text-kok">← Bültenler</Link>
      <div className="mb-8 mt-2 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-text text-4xl">{c.status === "DRAFT" ? "Bülten taslağı" : c.subject}</h1>
          <p className="mt-1 text-sm text-jet/60">
            {CAMPAIGN_STATUS_TR[c.status]}
            {c.sentAt ? ` · ${formatDate(c.sentAt)}` : ""}
          </p>
        </div>
        {c.status === "DRAFT" ? <ConfirmDelete action={deleteCampaign} id={c.id} label="Taslağı sil" /> : null}
      </div>

      {c.status !== "DRAFT" ? (
        <div className="mb-10 grid gap-4 sm:grid-cols-3">
          {[
            ["Ulaşan", c.sentCount],
            ["Ulaşmayan", c.failedCount],
            ["Şu an aktif abone", activeCount],
          ].map(([l, v]) => (
            <div key={String(l)} className="border border-jet bg-paper p-4">
              <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-jet/60">{l}</p>
              <p className="mt-1 font-text text-4xl tabular-nums">{v}</p>
            </div>
          ))}
        </div>
      ) : null}

      <CampaignEditor key={c.updatedAt.toISOString()} c={c} activeCount={activeCount} ready={mailConfig().ready} adminEmail={session.email ?? ""} />

      {deliveries.length ? (
        <section className="mt-12">
          <h2 className="mb-3 border-b border-jet pb-2 text-[11px] font-bold uppercase tracking-[0.15em]">Gönderim kaydı</h2>
          <div className="overflow-x-auto border border-jet bg-paper">
            <table className="w-full min-w-[520px] text-sm">
              <thead className="bg-jet text-left text-[11px] uppercase tracking-[0.12em] text-ivory">
                <tr>
                  <th className="p-3">E-posta</th>
                  <th className="p-3">Durum</th>
                  <th className="p-3">Hata</th>
                </tr>
              </thead>
              <tbody>
                {deliveries.map((d) => (
                  <tr key={d.id} className="border-t border-jet/20">
                    <td className="p-3">{d.email}</td>
                    <td className="p-3">
                      {d.status === "SENT" ? (
                        <span className="bg-kok px-2 py-0.5 text-[10px] font-bold uppercase text-ivory">Gitti</span>
                      ) : (
                        <span className="border border-red-800 px-2 py-0.5 text-[10px] font-bold uppercase text-red-800">Gitmedi</span>
                      )}
                    </td>
                    <td className="p-3 text-xs text-jet/60">{d.error ?? ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}
