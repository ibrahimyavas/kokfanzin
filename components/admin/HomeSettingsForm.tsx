"use client";

import { useActionState, useState } from "react";
import { saveHomeSettings, type FormState } from "@/app/admin/actions";
import { Field, FormMessage, inputCls, SubmitButton } from "./ui";

const toLocal = (d?: Date | string | null) => {
  if (!d) return "";
  const x = new Date(d);
  return new Date(x.getTime() - x.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

type Props = {
  value: {
    featuredType: "AUTO" | "ISSUE" | "ARTICLE";
    featuredIssueId: string | null;
    featuredArticleId: string | null;
    featuredLabel: string | null;
    countdownTitle: string | null;
    countdownText: string | null;
    countdownAt: Date | null;
  };
  issues: { id: string; number: number; title: string; status: string }[];
  articles: { id: string; title: string; status: string }[];
};

const OPTIONS = [
  { v: "AUTO", t: "Yok", d: "Öne çıkan alan gösterilmez; sayfa kart şeridiyle açılır" },
  { v: "ARTICLE", t: "Bir yazı", d: "Seçtiğiniz yazı en üstte büyük görünür" },
  { v: "ISSUE", t: "Bir sayı", d: "Seçtiğiniz sayı kapağıyla en üstte görünür" },
] as const;

export default function HomeSettingsForm({ value, issues, articles }: Props) {
  const [state, action] = useActionState<FormState, FormData>(saveHomeSettings, null);
  const [type, setType] = useState(value.featuredType);
  const [clear, setClear] = useState(false);

  return (
    <form action={action} className="grid max-w-3xl gap-10">
      <section className="grid gap-4">
        <h2 className="border-b border-jet pb-2 text-[11px] font-bold uppercase tracking-[0.15em]">Öne çıkan (sayfanın en üstü)</h2>
        <p className="text-sm text-jet/60">
          Seçim yaparsanız ana sayfanın en üstünde büyük bir alan açılır; altında son yazılar şeridi devam eder. &quot;Yok&quot; seçiliyken bu alan hiç görünmez.
        </p>
        <input type="hidden" name="featuredType" value={type} />
        <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Öne çıkan türü">
          {OPTIONS.map((o) => (
            <button
              type="button"
              key={o.v}
              role="radio"
              aria-checked={type === o.v}
              onClick={() => setType(o.v)}
              className={`border p-3 text-left ${type === o.v ? "border-kok bg-kok text-ivory" : "border-jet bg-paper hover:bg-ivory-dim"}`}
            >
              <span className="block text-sm font-bold uppercase tracking-[0.1em]">{o.t}</span>
              <span className="mt-1 block text-xs opacity-80">{o.d}</span>
            </button>
          ))}
        </div>

        {type === "ARTICLE" ? (
          <Field label="Yazı">
            <select name="featuredArticleId" defaultValue={value.featuredArticleId ?? ""} className={inputCls}>
              <option value="">— Seçin —</option>
              {articles.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.title}{a.status === "DRAFT" ? " (taslak, sitede görünmez)" : ""}
                </option>
              ))}
            </select>
          </Field>
        ) : null}
        {type === "ISSUE" ? (
          <Field label="Sayı">
            <select name="featuredIssueId" defaultValue={value.featuredIssueId ?? ""} className={inputCls}>
              <option value="">— Seçin —</option>
              {issues.map((i) => (
                <option key={i.id} value={i.id}>
                  Sayı {i.number} — {i.title}{i.status === "DRAFT" ? " (taslak, sitede görünmez)" : ""}
                </option>
              ))}
            </select>
          </Field>
        ) : null}
        {type !== "AUTO" ? (
          <Field label="Üst etiket (isteğe bağlı)" hint="Başlığın üstünde görünür. Boşsa 'Öne çıkan' yazar. Örn: Editörün seçimi">
            <input name="featuredLabel" defaultValue={value.featuredLabel ?? ""} className={inputCls} />
          </Field>
        ) : null}
      </section>

      <section className="grid gap-4">
        <h2 className="border-b border-jet pb-2 text-[11px] font-bold uppercase tracking-[0.15em]">Yeni sayıya geri sayım</h2>
        <p className="text-sm text-jet/60">
          Tarih girilmezse ya da tarih geçtiyse ziyaretçiler geri sayımı görmez.
        </p>
        <fieldset disabled={clear} className="grid gap-4 disabled:opacity-40">
          <Field label="Çıkış tarihi ve saati">
            <input type="datetime-local" name="countdownAt" defaultValue={toLocal(value.countdownAt)} className={inputCls} />
          </Field>
          <Field label="Başlık" hint="Boşsa 'Yeni sayı geliyor' yazar. Örn: Sayı 3: Su">
            <input name="countdownTitle" defaultValue={value.countdownTitle ?? ""} className={`${inputCls} font-text text-lg`} />
          </Field>
          <Field label="Kısa not (isteğe bağlı)">
            <input name="countdownText" defaultValue={value.countdownText ?? ""} className={inputCls} />
          </Field>
        </fieldset>
        {value.countdownAt ? (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="countdownClear" checked={clear} onChange={(e) => setClear(e.target.checked)} className="h-4 w-4 accent-[var(--color-kok)]" />
            Geri sayımı kaldır
          </label>
        ) : null}
      </section>

      <div className="grid gap-3">
        <FormMessage state={state} />
        <div>
          <SubmitButton />
        </div>
      </div>
    </form>
  );
}
