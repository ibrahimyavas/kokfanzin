import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ArticleCard from "@/components/ArticleCard";
import ViewTracker from "@/components/ViewTracker";
import { db } from "@/lib/db";
import { articleCardInclude, publishedArticleWhere } from "@/lib/queries";

export const dynamic = "force-dynamic";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const a = await db.author.findUnique({ where: { slug: (await params).slug } });
  return a ? { title: a.name } : {};
}

export default async function AuthorPage({ params }: { params: Params }) {
  const author = await db.author.findUnique({ where: { slug: (await params).slug } });
  if (!author) notFound();
  const articles = await db.article.findMany({
    where: { ...publishedArticleWhere(), authors: { some: { authorId: author.id } } },
    orderBy: { publishedAt: "desc" },
    include: articleCardInclude,
  });

  return (
    <div className="pt-10">
      <ViewTracker />
      <div className="flex flex-col gap-6 border-b border-jet pb-8 sm:flex-row sm:items-end">
        {author.photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={author.photo} alt={author.name} className="h-40 w-40 border border-jet object-cover grayscale" />
        ) : null}
        <div>
          <p className="font-ui text-xs font-bold uppercase tracking-[0.2em] text-kok">{author.guest ? "Misafir yazar" : "Yazar"} · {articles.length} yazı</p>
          <h1 className="mt-2 font-text text-6xl font-medium leading-[1.04] tracking-[-0.025em]">{author.name}</h1>
          {author.bio ? <p className="mt-4 max-w-2xl font-text text-lg leading-relaxed text-jet/75">{author.bio}</p> : null}
        </div>
      </div>
      <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {articles.map((a) => (
          <ArticleCard key={a.id} a={a} />
        ))}
      </div>
    </div>
  );
}
