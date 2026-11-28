"use client";

import { useActionState } from "react";
import { submitText, type SubmitState } from "@/app/actions";

const field = "w-full border border-ivory/80 bg-transparent px-3 py-2 text-ivory placeholder:text-ivory/40 focus:border-kok focus:outline-none";

export default function SubmissionForm() {
  const [state, action, pending] = useActionState<SubmitState, FormData>(submitText, null);

  if (state?.ok) {
    return <p className="border border-kok bg-kok px-4 py-6 font-text text-xl text-ivory">{state.message}</p>;
  }

  return (
    <form action={action} className="grid gap-3 font-ui text-sm">
      <div className="grid gap-3 sm:grid-cols-2">
        <input name="name" required placeholder="Ad Soyad / Mahlas" className={field} />
        <input name="email" type="email" required placeholder="E-posta" className={field} />
      </div>
      <input name="title" required placeholder="Metnin başlığı" className={field} />
      <textarea name="body" required rows={7} placeholder="Metninizi buraya yapıştırın…" className={`${field} font-text text-base`} />
      <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <label className="flex items-start gap-2 text-xs text-ivory/70">
        <input type="checkbox" name="consent" required className="mt-0.5 h-4 w-4 accent-[var(--color-kok)]" />
        Metnin bana ait olduğunu ve iletişim bilgilerimin yalnızca bu gönderi için kullanılmasını kabul ediyorum (KVKK).
      </label>
      {state && !state.ok ? <p className="border-l-2 border-kok pl-3 text-ivory">{state.message}</p> : null}
      <button
        disabled={pending}
        className="justify-self-start border border-kok bg-kok px-6 py-2.5 font-bold uppercase tracking-[0.12em] text-ivory hover:bg-ivory hover:text-jet disabled:opacity-50"
      >
        {pending ? "Gönderiliyor…" : "Gönder"}
      </button>
    </form>
  );
}
