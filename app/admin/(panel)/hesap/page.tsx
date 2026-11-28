"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useActionState } from "react";
import { changePassword, type FormState } from "@/app/admin/actions";
import { Field, FormMessage, inputCls, SubmitButton } from "@/components/admin/ui";

function AccountForm() {
  const first = useSearchParams().get("ilk") === "1";
  const [state, action] = useActionState<FormState, FormData>(changePassword, null);
  return (
    <div className="max-w-md">
      <h1 className="mb-6 font-text text-4xl">{first ? "Kendi şifreni belirle" : "Şifre değiştir"}</h1>
      {first ? (
        <p className="mb-6 border-l-2 border-kok bg-kok/10 px-4 py-3 text-sm">
          Hesabın yönetici tarafından geçici bir şifreyle açıldı. Devam etmek için kendi şifreni belirle.
        </p>
      ) : null}
      <form action={action} className="grid gap-4">
        <Field label={first ? "Geçici şifre" : "Mevcut şifre"}>
          <input type="password" name="current" required autoComplete="current-password" className={inputCls} />
        </Field>
        <Field label="Yeni şifre" hint="En az 10 karakter">
          <input type="password" name="next" required minLength={10} autoComplete="new-password" className={inputCls} />
        </Field>
        <FormMessage state={state} />
        <div>
          <SubmitButton>Kaydet</SubmitButton>
        </div>
      </form>
    </div>
  );
}

export default function AccountPage() {
  return (
    <Suspense>
      <AccountForm />
    </Suspense>
  );
}
