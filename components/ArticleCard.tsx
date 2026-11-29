import Link from "next/link";
import KilimArt from "./KilimArt";
import type { ArticleCardData } from "@/lib/queries";
import { formatDate } from "@/lib/text";

export const FORMAT_LABEL = { TEXT: "Metin", PHOTO: "Fotoğraf", PDF: "PDF" } as const;

export function AuthorNames({ authors }: { authors: ArticleCardData["authors"] }) {
  return (
    <>
      {authors.map((a, i) => (
        <span key={a.author.slug}>
          {i > 0 ? ", " : ""}
          <Link href={`/yazarlar/${a.author.slug}`} className="hover:text-kok">
            {a.author.name}
          </Link>
        </span>
      ))}
    </>
  );
}

export function FormatBadge({ format, issuePdf = false }: { format: keyof typeof FORMAT_LABEL; issuePdf?: boolean }) {
  if (format === "TEXT") return null;
  return (
    <span className="border border-jet bg-ivory text-jet px-1.5 py-0.5 font-ui text-[10px] font-bold uppercase tracking-[0.12em]">
      {issuePdf ? "Tam sayı PDF" : FORMAT_LABEL[format]}
    </span>
  );
}

export default function ArticleCard({ a, showViews = false, size = "md" }: { a: ArticleCardData; showViews?: boolean; size?: "md" | "lg" }) {
  const cover = a.coverImage ?? (a.format === "PHOTO" ? a.images[0] : null);
  return (
    <article className="group flex h-full flex-col border border-jet bg-ivory transition-[transform,box-shadow] hover:-translate-x-1 hover:-translate-y-1 hover:shadow-[3px_3px_0_0_var(--color-kok)]">
      <Link href={`/yazi/${a.slug}`} className="block">
        {cover ? (
          <div className="relative aspect-[4/3] overflow-hidden border-b border-jet bg-jet">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={cover} alt="" loading="lazy" className="h-full w-full object-cover grayscale transition duration-300 group-hover:grayscale-0" />
            <div className="absolute left-2 top-2">
              <FormatBadge format={a.format} issuePdf={a.isIssuePdf} />
            </div>
          </div>
        ) : (
          <div className="relative aspect-[4/3] overflow-hidden border-b border-jet">
            <KilimArt seed={a.id} className="transition duration-500 group-hover:scale-105" />
            <div className="absolute left-2 top-2">
              <FormatBadge format={a.format} issuePdf={a.isIssuePdf} />
            </div>
          </div>
        )}
      </Link>
      <div className="flex flex-1 flex-col p-4">
        <div className="mb-2 flex flex-wrap items-center gap-x-3 font-ui text-[11px] font-bold uppercase tracking-[0.12em] text-jet/60">
          {a.issue ? (
            <Link href={`/sayilar/${a.issue.number}`} className="text-kok hover:text-jet">
              Sayı {a.issue.number}
            </Link>
          ) : null}
          <time>{formatDate(a.publishedAt)}</time>
          {showViews ? <span>{a._count.views} okunma</span> : null}
        </div>
        <h3 className={`font-text leading-tight ${size === "lg" ? "text-3xl" : "text-2xl"}`}>
          <Link href={`/yazi/${a.slug}`} className="hover:text-kok">
            {a.title}
          </Link>
        </h3>
        {a.excerpt ? <p className="mt-2 line-clamp-3 font-text text-lg text-jet/75">{a.excerpt}</p> : null}
        <p className="mt-auto pt-4 font-ui text-xs font-bold uppercase tracking-[0.1em]">
          <AuthorNames authors={a.authors} />
        </p>
      </div>
    </article>
  );
}
