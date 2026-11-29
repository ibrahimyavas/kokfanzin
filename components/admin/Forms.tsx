"use client";

import { useActionState, useState } from "react";
import { acceptSubmission, includeSubmissionInIssue, publishIssueArticle, saveArticle, saveAuthor, saveIssue, type FormState, type IssueIntent } from "@/app/admin/actions";
import { articlePublicationLabels, formatIstanbulDateTime, issueIsPublished, type ArticlePublicationState } from "@/lib/article-publication";
import AuthorPicker, { type AuthorOption } from "./AuthorPicker";
import RichEditor from "./RichEditor";
import { ImageUpload, ImagesUpload, PdfUpload } from "./Uploaders";
import { btnCls, Field, FormMessage, inputCls, labelCls, SubmitButton } from "./ui";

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
  issueManaged = false,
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
  issueManaged?: boolean;
  originalText?: string;
}) {
  const [state, action] = useActionState<FormState, FormData>(saveArticle, saved ? { ok: true, message: "Kaydedildi." } : null);
  const [format, setFormat] = useState(value.format ?? "TEXT");
  const [selected, setSelected] = useState<string[]>(value.authorIds ?? []);
  const [addedAuthors, setAddedAuthors] = useState<AuthorOption[]>([]);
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
          {issueManaged ? (
            <p className="font-ui text-sm">Yayın durumu Sayılar bölümünden yönetilir.</p>
          ) : canPublish ? (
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

        <AuthorPicker
          authors={[...addedAuthors, ...authors.filter((author) => !addedAuthors.some((a) => a.id === author.id))]}
          selected={selected}
          setSelected={setSelected}
          ownAuthorId={ownAuthorId}
          onAuthorAdded={canPublish ? (author) => setAddedAuthors((items) => [author, ...items]) : undefined}
        />

        <Field label="Sayı">
          <select name="issueId" defaultValue={value.issueId ?? ""} disabled={issueManaged} className={inputCls}>
            <option value="">— Sayıya bağlı değil —</option>
            {issues.map((i) => (
              <option key={i.id} value={i.id}>Sayı {i.number} — {i.title}</option>
            ))}
          </select>
        </Field>
        <Field label="Sayı içindeki sıra">
          <input type="number" name="position" defaultValue={value.position ?? 0} disabled={issueManaged} className={inputCls} />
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

export type IssueContentOption = { key: string; title: string; authors: string; state: string; editUrl?: string; pdf?: boolean };

type IssueValue = {
  id?: string;
  number?: number;
  title?: string;
  description?: string | null;
  coverImage?: string | null;
  status?: string;
  publishedAt?: Date | null;
  updatedAt?: Date;
};

function NewIssuePdfFields({ draftId, authors, onAuthorAdded }: {
  draftId: string; authors: AuthorOption[]; onAuthorAdded: (author: AuthorOption) => void;
}) {
  const [title, setTitle] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  return (
    <div className="grid gap-3">
      <Field label="Yazı başlığı">
        <input name={`pdfTitle:${draftId}`} value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={300} className={inputCls} />
      </Field>
      <PdfUpload name={`pdfUrl:${draftId}`} />
      <AuthorPicker authors={authors} selected={selected} setSelected={setSelected} onAuthorAdded={onAuthorAdded} name={`pdfAuthors:${draftId}`} />
    </div>
  );
}

export function IssueForm({
  value = {}, options, contents, authors,
}: {
  value?: IssueValue;
  options: IssueContentOption[];
  contents: string[];
  authors: AuthorOption[];
}) {
  const [saveState, action] = useActionState<FormState, FormData>(saveIssue.bind(null, "save"), null);
  const [publishState, publishAction] = useActionState<FormState, FormData>(saveIssue.bind(null, "publish"), null);
  const [withdrawState, withdrawAction] = useActionState<FormState, FormData>(saveIssue.bind(null, "withdraw"), null);
  const [lastAction, setLastAction] = useState<IssueIntent>("save");
  const state = { save: saveState, publish: publishState, withdraw: withdrawState }[lastAction];
  const [selected, setSelected] = useState(contents);
  const [addedAuthors, setAddedAuthors] = useState<AuthorOption[]>([]);
  const authorOptions = [...addedAuthors, ...authors.filter((author) => !addedAuthors.some((a) => a.id === author.id))];
  const [search, setSearch] = useState("");
  const [fields, setFields] = useState({
    number: String(value.number ?? ""),
    title: value.title ?? "",
    description: value.description ?? "",
    publishedAt: formatIstanbulDateTime(value.publishedAt),
  });
  const byKey = new Map(options.map((option) => [option.key, option]));
  const query = search.trim().toLocaleLowerCase("tr");
  const available = options.filter((option) => !selected.includes(option.key) &&
    `${option.title} ${option.authors}`.toLocaleLowerCase("tr").includes(query));
  const live = value.status ? issueIsPublished({ status: value.status, publishedAt: value.publishedAt ?? null }) : false;

  function move(index: number, step: number) {
    const next = [...selected];
    [next[index], next[index + step]] = [next[index + step], next[index]];
    setSelected(next);
  }

  return (
    <form action={action} className="grid max-w-4xl gap-5">
      {value.id ? <input type="hidden" name="id" value={value.id} /> : null}
      {value.updatedAt ? <input type="hidden" name="version" value={value.updatedAt.toISOString()} /> : null}
      <div className="grid gap-5 sm:grid-cols-[140px_1fr]">
        <Field label="Sayı no">
          <input type="number" name="number" required min={0} value={fields.number} onChange={(e) => setFields({ ...fields, number: e.target.value })} className={inputCls} />
        </Field>
        <Field label="Başlık / tema">
          <input name="title" required value={fields.title} onChange={(e) => setFields({ ...fields, title: e.target.value })} className={`${inputCls} font-text text-xl`} />
        </Field>
      </div>
      <Field label="Açıklama">
        <textarea name="description" rows={4} value={fields.description} onChange={(e) => setFields({ ...fields, description: e.target.value })} className={`${inputCls} font-text text-lg`} />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Durum">
          <input value={live ? "Yayında" : value.status === "PUBLISHED" ? "Planlandı" : "Taslak"} readOnly className={inputCls} />
        </Field>
        <Field label="Yayın tarihi (İstanbul saati)" hint={live ? undefined : "Yayımlama düğmesini kullandığınızda bu tarih uygulanır. Boşsa sayı hemen açılır."}>
          <input type="datetime-local" name="publishedAt" value={fields.publishedAt} onChange={(e) => setFields({ ...fields, publishedAt: e.target.value })} readOnly={live} className={inputCls} />
        </Field>
      </div>
      <ImageUpload name="coverImage" label="Kapak" defaultValue={value.coverImage} />

      <fieldset className="grid gap-3 border border-jet p-4">
        <legend className={labelCls}>Sayıdaki yazılar</legend>
        <button
          type="button"
          className={`${btnCls} justify-self-start`}
          onClick={() => {
            const key = `pdf:${crypto.randomUUID()}`;
            setSelected((keys) => [...keys, key]);
          }}
        >
          + Yeni PDF yazısı ekle
        </button>
        <ol className="divide-y divide-jet/20">
          {selected.map((key, index) => {
            const pdfDraftId = key.startsWith("pdf:") ? key.slice(4) : null;
            const item = byKey.get(key);
            if (!pdfDraftId && !item) return null;
            const title = item?.title ?? `PDF yazısı ${index + 1}`;
            return (
              <li key={key} className="grid gap-3 py-3">
                <input type="hidden" name="contents" value={key} />
                <div className="flex flex-wrap items-center gap-2">
                  <span className="mr-auto">
                    {item?.editUrl ? <a href={item.editUrl} className="underline decoration-kok underline-offset-2">{title}</a> : title}
                    {item ? <span className="block text-xs text-jet/70">{[item.pdf ? "PDF" : "", item.authors, item.state].filter(Boolean).join(" · ")}</span> : null}
                  </span>
                  <button type="button" disabled={index === 0} onClick={() => move(index, -1)} aria-label={`${title} üst sıraya`} className={btnCls}>↑</button>
                  <button type="button" disabled={index === selected.length - 1} onClick={() => move(index, 1)} aria-label={`${title} alt sıraya`} className={btnCls}>↓</button>
                  <button type="button" onClick={() => setSelected((keys) => keys.filter((id) => id !== key))} aria-label={`${title} sayıdan çıkar`} className={btnCls}>Çıkar</button>
                </div>
                {pdfDraftId ? (
                  <NewIssuePdfFields
                    draftId={pdfDraftId}
                    authors={authorOptions}
                    onAuthorAdded={(author) => setAddedAuthors((items) => [author, ...items])}
                  />
                ) : null}
              </li>
            );
          })}
        </ol>
        <Field label="Yazılardan seç">
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Başlık veya yazar ara" className={inputCls} />
        </Field>
        <ul className="max-h-56 divide-y divide-jet/20 overflow-auto border border-jet/20 bg-paper px-3">
          {available.map((item) => (
            <li key={item.key} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span>{item.title}<span className="block text-xs text-jet/70">{[item.pdf ? "PDF" : "", item.authors, item.state].filter(Boolean).join(" · ")}</span></span>
              <button type="button" className={btnCls} onClick={() => setSelected((keys) => [...keys, item.key])} aria-label={`${item.title} bu sayıya ${item.key.startsWith("move:") ? "taşı" : "ekle"}`}>
                {item.key.startsWith("move:") ? "Bu sayıya taşı" : "Ekle"}
              </button>
            </li>
          ))}
          {available.length === 0 ? <li className="py-2 text-sm text-jet/70">Eklenebilecek yazı bulunamadı.</li> : null}
        </ul>
      </fieldset>

      <FormMessage state={state} />
      <div className="flex flex-wrap gap-2">
        <SubmitButton onClick={() => setLastAction("save")} className={btnCls}>{value.status === "PUBLISHED" ? "Değişiklikleri kaydet" : "Taslak olarak kaydet"}</SubmitButton>
        <SubmitButton formAction={publishAction} onClick={() => setLastAction("publish")}>{live ? "Seçili yazıları yayımla" : "Sayıyı ve seçili içerikleri yayımla"}</SubmitButton>
        {value.status === "PUBLISHED" ? <SubmitButton formAction={withdrawAction} onClick={() => setLastAction("withdraw")} className={btnCls}>Taslağa al</SubmitButton> : null}
      </div>
    </form>
  );
}

export function IssueArticlePublishForm({ issueId, articleId, title }: {
  issueId: string; articleId: string; title: string;
}) {
  const [state, action] = useActionState<FormState, FormData>(publishIssueArticle, null);
  return (
    <form action={action} aria-label={`${title} yayınlama`} className="ml-auto flex flex-wrap items-center gap-2">
      <input type="hidden" name="issueId" value={issueId} />
      <input type="hidden" name="articleId" value={articleId} />
      <FormMessage state={state} />
      <SubmitButton pendingLabel="Yayımlanıyor…" className={btnCls}>Bu yazıyı yayımla</SubmitButton>
    </form>
  );
}

export function SubmissionPublishForm({ id, issues, upcoming = [], issueId }: {
  id: string;
  issues: { id: string; number: number; title: string }[];
  /** Henüz yayımlanmamış (taslak/planlanmış) sayılar */
  upcoming?: { id: string; number: number; title: string; scheduled: boolean }[];
  issueId: string | null;
}) {
  const [state, action] = useActionState<FormState, FormData>(acceptSubmission, null);
  const [includeState, includeAction] = useActionState<FormState, FormData>(includeSubmissionInIssue, null);
  return (
    <div className="mt-4 grid gap-4 md:grid-cols-2">
      {upcoming.length && !issueId ? (
        <form action={includeAction} className="grid content-start gap-2 border border-kok bg-kok/5 p-3">
          <input type="hidden" name="id" value={id} />
          <p className={labelCls}>Sayıya dahil et</p>
          <p className="text-xs text-jet/60">Taslak yazı olarak sayının içindekilerine eklenir; sayıyı yayımladığınızda sayıyla birlikte ve ayrı bir yazı olarak çıkar.</p>
          <select name="issueId" required defaultValue={upcoming[0]?.id} className={inputCls}>
            {upcoming.map((issue) => (
              <option key={issue.id} value={issue.id}>
                Sayı {issue.number} — {issue.title} ({issue.scheduled ? "planlandı" : "hazırlanıyor"})
              </option>
            ))}
          </select>
          <FormMessage state={includeState} />
          <div><SubmitButton pendingLabel="Ekleniyor…">Sayıya ekle</SubmitButton></div>
        </form>
      ) : null}
      <form action={action} className="grid content-start gap-2 border border-jet/30 p-3">
        <input type="hidden" name="id" value={id} />
        <p className={labelCls}>Hemen yayımla</p>
        {issueId ? null : (
          <Field label="Yayındaki sayı (isteğe bağlı)">
            <select name="issueId" defaultValue="" className={inputCls}>
              <option value="">Bağımsız yayımla</option>
              {issues.map((issue) => <option key={issue.id} value={issue.id}>Sayı {issue.number} — {issue.title}</option>)}
            </select>
          </Field>
        )}
        <FormMessage state={state} />
        <div><SubmitButton pendingLabel="Yayımlanıyor…" className={btnCls}>Kabul et ve yayımla</SubmitButton></div>
      </form>
    </div>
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
