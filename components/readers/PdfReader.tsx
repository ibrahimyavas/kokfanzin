"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";

const PDFJS_URL = "/pdf.min.mjs";

type Mode = "akis" | "tek" | "cift";

/** Çift sayfa düzeninde kapak tek başına durur: [1] [2,3] [4,5] … */
function spreadOf(page: number, total: number): number[] {
  if (page <= 1) return [1];
  const left = page % 2 === 0 ? page : page - 1;
  return [left, left + 1].filter((n) => n <= total);
}

/**
 * PDF okuyucu (pdf.js): kaydırmalı akış, tek sayfa ya da dergi gibi çift sayfa görünümü,
 * tam ekran ve indirme. Akış görünümünde sayfalar ekrana yaklaştıkça çizilir.
 */
export default function PdfReader({ url, title }: { url: string; title: string }) {
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [error, setError] = useState(false);
  const [mode, setMode] = useState<Mode>("akis");
  const [page, setPage] = useState(1);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const pdfjs = (await import(/* webpackIgnore: true */ PDFJS_URL)) as typeof import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
        const d = await pdfjs.getDocument({ url, isEvalSupported: false }).promise;
        if (!cancelled) setDoc(d);
      } catch {
        if (!cancelled) setError(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [url]);

  useEffect(() => {
    if (window.matchMedia("(min-width: 900px)").matches) setMode("cift");
  }, []);

  const total = doc?.numPages ?? 0;
  const shown = mode === "cift" ? spreadOf(page, total) : [page];

  const go = useCallback(
    (dir: 1 | -1) => {
      setPage((p) => {
        let n: number;
        if (mode === "cift") {
          const left = spreadOf(p, total)[0];
          n = dir === 1 ? (left === 1 ? 2 : left + 2) : left === 2 ? 1 : left - 2;
        } else n = p + dir;
        return Math.min(Math.max(1, n), Math.max(1, total));
      });
    },
    [mode, total],
  );

  useEffect(() => {
    if (mode === "akis") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [mode, go]);

  const fullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else box.current?.requestFullscreen?.();
  };

  const btn = "border border-jet px-3 py-1.5 hover:bg-jet hover:text-ivory disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-jet";
  const active = "bg-jet text-ivory";

  return (
    <div ref={box} className="border border-jet bg-ivory-dim [&:fullscreen]:overflow-auto">
      <div className="sticky top-[60px] z-10 flex flex-wrap items-center justify-between gap-2 border-b border-jet bg-ivory px-3 py-2 font-ui text-xs font-bold uppercase tracking-[0.1em] [:fullscreen_&]:top-0">
        <div className="flex gap-1" role="group" aria-label="Görünüm">
          <button className={`${btn} ${mode === "akis" ? active : ""}`} onClick={() => setMode("akis")}>Akış</button>
          <button className={`${btn} ${mode === "tek" ? active : ""}`} onClick={() => setMode("tek")}>Tek</button>
          <button className={`${btn} ${mode === "cift" ? active : ""}`} onClick={() => setMode("cift")}>Çift</button>
        </div>
        {mode !== "akis" && total ? (
          <div className="flex items-center gap-2">
            <button className={btn} onClick={() => go(-1)} disabled={shown[0] <= 1} aria-label="Önceki sayfa">‹</button>
            <span className="min-w-[5.5em] text-center tabular-nums">
              {shown.join("–")} / {total}
            </span>
            <button className={btn} onClick={() => go(1)} disabled={shown[shown.length - 1] >= total} aria-label="Sonraki sayfa">›</button>
          </div>
        ) : (
          <span className="tabular-nums">{total ? `${total} sayfa` : "Yükleniyor…"}</span>
        )}
        <div className="flex gap-1">
          <button className={btn} onClick={fullscreen}>Tam ekran</button>
          <a className={btn} href={url} download target="_blank" rel="noopener">İndir</a>
        </div>
      </div>

      {error ? (
        <p className="p-6 font-text text-lg">
          PDF burada açılamadı.{" "}
          <a className="text-kok underline" href={url} target="_blank" rel="noopener">
            Yeni sekmede aç
          </a>
          .
        </p>
      ) : !doc ? (
        <div className="flex h-[60vh] items-center justify-center font-ui text-xs uppercase tracking-[0.12em]">PDF yükleniyor…</div>
      ) : mode === "akis" ? (
        <div className="mx-auto grid max-w-3xl gap-5 p-3 sm:p-6">
          {Array.from({ length: total }, (_, i) => (
            <PdfPage key={i} doc={doc} n={i + 1} title={title} lazy />
          ))}
        </div>
      ) : (
        <div className={`mx-auto grid gap-0 p-3 sm:p-6 ${shown.length === 2 ? "max-w-6xl grid-cols-2" : "max-w-3xl grid-cols-1"}`}>
          {shown.map((n) => (
            <PdfPage key={`${mode}-${n}`} doc={doc} n={n} title={title} />
          ))}
        </div>
      )}
    </div>
  );
}

function PdfPage({ doc, n, title, lazy = false }: { doc: PDFDocumentProxy; n: number; title: string; lazy?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(!lazy);
  const [ratio, setRatio] = useState(1.414);

  useEffect(() => {
    if (!lazy || !wrap.current) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setVisible(true), { rootMargin: "800px" });
    io.observe(wrap.current);
    return () => io.disconnect();
  }, [lazy]);

  useEffect(() => {
    if (!visible) return;
    let task: { cancel: () => void; promise: Promise<unknown> } | null = null;
    let cancelled = false;
    (async () => {
      const p = await doc.getPage(n);
      const c = canvas.current;
      const w = wrap.current;
      if (cancelled || !c || !w) return;
      const base = p.getViewport({ scale: 1 });
      setRatio(base.height / base.width);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const vp = p.getViewport({ scale: (w.clientWidth / base.width) * dpr });
      c.width = vp.width;
      c.height = vp.height;
      const ctx = c.getContext("2d");
      if (!ctx) return;
      task = p.render({ canvasContext: ctx, viewport: vp, canvas: c } as Parameters<typeof p.render>[0]);
      await task.promise.catch(() => {});
    })();
    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [visible, doc, n]);

  return (
    <div ref={wrap} className="relative w-full border border-jet/30 bg-white" style={{ aspectRatio: `1 / ${ratio}` }}>
      <canvas ref={canvas} className="block h-full w-full" role="img" aria-label={`${title} — sayfa ${n}`} />
      <span className="absolute bottom-1 right-2 font-ui text-[10px] text-jet/40">{n}</span>
    </div>
  );
}
