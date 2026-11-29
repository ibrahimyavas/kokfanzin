"use client";

import { useActionState, useState } from "react";
import { saveArticle, saveAuthor, saveIssue, type FormState } from "@/app/admin/actions";
import { articlePublicationLabels, formatIstanbulDateTime, type ArticlePublicationState } from "@/lib/article-publication";
import RichEditor from "./RichEditor";
import { ImageUpload, ImagesUpload, PdfUpload } from "./Uploaders";
import { Field, FormMessage, inputCls, labelCls, SubmitButton } from "./ui";

const toLocal = (d?: Date | string | null) => {
  if (!d) return "";
  const x = new Date(d);
  return new Date(x.getTime() - x.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

type ArticleValue = {
  id?: string;
  title?: string;
  slug?: string;
  excerpt?: string | null;
  format?: "TEXT" | "PHOTO" | "PDF";
  content?: string;
  images?: string[];
  imageCaptions?: string[];
  pdfUrl?: string | null;
  coverImage?: string | null;
  tags?: string[];
  publishedAt?: Date | null;
  position?: number;
  issueId?: string | null;
  authorIds?: string[];
};

const FORMATS = [
  { v: "TEXT", t: "Metin", d: "Editörde yazılan ya da düz metin/.txt olarak aktarılan yazı" },
  { v: "PHOTO", t: "Fotoğraf", d: "Fotoğraf dizisi, kolaj, taranmış sayfalar" },
  { v: "PDF", t: "PDF", d: "Mizanpajlı PDF; sitede sayfa sayfa okunur" },
] as const;

export function ArticleForm({
  value = {},
  issues,
  authors,
  saved,
  canPublish = true,
  ownAuthorId = null,
  readOnly = false,
  publicationState = "DRAFT",
  originalText,
}: {
  value?: ArticleValue;
  issues: { id: string; number: number; title: string }[];
  authors: { id: string; name: string }[];
  saved?: boolean;
  /** Editör/admin: yayın durumu ve tarihi seçilebilir */
  canPublish?: boolean;
  /** Yazar rolü: kendi profili her zaman işaretli kalır */
  ownAuthorId?: string | null;
  readOnly?: boolean;
  publicationState?: ArticlePublicationState;
  originalText?: string;
}) {
  const [state, action] = useActionState<FormState, FormData>(saveArticle, saved ? { ok: true, message: "Kaydedildi." } : null);
  const [format, setFormat] = useState(value.format ?? "TEXT");
  const [selected, setSelected] = useState<string[]>(value.authorIds ?? []);
  const [status, setStatus] = useState(publicationState);
  const [scheduledAt, setScheduledAt] = useState(() => formatIstanbulDateTime(value.publishedAt));

  return (
    <form action={action} className="grid gap-8 lg:grid-cols-[1fr_320px]">
      <fieldset disabled={readOnly} className="contents">
      {value.id ? <input type="hidden" name="id" value={value.id} /> : null}
      <input type="hidden" name="format" value={format} />

      <div className="grid content-start gap-6">
        <Field label="Başlık">
          <input name="title" required defaultValue={value.title} className={`${inputCls} font-text text-2xl`} />
        </Field>
        <Field label="Özet / spot" hint="Kartlarda ve paylaşım önizlemelerinde görünür.">
          <textarea name="excerpt" rows={2} defaultValue={value.excerpt ?? ""} className={`${inputCls} font-text text-lg`} />
        </Field>

        <div>
          <span className={labelCls}>Biçim</span>
          <div className="grid gap-2 sm:grid-cols-3" role="radiogroup">
            {FORMATS.map((f) => (
              <button
                type="button"
                key={f.v}
                role="radio"
                aria-checked={format === f.v}
                onClick={() => setFormat(f.v)}
                className={`border p-3 text-left ${format === f.v ? "border-kok bg-kok text-ivory" : "border-jet bg-paper hover:bg-ivory-dim"}`}
              >
                <span className="block font-ui text-sm font-bold uppercase tracking-[0.1em]">{f.t}</span>
                <span className="mt-1 block font-ui text-xs opacity-80">{f.d}</span>
              </button>
            ))}
          </div>
        </div>

        {format === "PHOTO" ? <ImagesUpload defaultImages={value.images} defaultCaptions={value.imageCaptions} /> : null}
        {format === "PDF" ? <PdfUpload defaultValue={value.pdfUrl} /> : null}

        <RichEditor
          name="content"
          label={format === "TEXT" ? "Metin" : "Giriş metni (isteğe bağlı)"}
          defaultValue={value.content ?? ""}
          originalText={format === "TEXT" ? originalText : undefined}
        />
      </div>

      <aside className="grid content-start gap-5">
        <div className="grid gap-3 border border-jet bg-paper p-4">
          {canPublish ? (
            <>
              <Field label="Durum">
                <select name="status" value={status} onChange={(e) => setStatus(e.target.value as ArticlePublicationState)} className={inputCls}>
                  <option value="DRAFT">Taslak</option>
                  <option value="PUBLISHED">{publicationState === "PUBLISHED" ? "Yayında" : "Hemen yayımla"}</option>
                  <option value="SCHEDULED">Zamanla</option>
                </select>
              </Field>
              {status === "SCHEDULED" ? (
                <Field label="Yayın tarihi (İstanbul saati)">
                  <input type="datetime-local" name="publishedAt" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} required className={inputCls} />
                </Field>
              ) : null}
            </>
          ) : (
            <p className="font-ui text-sm">
              <span className="block text-[11px] font-bold uppercase tracking-[0.12em] text-jet/70">Durum</span>
              {publicationState === "DRAFT" ? "Taslak — editör inceleyip yayımlar" : articlePublicationLabels[publicationState]}
            </p>
          )}
          <FormMessage state={state} />
          <SubmitButton />
        </div>

        <div>
          <span className={labelCls}>Yazar(lar)</span>
          <div className="max-h-56 overflow-auto border border-jet bg-paper p-2">
            {authors.map((a) => (
              <label key={a.id} className="flex items-center gap-2 px-1 py-1 font-ui text-sm hover:bg-ivory-dim">
                <input
                  type="checkbox"
                  name="authorIds"
                  value={a.id}
                  checked={selected.includes(a.id) || a.id === ownAuthorId}
                  disabled={a.id === ownAuthorId}
                  onChange={(e) => setSelected((s) => (e.target.checked ? [...s, a.id] : s.filter((x) => x !== a.id)))}
                  className="h-4 w-4 accent-[var(--color-kok)]"
                />
                {a.name}
              </label>
            ))}
            {authors.length === 0 ? <p className="p-2 font-ui text-xs text-jet/60">Önce Yazarlar bölümünden yazar ekleyin.</p> : null}
          </div>
        </div>

        <Field label="Sayı">
          <select name="issueId" defaultValue={value.issueId ?? ""} className={inputCls}>
            <option value="">— Sayıya bağlı değil —</option>
            {issues.map((i) => (
              <option key={i.id} value={i.id}>Sayı {i.number} — {i.title}</option>
            ))}
          </select>
        </Field>
        <Field label="Sayı içindeki sıra">
          <input type="number" name="position" defaultValue={value.position ?? 0} className={inputCls} />
        </Field>
        <Field label="Etiketler" hint="Virgülle ayırın: şiir, deneme">
          <input name="tags" defaultValue={value.tags?.join(", ")} className={inputCls} />
        </Field>
        <Field label="Adres (slug)" hint="Boş bırakılırsa başlıktan üretilir.">
          <input name="slug" defaultValue={value.slug} className={inputCls} />
        </Field>
        <ImageUpload name="coverImage" label="Kapak görseli" defaultValue={value.coverImage} />
      </aside>
      </fieldset>
    </form>
  );
}

export function IssueForm({
  value = {},
}: {
  value?: { id?: string; number?: number; title?: string; description?: string | null; coverImage?: string | null; pdfUrl?: string | null; status?: string; publishedAt?: Date | null };
}) {
  const [state, action] = useActionState<FormState, FormData>(saveIssue, null);
  return (
    <form action={action} className="grid max-w-3xl gap-5">
      {value.id ? <input type="hidden" name="id" value={value.id} /> : null}
      <div className="grid gap-5 sm:grid-cols-[140px_1fr]">
        <Field label="Sayı no">
          <input type="number" name="number" required min={0} defaultValue={value.number} className={inputCls} />
        </Field>
        <Field label="Başlık / tema">
          <input name="title" required defaultValue={value.title} className={`${inputCls} font-text text-xl`} />
        </Field>
      </div>
      <Field label="Açıklama">
        <textarea name="description" rows={4} defaultValue={value.description ?? ""} className={`${inputCls} font-text text-lg`} />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Durum">
          <select name="status" defaultValue={value.status ?? "DRAFT"} className={inputCls}>
            <option value="DRAFT">Taslak</option>
            <option value="PUBLISHED">Yayında</option>
          </select>
        </Field>
        <Field label="Yayın tarihi">
          <input type="datetime-local" name="publishedAt" defaultValue={toLocal(value.publishedAt)} className={inputCls} />
        </Field>
      </div>
      <ImageUpload name="coverImage" label="Kapak" defaultValue={value.coverImage} />
      <PdfUpload name="pdfUrl" label="Sayının tamamı (PDF, isteğe bağlı)" defaultValue={value.pdfUrl} />
      <FormMessage state={state} />
      <div>
        <SubmitButton />
      </div>
    </form>
  );
}

export function AuthorForm({ value = {} }: { value?: { id?: string; name?: string; bio?: string | null; photo?: string | null } }) {
  const [state, action] = useActionState<FormState, FormData>(saveAuthor, null);
  return (
    <form action={action} className="grid max-w-2xl gap-5">
      {value.id ? <input type="hidden" name="id" value={value.id} /> : null}
      <Field label="Ad / mahlas">
        <input name="name" required defaultValue={value.name} className={`${inputCls} font-text text-xl`} />
      </Field>
      <Field label="Kısa biyografi">
        <textarea name="bio" rows={4} defaultValue={value.bio ?? ""} className={`${inputCls} font-text text-lg`} />
      </Field>
      <ImageUpload name="photo" label="Fotoğraf" defaultValue={value.photo} />
      <FormMessage state={state} />
      <div>
        <SubmitButton />
      </div>
    </form>
  );
}
