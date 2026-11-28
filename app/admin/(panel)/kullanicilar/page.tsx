import { CreateUserForm, UserRow } from "@/components/admin/UserForms";
import { ACCOUNT_DOMAIN, requireAdmin, ROLE_TR } from "@/lib/auth";
import { db } from "@/lib/db";

export default async function UsersPage() {
  const me = await requireAdmin("users");
  const [users, authors] = await Promise.all([
    db.adminUser.findMany({ orderBy: [{ role: "asc" }, { createdAt: "asc" }], include: { author: { select: { name: true } } } }),
    db.author.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, user: { select: { id: true } } } }),
  ]);

  return (
    <div className="grid max-w-4xl gap-10">
      <div>
        <h1 className="font-text text-4xl">Kullanıcılar</h1>
        <p className="mt-1 text-sm text-jet/60">
          Hesaplar yalnızca <strong>@{ACCOUNT_DOMAIN}</strong> adresleriyle açılır. {users.filter((u) => u.active).length} aktif hesap:{" "}
          {(["ADMIN", "EDITOR", "AUTHOR"] as const).map((r) => `${users.filter((u) => u.active && u.role === r).length} ${ROLE_TR[r].toLowerCase()}`).join(", ")}.
        </p>
      </div>

      <CreateUserForm domain={ACCOUNT_DOMAIN} authors={authors.map((a) => ({ id: a.id, name: a.name, taken: Boolean(a.user) }))} />

      <section className="grid gap-3">
        <h2 className="border-b border-jet pb-2 text-[11px] font-bold uppercase tracking-[0.15em]">Hesaplar</h2>
        {users.map((u) => (
          <UserRow
            key={`${u.id}-${u.role}-${u.active}`}
            isMe={u.id === me.id}
            u={{
              id: u.id,
              email: u.email,
              name: u.name,
              role: u.role,
              active: u.active,
              mustChangePassword: u.mustChangePassword,
              lastLoginAt: u.lastLoginAt?.toISOString() ?? null,
              author: u.author?.name ?? null,
            }}
          />
        ))}
      </section>
    </div>
  );
}
