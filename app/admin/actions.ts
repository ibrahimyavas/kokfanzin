"use server";

import { Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { articlePublicationState, issueIsPublished, parseIstanbulDateTime } from "@/lib/article-publication";
import { ACCOUNT_DOMAIN, can, getSession, requireAdmin, type Role } from "@/lib/auth";
import { db } from "@/lib/db";
import { canAttachPdf } from "@/lib/pdf-storage";
import { publishedIssueWhere, refreshSearchText } from "@/lib/queries";
import { requestIp, takeRateLimit } from "@/lib/rate-limit";
import { cleanHtml } from "@/lib/sanitize";
import { sanitizeHttpUrl, sanitizeMediaUrl, stripHeaderNewlines } from "@/lib/security";
import { hasVisibleText, plainTextToHtml, readingMinutes, slugify, stripHtml } from "@/lib/text";

export type FormState = { ok: boolean; message: string } | null;
export type AuthFormState = ({ ok: boolean; message: string; destination?: "/admin" | "/admin/yazilar" | "/admin/hesap?ilk=1" }) | null;

/* ---------- Oturum ---------- */

const DUMMY_PASSWORD_HASH = "$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxkO0h4zC.zdLPS9mxMn/8jDw9G";

export async function login(_prev: AuthFormState, form: FormData): Promise<AuthFormState> {
  const email = z.string().trim().toLowerCase().email().max(254).safeParse(form.get("email"));
  const password = z.string().min(1).max(1024).safeParse(form.get("password"));
  const invalid = { ok: false, message: "E-posta ya da şifre hatalı." };
  if (!email.success || !password.success) return invalid;
  const ip = requestIp(await headers());
  const windowMs = 15 * 60_000;
  if (!(await takeRateLimit("login-ip", ip, 40, windowMs)) || !(await takeRateLimit("login-account", email.data, 15, windowMs))) {
    return { ok: false, message: "Çok fazla giriş denemesi yapıldı. Biraz sonra tekrar deneyin." };
  }
  const user = await db.adminUser.findUnique({ where: { email: email.data } });
  const matches = await bcrypt.compare(password.data, user?.passwordHash ?? DUMMY_PASSWORD_HASH);
  if (!user?.active || !matches) return invalid;
  const updated = await db.adminUser.updateMany({
    where: { id: user.id, active: true, sessionVersion: user.sessionVersion },
    data: { lastLoginAt: new Date() },
  });
  if (!updated.count) return invalid;
  const s = await getSession();
  s.adminId = user.id;
  s.sessionVersion = user.sessionVersion;
  await s.save();
  const destination = user.mustChangePassword ? "/admin/hesap?ilk=1" : user.role === "AUTHOR" ? "/admin/yazilar" : "/admin";
  return { ok: true, message: "Giriş yapıldı.", destination };
}

export async function logout() {
  const s = await getSession();
  if (s.adminId) {
    await db.adminUser.updateMany({
      where: { id: s.adminId },
      data: { sessionVersion: { increment: 1 } },
    }).catch(() => undefined);
  }
  s.destroy();
  redirect("/admin/giris");
}

export async function changePassword(_prev: AuthFormState, form: FormData): Promise<AuthFormState> {
  const s = await requireAdmin(undefined, { allowPasswordChange: true });
  const current = String(form.get("current") ?? "");
  const next = String(form.get("next") ?? "");
  if (next.length < 10) return { ok: false, message: "Yeni şifre en az 10 karakter olmalı." };
  if (bcrypt.truncates(next)) return { ok: false, message: "Yeni şifre 72 bayttan uzun olamaz." };
  if (!(await takeRateLimit("password-change", s.adminId, 8, 15 * 60_000))) {
    return { ok: false, message: "Çok fazla deneme yapıldı. Biraz sonra tekrar deneyin." };
  }
  const user = await db.adminUser.findUnique({ where: { id: s.adminId } });
  if (!user || current.length > 1024 || !(await bcrypt.compare(current, user.passwordHash))) return { ok: false, message: "Mevcut şifre hatalı." };
  if (await bcrypt.compare(next, user.passwordHash)) return { ok: false, message: "Yeni şifre eskisiyle aynı olamaz." };
  const updated = await db.adminUser.updateMany({
    where: { id: user.id, active: true, sessionVersion: s.sessionVersion },
    data: { passwordHash: await bcrypt.hash(next, 12), mustChangePassword: false, sessionVersion: { increment: 1 } },
  });
  if (!updated.count) return { ok: false, message: "Oturum değişti. Lütfen tekrar giriş yapın." };
  const session = await getSession();
  session.sessionVersion = s.sessionVersion + 1;
  await session.save();
  if (user.mustChangePassword) {
    return { ok: true, message: "Şifre güncellendi.", destination: user.role === "AUTHOR" ? "/admin/yazilar" : "/admin" };
  }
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

async function uniqueSlug(model: "article" | "issue" | "author", base: string, excludeId?: string, client: Prisma.TransactionClient = db) {
  const root = slugify(base);
  for (let i = 0; i < 50; i++) {
    const slug = i ? `${root}-${i + 1}` : root;
    const where = { slug, ...(excludeId ? { NOT: { id: excludeId } } : {}) };
    const hit =
      model === "article" ? await client.article.findFirst({ where })
      : model === "issue" ? await client.issue.findFirst({ where })
      : await client.author.findFirst({ where });
    if (!hit) return slug;
  }
  return `${root}-${Date.now()}`;
}

function revalidateSite() {
  revalidatePath("/", "layout");
}

class PublicationError extends Error {}

async function editorialTransaction<T>(run: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  for (let retry = 0; ; retry++) {
    try {
      return await db.$transaction(run, { isolationLevel: "Serializable", timeout: 20_000 });
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2034" || retry === 2) throw error;
    }
  }
}

function publicationFailure(error: unknown): FormState {
  if (error instanceof PublicationError) return { ok: false, message: error.message };
  if (error instanceof Prisma.PrismaClientKnownRequestError && ["P2002", "P2034"].includes(error.code)) {
    return { ok: false, message: "Yayın bilgisi başka bir işlemde değişti. Sayfayı yenileyip tekrar deneyin." };
  }
  throw error;
}

async function syncSubmissionPublication(tx: Prisma.TransactionClient, articleIds: string[], isPublished: boolean) {
  await tx.submission.updateMany({
    where: {
      articleId: { in: articleIds },
      status: isPublished ? { not: "REJECTED" } : "ACCEPTED",
    },
    data: { status: isPublished ? "ACCEPTED" : "READ" },
  });
}

const submissionContent = { submission: { select: { status: true, body: true } } } as const;

async function publicationContent(
  tx: Prisma.TransactionClient,
  article: Prisma.ArticleGetPayload<{ include: typeof submissionContent }>,
) {
  const invalidFormat = (article.format === "PHOTO" && !article.images.length) ||
    (article.format === "PDF" && !article.pdfUrl);
  if (!article.title.trim() || invalidFormat || !await tx.articleAuthor.count({ where: { articleId: article.id } })) {
    throw new PublicationError(`“${article.title}” yazısının başlığını, içeriğini ve yazarlarını kontrol edin.`);
  }
  if (article.format !== "TEXT" || hasVisibleText(stripHtml(article.content))) return {};
  const content = cleanHtml(plainTextToHtml(article.submission?.body ?? ""));
  if (!hasVisibleText(stripHtml(content))) {
    throw new PublicationError(`“${article.title}” yazısının metni boş.`);
  }
  return { content, readingMinutes: readingMinutes(content) };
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
        select: {
          status: true, publishedAt: true, updatedAt: true, position: true, issueId: true, publishWithIssue: true, pdfUrl: true, coverImage: true, images: true,
          authors: { select: { authorId: true }, orderBy: { order: "asc" } }, submission: { select: { status: true } },
        },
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

  const rawContent = String(form.get("content") ?? "");
  if (rawContent.length > 300_000) return { ok: false, message: "Metin çok uzun." };
  const content = cleanHtml(rawContent);

  const rawExcerpt = str(form, "excerpt");
  if (rawExcerpt && rawExcerpt.length > 1000) return { ok: false, message: "Özet en fazla 1000 karakter olabilir." };
  const rawSlug = str(form, "slug");
  if (rawSlug && rawSlug.length > 120) return { ok: false, message: "Adres (slug) en fazla 120 karakter olabilir." };

  const rawCoverImage = str(form, "coverImage");
  const coverImage = rawCoverImage ? sanitizeMediaUrl(rawCoverImage, { previous: existing?.coverImage }) : null;
  if (rawCoverImage && !coverImage) return { ok: false, message: "Geçersiz kapak görseli adresi." };

  const rawImages = form.getAll("images").map(String).filter(Boolean);
  if (rawImages.length > 80) return { ok: false, message: "Bir yazıda en fazla 80 fotoğraf olabilir." };
  const existingImages = new Set(existing?.images ?? []);
  const images: string[] = [];
  for (const rawImg of rawImages) {
    const safeImg = sanitizeMediaUrl(rawImg, { previous: existingImages.has(rawImg) ? rawImg : null });
    if (!safeImg) return { ok: false, message: "Geçersiz fotoğraf adresi." };
    images.push(safeImg);
  }
  const imageCaptions = form.getAll("imageCaptions").map((v) => String(v).slice(0, 500));
  const pdfUrl = str(form, "pdfUrl");

  const requestedAuthorIds = [...new Set(form.getAll("authorIds").map(String).filter(Boolean))];
  const authorIds = isAuthor
    ? (existing ? existing.authors.map((a) => a.authorId) : me.authorId ? [me.authorId] : [])
    : requestedAuthorIds;
  if (authorIds.length > 20) return { ok: false, message: "En fazla 20 yazar seçilebilir." };

  if (format === "PHOTO" && images.length === 0) return { ok: false, message: "Fotoğraf yazısı için en az bir fotoğraf yükleyin." };
  if (format === "PDF" && !pdfUrl) return { ok: false, message: "PDF yazısı için bir PDF yükleyin." };
  if (format === "PDF" && pdfUrl && !(await canAttachPdf(pdfUrl, me, existing?.pdfUrl))) {
    return { ok: false, message: "PDF dosyası açılamadı. Dosyayı yeniden yükleyin." };
  }
  if (format === "TEXT" && !hasVisibleText(stripHtml(content))) return { ok: false, message: "Metin alanına okunabilir bir metin girin." };
  if (authorIds.length === 0) return { ok: false, message: "En az bir yazar seçin." };

  const tags = (str(form, "tags") ?? "").split(",").map((t) => t.trim().slice(0, 60)).filter(Boolean).slice(0, 30);

  const now = new Date();
  let publishedAt = existing?.publishedAt ?? null;
  if (existing?.publishWithIssue) {
    status = existing.status;
  } else if (status === "SCHEDULED") {
    publishedAt = parseIstanbulDateTime(str(form, "publishedAt"));
    if (!publishedAt || publishedAt <= now) {
      return { ok: false, message: "İstanbul saatine göre geçerli bir ileri yayın tarihi seçin." };
    }
  } else if (status === "PUBLISHED" && (!existing || articlePublicationState(existing, now) !== "PUBLISHED")) {
    publishedAt = now;
  }
  const savedStatus: "DRAFT" | "PUBLISHED" = status === "DRAFT" ? "DRAFT" : "PUBLISHED";
  if (savedStatus === "PUBLISHED" && existing?.submission?.status === "REJECTED") {
    return { ok: false, message: "Yayımlamadan önce reddedilen gönderiyi yeniden değerlendirin." };
  }

  const parsedPos = Number(str(form, "position") ?? 0);
  const safePos = Number.isInteger(parsedPos) && parsedPos >= 0 && parsedPos <= 100000 ? parsedPos : 0;
  const issueId = isAuthor || existing?.publishWithIssue ? (existing?.issueId ?? null) : str(form, "issueId");
  const position = isAuthor || existing?.publishWithIssue ? (existing?.position ?? 0) : safePos;

  const data = {
    title,
    slug: await uniqueSlug("article", rawSlug ?? title, id ?? undefined),
    excerpt: rawExcerpt,
    format,
    content,
    images: format === "PHOTO" ? images : [],
    imageCaptions: format === "PHOTO" ? images.map((_, i) => imageCaptions[i] ?? "") : [],
    pdfUrl: format === "PDF" ? pdfUrl : null,
    coverImage,
    tags,
    status: savedStatus,
    publishedAt,
    position,
    readingMinutes: format === "TEXT" ? readingMinutes(content) : format === "PHOTO" ? Math.max(1, Math.round(images.length / 4)) : 1,
    issueId,
  };

  let article;
  try {
    article = await editorialTransaction(async (tx) => {
      if (id && existing && !await tx.article.findFirst({ where: { id, updatedAt: existing.updatedAt }, select: { id: true } })) {
        throw new PublicationError("Yazı değişti. Sayfayı yenileyip tekrar deneyin.");
      }
      if (await tx.author.count({ where: { id: { in: authorIds } } }) !== authorIds.length) {
        throw new PublicationError("Seçilen yazarlardan biri bulunamadı.");
      }
      if (data.issueId && !await tx.issue.findUnique({ where: { id: data.issueId }, select: { id: true } })) {
        throw new PublicationError("Seçilen sayı bulunamadı.");
      }
      const saved = id
        ? await tx.article.update({ where: { id }, data })
        : await tx.article.create({ data });
      await tx.articleAuthor.deleteMany({ where: { articleId: saved.id } });
      await tx.articleAuthor.createMany({ data: authorIds.map((authorId, order) => ({ articleId: saved.id, authorId, order })) });
      if (!existing?.publishWithIssue) await syncSubmissionPublication(tx, [saved.id], savedStatus === "PUBLISHED");
      if (data.issueId !== (existing?.issueId ?? null)) {
        const affected = [data.issueId, existing?.issueId].filter((id): id is string => Boolean(id));
        await tx.issue.updateMany({ where: { id: { in: affected } }, data: { updatedAt: new Date() } });
      }
      await refreshSearchText(saved.id, tx);
      return saved;
    });
  } catch (error) {
    return publicationFailure(error);
  }

  revalidatePath("/admin/gonderiler");
  revalidatePath("/admin/sayilar");
  revalidateSite();
  if (!id) redirect(`/admin/yazilar/${article.id}?kaydedildi=1`);
  return { ok: true, message: "Kaydedildi." };
}

export async function deleteArticle(form: FormData) {
  const me = await requireAdmin();
  const id = str(form, "id");
  if (!id) redirect("/admin/yazilar");
  if (!can(me.role, "allArticles")) {
    if (!me.authorId) redirect("/admin/yazilar?yetki=yok");
    const deleted = await db.article.deleteMany({
      where: { id, status: "DRAFT", authors: { some: { authorId: me.authorId } } },
    });
    if (!deleted.count) redirect("/admin/yazilar?yetki=yok");
  } else {
    await db.article.deleteMany({ where: { id } });
  }
  revalidateSite();
  redirect("/admin/yazilar");
}

/* ---------- Sayılar ---------- */

async function createIssuePdf(tx: Prisma.TransactionClient, form: FormData, draftId: string, issueId: string) {
  const title = str(form, `pdfTitle:${draftId}`);
  const pdfUrl = str(form, `pdfUrl:${draftId}`);
  const authorIds = [...new Set(form.getAll(`pdfAuthors:${draftId}`).map(String).filter(Boolean))];
  if (!title || title.length > 300) throw new PublicationError("PDF yazısı için başlık girin.");
  if (!pdfUrl) throw new PublicationError(`“${title}” için bir PDF dosyası yükleyin.`);
  if (!authorIds.length) throw new PublicationError(`“${title}” için en az bir yazar seçin.`);
  if (await tx.author.count({ where: { id: { in: authorIds } } }) !== authorIds.length) {
    throw new PublicationError(`“${title}” için seçilen yazarlardan biri bulunamadı.`);
  }
  return tx.article.create({
    data: {
      title,
      slug: await uniqueSlug("article", title, undefined, tx),
      format: "PDF",
      pdfUrl,
      issueId,
      publishWithIssue: true,
      authors: { create: authorIds.map((authorId, order) => ({ authorId, order })) },
    },
    include: submissionContent,
  });
}

export type IssueIntent = "save" | "publish" | "withdraw";

export async function saveIssue(intent: IssueIntent, _prev: FormState, form: FormData): Promise<FormState> {
  const me = await requireAdmin("issues");
  const id = str(form, "id");
  const title = str(form, "title");
  const description = str(form, "description");
  const rawCoverImage = str(form, "coverImage");
  const rawNumber = str(form, "number");
  const number = Number(rawNumber);
  if (!title || title.length > 300 || !rawNumber || !Number.isInteger(number) || number < 0 || number > 2147483647) {
    return { ok: false, message: "Geçerli bir sayı numarası ve başlık girin." };
  }
  if (description && description.length > 4000) {
    return { ok: false, message: "Açıklama en fazla 4000 karakter olabilir." };
  }
  const publish = intent === "publish";
  const withdraw = intent === "withdraw";
  const requestedDate = str(form, "publishedAt");
  const dateAt = parseIstanbulDateTime(requestedDate);
  if (requestedDate && !dateAt) return { ok: false, message: "İstanbul saatine göre geçerli bir yayın tarihi seçin." };
  const selected = [...new Set(form.getAll("contents").map(String))];
  if (selected.some((key) => !/^(article|move|submission|pdf):[^:]+$/.test(key))) {
    return { ok: false, message: "Seçilen yazılar okunamadı. Sayfayı yenileyip tekrar deneyin." };
  }
  for (const key of selected.filter((entry) => entry.startsWith("pdf:"))) {
    const url = str(form, `pdfUrl:${key.slice(4)}`);
    if (url && !(await canAttachPdf(url, me))) {
      return { ok: false, message: "PDF dosyası açılamadı. Dosyayı yeniden yükleyin." };
    }
  }

  let issue;
  try {
    issue = await editorialTransaction(async (tx) => {
      const now = new Date();
      const current = id ? await tx.issue.findUnique({ where: { id } }) : null;
      if (id && (!current || current.updatedAt.toISOString() !== str(form, "version"))) {
        throw new PublicationError("Sayı değişti. Sayfayı yenileyip tekrar deneyin.");
      }
      if (await tx.issue.findFirst({ where: { number, ...(id ? { NOT: { id } } : {}) }, select: { id: true } })) {
        throw new PublicationError(`${number} numaralı sayı zaten var.`);
      }
      const live = current ? issueIsPublished(current, now) : false;
      const releaseAt = live ? now : dateAt ?? now;
      const status = withdraw ? "DRAFT" : publish ? "PUBLISHED" : current?.status ?? "DRAFT";
      const coverImage = rawCoverImage ? sanitizeMediaUrl(rawCoverImage, { previous: current?.coverImage }) : null;
      if (rawCoverImage && !coverImage) {
        throw new PublicationError("Geçersiz kapak görseli adresi.");
      }
      const data = {
        number,
        title,
        slug: await uniqueSlug("issue", `sayi-${number}-${title}`, id ?? undefined, tx),
        description,
        coverImage,
        status,
        publishedAt: publish ? (live ? current?.publishedAt ?? now : releaseAt)
          : current?.status === "PUBLISHED" && !withdraw ? current.publishedAt : dateAt,
      };
      const saved = id ? await tx.issue.update({ where: { id }, data }) : await tx.issue.create({ data });
      const linked = await tx.article.findMany({ where: { issueId: saved.id } });
      const articleIds: string[] = [];
      const withdrawnIds: string[] = [];
      for (const key of selected) {
        const [kind, itemId] = key.split(":");
        const article = kind === "pdf" ? await createIssuePdf(tx, form, itemId, saved.id)
          : kind === "submission" ? await submissionToArticle(tx, itemId)
          : await tx.article.findUnique({ where: { id: itemId }, include: submissionContent });
        if (!article) {
          throw new PublicationError("Seçilen yazılardan biri bulunamadı.");
        }
        const previousIssueId = article.issueId !== saved.id ? article.issueId : null;
        if (previousIssueId && (kind !== "move" || articlePublicationState(article, now) !== "DRAFT")) {
          throw new PublicationError("Seçilen yazılardan biri bulunamadı veya başka bir sayıya bağlı.");
        }
        if (articleIds.includes(article.id)) continue;
        if (article.submission?.status === "REJECTED") {
          throw new PublicationError(`“${article.title}” reddedilmiş. Sayıdan çıkarın veya gönderiyi yeniden değerlendirin.`);
        }
        const alreadyLive = articlePublicationState(article, now) === "PUBLISHED" && (!article.publishWithIssue || live);
        const stage = !alreadyLive || article.publishWithIssue;
        const content = publish && !alreadyLive ? await publicationContent(tx, article) : {};
        await tx.article.update({
          where: { id: article.id },
          data: {
            issueId: saved.id,
            position: articleIds.length,
            publishWithIssue: stage,
            ...content,
            ...(publish && !alreadyLive ? { status: "PUBLISHED", publishedAt: releaseAt } : {}),
            ...(withdraw && stage ? { status: "DRAFT", publishedAt: null } : {}),
          },
        });
        if (previousIssueId) {
          await tx.issue.update({ where: { id: previousIssueId }, data: { updatedAt: now } });
        }
        articleIds.push(article.id);
        if (withdraw && stage) withdrawnIds.push(article.id);
      }

      for (const removed of linked.filter((a) => !articleIds.includes(a.id))) {
        const wasLive = live && articlePublicationState(removed, now) === "PUBLISHED";
        const undoRelease = removed.publishWithIssue && !wasLive;
        await tx.article.update({
          where: { id: removed.id },
          data: { issueId: null, publishWithIssue: false, ...(undoRelease ? { status: "DRAFT", publishedAt: null } : {}) },
        });
        if (undoRelease) await syncSubmissionPublication(tx, [removed.id], false);
        await refreshSearchText(removed.id, tx);
      }

      if (publish) await syncSubmissionPublication(tx, articleIds, true);
      if (withdrawnIds.length) await syncSubmissionPublication(tx, withdrawnIds, false);
      for (const articleId of articleIds) await refreshSearchText(articleId, tx);
      return saved;
    });
  } catch (error) {
    return publicationFailure(error);
  }

  revalidatePath("/admin/gonderiler");
  revalidatePath("/admin/yazilar");
  revalidatePath("/admin/sayilar");
  revalidatePath(`/admin/sayilar/${issue.id}`);
  revalidateSite();
  if (!id) redirect(`/admin/sayilar/${issue.id}`);
  return { ok: true, message: publish ? (issueIsPublished(issue) ? "Sayı ve seçilen içerikler yayımlandı." : "Sayı ve seçilen içerikler planlandı.") : "Kaydedildi." };
}

export async function publishIssueArticle(_prev: FormState, form: FormData): Promise<FormState> {
  await requireAdmin("issues");
  const issueId = str(form, "issueId");
  const articleId = str(form, "articleId");
  if (!issueId || !articleId) return { ok: false, message: "Yayımlanacak yazı bulunamadı." };

  try {
    await editorialTransaction(async (tx) => {
      const now = new Date();
      const issue = await tx.issue.findUnique({ where: { id: issueId } });
      if (!issue || !issueIsPublished(issue, now)) {
        throw new PublicationError("Bu sayı yayına girdiğinde yazıyı yayımlayabilirsiniz.");
      }
      const article = await tx.article.findFirst({ where: { id: articleId, issueId }, include: submissionContent });
      if (!article) throw new PublicationError("Yazı bu sayıda bulunamadı.");
      const state = articlePublicationState(article, now);
      if (state === "PUBLISHED") return;
      if (state === "SCHEDULED") throw new PublicationError("Bu yazının yayın zamanı belirlenmiş.");
      if (article.submission?.status === "REJECTED") {
        throw new PublicationError("Yayımlamadan önce reddedilen gönderiyi yeniden değerlendirin.");
      }
      const content = await publicationContent(tx, article);
      await tx.article.update({
        where: { id: article.id },
        data: { ...content, status: "PUBLISHED", publishedAt: now, publishWithIssue: true },
      });
      await syncSubmissionPublication(tx, [article.id], true);
      await refreshSearchText(article.id, tx);
    });
  } catch (error) {
    return publicationFailure(error);
  }

  revalidatePath(`/admin/sayilar/${issueId}`);
  revalidatePath("/admin/yazilar");
  revalidatePath("/admin/gonderiler");
  revalidateSite();
  return { ok: true, message: "Yazı yayımlandı." };
}

export async function deleteIssue(form: FormData) {
  await requireAdmin("issues");
  const id = String(form.get("id"));
  await editorialTransaction(async (tx) => {
    const issue = await tx.issue.findUnique({ where: { id } });
    if (!issue) return;
    const now = new Date();
    const articles = await tx.article.findMany({ where: { issueId: id } });
    for (const article of articles) {
      const undoRelease = article.publishWithIssue &&
        (!issueIsPublished(issue, now) || articlePublicationState(article, now) !== "PUBLISHED");
      await tx.article.update({
        where: { id: article.id },
        data: { issueId: null, publishWithIssue: false, ...(undoRelease ? { status: "DRAFT", publishedAt: null } : {}) },
      });
      if (undoRelease) await syncSubmissionPublication(tx, [article.id], false);
      await refreshSearchText(article.id, tx);
    }
    await tx.issue.delete({ where: { id } });
  });
  revalidateSite();
  redirect("/admin/sayilar");
}

/* ---------- Yazarlar ---------- */

function createAuthorProfile(name: string, fields: { bio?: string | null; photo?: string | null } = {}) {
  return editorialTransaction(async (tx) => tx.author.create({
    data: { name, slug: await uniqueSlug("author", name, undefined, tx), ...fields },
    select: { id: true, name: true },
  }));
}

export async function addAuthorFromPicker(value: string) {
  await requireAdmin("authors");
  const name = typeof value === "string" ? value.trim() : "";
  if (!name || name.length > 300) return { ok: false as const, message: "Yazarın adını veya mahlasını girin." };
  try {
    const author = await createAuthorProfile(name);
    revalidatePath("/admin/yazarlar");
    return { ok: true as const, author };
  } catch (error) {
    return { ok: false as const, message: publicationFailure(error)?.message ?? "Yazar kaydedilemedi." };
  }
}

export async function saveAuthor(_prev: FormState, form: FormData): Promise<FormState> {
  await requireAdmin("authors");
  const id = str(form, "id");
  const name = str(form, "name");
  if (!name || name.length > 200) return { ok: false, message: "Geçerli bir isim girin." };
  const bio = str(form, "bio");
  if (bio && bio.length > 4000) return { ok: false, message: "Biyografi en fazla 4000 karakter olabilir." };
  const existing = id ? await db.author.findUnique({ where: { id }, select: { photo: true } }) : null;
  if (id && !existing) return { ok: false, message: "Yazar bulunamadı." };
  const rawPhoto = str(form, "photo");
  const photo = rawPhoto ? sanitizeMediaUrl(rawPhoto, { previous: existing?.photo }) : null;
  if (rawPhoto && !photo) return { ok: false, message: "Geçersiz fotoğraf adresi." };
  const fields = { bio, photo };
  const author = id
    ? await db.author.update({ where: { id }, data: { name, slug: await uniqueSlug("author", name, id), ...fields } })
    : await createAuthorProfile(name, fields);
  const links = await db.articleAuthor.findMany({ where: { authorId: author.id }, select: { articleId: true } });
  await Promise.all(links.map((l) => refreshSearchText(l.articleId)));
  revalidateSite();
  if (!id) redirect(`/admin/yazarlar/${author.id}`);
  return { ok: true, message: "Kaydedildi." };
}

export async function deleteAuthor(form: FormData) {
  await requireAdmin("authors");
  const id = str(form, "id");
  if (id) await db.author.deleteMany({ where: { id } });
  revalidateSite();
  redirect("/admin/yazarlar");
}

/* ---------- Gönderiler ---------- */

export async function setSubmissionStatus(form: FormData) {
  await requireAdmin("submissions");
  const status = String(form.get("status"));
  if (status !== "NEW" && status !== "READ" && status !== "REJECTED") return;
  const id = String(form.get("id"));
  await db.submission.updateMany({
    where: { id, OR: [{ article: null }, { article: { is: { status: "DRAFT" } } }] },
    data: { status },
  });
  revalidatePath("/admin/gonderiler");
}

export async function acceptSubmission(_prev: FormState, form: FormData): Promise<FormState> {
  await requireAdmin("submissions");
  const id = str(form, "id");
  if (!id) return { ok: false, message: "Gönderi bulunamadı." };
  try {
    await editorialTransaction(async (tx) => {
      const article = await submissionToArticle(tx, id);
      const now = new Date();
      const chosenIssue = str(form, "issueId");
      const issueId = article.issueId ?? chosenIssue;
      if (chosenIssue && article.issueId && chosenIssue !== article.issueId) {
        throw new PublicationError("Bu yazı başka bir sayıya bağlı. Sayı seçimini Sayılar bölümünden değiştirin.");
      }
      if (issueId && !await tx.issue.findFirst({ where: { id: issueId, ...publishedIssueWhere(now) }, select: { id: true } })) {
        throw new PublicationError("Bu sayı henüz yayında değil. Yazıyı sayı ile birlikte Sayılar bölümünden yayımlayın.");
      }
      const content = await publicationContent(tx, article);
      const addingToIssue = issueId && issueId !== article.issueId;
      const tail = addingToIssue ? await tx.article.aggregate({
        where: { issueId },
        _max: { position: true },
      }) : null;
      await tx.article.update({
        where: { id: article.id },
        data: {
          issueId,
          status: "PUBLISHED",
          publishedAt: articlePublicationState(article, now) === "PUBLISHED" ? article.publishedAt : now,
          ...(tail ? { position: (tail._max.position ?? -1) + 1 } : {}),
          ...content,
        },
      });
      if (addingToIssue) {
        await tx.issue.update({ where: { id: issueId }, data: { updatedAt: now } });
      }
      await syncSubmissionPublication(tx, [article.id], true);
      await refreshSearchText(article.id, tx);
    });
  } catch (error) {
    return publicationFailure(error);
  }
  revalidatePath("/admin/gonderiler");
  revalidatePath("/admin/yazilar");
  revalidatePath("/admin/sayilar");
  revalidateSite();
  return { ok: true, message: "Gönderi kabul edildi ve yayımlandı." };
}

// Used by both publication paths. Linking a submission to its draft and author is atomic.
async function submissionToArticle(tx: Prisma.TransactionClient, submissionId: string) {
  const sub = await tx.submission.findUnique({ where: { id: submissionId }, include: { article: { include: submissionContent } } });
  if (!sub) throw new PublicationError("Gönderi bulunamadı.");
  if (sub.status === "REJECTED") throw new PublicationError("Reddedilen gönderiyi önce yeniden değerlendirin.");
  if (sub.article) return sub.article;

  const name = sub.name.trim() || "Misafir yazar";
  const content = cleanHtml(plainTextToHtml(sub.body));
  if (!sub.title.trim() || !hasVisibleText(stripHtml(content))) {
    throw new PublicationError("Gönderinin başlığı veya metni boş.");
  }
  const author =
    (await tx.author.findFirst({ where: { guest: true, name: { equals: name, mode: "insensitive" } } })) ??
    (await tx.author.create({ data: { name, slug: await uniqueSlug("author", name, undefined, tx), guest: true, bio: "Misafir yazar." } }));

  const plain = sub.body.replace(/\s+/g, " ").trim();
  return tx.article.create({
    data: {
      title: sub.title,
      slug: await uniqueSlug("article", sub.title, undefined, tx),
      excerpt: plain.length > 160 ? `${plain.slice(0, 157).trimEnd()}…` : plain,
      format: "TEXT",
      content,
      tags: ["okur"],
      status: "DRAFT",
      readingMinutes: readingMinutes(content),
      authors: { create: [{ authorId: author.id, order: 0 }] },
      submission: { connect: { id: sub.id } },
    },
    include: submissionContent,
  });
}

export async function deleteSubmission(form: FormData) {
  await requireAdmin("submissions");
  const id = str(form, "id");
  if (id) await db.submission.deleteMany({ where: { id } });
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

  const featuredLabel = str(form, "featuredLabel");
  const countdownTitle = clear ? null : str(form, "countdownTitle");
  const countdownText = clear ? null : str(form, "countdownText");
  if ((featuredLabel && featuredLabel.length > 120) || (countdownTitle && countdownTitle.length > 200) || (countdownText && countdownText.length > 1000)) {
    return { ok: false, message: "Ana sayfa metin alanları izin verilen uzunluğu aşıyor." };
  }

  const data = {
    featuredType: featuredType as "AUTO" | "ISSUE" | "ARTICLE",
    featuredIssueId,
    featuredArticleId,
    featuredLabel,
    countdownAt,
    countdownTitle,
    countdownText,
  };
  await db.siteSettings.upsert({ where: { id: "site" }, update: data, create: { id: "site", ...data } });
  revalidateSite();
  return { ok: true, message: "Ana sayfa ayarları kaydedildi." };
}

/* ---------- Bülten ---------- */

export async function createCampaign() {
  await requireAdmin("newsletter");
  const last = await db.issue.findFirst({ where: publishedIssueWhere(), orderBy: { number: "desc" } });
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

function safeCampaignError(error: unknown): string {
  if (error instanceof Error && (error.message.startsWith("Eksik ayar:") || error.message.startsWith("Bu bülten zaten"))) {
    return error.message;
  }
  console.error("Bülten gönderim hatası:", error);
  return "Gönderilemedi. E-posta servisi ayarlarını kontrol edip tekrar deneyin.";
}

export async function saveCampaign(_prev: FormState, form: FormData): Promise<FormState> {
  await requireAdmin("newsletter");
  const id = str(form, "id");
  if (!id) return { ok: false, message: "Bülten bulunamadı." };
  const c = await db.campaign.findUnique({ where: { id } });
  if (!c) return { ok: false, message: "Bülten bulunamadı." };
  if (c.status !== "DRAFT") return { ok: false, message: "Gönderilmiş bülten düzenlenemez." };
  const rawSubject = str(form, "subject");
  const subject = rawSubject ? stripHeaderNewlines(rawSubject, 240) : "";
  if (!subject) return { ok: false, message: "Konu satırı gerekli." };
  const rawPreheader = str(form, "preheader");
  const preheader = rawPreheader ? stripHeaderNewlines(rawPreheader, 300) : null;
  const body = String(form.get("body") ?? "");
  if (body.length > 50_000) return { ok: false, message: "Bülten metni çok uzun." };
  const rawCtaLabel = str(form, "ctaLabel");
  if (rawCtaLabel && rawCtaLabel.length > 80) return { ok: false, message: "Düğme yazısı en fazla 80 karakter olabilir." };
  const rawCtaUrl = str(form, "ctaUrl");
  const ctaUrl = rawCtaUrl ? sanitizeHttpUrl(rawCtaUrl) : null;
  if (rawCtaUrl && !ctaUrl) return { ok: false, message: "Geçerli bir http:// ya da https:// bağlantısı girin." };
  await db.campaign.update({
    where: { id },
    data: { subject, preheader, body, ctaLabel: rawCtaLabel, ctaUrl },
  });
  return { ok: true, message: "Taslak kaydedildi." };
}

export async function deleteCampaign(form: FormData) {
  await requireAdmin("newsletter");
  const id = str(form, "id");
  if (id) await db.campaign.deleteMany({ where: { id, status: "DRAFT" } });
  redirect("/admin/bulten");
}

export async function sendTestCampaign(_prev: FormState, form: FormData): Promise<FormState> {
  const s = await requireAdmin("newsletter");
  const to = str(form, "to") ?? s.email ?? "";
  if (!z.string().email().max(254).safeParse(to).success) return { ok: false, message: "Geçerli bir deneme adresi yazın." };
  const { sendTest } = await import("@/lib/newsletter");
  try {
    await sendTest(String(form.get("id") ?? ""), to);
    return { ok: true, message: `Deneme e-postası ${to} adresine gönderildi.` };
  } catch (e) {
    return { ok: false, message: safeCampaignError(e) };
  }
}

export async function sendCampaignNow(_prev: FormState, form: FormData): Promise<FormState> {
  await requireAdmin("newsletter");
  const id = String(form.get("id") ?? "");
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
    return { ok: false, message: safeCampaignError(e) };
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
  await db.adminUser.update({ where: { id }, data: { passwordHash: await bcrypt.hash(pass, 12), mustChangePassword: true, sessionVersion: { increment: 1 } } });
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
  const revokeSession = !active || role !== u.role || authorId !== u.authorId;
  await db.adminUser.update({
    where: { id },
    data: { role, active, name: name ?? u.name, authorId, ...(revokeSession ? { sessionVersion: { increment: 1 } } : {}) },
  });
  revalidatePath("/admin/kullanicilar");
  return { ok: true, message: "Güncellendi." };
}

/**
 * Okur gönderisini henüz yayımlanmamış (taslak ya da planlanmış) bir sayıya dahil eder.
 * Gönderi taslak yazıya dönüşür, sayının içindekilerine eklenir ve sayı yayımlanınca
 * hem sayının parçası hem de ayrı bir yazı olarak birlikte yayına çıkar.
 */
export async function includeSubmissionInIssue(_prev: FormState, form: FormData): Promise<FormState> {
  await requireAdmin("submissions");
  const id = str(form, "id");
  const issueId = str(form, "issueId");
  if (!id) return { ok: false, message: "Gönderi bulunamadı." };
  if (!issueId) return { ok: false, message: "Dahil edilecek sayıyı seçin." };
  let issueNumber = 0;
  try {
    await editorialTransaction(async (tx) => {
      const now = new Date();
      const issue = await tx.issue.findUnique({ where: { id: issueId } });
      if (!issue) throw new PublicationError("Sayı bulunamadı.");
      if (issueIsPublished(issue, now)) {
        throw new PublicationError("Bu sayı zaten yayında. Yayındaki sayıya eklemek için \"Kabul et ve yayımla\"yı kullanın.");
      }
      const article = await submissionToArticle(tx, id);
      if (articlePublicationState(article, now) !== "DRAFT") {
        throw new PublicationError("Bu gönderinin yazısı zaten yayında veya planlanmış.");
      }
      if (article.issueId && article.issueId !== issueId) {
        throw new PublicationError("Bu yazı başka bir sayıya bağlı. Sayılar bölümünden taşıyın.");
      }
      if (article.issueId !== issueId) {
        const tail = await tx.article.aggregate({ where: { issueId }, _max: { position: true } });
        await tx.article.update({
          where: { id: article.id },
          data: { issueId, publishWithIssue: true, position: (tail._max.position ?? -1) + 1 },
        });
      } else if (!article.publishWithIssue) {
        await tx.article.update({ where: { id: article.id }, data: { publishWithIssue: true } });
      }
      // Yeni gönderi okunmuş sayılır; "Kabul" durumu sayı yayımlanınca verilir
      await tx.submission.updateMany({ where: { id, status: "NEW" }, data: { status: "READ" } });
      await tx.issue.update({ where: { id: issueId }, data: { updatedAt: now } });
      await refreshSearchText(article.id, tx);
      issueNumber = issue.number;
    });
  } catch (error) {
    return publicationFailure(error);
  }
  revalidatePath("/admin/gonderiler");
  revalidatePath("/admin/yazilar");
  revalidatePath("/admin/sayilar");
  return { ok: true, message: `Sayı ${issueNumber}'e eklendi. Sayı yayımlanınca bu yazı da yayına çıkar.` };
}
