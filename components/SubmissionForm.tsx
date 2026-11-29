"use client";

import { useActionState, useState } from "react";
import { submitText, type SubmitState } from "@/app/actions";

type FieldKey = "name" | "email" | "title" | "body" | "consent";
type FormValues = {
  name: string;
  email: string;
  title: string;
  body: string;
  consent: boolean;
};
type FormErrors = Partial<Record<FieldKey, string>>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const inputBase =
  "w-full min-w-0 min-h-[44px] border border-ivory/40 bg-jet-deep px-3 py-2.5 text-base leading-snug text-ivory placeholder:text-ivory/45 transition-colors duration-150 hover:border-ivory/70 focus:border-kok-light focus:bg-[#1f1f1f]";
const inputInvalid = "border-kok-error bg-kok-error/10";
const labelClass = "font-ui text-xs font-bold uppercase tracking-[0.1em] text-ivory/80";

function validateField(key: FieldKey, values: FormValues): string {
  switch (key) {
    case "name":
      return values.name.trim().length >= 2 ? "" : "Lütfen adınızı ve soyadınızı yazın.";
    case "email":
      return EMAIL_RE.test(values.email.trim()) ? "" : "Geçerli bir e-posta adresi girin.";
    case "title":
      return values.title.trim().length >= 2 ? "" : "Metniniz için bir başlık yazın.";
    case "body":
      return values.body.trim().length >= 30 ? "" : "Metin en az 30 karakter olmalı.";
    case "consent":
      return values.consent ? "" : "Gönderim için KVKK onay kutusunu işaretlemelisiniz.";
  }
}

export default function SubmissionForm() {
  const [state, action, pending] = useActionState<SubmitState, FormData>(submitText, null);
  const [values, setValues] = useState<FormValues>({
    name: "",
    email: "",
    title: "",
    body: "",
    consent: false,
  });
  const [errors, setErrors] = useState<FormErrors>({});

  const wordCount = values.body.trim() ? values.body.trim().split(/\s+/).length : 0;

  function setField<K extends FieldKey>(key: K, value: FormValues[K]) {
    const next = { ...values, [key]: value };
    setValues(next);
    if (errors[key]) {
      const msg = validateField(key, next);
      setErrors((prev) => ({ ...prev, [key]: msg || undefined }));
    }
  }

  function handleBlur(key: Exclude<FieldKey, "consent">) {
    if (!values[key].trim()) return;
    const msg = validateField(key, values);
    setErrors((prev) => ({ ...prev, [key]: msg || undefined }));
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    const keys: FieldKey[] = ["name", "email", "title", "body", "consent"];
    const nextErrors: FormErrors = {};
    let firstInvalid: FieldKey | null = null;

    for (const key of keys) {
      const msg = validateField(key, values);
      if (msg) {
        nextErrors[key] = msg;
        if (!firstInvalid) firstInvalid = key;
      }
    }

    if (firstInvalid) {
      event.preventDefault();
      setErrors(nextErrors);
      document.getElementById(`kok-${firstInvalid}`)?.focus();
    } else {
      setErrors({});
    }
  }

  if (state?.ok) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="border border-kok border-l-[3px] border-l-kok-light bg-kok/15 px-5 py-6 font-text text-xl leading-relaxed text-ivory"
      >
        {state.message}
      </div>
    );
  }

  return (
    <form
      action={action}
      onSubmit={handleSubmit}
      noValidate
      aria-labelledby="kok-submission-title"
      className="grid gap-3.5 font-ui text-sm"
    >
      <div className="grid gap-3.5 min-[461px]:grid-cols-2">
        <div className="grid min-w-0 gap-1.5">
          <label htmlFor="kok-name" className={labelClass}>
            Ad Soyad <span className="ml-0.5 text-kok-light" aria-hidden="true">*</span>
          </label>
          <input
            id="kok-name"
            name="name"
            type="text"
            required
            autoComplete="name"
            placeholder="Örn. Deniz Ötüken"
            value={values.name}
            onChange={(e) => setField("name", e.target.value)}
            onBlur={() => handleBlur("name")}
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={errors.name ? "err-name" : undefined}
            className={`${inputBase} ${errors.name ? inputInvalid : ""}`}
          />
          {errors.name ? (
            <p id="err-name" aria-live="polite" className="text-xs leading-snug text-kok-error">
              {errors.name}
            </p>
          ) : null}
        </div>

        <div className="grid min-w-0 gap-1.5">
          <label htmlFor="kok-email" className={labelClass}>
            E-posta <span className="ml-0.5 text-kok-light" aria-hidden="true">*</span>
          </label>
          <input
            id="kok-email"
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="ad@ornek.com"
            value={values.email}
            onChange={(e) => setField("email", e.target.value)}
            onBlur={() => handleBlur("email")}
            aria-invalid={errors.email ? true : undefined}
            aria-describedby={errors.email ? "err-email" : undefined}
            className={`${inputBase} ${errors.email ? inputInvalid : ""}`}
          />
          {errors.email ? (
            <p id="err-email" aria-live="polite" className="text-xs leading-snug text-kok-error">
              {errors.email}
            </p>
          ) : null}
        </div>
      </div>

      <div className="grid min-w-0 gap-1.5">
        <label htmlFor="kok-title" className={labelClass}>
          Metnin başlığı <span className="ml-0.5 text-kok-light" aria-hidden="true">*</span>
        </label>
        <input
          id="kok-title"
          name="title"
          type="text"
          required
          placeholder="Yazınızın başlığı"
          value={values.title}
          onChange={(e) => setField("title", e.target.value)}
          onBlur={() => handleBlur("title")}
          aria-invalid={errors.title ? true : undefined}
          aria-describedby={errors.title ? "err-title" : undefined}
          className={`${inputBase} ${errors.title ? inputInvalid : ""}`}
        />
        {errors.title ? (
          <p id="err-title" aria-live="polite" className="text-xs leading-snug text-kok-error">
            {errors.title}
          </p>
        ) : null}
      </div>

      <div className="grid min-w-0 gap-1.5">
        <div className="flex items-baseline justify-between gap-2">
          <label htmlFor="kok-body" className={labelClass}>
            Metin <span className="ml-0.5 text-kok-light" aria-hidden="true">*</span>
          </label>
          <span className="text-xs tabular-nums text-ivory/60">{wordCount} sözcük</span>
        </div>
        <textarea
          id="kok-body"
          name="body"
          rows={7}
          required
          placeholder="Metninizi buraya yapıştırın…"
          value={values.body}
          onChange={(e) => setField("body", e.target.value)}
          onBlur={() => handleBlur("body")}
          aria-invalid={errors.body ? true : undefined}
          aria-describedby={errors.body ? "err-body" : undefined}
          className={`${inputBase} min-h-[176px] resize-y font-text text-[17px] leading-relaxed ${errors.body ? inputInvalid : ""}`}
        />
        {errors.body ? (
          <p id="err-body" aria-live="polite" className="text-xs leading-snug text-kok-error">
            {errors.body}
          </p>
        ) : null}
      </div>

      <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />

      <div className="grid gap-1.5">
        <label htmlFor="kok-consent" className="flex cursor-pointer items-start gap-2.5 py-1 text-[13px] leading-relaxed text-ivory/80">
          <input
            id="kok-consent"
            name="consent"
            type="checkbox"
            required
            checked={values.consent}
            onChange={(e) => setField("consent", e.target.checked)}
            aria-invalid={errors.consent ? true : undefined}
            aria-describedby={errors.consent ? "err-consent" : undefined}
            className="kok-footer-check mt-0.5 shrink-0 cursor-pointer"
          />
          <span>
            Metnin bana ait olduğunu ve iletişim bilgilerimin yalnızca bu gönderi için kullanılmasını kabul ediyorum (KVKK).
          </span>
        </label>
        {errors.consent ? (
          <p id="err-consent" aria-live="polite" className="text-xs leading-snug text-kok-error">
            {errors.consent}
          </p>
        ) : null}
      </div>

      {state && !state.ok ? (
        <p role="alert" className="border-l-2 border-kok-error bg-kok-error/10 px-3 py-2 text-xs text-kok-error">
          {state.message}
        </p>
      ) : null}

      <div className="mt-0.5 flex flex-wrap items-center gap-3.5">
        <button
          type="submit"
          disabled={pending}
          className="group inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2.5 border border-kok bg-kok-cta px-6 py-2.5 font-ui text-[13px] font-bold uppercase tracking-[0.13em] text-ivory transition-colors duration-150 hover:border-ivory hover:bg-ivory hover:text-jet active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50 min-[461px]:w-auto"
        >
          <span>{pending ? "Gönderiliyor…" : "Gönder"}</span>
          {!pending ? (
            <span aria-hidden="true" className="transition-transform duration-150 group-hover:translate-x-0.5">
              →
            </span>
          ) : null}
        </button>
      </div>
    </form>
  );
}
