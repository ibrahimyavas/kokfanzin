"use client";

import { useActionState, useEffect, useState } from "react";
import { saveCampaign, sendCampaignNow, sendTestCampaign, type FormState } from "@/app/admin/actions";
import { btnCls, btnPrimary } from "./styles";
import { Field, FormMessage, inputCls, SubmitButton } from "./ui";

type Campaign = {
  id: string;
  subject: string;
  preheader: string | null;
  body: string;
  ctaLabel: string | null;
  ctaUrl: string | null;
  status: "DRAFT" | "SENDING" | "SENT" | "PARTIAL" | "FAILED";
  updatedAt: Date;
};

export default function CampaignEditor({
  c,
  activeCount,
  ready,
  adminEmail,
}: {
  c: Campaign;
  activeCount: number;
  ready: boolean;
  adminEmail: string;
}) {
  const editable = c.status === "DRAFT";
  const [saveState, saveAction] = useActionState<FormState, FormData>(saveCampaign, null);
  const [testState, testAction, testPending] = useActionState<FormState, FormData>(sendTestCampaign, null);
  const [sendState, sendAction, sending] = useActionState<FormState, FormData>(sendCampaignNow, null);
  const [previewKey, setPreviewKey] = useState(0);
  useEffect(() => {
    if (saveState?.ok) setPreviewKey((k) => k + 1);
  }, [saveState]);
  const retry = c.status === "PARTIAL" || c.status === "FAILED";

  return (
    <div className="grid gap-10 xl:grid-cols-[1fr_1fr]">
      <div className="grid content-start gap-8">
        <form action={saveAction} className="grid gap-4">
          <input type="hidden" name="id" value={c.id} />
          <fieldset disabled={!editable} className="grid gap-4 disabled:opacity-60">
            <Field label="Konu satırı">
              <input name="subject" required defaultValue={c.subject} className={`${inputCls} font-text text-lg`} />
            </Field>
            <Field label="Ön metin (isteğe bağlı)" hint="Gelen kutusunda konunun yanında görünen kısa satır.">
              <input name="preheader" defaultValue={c.preheader ?? ""} className={inputCls} />
            </Field>
            <Field label="Metin" hint="Düz metin. Boş satır bırakınca yeni paragraf başlar.">
              <textarea name="body" rows={10} defaultValue={c.body} className={`${inputCls} font-text text-base leading-relaxed`} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-[180px_1fr]">
              <Field label="Düğme yazısı">
                <input name="ctaLabel" defaultValue={c.ctaLabel ?? ""} placeholder="Sayıyı oku" className={inputCls} />
              </Field>
              <Field label="Düğme bağlantısı">
                <input name="ctaUrl" defaultValue={c.ctaUrl ?? ""} placeholder="https://kok-fanzin.vercel.app/sayilar/3" className={inputCls} />
              </Field>
            </div>
          </fieldset>
          {editable ? (
            <div className="flex flex-wrap items-center gap-3">
              <SubmitButton>Taslağı kaydet</SubmitButton>
              <FormMessage state={saveState} />
            </div>
          ) : null}
        </form>

        <section className="grid gap-3 border-t border-jet pt-6">
          <h2 className="text-[11px] font-bold uppercase tracking-[0.15em]">1 · Kendine dene</h2>
          <p className="text-sm text-jet/60">Önce kaydedip kendine bir deneme gönder; abonelere gitmez, kayda geçmez.</p>
          <form action={testAction} className="flex flex-wrap gap-2">
            <input type="hidden" name="id" value={c.id} />
            <input name="to" type="email" defaultValue={adminEmail} className={`${inputCls} max-w-xs`} />
            <button disabled={!ready || testPending} className={btnCls}>
              {testPending ? "Gönderiliyor…" : "Deneme gönder"}
            </button>
          </form>
          <FormMessage state={testState} />
        </section>

        {editable || retry ? (
          <section className="grid gap-3 border-t border-jet pt-6">
            <h2 className="text-[11px] font-bold uppercase tracking-[0.15em]">2 · {retry ? "Gitmeyenlere tekrar dene" : "Herkese gönder"}</h2>
            <p className="text-sm text-jet/60">
              {retry
                ? "Yalnızca henüz ulaşmamış aktif abonelere gönderilir; bir kişiye iki kez gitmez."
                : `Listedeki ${activeCount} aktif aboneye aynı anda gider. Gönderildikten sonra bülten düzenlenemez.`}
            </p>
            <form
              action={sendAction}
              onSubmit={(e) => {
                const msg = retry
                  ? "Gitmeyen abonelere tekrar gönderilsin mi?"
                  : `"${c.subject}" ${activeCount} aboneye şimdi gönderilecek. Bu işlem geri alınamaz. Emin misiniz?`;
                if (!confirm(msg)) e.preventDefault();
              }}
            >
              <input type="hidden" name="id" value={c.id} />
              <button disabled={!ready || sending || activeCount === 0} className={`${btnPrimary} px-8 py-3 text-sm`}>
                {sending ? "Gönderiliyor… sayfayı kapatmayın" : retry ? "Gitmeyenlere gönder" : `Herkese gönder (${activeCount})`}
              </button>
            </form>
            <FormMessage state={sendState} />
            {!ready ? <p className="text-xs text-jet/50">Mail servisi ayarlanınca etkinleşir.</p> : null}
          </section>
        ) : null}
      </div>

      <div className="xl:sticky xl:top-8 xl:self-start">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-[11px] font-bold uppercase tracking-[0.15em]">Önizleme</h2>
          <a href={`/api/admin/bulten-onizleme?id=${c.id}`} target="_blank" className="text-xs text-kok underline">
            Yeni sekmede aç
          </a>
        </div>
        <iframe
          key={`${previewKey}-${c.updatedAt.toString()}`}
          src={`/api/admin/bulten-onizleme?id=${c.id}&v=${previewKey}`}
          title="E-posta önizlemesi"
          sandbox=""
          className="h-[720px] w-full border border-jet bg-paper"
        />
      </div>
    </div>
  );
}
