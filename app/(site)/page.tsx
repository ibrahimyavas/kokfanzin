import Link from "next/link";
import ArticleCarousel, { type CarouselItem } from "@/components/ArticleCarousel";
import Countdown from "@/components/Countdown";
import { FeaturedArticleHero, FeaturedIssueHero } from "@/components/FeaturedHero";
import MotifDivider from "@/components/MotifDivider";
import OrhunSequence from "@/components/OrhunSequence";
import ViewTracker from "@/components/ViewTracker";
import { db } from "@/lib/db";
import { articleCardInclude, publishedArticleWhere, publishedIssueWhere, type ArticleCardData } from "@/lib/queries";
import { activeCountdown, getSettings } from "@/lib/settings";
import { formatDate } from "@/lib/text";

export const dynamic = "force-dynamic";

const toItem = (a: ArticleCardData, badge?: string | null): CarouselItem => ({
  id: a.id,
  slug: a.slug,
  title: a.title,
  cover: a.coverImage ?? (a.format === "PHOTO" ? a.images[0] ?? null : null),
  authors: a.authors.map((x) => x.author.name).join(", "),
  meta: [a.issue ? `Sayı ${a.issue.number}` : "", formatDate(a.publishedAt)].filter(Boolean).join(" · "),
  format: a.format,
  excerpt: a.excerpt,
  badge: badge ?? null,
});

export default async function Home() {
  const settings = await getSettings();
  const now = new Date();
  const published = publishedArticleWhere(now);
  const [featured, featuredIssue, latest, popular] = await Promise.all([
    settings.featuredType === "ARTICLE" && settings.featuredArticleId
      ? db.article.findFirst({ where: { id: settings.featuredArticleId, ...published }, include: articleCardInclude })
      : null,
    settings.featuredType === "ISSUE" && settings.featuredIssueId
      ? db.issue.findFirst({
          where: { id: settings.featuredIssueId, ...publishedIssueWhere(now) },
          include: {
            _count: { select: { articles: { where: { ...published, isIssuePdf: false } } } },
            articles: { where: { ...published, isIssuePdf: true }, select: { id: true } },
          },
        })
      : null,
    db.article.findMany({ where: published, orderBy: { publishedAt: "desc" }, take: 10, include: articleCardInclude }),
    db.article.findMany({
      where: published,
      orderBy: [{ views: { _count: "desc" } }, { publishedAt: "desc" }],
      take: 5,
      include: articleCardInclude,
    }),
  ]);

  // Öne çıkan alan yalnızca panelden seçim yapıldıysa (ve seçilen öğe hâlâ yayındaysa) görünür.
  // Şerit son 9 yazıyı gösterir; öne çıkan yazı orada tekrar etmez.
  const carousel: CarouselItem[] = latest
    .filter((a) => a.id !== featured?.id)
    .slice(0, 9)
    .map((a) => toItem(a));
  const countdown = activeCountdown(settings);

  return (
    <>
      <ViewTracker />
      {featured ? (
        <FeaturedArticleHero a={featured} label={settings.featuredLabel} />
      ) : featuredIssue ? (
        <FeaturedIssueHero issue={featuredIssue} label={settings.featuredLabel} />
      ) : null}

      {carousel.length ? (
        <div className="bleed">
          <ArticleCarousel items={carousel} />
        </div>
      ) : (
        <section className="flex min-h-[50vh] items-center justify-center">
          <OrhunSequence className="px-4 text-jet" />
        </section>
      )}

      {countdown ? (
        <div className="mt-14">
          <Countdown at={countdown.at} title={countdown.title} text={countdown.text} />
        </div>
      ) : null}

      <MotifDivider motif="goz" className="my-14" />

      {popular.length ? (
        <section>
          <div className="mb-6 flex items-end justify-between gap-4 border-b border-jet pb-2">
            <h2 className="font-ui text-sm font-bold uppercase tracking-[0.2em]">Çok okunanlar</h2>
            <Link href="/sayilar" className="font-ui text-xs font-bold uppercase tracking-[0.12em] text-kok hover:text-jet">
              Tüm sayılar →
            </Link>
          </div>
          <ol className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-5">
            {popular.map((a, i) => (
              <li key={a.id} className="flex gap-3 border-b border-jet py-4 lg:flex-col lg:border-b-0 lg:border-t lg:pt-4">
                <span className="font-text text-4xl leading-none text-kok">{i + 1}</span>
                <div>
                  <Link href={`/yazi/${a.slug}`} className="font-text text-xl leading-tight hover:text-kok">
                    {a.title}
                  </Link>
                  <p className="mt-1 font-ui text-[11px] font-bold uppercase tracking-[0.1em] text-jet/60">
                    {a.authors.map((x) => x.author.name).join(", ")}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      ) : null}
    </>
  );
}
