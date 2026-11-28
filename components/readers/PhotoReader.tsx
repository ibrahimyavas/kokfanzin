"use client";

import { useCallback, useEffect, useState } from "react";

/** Fotoğraf yazıları: dikey akış + tam ekran, klavye/kaydırma ile gezilebilen görüntüleyici. */
export default function PhotoReader({ images, captions = [], title }: { images: string[]; captions?: string[]; title: string }) {
  const [open, setOpen] = useState<number | null>(null);
  const [touchX, setTouchX] = useState<number | null>(null);
  const prev = useCallback(() => setOpen((i) => (i === null ? i : (i - 1 + images.length) % images.length)), [images.length]);
  const next = useCallback(() => setOpen((i) => (i === null ? i : (i + 1) % images.length)), [images.length]);

  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
      if (e.key === "ArrowLeft") prev();
      if (e.key === "ArrowRight") next();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, prev, next]);

  return (
    <>
      <div className="grid gap-10">
        {images.map((src, i) => (
          <figure key={src + i}>
            <button
              onClick={() => setOpen(i)}
              className="block w-full cursor-zoom-in border border-jet bg-jet"
              aria-label={`${i + 1}. fotoğrafı büyüt`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={src}
                alt={captions[i] || `${title} — ${i + 1}`}
                loading={i < 2 ? "eager" : "lazy"}
                className="mx-auto max-h-[85vh] w-auto"
              />
            </button>
            <figcaption className="mt-2 flex justify-between gap-4 font-ui text-xs uppercase tracking-[0.12em] text-jet/60">
              <span className="font-text text-base normal-case tracking-normal text-jet/80">{captions[i]}</span>
              <span className="shrink-0">
                {String(i + 1).padStart(2, "0")} / {String(images.length).padStart(2, "0")}
              </span>
            </figcaption>
          </figure>
        ))}
      </div>

      {open !== null ? (
        <div
          className="fixed inset-0 z-[90] flex flex-col bg-jet text-ivory"
          onTouchStart={(e) => setTouchX(e.touches[0].clientX)}
          onTouchEnd={(e) => {
            if (touchX === null) return;
            const dx = e.changedTouches[0].clientX - touchX;
            if (Math.abs(dx) > 50) (dx > 0 ? prev : next)();
            setTouchX(null);
          }}
        >
          <div className="flex items-center justify-between border-b border-ivory/20 px-4 py-3 font-ui text-xs uppercase tracking-[0.12em]">
            <span>
              {open + 1} / {images.length}
            </span>
            <button onClick={() => setOpen(null)} className="border border-ivory px-3 py-1 hover:bg-ivory hover:text-jet">
              Kapat ✕
            </button>
          </div>
          <div className="relative flex flex-1 items-center justify-center overflow-hidden p-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={images[open]} alt={captions[open] || ""} className="max-h-full max-w-full object-contain" />
            <button onClick={prev} aria-label="Önceki" className="absolute left-0 top-0 h-full w-1/4 text-left text-5xl opacity-0 hover:opacity-100 sm:pl-6">
              ‹
            </button>
            <button onClick={next} aria-label="Sonraki" className="absolute right-0 top-0 h-full w-1/4 text-right text-5xl opacity-0 hover:opacity-100 sm:pr-6">
              ›
            </button>
          </div>
          {captions[open] ? <p className="px-4 pb-5 text-center font-text text-lg">{captions[open]}</p> : null}
        </div>
      ) : null}
    </>
  );
}
