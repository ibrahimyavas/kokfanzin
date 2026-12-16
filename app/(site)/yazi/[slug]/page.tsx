import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import ArticleCard, { AuthorNames, FORMAT_LABEL } from "@/components/ArticleCard";
import MotifDivider from "@/components/MotifDivider";
import PdfReader from "@/components/readers/PdfReader";
import PhotoReader from "@/components/readers/PhotoReader";
import ViewTracker from "@/components/ViewTracker";
import { db } from "@/lib/db";
import { articleCardInclude, publishedArticleWhere } from "@/lib/queries";
import { safeDecodeURIComponent } from "@/lib/security";
import { formatDate } from "@/lib/text";

export const dynamic = "force-dynamic";

type Params = Promise<{ slug: string }>;

const load = (slug: string, published = publishedArticleWhere()) => {
  const decoded = safeDecodeURIComponent(slug);
  if (!decoded || decoded.length > 200) return Promise.resolve(null);
  return db.article.findFirst({ where: { slug: decoded, ...published }, include: articleCardInclude });
};

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const a = await load((await params).slug);
  if (!a) return {};
  return {
    title: a.title,
    description: a.excerpt ?? undefined,
    openGraph: { title: a.title, description: a.excerpt ?? undefined, images: a.coverImage ? [a.coverImage] : undefined, type: "article" },
  };
}

export default async function ArticlePage({ params }: { params: Params }) {
  const published = publishedArticleWhere();
  const a = await load((await params).slug, published);
  if (!a) notFound();

  const related = await db.article.findMany({
    where: {
      ...published,
      id: { not: a.id },
      OR: [
        { authors: { some: { authorId: { in: a.authors.map((x) => x.authorId) } } } },
        ...(a.issueId ? [{ issueId: a.issueId }] : []),
      ],
    },
    orderBy: { publishedAt: "desc" },
    take: 3,
    include: articleCardInclude,
  });

  const wide = a.format !== "TEXT";

  return (
    <article className="pt-10">
      <ViewTracker articleId={a.id} />
      <header className={`mx-auto ${wide ? "max-w-5xl" : "max-w-3xl"}`}>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-ui text-xs font-bold uppercase tracking-[0.15em]">
          {a.issue ? (
            <Link href={`/sayilar/${a.issue.number}`} className="text-kok hover:text-jet">
              Sayı {a.issue.number} — {a.issue.title}
            </Link>
          ) : null}
          <time className="text-jet/60">{formatDate(a.publishedAt)}</time>
          <span className="text-jet/60">
            {a.format === "TEXT" ? `${a.readingMinutes} dk okuma` : FORMAT_LABEL[a.format]}
          </span>
        </div>
        <h1 className="mt-4 font-text text-5xl font-medium leading-[1.06] tracking-[-0.025em] sm:text-6xl">{a.title}</h1>
        {a.excerpt ? <p className="mt-5 font-text text-xl leading-snug text-jet/70">{a.excerpt}</p> : null}
        <p className="mt-6 border-y border-jet py-3 font-ui text-sm font-bold uppercase tracking-[0.1em]">
          <AuthorNames authors={a.authors} />
          {a.authors.some((x) => x.author.guest) ? (
            <span className="ml-3 border border-jet/40 px-1.5 py-0.5 align-middle text-[10px] tracking-[0.15em] text-jet/60">Misafir yazar</span>
          ) : null}
        </p>
      </header>

      {a.coverImage && a.format === "TEXT" ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={a.coverImage} alt="" className="mx-auto mt-10 max-h-[70vh] w-full max-w-5xl border border-jet object-cover" />
      ) : null}

      <div className={`mx-auto mt-10 ${wide ? "max-w-5xl" : "max-w-3xl"}`}>
        {a.format === "PHOTO" ? (
          <>
            {a.content ? <div className="prose-kok mb-10 max-w-3xl" dangerouslySetInnerHTML={{ __html: a.content }} /> : null}
            <PhotoReader images={a.images} captions={a.imageCaptions} title={a.title} />
          </>
        ) : a.format === "PDF" && a.pdfUrl ? (
          <>
            {a.content ? <div className="prose-kok mb-10 max-w-3xl" dangerouslySetInnerHTML={{ __html: a.content }} /> : null}
            <PdfReader url={a.pdfUrl} title={a.title} />
          </>
        ) : (
          <div className="prose-kok" dangerouslySetInnerHTML={{ __html: a.content }} />
        )}
      </div>

      {a.tags.length ? (
        <ul className="mx-auto mt-10 flex max-w-3xl flex-wrap gap-2 font-ui text-xs font-bold uppercase tracking-[0.1em]">
          {a.tags.map((t) => (
            <li key={t}>
              <Link href={`/arsiv?q=${encodeURIComponent(t)}`} className="border border-jet px-2 py-1 hover:bg-kok hover:text-ivory">
                #{t}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}

      <MotifDivider motif="kocboynuzu" className="mx-auto my-16 max-w-3xl" />

      {related.length ? (
        <section>
          <h2 className="mb-6 border-b border-jet pb-2 font-ui text-sm font-bold uppercase tracking-[0.2em]">Bunlar da var</h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((r) => (
              <ArticleCard key={r.id} a={r} />
            ))}
          </div>
        </section>
      ) : null}
    </article>
  );
}
