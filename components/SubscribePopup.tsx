"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { subscribe, type SubscribeState } from "@/app/actions";
import { Goz } from "./motifs";

const KEY = "kok_sub";
const SNOOZE_DAYS = 30;
const DELAY_MS = 15000;
export const OPEN_EVENT = "kok:subscribe";

function read(): { state: "subscribed" | "dismissed"; at: number } | null {
  try {
    const v = localStorage.getItem(KEY);
    return v ? JSON.parse(v) : null;
  } catch {
    return null;
  }
}
function write(state: "subscribed" | "dismissed") {
  try {
    localStorage.setItem(KEY, JSON.stringify({ state, at: Date.now() }));
  } catch {}
}

/**
 * "Yeni sayıdan haberdar ol" pop-up'ı. 15 sn sonra ya da sayfanın yarısı okununca bir kez açılır.
 * Kapatılırsa 30 gün, abone olunursa bir daha gösterilmez. Footer'daki bağlantı elle açar.
 */
export default function SubscribePopup({ countdownTitle }: { countdownTitle?: string | null }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<SubscribeState, FormData>(subscribe, null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener(OPEN_EVENT, onOpen);

    const saved = read();
    const snoozed = saved && (saved.state === "subscribed" || Date.now() - saved.at < SNOOZE_DAYS * 86_400_000);
    if (snoozed) return () => window.removeEventListener(OPEN_EVENT, onOpen);

    let shown = false;
    const show = () => {
      if (shown) return;
      shown = true;
      setOpen(true);
    };
    const t = setTimeout(show, DELAY_MS);
    const onScroll = () => {
      const h = document.documentElement;
      if (h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight) > 0.5) show();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      clearTimeout(t);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener(OPEN_EVENT, onOpen);
    };
  }, []);

  useEffect(() => {
    if (state?.ok) write("subscribed");
  }, [state]);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => input.current?.focus({ preventScroll: true }), 300);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      document.removeEventListener("keydown", onKey);
    };
  });

  function close() {
    if (!state?.ok) write("dismissed");
    setOpen(false);
  }

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-labelledby="sub-title"
      className="fixed inset-x-0 bottom-0 z-[80] border-t border-ivory/20 bg-jet text-ivory shadow-[0_-8px_30px_rgba(0,0,0,.25)] motion-safe:animate-[sub-in_.45s_ease-out] sm:inset-x-auto sm:bottom-6 sm:right-6 sm:w-[380px] sm:border"
    >
      <button
        type="button"
        onClick={close}
        aria-label="Kapat"
        className="absolute right-0 top-0 flex h-10 w-10 items-center justify-center text-ivory/60 hover:text-ivory"
      >
        ✕
      </button>
      <div className="p-6">
        <Goz className="h-7 w-7 text-kok-light" />
        {state?.ok ? (
          <p className="mt-4 font-text text-2xl leading-snug">{state.message}</p>
        ) : (
          <>
            <h2 id="sub-title" className="mt-4 font-text text-2xl leading-snug">
              {countdownTitle ? `${countdownTitle} çıkınca haber verelim mi?` : "Yeni sayı çıkınca haber verelim mi?"}
            </h2>
            <p className="mt-2 font-text text-base text-ivory/70">
              Yalnızca yeni sayı ve önemli duyurular. Ayda bir e-postayı geçmez, tek tıkla ayrılırsın.
            </p>
            <form action={action} className="mt-5 grid gap-2 font-ui text-sm">
              <input type="hidden" name="source" value="popup" />
              <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
              <label htmlFor="sub-email" className="sr-only">E-posta</label>
              <div className="flex">
                <input
                  ref={input}
                  id="sub-email"
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="e-posta adresin"
                  className="min-w-0 flex-1 border border-ivory/40 bg-transparent px-3 py-2.5 placeholder:text-ivory/40 focus:border-kok-light focus:outline-none"
                />
                <button
                  disabled={pending}
                  className="border border-kok bg-kok px-4 font-bold uppercase tracking-[0.1em] hover:bg-ivory hover:text-jet disabled:opacity-50"
                >
                  {pending ? "…" : "Haber ver"}
                </button>
              </div>
              {state && !state.ok ? <p className="text-kok-light">{state.message}</p> : null}
              <button type="button" onClick={close} className="justify-self-start pt-1 text-xs text-ivory/50 underline-offset-4 hover:text-ivory hover:underline">
                Şimdi değil
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

/** Footer vb. yerlerden pop-up'ı açan bağlantı */
export function SubscribeLink({ className = "", children = "Bülten" }: { className?: string; children?: React.ReactNode }) {
  return (
    <button type="button" className={className} onClick={() => window.dispatchEvent(new Event(OPEN_EVENT))}>
      {children}
    </button>
  );
}
