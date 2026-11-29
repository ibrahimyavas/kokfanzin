export const articlePublicationLabels = {
  DRAFT: "Taslak",
  PUBLISHED: "Yayında",
  SCHEDULED: "Planlandı",
};

export type ArticlePublicationState = keyof typeof articlePublicationLabels;

export function articlePublicationState(article: { status: string; publishedAt: Date | null }, now = new Date()): ArticlePublicationState {
  if (article.status !== "PUBLISHED" || !article.publishedAt) return "DRAFT";
  return article.publishedAt > now ? "SCHEDULED" : "PUBLISHED";
}

export function issueIsPublished(issue: { status: string; publishedAt: Date | null }, now = new Date()) {
  return issue.status === "PUBLISHED" && (!issue.publishedAt || issue.publishedAt <= now);
}

const istanbulClock = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Istanbul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export function formatIstanbulDateTime(date?: Date | null): string {
  if (!date) return "";
  const parts = Object.fromEntries(istanbulClock.formatToParts(date).map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

export function parseIstanbulDateTime(value: string | null): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const wallTime = new Date(`${value}:00Z`);
  if (Number.isNaN(wallTime.getTime())) return null;

  const displayedAsUtc = new Date(`${formatIstanbulDateTime(wallTime)}:00Z`);
  const offset = displayedAsUtc.getTime() - wallTime.getTime();
  if (Number.isNaN(offset)) return null;
  const instant = new Date(wallTime.getTime() - offset);
  return formatIstanbulDateTime(instant) === value ? instant : null;
}
