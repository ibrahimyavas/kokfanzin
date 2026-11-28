"use client";

import type { OrhunSaying } from "@/lib/orhun";

/** Bir Orhun sözünü harf harf (sağdan sola) belirterek yazar. */
export default function OrhunLine({ saying, step = 70, className = "" }: { saying: OrhunSaying; step?: number; className?: string }) {
  const glyphs = Array.from(saying.orhun);
  return (
    <p
      dir="rtl"
      lang="otk"
      title={`${saying.latin} — ${saying.tr}`}
      aria-label={`${saying.latin}: ${saying.tr}`}
      className={`font-orhun leading-relaxed tracking-[0.15em] ${className}`}
    >
      {glyphs.map((g, i) => (
        <span key={i} aria-hidden className="orhun-glyph" style={{ animationDelay: `${i * step}ms` }}>
          {g}
        </span>
      ))}
    </p>
  );
}
