import { getIronSession, type SessionOptions } from "iron-session";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "./db";

export type AdminSession = { adminId?: string; email?: string };
export type Role = "ADMIN" | "EDITOR" | "AUTHOR";

export const ROLE_TR: Record<Role, string> = { ADMIN: "Admin", EDITOR: "Editör", AUTHOR: "Yazar" };

/**
 * Yetki tablosu.
 * - Admin: her şey, kullanıcılar ve abone listesi dahil.
 * - Editör: tüm içerik, yayımlama, ana sayfa, bülten, gönderiler, istatistik.
 * - Yazar: yalnızca kendi yazıları; taslak yazar, yayımlayamaz.
 */
export const PERMS = {
  users: ["ADMIN"],
  subscribers: ["ADMIN"],
  newsletter: ["ADMIN", "EDITOR"],
  homepage: ["ADMIN", "EDITOR"],
  issues: ["ADMIN", "EDITOR"],
  authors: ["ADMIN", "EDITOR"],
  submissions: ["ADMIN", "EDITOR"],
  stats: ["ADMIN", "EDITOR"],
  publish: ["ADMIN", "EDITOR"],
  allArticles: ["ADMIN", "EDITOR"],
} as const satisfies Record<string, readonly Role[]>;
export type Perm = keyof typeof PERMS;

export const can = (role: Role, perm: Perm) => (PERMS[perm] as readonly Role[]).includes(role);

/** Hesapların açılabileceği alan adı (ör. editor@kokfanzin.com) */
export const ACCOUNT_DOMAIN = (process.env.ACCOUNT_EMAIL_DOMAIN || "kokfanzin.com").toLowerCase();

export const sessionOptions: SessionOptions = {
  password: process.env.SESSION_SECRET ?? "",
  cookieName: "kok_admin",
  cookieOptions: {
    secure: process.env.NODE_ENV === "production",
    httpOnly: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 7,
  },
};

export async function getSession() {
  return getIronSession<AdminSession>(await cookies(), sessionOptions);
}

/** Oturumdaki kullanıcıyı veritabanından okur; pasifleştirilmiş hesaplar oturum açık olsa da girer. */
export const currentUser = cache(async () => {
  const s = await getSession();
  if (!s.adminId) return null;
  const u = await db.adminUser.findUnique({
    where: { id: s.adminId },
    select: { id: true, email: true, name: true, role: true, active: true, authorId: true, mustChangePassword: true },
  });
  if (!u || !u.active) return null;
  return { ...u, adminId: u.id };
});

export type CurrentUser = NonNullable<Awaited<ReturnType<typeof currentUser>>>;

/**
 * Panel sayfaları ve sunucu işlemleri için giriş + yetki denetimi.
 * Yetki yoksa yazarın görebileceği tek bölüm olan "Yazılar"a gönderir.
 */
export async function requireAdmin(perm?: Perm, opts: { allowPasswordChange?: boolean } = {}): Promise<CurrentUser> {
  const u = await currentUser();
  if (!u) redirect("/admin/giris");
  if (u.mustChangePassword && !opts.allowPasswordChange) redirect("/admin/hesap?ilk=1");
  if (perm && !can(u.role, perm)) redirect("/admin/yazilar?yetki=yok");
  return u;
}
