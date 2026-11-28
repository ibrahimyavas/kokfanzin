import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { logout } from "@/app/admin/actions";
import Logo from "@/components/Logo";
import { can, requireAdmin, ROLE_TR, type Perm } from "@/lib/auth";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Yönetim", robots: { index: false } };
export const dynamic = "force-dynamic";

const NAV: { href: string; label: string; perm?: Perm }[] = [
  { href: "/admin", label: "İstatistikler", perm: "stats" },
  { href: "/admin/ana-sayfa", label: "Ana sayfa", perm: "homepage" },
  { href: "/admin/yazilar", label: "Yazılar" },
  { href: "/admin/sayilar", label: "Sayılar", perm: "issues" },
  { href: "/admin/yazarlar", label: "Yazarlar", perm: "authors" },
  { href: "/admin/bulten", label: "Bülten", perm: "newsletter" },
  { href: "/admin/aboneler", label: "Aboneler", perm: "subscribers" },
  { href: "/admin/gonderiler", label: "Gönderiler", perm: "submissions" },
  { href: "/admin/kullanicilar", label: "Kullanıcılar", perm: "users" },
];

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const me = await requireAdmin(undefined, { allowPasswordChange: true });
  const path = (await headers()).get("x-pathname") ?? "";
  // İlk girişte geçici şifre değiştirilmeden panel kullanılamaz
  if (me.mustChangePassword && !path.startsWith("/admin/hesap")) redirect("/admin/hesap?ilk=1");

  const newSubs = can(me.role, "submissions") ? await db.submission.count({ where: { status: "NEW" } }) : 0;
  const nav = NAV.filter((n) => !n.perm || can(me.role, n.perm)).map((n) =>
    n.href === "/admin/gonderiler" && newSubs ? { ...n, label: `${n.label} (${newSubs})` } : n,
  );
  const active = (href: string) => (href === "/admin" ? path === "/admin" : path.startsWith(href));

  return (
    <div className="min-h-screen bg-ivory font-ui md:grid md:grid-cols-[220px_1fr]">
      <aside className="border-b border-jet bg-jet text-ivory md:sticky md:top-0 md:h-screen md:border-b-0">
        <div className="flex items-center justify-between p-4 md:block">
          <Link href="/" className="text-kok hover:text-ivory" aria-label="Siteye dön">
            <Logo className="h-10 w-auto" />
          </Link>
          <div className="text-right md:mt-3 md:text-left">
            <p className="truncate text-xs text-ivory">{me.name || me.email}</p>
            <p className="text-[10px] uppercase tracking-[0.15em] text-kok-light">{ROLE_TR[me.role]}</p>
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-2 pb-2 text-xs font-bold uppercase tracking-[0.12em] md:flex-col md:px-0">
          {nav.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              aria-current={active(n.href) ? "page" : undefined}
              className={`whitespace-nowrap px-4 py-2.5 hover:bg-kok ${active(n.href) ? "bg-ivory/10 text-kok-light" : ""}`}
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="flex gap-4 px-4 pb-3 text-[11px] uppercase tracking-[0.12em] md:absolute md:bottom-0 md:grid md:gap-1 md:p-4">
          <Link href="/admin/hesap" className="text-ivory/60 hover:text-ivory">Şifre değiştir</Link>
          <form action={logout}>
            <button className="uppercase text-ivory/60 hover:text-ivory">Çıkış</button>
          </form>
        </div>
      </aside>
      <div className="min-w-0 p-4 sm:p-8">{children}</div>
    </div>
  );
}
