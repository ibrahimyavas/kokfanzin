import Link from "next/link";
import { createCampaign } from "@/app/admin/actions";
import { btnPrimary, CAMPAIGN_STATUS_TR as STATUS_TR } from "@/components/admin/styles";
import { db } from "@/lib/db";
import { mailConfig } from "@/lib/newsletter";
import { formatDate } from "@/lib/text";

import { requireAdmin } from "@/lib/auth";

export default async function Campaigns() {
  await requireAdmin("newsletter");
  const [campaigns, active] = await Promise.all([
    db.campaign.findMany({ orderBy: { createdAt: "desc" } }),
    db.subscriber.count({ where: { unsubscribedAt: null } }),
  ]);
  const cfg = mailConfig();

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-text text-4xl">Bülten</h1>
          <p className="mt-1 text-sm text-jet/60">
            {active} aktif abone · e-postalar yalnızca siz &quot;Herkese gönder&quot;e basınca gider.
          </p>
        </div>
        <form action={createCampaign}>
          <button className={btnPrimary}>+ Yeni bülten</button>
        </form>
      </div>

      {!cfg.ready ? (
        <p className="mb-6 border-l-2 border-kok bg-kok/10 px-4 py-3 text-sm">
          Gönderim için Vercel ortam değişkenlerinde <strong>{cfg.missing.join(" ve ")}</strong> tanımlanmalı. Taslak hazırlayabilirsiniz; gönderme
          düğmeleri o zamana kadar kapalı kalır.
        </p>
      ) : null}

      <div className="overflow-x-auto border border-jet bg-paper">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-jet text-left text-[11px] uppercase tracking-[0.12em] text-ivory">
            <tr>
              <th className="p-3">Konu</th>
              <th className="p-3">Durum</th>
              <th className="p-3 text-right">Giden</th>
              <th className="p-3 text-right">Gitmeyen</th>
              <th className="p-3">Tarih</th>
            </tr>
          </thead>
          <tbody>
            {campaigns.map((c) => (
              <tr key={c.id} className="border-t border-jet/20 hover:bg-ivory-dim">
                <td className="p-3">
                  <Link href={`/admin/bulten/${c.id}`} className="font-text text-lg hover:text-kok">{c.subject}</Link>
                </td>
                <td className="p-3">
                  <span className={`px-2 py-0.5 text-[10px] font-bold uppercase ${c.status === "SENT" ? "bg-kok text-ivory" : c.status === "DRAFT" ? "border border-jet" : "bg-jet text-ivory"}`}>
                    {STATUS_TR[c.status]}
                  </span>
                </td>
                <td className="p-3 text-right tabular-nums">{c.status === "DRAFT" ? "—" : c.sentCount}</td>
                <td className="p-3 text-right tabular-nums">{c.status === "DRAFT" ? "—" : c.failedCount}</td>
                <td className="p-3 whitespace-nowrap">{formatDate(c.sentAt ?? c.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {campaigns.length === 0 ? <p className="p-6 text-jet/60">Henüz bülten yok.</p> : null}
      </div>
    </div>
  );
}
