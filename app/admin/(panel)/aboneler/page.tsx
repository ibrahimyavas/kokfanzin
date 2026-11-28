import { db } from "@/lib/db";
import { formatDate } from "@/lib/text";
import { requireAdmin } from "@/lib/auth";

export default async function Subscribers() {
  await requireAdmin("subscribers");
  const [subs, active] = await Promise.all([
    db.subscriber.findMany({ orderBy: { createdAt: "desc" }, take: 500 }),
    db.subscriber.count({ where: { unsubscribedAt: null } }),
  ]);
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-text text-4xl">Aboneler</h1>
          <p className="mt-1 text-sm text-jet/60">{active} aktif abone · yeni sayı haberleri için toplandı</p>
        </div>
        <a href="/api/admin/aboneler" className="border border-jet px-4 py-2 text-xs font-bold uppercase tracking-[0.12em] hover:bg-jet hover:text-ivory">
          CSV indir
        </a>
      </div>
      <div className="overflow-x-auto border border-jet bg-paper">
        <table className="w-full min-w-[520px] text-sm">
          <thead className="bg-jet text-left text-[11px] uppercase tracking-[0.12em] text-ivory">
            <tr>
              <th className="p-3">E-posta</th>
              <th className="p-3">Kaynak</th>
              <th className="p-3">Tarih</th>
              <th className="p-3">Durum</th>
            </tr>
          </thead>
          <tbody>
            {subs.map((s) => (
              <tr key={s.id} className="border-t border-jet/20">
                <td className="p-3">{s.email}</td>
                <td className="p-3 text-jet/60">{s.source ?? "—"}</td>
                <td className="p-3 whitespace-nowrap">{formatDate(s.createdAt)}</td>
                <td className="p-3">
                  {s.unsubscribedAt ? (
                    <span className="text-jet/50">Ayrıldı ({formatDate(s.unsubscribedAt)})</span>
                  ) : (
                    <span className="bg-kok px-2 py-0.5 text-[10px] font-bold uppercase text-ivory">Aktif</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {subs.length === 0 ? <p className="p-6 text-jet/60">Henüz abone yok.</p> : null}
      </div>
    </div>
  );
}
