import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import ArchiveFilters from "@/components/ArchiveFilters";
import ArticleCard from "@/components/ArticleCard";
import ViewTracker from "@/components/ViewTracker";
import { archiveFacets, searchArchive, type ArchiveFilters as F } from "@/lib/queries";

export const metadata: Metadata = { title: "Arşiv" };
export const dynamic = "force-dynamic";

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function ArchivePage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const filters: F = {
    q: one("q"),
    yazar: one("yazar"),
    sayi: one("sayi"),
    bicim: one("bicim"),
    from: one("from"),
    to: one("to"),
    sirala: one("sirala") as F["sirala"],
    sayfa: Number(one("sayfa") ?? 1) || 1,
  };

  const now = new Date();
  const [result, facets] = await Promise.all([searchArchive(filters, now), archiveFacets(now)]);
  const firstYear = facets.minDate?.getFullYear() ?? new Date().getFullYear();
  const lastYear = Math.max(facets.maxDate?.getFullYear() ?? firstYear, new Date().getFullYear());
  const years = Array.from({ length: lastYear - firstYear + 1 }, (_, i) => lastYear - i);

  const pageHref = (n: number) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) if (typeof v === "string" && k !== "sayfa") p.set(k, v);
    if (n > 1) p.set("sayfa", String(n));
    return `/arsiv${p.size ? `?${p}` : ""}`;
  };

  return (
    <div className="pt-10">
      <ViewTracker />
      <h1 className="font-text text-6xl font-medium leading-[1.04] tracking-[-0.025em]">Arşiv</h1>
      <p className="mt-3 font-text text-lg text-jet/70">Kök&apos;te yayımlanan her şey: başlığa, yazara, sayıya, biçime ve tarihe göre süz.</p>

      <div className="mt-8">
        <Suspense>
          <ArchiveFilters facets={{ authors: facets.authors, issues: facets.issues, years }} />
        </Suspense>
      </div>

      <p className="mt-8 border-b border-jet pb-2 font-ui text-xs font-bold uppercase tracking-[0.15em]" aria-live="polite">
        {result.total} yazı bulundu
      </p>

      {result.items.length ? (
        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {result.items.map((a) => (
            <ArticleCard key={a.id} a={a} showViews={filters.sirala === "cok-okunan"} />
          ))}
        </div>
      ) : (
        <p className="mt-10 font-text text-2xl text-jet/60">Bu ölçütlere uyan yazı yok. Filtreleri gevşetmeyi dene.</p>
      )}

      {result.pages > 1 ? (
        <nav className="mt-10 flex flex-wrap gap-1 font-ui text-sm font-bold" aria-label="Sayfalar">
          {Array.from({ length: result.pages }, (_, i) => i + 1).map((n) => (
            <Link
              key={n}
              href={pageHref(n)}
              aria-current={n === result.page ? "page" : undefined}
              className={`min-w-10 border border-jet px-3 py-2 text-center ${n === result.page ? "bg-jet text-ivory" : "hover:bg-kok hover:text-ivory"}`}
            >
              {n}
            </Link>
          ))}
        </nav>
      ) : null}
    </div>
  );
}
