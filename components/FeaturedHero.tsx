import Link from "next/link";
import type { ArticleCardData } from "@/lib/queries";
import KilimArt from "./KilimArt";

type IssueHero = {
  id: string;
  number: number;
  title: string;
  description: string | null;
  coverImage: string | null;
  articles: { id: string }[];
  publishedAt: Date | null;
  _count: { articles: number };
};

type HeroProps = {
  label: string;
  title: string;
  text?: string | null;
  image?: string | null;
  /** Görsel yoksa üretilecek desenin tohumu */
  seed: string;
  primary: { href: string; label: string };
  secondary?: { href: string; label: string } | null;
};

/**
 * Tam genişlik, görselin üstüne yazılmış öne çıkan alan.
 * Sol altta kısa etiket, iki-üç satırlık başlık, tek satır açıklama ve iki düğme.
 */
function ImageHero({ label, title, text, image, seed, primary, secondary }: HeroProps) {
  return (
    <section
      aria-label={label}
      className="relative isolate flex min-h-[560px] items-end overflow-hidden bg-jet text-ivory bleed h-[82vh] max-h-[820px]"
    >
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt="" className="absolute inset-0 -z-20 h-full w-full object-cover" />
      ) : (
        <div className="absolute inset-0 -z-20">
          <KilimArt seed={seed} />
        </div>
      )}
      {/* Okunurluk: genel karartma + alt soldan koyulaşan geçiş */}
      <div className="absolute inset-0 -z-10 bg-jet/35" />
      <div className="absolute inset-0 -z-10 bg-[linear-gradient(to_top,rgba(43,43,43,.85)_0%,rgba(43,43,43,.35)_45%,transparent_75%),linear-gradient(to_right,rgba(43,43,43,.55)_0%,transparent_60%)]" />

      <div className="mx-auto w-full max-w-6xl px-4 pb-14 sm:pb-20">
        <p className="font-ui text-xs font-bold uppercase tracking-[0.2em] text-kok-light">{label}</p>
        <h1 className="mt-4 max-w-3xl font-text text-5xl leading-[0.98] tracking-[-0.01em] [text-wrap:balance] sm:text-7xl lg:text-[5.5rem]">
          {title}
        </h1>
        {text ? <p className="mt-5 max-w-xl font-ui text-base text-ivory/85 line-clamp-2 sm:text-lg">{text}</p> : null}
        <div className="mt-8 flex flex-wrap gap-3 font-ui text-sm font-bold">
          <Link href={primary.href} className="inline-flex items-center gap-2 border border-ivory bg-ivory px-6 py-3.5 text-jet transition-colors hover:border-kok hover:bg-kok hover:text-ivory">
            {primary.label} <span aria-hidden>→</span>
          </Link>
          {secondary ? (
            <Link href={secondary.href} className="inline-flex items-center gap-2 border border-ivory/70 px-6 py-3.5 text-ivory transition-colors hover:border-ivory hover:bg-ivory hover:text-jet">
              {secondary.label}
            </Link>
          ) : null}
        </div>
      </div>
    </section>
  );
}

export function FeaturedArticleHero({ a, label }: { a: ArticleCardData; label?: string | null }) {
  const author = a.authors[0]?.author;
  return (
    <ImageHero
      label={[label || "Öne çıkan", a.issue ? `Sayı ${a.issue.number}` : null].filter(Boolean).join(" · ")}
      title={a.title}
      text={a.excerpt ?? (author ? a.authors.map((x) => x.author.name).join(", ") : null)}
      image={a.coverImage ?? a.images[0] ?? null}
      seed={a.id}
      primary={{ href: `/yazi/${a.slug}`, label: a.format === "PHOTO" ? "Fotoğraflara bak" : a.format === "PDF" ? "PDF'i aç" : "Oku" }}
      secondary={author ? { href: `/yazarlar/${author.slug}`, label: a.authors.map((x) => x.author.name).join(", ") } : null}
    />
  );
}

export function FeaturedIssueHero({ issue, label }: { issue: IssueHero; label?: string | null }) {
  return (
    <ImageHero
      label={label || "Öne çıkan sayı"}
      title={`Sayı ${issue.number}: ${issue.title}`}
      text={issue.description}
      image={issue.coverImage}
      seed={issue.id}
      primary={{ href: `/sayilar/${issue.number}`, label: `İçindekiler (${issue._count.articles})` }}
      secondary={issue.articles.length ? { href: `/sayilar/${issue.number}#pdf`, label: "Sayıyı PDF oku" } : null}
    />
  );
}
