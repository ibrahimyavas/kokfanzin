"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Goz } from "./motifs";

export type CarouselItem = {
  id: string;
  slug: string;
  title: string;
  cover: string | null;
  authors: string;
  meta: string;
  excerpt?: string | null;
  format: "TEXT" | "PHOTO" | "PDF";
  badge?: string | null;
};

const FORMAT_LABEL = { TEXT: "Oku", PHOTO: "Fotoğraflara bak", PDF: "PDF'i aç" } as const;
const INTERVAL = 6000;

/**
 * Son yazılar: açılır dilimler. Bir panel geniş açık durur, diğerleri dar dikey dilimlerdir.
 * Kendiliğinden ilerler (altta süre çubuğu), üzerine gelince ya da dilime dokununca o yazı açılır.
 * Telefonda dilimler dikey sıralanır.
 */
export default function ArticleCarousel({ items }: { items: CarouselItem[] }) {
  const n = items.length;
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const go = useCallback((dir: number) => setActive((a) => (a + dir + n) % n), [n]);

  useEffect(() => {
    setReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  useEffect(() => {
    if (paused || reduced || n < 2) return;
    const t = setTimeout(() => go(1), INTERVAL);
    return () => clearTimeout(t);
  }, [paused, reduced, n, go, active]);

  // Fareyle dilimin üzerinde kısa süre durulunca açılır (hızlı geçişlerde titremesin)
  const hoverSelect = (i: number) => {
    if (hoverTimer.current) clearTimeout(hoverTimer.current);
    hoverTimer.current = setTimeout(() => setActive(i), 140);
  };

  if (!n) return null;

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Son yazılar"
      className="relative bg-jet pb-14 pt-10 text-ivory sm:pb-20 sm:pt-14"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => {
        setPaused(false);
        if (hoverTimer.current) clearTimeout(hoverTimer.current);
      }}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowDown") go(1);
        if (e.key === "ArrowLeft" || e.key === "ArrowUp") go(-1);
      }}
    >
      <div className="mx-auto max-w-6xl px-4">
        <div className="mb-8 flex items-end justify-between gap-4">
          <h2 className="font-ui text-sm font-bold uppercase tracking-[0.2em]">Son yazılar</h2>
          <Link href="/arsiv" className="font-ui text-xs font-bold uppercase tracking-[0.12em] text-kok-light hover:text-ivory">
            Tüm arşiv →
          </Link>
        </div>

        <div className="flex h-[min(78vh,640px)] flex-col gap-2 md:h-[600px] md:flex-row md:gap-3" role="tablist" aria-orientation="horizontal">
          {items.map((it, i) => {
            const on = i === active;
            return (
              <div
                key={it.id}
                role="tab"
                aria-selected={on}
                aria-label={it.title}
                tabIndex={on ? 0 : -1}
                onMouseEnter={() => hoverSelect(i)}
                onFocus={() => setActive(i)}
                onClick={() => !on && setActive(i)}
                className={`group relative min-h-0 min-w-0 cursor-pointer overflow-hidden border border-ivory/10 bg-kok transition-[flex-grow,flex-basis,border-color] duration-700 ease-[cubic-bezier(.22,.8,.24,1)] motion-reduce:transition-none ${
                  on ? "flex-[12_1_0%] cursor-default border-ivory/25" : "flex-[1_1_0%] hover:border-ivory/40"
                }`}
              >
                <Media item={it} active={on} />
                {/* Karartma: kapalı dilimlerde daha koyu, açık panelde alttan geçiş */}
                <div
                  className={`pointer-events-none absolute inset-0 transition-opacity duration-700 ${
                    on ? "bg-[linear-gradient(to_top,rgba(43,43,43,.88)_0%,rgba(43,43,43,.25)_45%,transparent_70%)]" : "bg-jet/45 group-hover:bg-jet/25"
                  }`}
                />

                {/* Kapalı dilim: dikey başlık */}
                <span
                  aria-hidden
                  className={`pointer-events-none absolute bottom-4 left-1/2 hidden -translate-x-1/2 whitespace-nowrap font-ui text-[11px] font-bold uppercase tracking-[0.2em] text-ivory/80 transition-opacity duration-300 [writing-mode:vertical-rl] rotate-180 md:block ${
                    on ? "opacity-0" : "opacity-100"
                  }`}
                >
                  {String(i + 1).padStart(2, "0")} · {it.title.length > 28 ? `${it.title.slice(0, 26)}…` : it.title}
                </span>
                <span
                  aria-hidden
                  className={`pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 truncate pr-4 font-text text-lg text-ivory/90 md:hidden ${on ? "opacity-0" : ""}`}
                >
                  {it.title}
                </span>

                {/* Açık panel: metin */}
                {on ? (
                  <div key={`txt-${it.id}`} className="absolute inset-x-0 bottom-0 p-6 sm:p-8">
                    {it.badge ? (
                      <p className="slice-in mb-2 font-ui text-[11px] font-bold uppercase tracking-[0.2em] text-kok-light" style={{ animationDelay: "120ms" }}>
                        {it.badge}
                      </p>
                    ) : null}
                    <h3 className="slice-in max-w-xl font-text text-3xl leading-[1.05] sm:text-4xl" style={{ animationDelay: "180ms" }}>
                      <Link href={`/yazi/${it.slug}`} className="hover:text-kok-light">
                        {it.title}
                      </Link>
                    </h3>
                    <p className="slice-in mt-2 font-ui text-xs text-ivory/65" style={{ animationDelay: "260ms" }}>
                      {it.authors}
                      {it.meta ? ` · ${it.meta}` : ""}
                    </p>
                    {it.excerpt ? (
                      <p className="slice-in mt-3 max-w-md font-ui text-[15px] leading-relaxed text-ivory/90 line-clamp-2" style={{ animationDelay: "340ms" }}>
                        {it.excerpt}
                      </p>
                    ) : null}
                    <Link
                      href={`/yazi/${it.slug}`}
                      className="slice-in mt-5 inline-flex items-center gap-2 border border-ivory bg-ivory px-5 py-2.5 font-ui text-sm font-bold text-jet transition-colors hover:border-kok hover:bg-kok hover:text-ivory"
                      style={{ animationDelay: "420ms" }}
                    >
                      {FORMAT_LABEL[it.format]} <span aria-hidden>→</span>
                    </Link>
                  </div>
                ) : null}

                {/* Süre çubuğu */}
                {on && !reduced && n > 1 ? (
                  <div className="absolute inset-x-0 bottom-0 h-[3px] bg-ivory/15">
                    <div
                      key={`bar-${active}-${paused}`}
                      className="h-full origin-left bg-kok-light"
                      style={{ animation: paused ? "none" : `slice-bar ${INTERVAL}ms linear forwards`, transform: paused ? "scaleX(0)" : undefined }}
                    />
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function Media({ item, active }: { item: CarouselItem; active: boolean }) {
  if (item.cover) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={item.cover}
        alt=""
        draggable={false}
        className={`absolute inset-0 h-full w-full select-none object-cover transition-transform duration-[1400ms] ease-out ${active ? "slice-kenburns" : "scale-110"}`}
      />
    );
  }
  return (
    <div className="absolute inset-0 bg-kok">
      <Goz className={`absolute -right-20 -top-20 h-[520px] w-[520px] text-jet/25 ${active ? "slice-kenburns" : ""}`} />
      <span className="absolute left-6 top-4 font-text text-[9rem] leading-none text-ivory/15">{item.title.slice(0, 1)}</span>
    </div>
  );
}
