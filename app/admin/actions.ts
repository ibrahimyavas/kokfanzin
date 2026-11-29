"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { articlePublicationState, parseIstanbulDateTime } from "@/lib/article-publication";
import { ACCOUNT_DOMAIN, can, getSession, requireAdmin, type Role } from "@/lib/auth";
import { db } from "@/lib/db";
import { refreshSearchText } from "@/lib/queries";
import { cleanHtml } from "@/lib/sanitize";
import { hasVisibleText, plainTextToHtml, readingMinutes, slugify, stripHtml } from "@/lib/text";

export type FormState = { ok: boolean; message: string } | null;

/* ---------- Oturum ---------- */

export async function login(_prev: FormState, form: FormData): Promise<FormState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  const user = await db.adminUser.findUnique({ where: { email } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    await new Promise((r) => setTimeout(r, 600));
    return { ok: false, message: "E-posta ya da şifre hatalı." };
  }
  if (!user.active) return { ok: false, message: "Bu hesap kapatılmış. Bir yöneticiyle görüşün." };
  await db.adminUser.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  const s = await getSession();
  s.adminId = user.id;
  s.email = user.email;
  await s.save();
  if (user.mustChangePassword) redirect("/admin/hesap?ilk=1");
  redirect(user.role === "AUTHOR" ? "/admin/yazilar" : "/admin");
}

export async function logout() {
  const s = await getSession();
  s.destroy();
  redirect("/admin/giris");
}

export async function changePassword(_prev: FormState, form: FormData): Promise<FormState> {
  const s = await requireAdmin(undefined, { allowPasswordChange: true });
  const current = String(form.get("current") ?? "");
  const next = String(form.get("next") ?? "");
  if (next.length < 10) return { ok: false, message: "Yeni şifre en az 10 karakter olmalı." };
  const user = await db.adminUser.findUnique({ where: { id: s.adminId } });
  if (!user || !(await bcrypt.compare(current, user.passwordHash))) return { ok: false, message: "Mevcut şifre hatalı." };
  if (await bcrypt.compare(next, user.passwordHash)) return { ok: false, message: "Yeni şifre eskisiyle aynı olamaz." };
  await db.adminUser.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(next, 12), mustChangePassword: false } });
  if (user.mustChangePassword) redirect(user.role === "AUTHOR" ? "/admin/yazilar" : "/admin");
  return { ok: true, message: "Şifre güncellendi." };
}

/* ---------- Yardımcılar ---------- */

const str = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" && v.trim() ? v.trim() : null;
};
const date = (f: FormData, k: string) => {
  const v = str(f, k);
  return v ? new Date(v) : null;
};

async function uniqueSlug(model: "article" | "issue" | "author", base: string, excludeId?: string) {
  const root = slugify(base);
  for (let i = 0; i < 50; i++) {
    const slug = i ? `${root}-${i + 1}` : root;
    const where = { slug, ...(excludeId ? { NOT: { id: excludeId } } : {}) };
    const hit =
      model === "article" ? await db.article.findFirst({ where })
      : model === "issue" ? await db.issue.findFirst({ where })
      : await db.author.findFirst({ where });
    if (!hit) return slug;
  }
  return `${root}-${Date.now()}`;
}

function revalidateSite() {
  revalidatePath("/", "layout");
}

/* ---------- Yazılar ---------- */

const articleSchema = z.object({
  title: z.string().trim().min(1, "Başlık gerekli").max(300),
  format: z.enum(["TEXT", "PHOTO", "PDF"]),
  status: z.enum(["DRAFT", "PUBLISHED", "SCHEDULED"]),
});

export async function saveArticle(_prev: FormState, form: FormData): Promise<FormState> {
  const me = await requireAdmin();
  const id = str(form, "id");
  const parsed = articleSchema.safeParse({ title: form.get("title"), format: form.get("format"), status: form.get("status") ?? "DRAFT" });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const { title, format } = parsed.data;
  let status = parsed.data.status;
  const existing = id
    ? await db.article.findUnique({
        where: { id },
        select: { status: true, publishedAt: true, authors: { select: { authorId: true } } },
      })
    : null;

  // Yazar: yalnızca kendi yazısını taslak olarak düzenler; yayımlama editör/admin işidir
  const isAuthor = !can(me.role, "allArticles");
  if (isAuthor) {
    if (!me.authorId) return { ok: false, message: "Hesabınız bir yazar profiline bağlı değil. Bir yöneticiye başvurun." };
    if (id) {
      if (!existing || !existing.authors.some((a) => a.authorId === me.authorId)) return { ok: false, message: "Bu yazıyı düzenleme yetkiniz yok." };
      if (existing.status === "PUBLISHED") return { ok: false, message: "Yayımlanmış yazıyı yalnızca editör düzenleyebilir." };
    }
    status = "DRAFT";
  }
  if (id && !existing) return { ok: false, message: "Yazı bulunamadı." };

  const content = cleanHtml(String(form.get("content") ?? ""));
  const images = form.getAll("images").map(String).filter(Boolean);
  const imageCaptions = form.getAll("imageCaptions").map(String);
  const pdfUrl = str(form, "pdfUrl");
  const authorIds = form.getAll("authorIds").map(String).filter(Boolean);
  if (isAuthor && me.authorId && !authorIds.includes(me.authorId)) authorIds.unshift(me.authorId);

  if (format === "PHOTO" && images.length === 0) return { ok: false, message: "Fotoğraf yazısı için en az bir fotoğraf yükleyin." };
  if (format === "PDF" && !pdfUrl) return { ok: false, message: "PDF yazısı için bir PDF yükleyin." };
  if (format === "TEXT" && !hasVisibleText(stripHtml(content))) return { ok: false, message: "Metin alanına okunabilir bir metin girin." };
  if (authorIds.length === 0) return { ok: false, message: "En az bir yazar seçin." };

  const now = new Date();
  let publishedAt = existing?.publishedAt ?? null;
  if (status === "SCHEDULED") {
    publishedAt = parseIstanbulDateTime(str(form, "publishedAt"));
    if (!publishedAt || publishedAt <= now) {
      return { ok: false, message: "İstanbul saatine göre geçerli bir ileri yayın tarihi seçin." };
    }
  } else if (status === "PUBLISHED" && (!existing || articlePublicationState(existing, now) !== "PUBLISHED")) {
    publishedAt = now;
  }
  const savedStatus: "DRAFT" | "PUBLISHED" = status === "DRAFT" ? "DRAFT" : "PUBLISHED";

  const data = {
    title,
    slug: await uniqueSlug("article", str(form, "slug") ?? title, id ?? undefined),
    excerpt: str(form, "excerpt"),
    format,
    content,
    images: format === "PHOTO" ? images : [],
    imageCaptions: format === "PHOTO" ? images.map((_, i) => imageCaptions[i] ?? "") : [],
    pdfUrl: format === "PDF" ? pdfUrl : null,
    coverImage: str(form, "coverImage"),
    tags: (str(form, "tags") ?? "").split(",").map((t) => t.trim()).filter(Boolean),
    status: savedStatus,
    publishedAt,
    position: Number(str(form, "position") ?? 0) || 0,
    readingMinutes: format === "TEXT" ? readingMinutes(content) : format === "PHOTO" ? Math.max(1, Math.round(images.length / 4)) : 1,
    issueId: str(form, "issueId"),
  };

  const article = await db.$transaction(async (tx) => {
    const saved = id
      ? await tx.article.update({ where: { id }, data })
      : await tx.article.create({ data });
    await tx.articleAuthor.deleteMany({ where: { articleId: saved.id } });
    await tx.articleAuthor.createMany({ data: authorIds.map((authorId, order) => ({ articleId: saved.id, authorId, order })) });
    await refreshSearchText(saved.id, tx);
    return saved;
  });

  revalidateSite();
  if (!id) redirect(`/admin/yazilar/${article.id}?kaydedildi=1`);
  return { ok: true, message: "Kaydedildi." };
}

export async function deleteArticle(form: FormData) {
  const me = await requireAdmin();
  const id = String(form.get("id"));
  if (!can(me.role, "allArticles")) {
    const a = await db.article.findUnique({ where: { id }, include: { authors: true } });
    if (!a || a.status !== "DRAFT" || !a.authors.some((x) => x.authorId === me.authorId)) redirect("/admin/yazilar?yetki=yok");
  }
  await db.article.delete({ where: { id } });
  revalidateSite();
  redirect("/admin/yazilar");
}

/* ---------- Sayılar ---------- */

export async function saveIssue(_prev: FormState, form: FormData): Promise<FormState> {
  await requireAdmin("issues");
  const id = str(form, "id");
  const title = str(form, "title");
  const number = Number(str(form, "number"));
  if (!title || !Number.isInteger(number) || number < 0) return { ok: false, message: "Sayı numarası ve başlık gerekli." };
  const clash = await db.issue.findFirst({ where: { number, ...(id ? { NOT: { id } } : {}) } });
  if (clash) return { ok: false, message: `${number} numaralı sayı zaten var.` };

  const status = str(form, "status") === "PUBLISHED" ? "PUBLISHED" : "DRAFT";
  let publishedAt = date(form, "publishedAt");
  if (status === "PUBLISHED" && !publishedAt) publishedAt = new Date();

  const data = {
    number,
    title,
    slug: await uniqueSlug("issue", `sayi-${number}-${title}`, id ?? undefined),
    description: str(form, "description"),
    coverImage: str(form, "coverImage"),
    pdfUrl: str(form, "pdfUrl"),
    status: status as "DRAFT" | "PUBLISHED",
    publishedAt,
  };
  const issue = id ? await db.issue.update({ where: { id }, data }) : await db.issue.create({ data });
  const articles = await db.article.findMany({ where: { issueId: issue.id }, select: { id: true } });
  await Promise.all(articles.map((a) => refreshSearchText(a.id)));
  revalidateSite();
  if (!id) redirect(`/admin/sayilar/${issue.id}`);
  return { ok: true, message: "Kaydedildi." };
}

export async function deleteIssue(form: FormData) {
  await requireAdmin("issues");
  await db.issue.delete({ where: { id: String(form.get("id")) } });
  revalidateSite();
  redirect("/admin/sayilar");
}

/* ---------- Yazarlar ---------- */

export async function saveAuthor(_prev: FormState, form: FormData): Promise<FormState> {
  await requireAdmin("authors");
  const id = str(form, "id");
  const name = str(form, "name");
  if (!name) return { ok: false, message: "İsim gerekli." };
  const data = { name, slug: await uniqueSlug("author", name, id ?? undefined), bio: str(form, "bio"), photo: str(form, "photo") };
  const author = id ? await db.author.update({ where: { id }, data }) : await db.author.create({ data });
  const links = await db.articleAuthor.findMany({ where: { authorId: author.id }, select: { articleId: true } });
  await Promise.all(links.map((l) => refreshSearchText(l.articleId)));
  revalidateSite();
  if (!id) redirect(`/admin/yazarlar/${author.id}`);
  return { ok: true, message: "Kaydedildi." };
}

export async function deleteAuthor(form: FormData) {
  await requireAdmin("authors");
  await db.author.delete({ where: { id: String(form.get("id")) } });
  revalidateSite();
  redirect("/admin/yazarlar");
}

/* ---------- Gönderiler ---------- */

export async function setSubmissionStatus(form: FormData) {
  await requireAdmin("submissions");
  const status = String(form.get("status"));
  if (!["NEW", "READ", "ACCEPTED", "REJECTED"].includes(status)) return;
  const id = String(form.get("id"));
  await db.submission.update({ where: { id }, data: { status: status as "NEW" | "READ" | "ACCEPTED" | "REJECTED" } });
  if (status === "ACCEPTED") await submissionToArticle(id);
  revalidatePath("/admin/gonderiler");
  revalidatePath("/admin/yazilar");
}

/**
 * Kabul edilen okur gönderisini taslak yazıya çevirir. Gönderen, hesabı olmayan bir
 * "misafir yazar" profiliyle görünür (aynı adla daha önce gönderdiyse o profil kullanılır).
 * Yazı taslak olarak düşer; editör düzenleyip yayımlar. Aynı gönderi iki kez yazıya dönmez.
 */
async function submissionToArticle(submissionId: string) {
  const sub = await db.submission.findUnique({ where: { id: submissionId } });
  if (!sub || sub.articleId) return;

  const name = sub.name.trim() || "Misafir yazar";
  const author =
    (await db.author.findFirst({ where: { guest: true, name: { equals: name, mode: "insensitive" } } })) ??
    (await db.author.create({ data: { name, slug: await uniqueSlug("author", name), guest: true, bio: "Misafir yazar." } }));

  const content = cleanHtml(plainTextToHtml(sub.body));
  const plain = sub.body.replace(/\s+/g, " ").trim();
  const article = await db.article.create({
    data: {
      title: sub.title,
      slug: await uniqueSlug("article", sub.title),
      excerpt: plain.length > 160 ? `${plain.slice(0, 157).trimEnd()}…` : plain,
      format: "TEXT",
      content,
      tags: ["okur"],
      status: "DRAFT",
      readingMinutes: readingMinutes(content),
      authors: { create: [{ authorId: author.id, order: 0 }] },
    },
  });
  await db.submission.update({ where: { id: sub.id }, data: { articleId: article.id } });
  await refreshSearchText(article.id);
}

export async function deleteSubmission(form: FormData) {
  await requireAdmin("submissions");
  await db.submission.delete({ where: { id: String(form.get("id")) } });
  revalidatePath("/admin/gonderiler");
}

/* ---------- Ana sayfa ayarları ---------- */

export async function saveHomeSettings(_prev: FormState, form: FormData): Promise<FormState> {
  await requireAdmin("homepage");
  const type = str(form, "featuredType");
  const featuredType = type === "ISSUE" || type === "ARTICLE" ? type : "AUTO";
  const featuredIssueId = featuredType === "ISSUE" ? str(form, "featuredIssueId") : null;
  const featuredArticleId = featuredType === "ARTICLE" ? str(form, "featuredArticleId") : null;
  if (featuredType === "ISSUE" && !featuredIssueId) return { ok: false, message: "Öne çıkarılacak sayıyı seçin." };
  if (featuredType === "ARTICLE" && !featuredArticleId) return { ok: false, message: "Öne çıkarılacak yazıyı seçin." };

  const clear = form.get("countdownClear") === "on";
  const countdownAt = clear ? null : date(form, "countdownAt");
  if (countdownAt && Number.isNaN(countdownAt.getTime())) return { ok: false, message: "Geri sayım tarihi geçersiz." };

  const data = {
    featuredType: featuredType as "AUTO" | "ISSUE" | "ARTICLE",
    featuredIssueId,
    featuredArticleId,
    featuredLabel: str(form, "featuredLabel"),
    countdownAt,
    countdownTitle: clear ? null : str(form, "countdownTitle"),
    countdownText: clear ? null : str(form, "countdownText"),
  };
  await db.siteSettings.upsert({ where: { id: "site" }, update: data, create: { id: "site", ...data } });
  revalidateSite();
  return { ok: true, message: "Ana sayfa ayarları kaydedildi." };
}

/* ---------- Bülten ---------- */

export async function createCampaign() {
  await requireAdmin("newsletter");
  const last = await db.issue.findFirst({ where: { status: "PUBLISHED" }, orderBy: { number: "desc" } });
  const { siteUrl } = await import("@/lib/newsletter");
  const c = await db.campaign.create({
    data: last
      ? {
          subject: `Kök Sayı ${last.number}: ${last.title} çıktı`,
          preheader: last.description ?? undefined,
          body: `Merhaba,\n\nKök'ün ${last.number}. sayısı "${last.title}" yayında.\n\n${last.description ?? ""}`.trim(),
          ctaLabel: "Sayıyı oku",
          ctaUrl: `${siteUrl()}/sayilar/${last.number}`,
        }
      : { subject: "Kök'ten haber var", body: "Merhaba,\n\n" },
  });
  redirect(`/admin/bulten/${c.id}`);
}

export async function saveCampaign(_prev: FormState, form: FormData): Promise<FormState> {
  await requireAdmin("newsletter");
  const id = String(form.get("id"));
  const c = await db.campaign.findUnique({ where: { id } });
  if (!c) return { ok: false, message: "Bülten bulunamadı." };
  if (c.status !== "DRAFT") return { ok: false, message: "Gönderilmiş bülten düzenlenemez." };
  const subject = str(form, "subject");
  if (!subject) return { ok: false, message: "Konu satırı gerekli." };
  const ctaUrl = str(form, "ctaUrl");
  if (ctaUrl && !/^https?:\/\//.test(ctaUrl)) return { ok: false, message: "Bağlantı http:// ya da https:// ile başlamalı." };
  await db.campaign.update({
    where: { id },
    data: { subject, preheader: str(form, "preheader"), body: String(form.get("body") ?? ""), ctaLabel: str(form, "ctaLabel"), ctaUrl },
  });
  return { ok: true, message: "Taslak kaydedildi." };
}

export async function deleteCampaign(form: FormData) {
  await requireAdmin("newsletter");
  await db.campaign.deleteMany({ where: { id: String(form.get("id")), status: "DRAFT" } });
  redirect("/admin/bulten");
}

export async function sendTestCampaign(_prev: FormState, form: FormData): Promise<FormState> {
  const s = await requireAdmin("newsletter");
  const to = str(form, "to") ?? s.email ?? "";
  if (!z.string().email().safeParse(to).success) return { ok: false, message: "Geçerli bir deneme adresi yazın." };
  const { sendTest } = await import("@/lib/newsletter");
  try {
    await sendTest(String(form.get("id")), to);
    return { ok: true, message: `Deneme e-postası ${to} adresine gönderildi.` };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Gönderilemedi." };
  }
}

export async function sendCampaignNow(_prev: FormState, form: FormData): Promise<FormState> {
  await requireAdmin("newsletter");
  const id = String(form.get("id"));
  const { sendCampaign } = await import("@/lib/newsletter");
  try {
    const r = await sendCampaign(id);
    revalidatePath("/admin/bulten");
    revalidatePath(`/admin/bulten/${id}`);
    return r.failed
      ? { ok: false, message: `${r.sent} kişiye gitti, ${r.failed} kişiye gidemedi. "Gitmeyenlere tekrar dene" ile yeniden deneyebilirsiniz.` }
      : { ok: true, message: `Bülten ${r.sent} kişiye gönderildi.` };
  } catch (e) {
    revalidatePath(`/admin/bulten/${id}`);
    return { ok: false, message: e instanceof Error ? e.message : "Gönderilemedi." };
  }
}

/* ---------- Kullanıcılar (yalnızca admin) ---------- */

export type UserFormState = { ok: boolean; message: string; tempPassword?: string; email?: string } | null;

/** Okunabilir geçici şifre (karışan harfler yok) */
function tempPassword() {
  const chars = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(14));
  return Array.from(bytes, (b) => chars[b % chars.length]).join("").replace(/(.{4})(.{5})(.{5})/, "$1-$2-$3");
}

const ROLES: Role[] = ["ADMIN", "EDITOR", "AUTHOR"];

async function activeAdminCount(excludeId?: string) {
  return db.adminUser.count({ where: { role: "ADMIN", active: true, ...(excludeId ? { NOT: { id: excludeId } } : {}) } });
}

export async function createUser(_prev: UserFormState, form: FormData): Promise<UserFormState> {
  await requireAdmin("users");
  const name = str(form, "name");
  const local = (str(form, "local") ?? "").toLowerCase();
  const role = String(form.get("role")) as Role;
  if (!name) return { ok: false, message: "Ad gerekli." };
  if (!/^[a-z0-9]([a-z0-9._-]{0,40}[a-z0-9])?$/.test(local)) return { ok: false, message: "Adres yalnızca küçük harf, rakam, nokta, tire içerebilir (ör. editor, ayse.bozkurt)." };
  if (!ROLES.includes(role)) return { ok: false, message: "Geçersiz rol." };
  const email = `${local}@${ACCOUNT_DOMAIN}`;
  if (await db.adminUser.findUnique({ where: { email } })) return { ok: false, message: `${email} zaten kayıtlı.` };

  // Yazar rolü bir yazar profiline bağlanır: seçilen profil ya da aynı adla yeni profil
  let authorId: string | null = null;
  if (role === "AUTHOR") {
    const chosen = str(form, "authorId");
    if (chosen && chosen !== "new") {
      const taken = await db.adminUser.findUnique({ where: { authorId: chosen } });
      if (taken) return { ok: false, message: `Bu yazar profili zaten ${taken.email} hesabına bağlı.` };
      authorId = chosen;
    } else {
      const author = await db.author.create({ data: { name, slug: await uniqueSlug("author", name) } });
      authorId = author.id;
    }
  }

  const pass = tempPassword();
  await db.adminUser.create({
    data: { email, name, role, authorId, passwordHash: await bcrypt.hash(pass, 12), mustChangePassword: true },
  });
  revalidatePath("/admin/kullanicilar");
  return { ok: true, message: "Hesap açıldı.", tempPassword: pass, email };
}

export async function resetUserPassword(_prev: UserFormState, form: FormData): Promise<UserFormState> {
  const me = await requireAdmin("users");
  const id = String(form.get("id"));
  if (id === me.id) return { ok: false, message: "Kendi şifrenizi 'Şifre değiştir' sayfasından değiştirin." };
  const u = await db.adminUser.findUnique({ where: { id } });
  if (!u) return { ok: false, message: "Kullanıcı bulunamadı." };
  const pass = tempPassword();
  await db.adminUser.update({ where: { id }, data: { passwordHash: await bcrypt.hash(pass, 12), mustChangePassword: true } });
  return { ok: true, message: "Yeni geçici şifre oluşturuldu.", tempPassword: pass, email: u.email };
}

export async function updateUser(_prev: UserFormState, form: FormData): Promise<UserFormState> {
  const me = await requireAdmin("users");
  const id = String(form.get("id"));
  const role = String(form.get("role")) as Role;
  const active = form.get("active") === "on";
  const name = str(form, "name");
  if (!ROLES.includes(role)) return { ok: false, message: "Geçersiz rol." };
  const u = await db.adminUser.findUnique({ where: { id } });
  if (!u) return { ok: false, message: "Kullanıcı bulunamadı." };
  if (id === me.id && (role !== "ADMIN" || !active)) return { ok: false, message: "Kendi admin yetkinizi kaldıramaz ya da hesabınızı kapatamazsınız." };
  if (u.role === "ADMIN" && (role !== "ADMIN" || !active) && (await activeAdminCount(id)) === 0)
    return { ok: false, message: "Sistemde en az bir aktif admin kalmalı." };

  let authorId = u.authorId;
  if (role === "AUTHOR" && !authorId) {
    const author = await db.author.create({ data: { name: name ?? u.name ?? u.email, slug: await uniqueSlug("author", name ?? u.name ?? u.email) } });
    authorId = author.id;
  }
  await db.adminUser.update({ where: { id }, data: { role, active, name: name ?? u.name, authorId } });
  revalidatePath("/admin/kullanicilar");
  return { ok: true, message: "Güncellendi." };
}
