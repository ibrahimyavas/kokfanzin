import { db } from "./db";

export async function getSettings() {
  return (await db.siteSettings.findUnique({ where: { id: "site" } })) ?? {
    id: "site",
    featuredType: "AUTO" as const,
    featuredIssueId: null,
    featuredArticleId: null,
    featuredLabel: null,
    countdownTitle: null,
    countdownText: null,
    countdownAt: null,
    updatedAt: new Date(),
  };
}

/** Geri sayım yalnızca tarih girilmiş ve henüz gelmemişse gösterilir. */
export function activeCountdown(s: Awaited<ReturnType<typeof getSettings>>) {
  if (!s.countdownAt || s.countdownAt.getTime() <= Date.now()) return null;
  return { at: s.countdownAt.toISOString(), title: s.countdownTitle, text: s.countdownText };
}
