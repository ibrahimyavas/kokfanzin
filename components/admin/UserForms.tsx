"use client";

import { useActionState, useState } from "react";
import { createUser, resetUserPassword, updateUser, type UserFormState } from "@/app/admin/actions";
import { btnCls } from "./styles";
import { Field, inputCls, SubmitButton } from "./ui";

type Role = "ADMIN" | "EDITOR" | "AUTHOR";
const ROLE_INFO: { v: Role; t: string; d: string }[] = [
  { v: "AUTHOR", t: "Yazar", d: "Yalnızca kendi yazılarını taslak olarak yazar." },
  { v: "EDITOR", t: "Editör", d: "Tüm içerik, yayımlama, ana sayfa, bülten, gönderiler." },
  { v: "ADMIN", t: "Admin", d: "Her şey + kullanıcılar ve abone listesi." },
];

/** Geçici şifre yalnızca bir kez gösterilir; kopyalanıp kişiye iletilir. */
function TempPassword({ state }: { state: UserFormState }) {
  const [copied, setCopied] = useState(false);
  if (!state) return null;
  if (!state.ok) return <p className="border-l-2 border-red-800 bg-red-50 px-3 py-2 text-sm text-red-900">{state.message}</p>;
  if (!state.tempPassword) return <p className="border-l-2 border-kok bg-kok/10 px-3 py-2 text-sm">{state.message}</p>;
  const text = `Kök paneli: ${typeof window !== "undefined" ? location.origin : ""}/admin\nE-posta: ${state.email}\nGeçici şifre: ${state.tempPassword}\nİlk girişte kendi şifreni belirleyeceksin.`;
  return (
    <div className="grid gap-2 border border-kok bg-kok/10 p-4 text-sm">
      <p className="font-bold">{state.message} Bu bilgiler bir daha gösterilmeyecek.</p>
      <p>
        <span className="text-jet/60">E-posta:</span> <code>{state.email}</code>
        <br />
        <span className="text-jet/60">Geçici şifre:</span> <code className="bg-paper px-1.5 py-0.5 text-base tracking-wider">{state.tempPassword}</code>
      </p>
      <button
        type="button"
        className={`${btnCls} justify-self-start`}
        onClick={() => navigator.clipboard?.writeText(text).then(() => setCopied(true))}
      >
        {copied ? "Kopyalandı ✓" : "Giriş bilgisini kopyala"}
      </button>
      <p className="text-xs text-jet/60">Kişiye güvenli bir kanaldan iletin. İlk girişte kendi şifresini belirlemesi istenir.</p>
    </div>
  );
}

export function CreateUserForm({ domain, authors }: { domain: string; authors: { id: string; name: string; taken: boolean }[] }) {
  const [state, action] = useActionState<UserFormState, FormData>(createUser, null);
  const [role, setRole] = useState<Role>("AUTHOR");
  return (
    <form action={action} className="grid gap-4 border border-jet bg-paper p-5">
      <h2 className="text-[11px] font-bold uppercase tracking-[0.15em]">Yeni hesap</h2>
      <input type="hidden" name="role" value={role} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Ad soyad">
          <input name="name" required className={inputCls} />
        </Field>
        <Field label="E-posta" hint="Hesaplar yalnızca site alan adıyla açılır.">
          <div className="flex">
            <input name="local" required placeholder="editor" className={`${inputCls} min-w-0`} pattern="[a-zA-Z0-9._\-]+" />
            <span className="flex items-center border border-l-0 border-jet bg-ivory-dim px-3 text-sm">@{domain}</span>
          </div>
        </Field>
      </div>
      <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Rol">
        {ROLE_INFO.map((r) => (
          <button
            type="button"
            key={r.v}
            role="radio"
            aria-checked={role === r.v}
            onClick={() => setRole(r.v)}
            className={`border p-3 text-left ${role === r.v ? "border-kok bg-kok text-ivory" : "border-jet bg-paper hover:bg-ivory-dim"}`}
          >
            <span className="block text-sm font-bold uppercase tracking-[0.1em]">{r.t}</span>
            <span className="mt-1 block text-xs opacity-80">{r.d}</span>
          </button>
        ))}
      </div>
      {role === "AUTHOR" ? (
        <Field label="Yazar profili" hint="Yazılarda görünen isim. Mevcut bir profile bağlayabilir ya da yenisini açabilirsiniz.">
          <select name="authorId" defaultValue="new" className={inputCls}>
            <option value="new">— Aynı adla yeni profil aç —</option>
            {authors.map((a) => (
              <option key={a.id} value={a.id} disabled={a.taken}>
                {a.name}{a.taken ? " (başka hesaba bağlı)" : ""}
              </option>
            ))}
          </select>
        </Field>
      ) : null}
      <div>
        <SubmitButton pendingLabel="Açılıyor…">Hesabı aç</SubmitButton>
      </div>
      <TempPassword state={state} />
    </form>
  );
}

export function UserRow({
  u,
  isMe,
}: {
  u: { id: string; email: string; name: string; role: Role; active: boolean; lastLoginAt: string | null; author: string | null; mustChangePassword: boolean };
  isMe: boolean;
}) {
  const [state, action] = useActionState<UserFormState, FormData>(updateUser, null);
  const [resetState, resetAction, resetting] = useActionState<UserFormState, FormData>(resetUserPassword, null);
  return (
    <div className={`grid gap-3 border border-jet bg-paper p-4 ${u.active ? "" : "opacity-60"}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="font-text text-xl">
            {u.name || u.email} {isMe ? <span className="text-xs text-jet/50">(sen)</span> : null}
          </p>
          <p className="text-sm text-jet/60">
            {u.email}
            {u.author ? ` · yazar profili: ${u.author}` : ""}
          </p>
        </div>
        <p className="text-xs text-jet/50">
          {u.mustChangePassword ? "Henüz şifresini belirlemedi" : u.lastLoginAt ? `Son giriş: ${new Date(u.lastLoginAt).toLocaleString("tr-TR")}` : "Hiç giriş yapmadı"}
        </p>
      </div>
      <form action={action} className="flex flex-wrap items-end gap-3">
        <input type="hidden" name="id" value={u.id} />
        <input type="hidden" name="name" value={u.name} />
        <label className="grid gap-1 text-[11px] font-bold uppercase tracking-[0.12em] text-jet/70">
          Rol
          <select name="role" defaultValue={u.role} disabled={isMe} className={`${inputCls} w-40 normal-case tracking-normal`}>
            {ROLE_INFO.map((r) => (
              <option key={r.v} value={r.v}>{r.t}</option>
            ))}
          </select>
        </label>
        {isMe ? <input type="hidden" name="role" value={u.role} /> : null}
        <label className="flex items-center gap-2 pb-2 text-sm">
          <input type="checkbox" name="active" defaultChecked={u.active} disabled={isMe} className="h-4 w-4 accent-[var(--color-kok)]" />
          Aktif
        </label>
        {isMe ? <input type="hidden" name="active" value="on" /> : null}
        {!isMe ? <button className={btnCls}>Kaydet</button> : null}
      </form>
      {!isMe ? (
        <form
          action={resetAction}
          onSubmit={(e) => {
            if (!confirm(`${u.email} için yeni geçici şifre oluşturulsun mu? Eski şifre çalışmaz olur.`)) e.preventDefault();
          }}
        >
          <input type="hidden" name="id" value={u.id} />
          <button disabled={resetting} className="text-xs text-kok underline underline-offset-4 hover:text-jet">
            Şifreyi sıfırla
          </button>
        </form>
      ) : null}
      <TempPassword state={state} />
      <TempPassword state={resetState} />
    </div>
  );
}
