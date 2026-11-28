"use client";

import { useEffect, useState } from "react";

function parts(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { gun: Math.floor(s / 86400), saat: Math.floor((s % 86400) / 3600), dakika: Math.floor((s % 3600) / 60), saniye: s % 60 };
}

/** Yeni sayıya geri sayım. Süre dolunca kendini gizler. */
export default function Countdown({ at, title, text }: { at: string; title?: string | null; text?: string | null }) {
  const target = new Date(at).getTime();
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  if (now !== null && now >= target) return null;
  const p = parts(now === null ? 0 : target - now);
  const cells: [number, string][] = [
    [p.gun, "gün"],
    [p.saat, "saat"],
    [p.dakika, "dakika"],
    [p.saniye, "saniye"],
  ];
  const date = new Date(at).toLocaleString("tr-TR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });

  return (
    <section aria-label="Yeni sayıya geri sayım" className="grid items-center gap-6 border border-jet bg-jet p-6 text-ivory sm:p-8 md:grid-cols-[1fr_auto]">
      <div>
        <p className="font-ui text-xs font-bold uppercase tracking-[0.2em] text-kok-light">Yakında · {date}</p>
        <h2 className="mt-2 font-text text-4xl leading-tight">{title || "Yeni sayı geliyor"}</h2>
        {text ? <p className="mt-2 max-w-xl font-text text-lg text-ivory/75">{text}</p> : null}
      </div>
      <div className="grid grid-cols-4 gap-px bg-ivory/20" role="timer" aria-live="off">
        {cells.map(([v, l]) => (
          <div key={l} className="min-w-[4.5rem] bg-jet px-3 py-3 text-center">
            <span className="block font-text text-4xl tabular-nums leading-none sm:text-5xl" suppressHydrationWarning>
              {now === null ? "–" : String(v).padStart(2, "0")}
            </span>
            <span className="mt-1 block font-ui text-[10px] font-bold uppercase tracking-[0.15em] text-ivory/60">{l}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
