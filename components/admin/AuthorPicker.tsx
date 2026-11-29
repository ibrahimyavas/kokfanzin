"use client";

import { useEffect, useRef, useState, useTransition, type Dispatch, type SetStateAction } from "react";
import { addAuthorFromPicker } from "@/app/admin/actions";
import { btnCls, Field, FormMessage, inputCls, labelCls } from "./ui";

export type AuthorOption = { id: string; name: string };

export default function AuthorPicker({
  authors, selected, setSelected, onAuthorAdded, name = "authorIds", ownAuthorId,
}: {
  authors: AuthorOption[];
  selected: string[];
  setSelected: Dispatch<SetStateAction<string[]>>;
  onAuthorAdded?: (author: AuthorOption) => void;
  name?: string;
  ownAuthorId?: string | null;
}) {
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; message: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const nameInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (adding) nameInput.current?.focus();
  }, [adding]);

  function create() {
    if (!onAuthorAdded || pending || !newName.trim()) return;
    setMessage(null);
    startTransition(async () => {
      try {
        const result = await addAuthorFromPicker(newName);
        if (!result.ok) {
          setMessage(result);
          return;
        }
        onAuthorAdded(result.author);
        setSelected((ids) => [...ids, result.author.id]);
        setNewName("");
        setAdding(false);
        setMessage({ ok: true, message: `${result.author.name} yazar listesine eklendi ve seçildi.` });
      } catch {
        setMessage({ ok: false, message: "Yazar kaydedilemedi. Tekrar deneyin." });
      }
    });
  }

  return (
    <fieldset className="grid gap-2">
      <legend className={labelCls}>Yazar(lar)</legend>
      <div className="max-h-56 overflow-auto border border-jet bg-paper p-2">
        {authors.map((author) => (
          <label key={author.id} className="flex min-h-8 items-center gap-2 px-1 py-1 font-ui text-sm hover:bg-ivory-dim">
            <input
              type="checkbox"
              name={name}
              value={author.id}
              checked={selected.includes(author.id) || author.id === ownAuthorId}
              disabled={author.id === ownAuthorId}
              onChange={(e) => setSelected((ids) => e.target.checked ? [...ids, author.id] : ids.filter((id) => id !== author.id))}
              className="h-4 w-4 accent-[var(--color-kok)]"
            />
            {author.name}
          </label>
        ))}
        {!authors.length ? <p className="p-2 font-ui text-xs text-jet/60">Henüz yazar yok.</p> : null}
      </div>
      {onAuthorAdded && (
        adding ? (
          <div className="grid gap-2 border border-jet/30 bg-paper p-3">
            <Field label="Yeni yazarın adı veya mahlası">
              <input
                ref={nameInput}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    create();
                  }
                }}
                disabled={pending}
                maxLength={300}
                className={inputCls}
              />
            </Field>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={create} disabled={pending || !newName.trim()} className={btnCls}>
                {pending ? "Kaydediliyor…" : "Yazarı kaydet"}
              </button>
              <button type="button" onClick={() => { setAdding(false); setNewName(""); setMessage(null); }} disabled={pending} className={btnCls}>Vazgeç</button>
            </div>
          </div>
        ) : (
          <button type="button" className={`${btnCls} justify-self-start`} onClick={() => { setAdding(true); setMessage(null); }}>
            + Yeni yazar ekle
          </button>
        )
      )}
      <FormMessage state={message} />
    </fieldset>
  );
}
