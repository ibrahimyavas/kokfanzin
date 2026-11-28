import HomeSettingsForm from "@/components/admin/HomeSettingsForm";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { requireAdmin } from "@/lib/auth";

export default async function HomeSettingsPage() {
  await requireAdmin("homepage");
  const [settings, issues, articles] = await Promise.all([
    getSettings(),
    db.issue.findMany({ orderBy: { number: "desc" }, select: { id: true, number: true, title: true, status: true } }),
    db.article.findMany({ orderBy: { publishedAt: "desc" }, select: { id: true, title: true, status: true }, take: 300 }),
  ]);
  return (
    <div>
      <h1 className="mb-2 font-text text-4xl">Ana sayfa</h1>
      <p className="mb-8 text-sm text-jet/60">Ziyaretçilerin ilk gördüğü alanı ve yeni sayı geri sayımını buradan yönetin.</p>
      <HomeSettingsForm key={settings.updatedAt.toISOString()} value={settings} issues={issues} articles={articles} />
    </div>
  );
}
