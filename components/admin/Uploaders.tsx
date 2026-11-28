"use client";

import { useRef, useState } from "react";
import { btnCls, labelCls, uploadFile } from "./ui";

/** Tek görsel (kapak, yazar fotoğrafı). Değer gizli input ile forma gider. */
export function ImageUpload({ name, label, defaultValue }: { name: string; label: string; defaultValue?: string | null }) {
  const [url, setUrl] = useState(defaultValue ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const ref = useRef<HTMLInputElement>(null);

  return (
    <div>
      <span className={labelCls}>{label}</span>
      <input type="hidden" name={name} value={url} />
      <div className="flex items-start gap-3">
        <div className="flex h-28 w-24 shrink-0 items-center justify-center border border-jet bg-ivory-dim">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {url ? <img src={url} alt="" className="h-full w-full object-cover" /> : <span className="font-ui text-[10px] uppercase text-jet/40">Yok</span>}
        </div>
        <div className="flex flex-col gap-2">
          <button type="button" className={btnCls} disabled={busy} onClick={() => ref.current?.click()}>
            {busy ? "Yükleniyor…" : url ? "Değiştir" : "Görsel yükle"}
          </button>
          {url ? (
            <button type="button" className={btnCls} onClick={() => setUrl("")}>
              Kaldır
            </button>
          ) : null}
          {err ? <span className="font-ui text-xs text-red-800">{err}</span> : null}
        </div>
      </div>
      <input
        ref={ref}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          setBusy(true);
          setErr(null);
          try { setUrl(await uploadFile(f, "image")); } catch (x) { setErr((x as Error).message); }
          setBusy(false);
          e.target.value = "";
        }}
      />
    </div>
  );
}

/** Çoklu fotoğraf: sıralanabilir, her birine açıklama yazılabilir. */
export function ImagesUpload({ defaultImages = [], defaultCaptions = [] }: { defaultImages?: string[]; defaultCaptions?: string[] }) {
  const [items, setItems] = useState(defaultImages.map((url, i) => ({ url, caption: defaultCaptions[i] ?? "" })));
  const [busy, setBusy] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const ref = useRef<HTMLInputElement>(null);

  const move = (i: number, d: -1 | 1) =>
    setItems((xs) => {
      const j = i + d;
      if (j < 0 || j >= xs.length) return xs;
      const c = [...xs];
      [c[i], c[j]] = [c[j], c[i]];
      return c;
    });

  async function add(files: FileList) {
    setErr(null);
    const list = Array.from(files);
    setBusy(list.length);
    for (const f of list) {
      try {
        const url = await uploadFile(f, "image");
        setItems((xs) => [...xs, { url, caption: "" }]);
      } catch (x) {
        setErr(`${f.name}: ${(x as Error).message}`);
      }
      setBusy((n) => n - 1);
    }
  }

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <span className={labelCls}>Fotoğraflar ({items.length})</span>
        <button type="button" className={btnCls} disabled={busy > 0} onClick={() => ref.current?.click()}>
          {busy ? `${busy} dosya yükleniyor…` : "+ Fotoğraf ekle"}
        </button>
      </div>
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          if (e.dataTransfer.files.length) add(e.dataTransfer.files);
        }}
        className="grid gap-3 border border-dashed border-jet/40 p-3"
      >
        {items.length === 0 ? <p className="py-8 text-center font-ui text-xs uppercase tracking-[0.1em] text-jet/50">Fotoğrafları buraya sürükleyin</p> : null}
        {items.map((it, i) => (
          <div key={it.url + i} className="grid grid-cols-[96px_1fr_auto] items-start gap-3 border border-jet bg-paper p-2">
            <input type="hidden" name="images" value={it.url} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={it.url} alt="" className="h-24 w-24 object-cover" />
            <textarea
              name="imageCaptions"
              value={it.caption}
              onChange={(e) => setItems((xs) => xs.map((x, k) => (k === i ? { ...x, caption: e.target.value } : x)))}
              rows={3}
              placeholder={`${i + 1}. fotoğraf açıklaması (isteğe bağlı)`}
              className="w-full border border-jet/40 px-2 py-1 font-text text-base focus:border-kok focus:outline-none"
            />
            <div className="flex flex-col gap-1">
              <button type="button" className="border border-jet px-2 font-ui text-xs" onClick={() => move(i, -1)} aria-label="Yukarı">↑</button>
              <button type="button" className="border border-jet px-2 font-ui text-xs" onClick={() => move(i, 1)} aria-label="Aşağı">↓</button>
              <button type="button" className="border border-jet px-2 font-ui text-xs hover:bg-red-800 hover:text-white" onClick={() => setItems((xs) => xs.filter((_, k) => k !== i))} aria-label="Sil">✕</button>
            </div>
          </div>
        ))}
      </div>
      {err ? <p className="mt-2 font-ui text-xs text-red-800">{err}</p> : null}
      <input ref={ref} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { if (e.target.files) add(e.target.files); e.target.value = ""; }} />
    </div>
  );
}

/** PDF yükleme. */
export function PdfUpload({ name = "pdfUrl", label = "PDF dosyası", defaultValue }: { name?: string; label?: string; defaultValue?: string | null }) {
  const [url, setUrl] = useState(defaultValue ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div>
      <span className={labelCls}>{label}</span>
      <input type="hidden" name={name} value={url} />
      <div className="flex flex-wrap items-center gap-3 border border-jet bg-paper p-3">
        <span className="font-ui text-sm">
          {url ? (
            <a href={url} target="_blank" rel="noopener" className="text-kok underline">
              {decodeURIComponent(url.split("/").pop() ?? "PDF")}
            </a>
          ) : (
            <span className="text-jet/50">Henüz PDF yok</span>
          )}
        </span>
        <div className="ml-auto flex gap-2">
          <button type="button" className={btnCls} disabled={busy} onClick={() => ref.current?.click()}>
            {busy ? "Yükleniyor…" : url ? "Değiştir" : "PDF yükle"}
          </button>
          {url ? <button type="button" className={btnCls} onClick={() => setUrl("")}>Kaldır</button> : null}
        </div>
      </div>
      {err ? <p className="mt-1 font-ui text-xs text-red-800">{err}</p> : null}
      <input
        ref={ref}
        type="file"
        accept="application/pdf"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          setBusy(true);
          setErr(null);
          try { setUrl(await uploadFile(f, "pdf")); } catch (x) { setErr((x as Error).message); }
          setBusy(false);
          e.target.value = "";
        }}
      />
    </div>
  );
}
