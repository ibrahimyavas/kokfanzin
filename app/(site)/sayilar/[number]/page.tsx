import type { Metadata } from "next";
import Link from "next/link";
import KilimArt from "@/components/KilimArt";
import { notFound } from "next/navigation";
import { AuthorNames, FormatBadge } from "@/components/ArticleCard";
import MotifDivider from "@/components/MotifDivider";
import PdfReader from "@/components/readers/PdfReader";
import ViewTracker from "@/components/ViewTracker";
import { db } from "@/lib/db";
import { publishedArticleWhere, publishedIssueWhere } from "@/lib/queries";
import { formatDate } from "@/lib/text";

export const dynamic = "force-dynamic";

type Params = Promise<{ number: string }>;

async function load(numberStr: string) {
  const number = Number(numberStr);
  if (!Number.isInteger(number)) return null;
  const now = new Date();
  return db.issue.findFirst({
    where: { number, ...publishedIssueWhere(now) },
    include: {
      articles: {
        where: publishedArticleWhere(now),
        orderBy: [{ position: "asc" }, { publishedAt: "asc" }],
        include: { authors: { include: { author: true }, orderBy: { order: "asc" } } },
      },
    },
  });
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const issue = await load((await params).number);
  return issue ? { title: `Sayı ${issue.number}: ${issue.title}`, description: issue.description ?? undefined } : {};
}

export default async function IssuePage({ params }: { params: Params }) {
  const issue = await load((await params).number);
  if (!issue) notFound();
  const pdf = issue.articles.find((article) => article.isIssuePdf && article.pdfUrl);
  const articles = issue.articles.filter((article) => !article.isIssuePdf);

  return (
    <div className="pt-10">
      <ViewTracker issueId={issue.id} />
      <div className="grid gap-10 md:grid-cols-[320px_1fr]">
        <div className="aspect-[3/4] border border-jet bg-kok">
          {issue.coverImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={issue.coverImage} alt={`Sayı ${issue.number} kapağı`} className="h-full w-full object-cover" />
          ) : (
            <div className="relative h-full">
                  <KilimArt seed={issue.id} />
                  <span className="absolute bottom-4 left-5 bg-jet px-3 py-1 font-text text-6xl leading-none text-ivory">{issue.number}</span>
                </div>
          )}
        </div>
        <div>
          <p className="font-ui text-xs font-bold uppercase tracking-[0.2em] text-kok">
            Sayı {issue.number} · {formatDate(issue.publishedAt)}
          </p>
          <h1 className="mt-3 font-text text-6xl leading-none">{issue.title}</h1>
          {issue.description ? <p className="mt-5 max-w-2xl font-text text-xl text-jet/75">{issue.description}</p> : null}
          {pdf ? <a href="#pdf" className="mt-5 inline-flex min-h-11 items-center border border-jet px-4 font-ui text-sm font-bold hover:bg-jet hover:text-ivory">Sayının tamamını PDF oku ↓</a> : null}

          {articles.length ? (
            <>
            <MotifDivider motif="bereket" className="mb-4 mt-10" />
            <h2 className="font-ui text-sm font-bold uppercase tracking-[0.2em]">İçindekiler</h2>
            <ol className="mt-4 border-t border-jet">
              {articles.map((a, i) => (
                <li key={a.id} className="grid grid-cols-[2.5rem_1fr] gap-3 border-b border-jet py-4">
                  <span className="font-ui text-sm font-bold tabular-nums text-kok">{String(i + 1).padStart(2, "0")}</span>
                  <div>
                    <Link href={`/yazi/${a.slug}`} className="font-text text-2xl leading-tight hover:text-kok">
                      {a.title}
                    </Link>{" "}
                    <FormatBadge format={a.format} />
                    <p className="mt-1 font-ui text-xs font-bold uppercase tracking-[0.1em] text-jet/60">
                      {a.authors.map((x) => x.author.name).join(", ")}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
            </>
          ) : null}
        </div>
      </div>

      {pdf?.pdfUrl ? (
        <section id="pdf" className="mt-16 scroll-mt-24">
          <p className="mb-2 font-ui text-sm font-bold uppercase tracking-[0.2em] text-kok">Sayının tamamı (PDF)</p>
          <h2 className="font-text text-4xl">{pdf.title}</h2>
          {pdf.authors.length ? <p className="mt-3 font-ui text-sm font-bold"><AuthorNames authors={pdf.authors} /></p> : null}
          <Link href={`/yazi/${pdf.slug}`} className="mb-4 mt-3 inline-block font-ui text-sm text-kok underline">PDF’nin yayın sayfası ↗</Link>
          <PdfReader url={pdf.pdfUrl} title={pdf.title} />
        </section>
      ) : null}
    </div>
  );
}
