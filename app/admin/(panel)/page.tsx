import Link from "next/link";
import { HBars, TrafficChart } from "@/components/admin/Charts";
import { getStats, type Range } from "@/lib/stats";

const RANGES: { v: Range; t: string }[] = [
  { v: 7, t: "7 gün" },
  { v: 30, t: "30 gün" },
  { v: 90, t: "90 gün" },
  { v: 365, t: "1 yıl" },
];
const FORMAT_TR: Record<string, string> = { TEXT: "Metin", PHOTO: "Fotoğraf", PDF: "PDF" };

function Delta({ now, prev }: { now: number; prev: number }) {
  if (!prev) return <span className="text-xs text-jet/40">önceki dönem verisi yok</span>;
  const pct = Math.round(((now - prev) / prev) * 100);
  return (
    <span className={`text-xs font-bold ${pct >= 0 ? "text-kok" : "text-red-800"}`}>
      {pct >= 0 ? "▲" : "▼"} %{Math.abs(pct)} <span className="font-normal text-jet/50">önceki döneme göre</span>
    </span>
  );
}

function Panel({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`border border-jet bg-paper p-4 ${className}`}>
      <h2 className="mb-4 border-b border-jet pb-2 text-[11px] font-bold uppercase tracking-[0.15em]">{title}</h2>
      {children}
    </section>
  );
}
import { requireAdmin } from "@/lib/auth";

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ aralik?: string }> }) {
  await requireAdmin("stats");
  const { aralik } = await searchParams;
  const days = (RANGES.find((r) => String(r.v) === aralik)?.v ?? 30) as Range;
  const s = await getStats(days);

  const tiles = [
    { label: "Görüntülenme", value: s.views, delta: <Delta now={s.views} prev={s.prevViews} /> },
    { label: "Tekil ziyaretçi", value: s.visitors, delta: <Delta now={s.visitors} prev={s.prevVisitors} /> },
    { label: "Okur gönderisi", value: s.submissions, delta: <Link href="/admin/gonderiler" className="text-xs text-kok underline">gelen kutusu</Link> },
    { label: "Tüm zamanlar", value: s.allTime, delta: <span className="text-xs text-jet/50">toplam görüntülenme</span> },
  ];

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-text text-4xl">İstatistikler</h1>
        <nav className="flex gap-1 text-xs font-bold uppercase tracking-[0.12em]">
          {RANGES.map((r) => (
            <Link key={r.v} href={`/admin?aralik=${r.v}`} className={`border border-jet px-3 py-1.5 ${r.v === days ? "bg-jet text-ivory" : "hover:bg-ivory-dim"}`}>
              {r.t}
            </Link>
          ))}
        </nav>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className="border border-jet bg-paper p-4">
            <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-jet/60">{t.label}</p>
            <p className="my-1 font-text text-5xl tabular-nums">{t.value.toLocaleString("tr-TR")}</p>
            {t.delta}
          </div>
        ))}
      </div>

      <Panel title={`Ziyaret (${s.bucket === "week" ? "haftalık" : "günlük"})`}>
        <TrafficChart points={s.points} bucket={s.bucket} />
      </Panel>

      <Panel title="En çok okunan yazılar">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] text-sm">
            <thead className="text-left text-[11px] uppercase tracking-[0.12em] text-jet/60">
              <tr>
                <th className="pb-2">#</th>
                <th className="pb-2">Yazı</th>
                <th className="pb-2 text-right">Görüntülenme</th>
                <th className="pb-2 text-right">Tekil okur</th>
              </tr>
            </thead>
            <tbody>
              {s.topArticles.map((a, i) => (
                <tr key={a.id} className="border-t border-jet/15">
                  <td className="py-2 font-text text-xl text-kok">{i + 1}</td>
                  <td className="py-2">
                    <Link href={`/admin/yazilar/${a.id}`} className="font-text text-lg hover:text-kok">{a.title}</Link>
                  </td>
                  <td className="py-2 text-right tabular-nums">{a.views.toLocaleString("tr-TR")}</td>
                  <td className="py-2 text-right tabular-nums">{a.visitors.toLocaleString("tr-TR")}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {s.topArticles.length === 0 ? <p className="py-4 text-sm text-jet/50">Bu dönemde okunan yazı yok.</p> : null}
        </div>
      </Panel>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Sayılara göre">
          <HBars rows={s.byIssue.map((r) => ({ label: r.label, sub: r.title, views: r.views }))} />
        </Panel>
        <Panel title="Yazarlara göre">
          <HBars rows={s.byAuthor} />
        </Panel>
        <Panel title="Gelinen kaynaklar">
          <HBars rows={s.referrers} />
        </Panel>
        <Panel title="Biçime göre okunma">
          <HBars rows={s.byFormat.map((r) => ({ label: FORMAT_TR[r.label] ?? r.label, views: r.views }))} />
        </Panel>
      </div>
      <p className="text-xs text-jet/50">
        Ziyaretçi kimlikleri günlük olarak anonimleştirilir (ham IP saklanmaz). Aynı kişinin aynı sayfayı 30 dakika içinde tekrar açması sayılmaz; botlar hariç tutulur.
      </p>
    </div>
  );
}
