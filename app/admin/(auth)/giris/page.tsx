"use client";

import Link from "next/link";
import { useActionState, useEffect } from "react";
import { login, type AuthFormState } from "@/app/admin/actions";
import { FormMessage, inputCls, SubmitButton } from "@/components/admin/ui";
import Logo from "@/components/Logo";

export default function LoginPage() {
  const [state, action] = useActionState<AuthFormState, FormData>(login, null);
  const destination = state?.destination;
  useEffect(() => {
    if (destination) window.location.replace(destination);
  }, [destination]);
  return (
    <div className="flex min-h-screen items-center justify-center bg-jet px-4">
      <form action={action} className="grid w-full max-w-sm gap-4 border border-ivory bg-ivory p-6">
        <Link href="/" className="text-kok" aria-label="Ana sayfa">
          <Logo className="h-12 w-auto" />
        </Link>
        <h1 className="font-ui text-xs font-bold uppercase tracking-[0.2em]">Yönetim paneli</h1>
        <input name="email" type="email" required placeholder="E-posta" autoComplete="username" className={inputCls} />
        <input name="password" type="password" required placeholder="Şifre" autoComplete="current-password" className={inputCls} />
        <FormMessage state={state} />
        <SubmitButton pendingLabel="Giriş yapılıyor…">Giriş</SubmitButton>
      </form>
    </div>
  );
}
