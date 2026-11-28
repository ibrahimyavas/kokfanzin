"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

type Facets = {
  authors: { name: string; slug: string }[];
  issues: { number: number; title: string }[];
  years: number[];
};

const MONTHS = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];

const label = "mb-1 block font-ui text-[11px] font-bold uppercase tracking-[0.12em] text-jet/60";
const control = "w-full border border-jet bg-ivory px-3 py-2 font-ui text-sm focus:border-kok focus:outline-none";

/** Arşiv filtreleri: tüm değerler URL'de tutulur, böylece her arama paylaşılabilir. */
export default function ArchiveFilters({ facets }: { facets: Facets }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  const [q, setQ] = useState(params.get("q") ?? "");

  const set = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    next.delete("sayfa");
    start(() => router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false }));
  };

  // Başlık aramasında yazmayı bekle (300 ms)
  useEffect(() => {
    if ((params.get("q") ?? "") === q) return;
    const t = setTimeout(() => set({ q: q.trim() || null }), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const monthOptions = facets.years.flatMap((y) => MONTHS.map((m, i) => ({ value: `${y}-${String(i + 1).padStart(2, "0")}`, label: `${m} ${y}` })));
  const active = ["q", "yazar", "sayi", "bicim", "from", "to", "sirala"].some((k) => params.get(k));

  return (
    <form role="search" onSubmit={(e) => e.preventDefault()} className={`grid gap-4 border border-jet bg-ivory-dim p-4 transition-opacity ${pending ? "opacity-60" : ""}`}>
      <div>
        <label className={label} htmlFor="f-q">Başlık / anahtar sözcük</label>
        <input id="f-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="ör. bozkır, şiir, Kül Tigin…" className={`${control} font-text text-lg`} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label className={label} htmlFor="f-yazar">Yazar</label>
          <select id="f-yazar" value={params.get("yazar") ?? ""} onChange={(e) => set({ yazar: e.target.value })} className={control}>
            <option value="">Tüm yazarlar</option>
            {facets.authors.map((a) => (
              <option key={a.slug} value={a.slug}>{a.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={label} htmlFor="f-sayi">Sayı</label>
          <select id="f-sayi" value={params.get("sayi") ?? ""} onChange={(e) => set({ sayi: e.target.value })} className={control}>
            <option value="">Tüm sayılar</option>
            {facets.issues.map((i) => (
              <option key={i.number} value={String(i.number)}>Sayı {i.number} — {i.title}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={label} htmlFor="f-bicim">Biçim</label>
          <select id="f-bicim" value={params.get("bicim") ?? ""} onChange={(e) => set({ bicim: e.target.value })} className={control}>
            <option value="">Hepsi</option>
            <option value="TEXT">Metin</option>
            <option value="PHOTO">Fotoğraf</option>
            <option value="PDF">PDF</option>
          </select>
        </div>
        <div>
          <label className={label} htmlFor="f-from">Tarihten</label>
          <select id="f-from" value={params.get("from") ?? ""} onChange={(e) => set({ from: e.target.value })} className={control}>
            <option value="">En baştan</option>
            {monthOptions.map((m) => (
              <option key={m.value} value={m.value}>{m.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={label} htmlFor="f-to">Tarihe</label>
          <select id="f-to" value={params.get("to") ?? ""} onChange={(e) => set({ to: e.target.value })} className={control}>
            <option value="">Bugüne</option>
            {monthOptions.map((m) => (
              <option key={m.value} value={m.value}>{m.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={label} htmlFor="f-sirala">Sırala</label>
          <select id="f-sirala" value={params.get("sirala") ?? "yeni"} onChange={(e) => set({ sirala: e.target.value === "yeni" ? null : e.target.value })} className={control}>
            <option value="yeni">En yeni</option>
            <option value="eski">En eski</option>
            <option value="cok-okunan">En çok okunan</option>
            <option value="baslik">Başlığa göre (A–Z)</option>
          </select>
        </div>
      </div>
      {active ? (
        <button
          type="button"
          onClick={() => {
            setQ("");
            start(() => router.replace(pathname, { scroll: false }));
          }}
          className="justify-self-start border-b border-jet font-ui text-xs font-bold uppercase tracking-[0.12em] hover:border-kok hover:text-kok"
        >
          Filtreleri temizle
        </button>
      ) : null}
    </form>
  );
}
