"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { readCookiePreference, saveCookiePreference, type CookiePreference } from "@/lib/cookie-consent";
import IntroLoader from "./IntroLoader";
import SubscribePopup from "./SubscribePopup";
import { Goz } from "./motifs";

const OPEN_COOKIE_PREFERENCES = "kok:open-cookie-preferences";

const choiceClass = "min-h-[46px] cursor-pointer border border-kok-dark px-2 py-2 font-ui text-xs font-bold uppercase tracking-[0.08em] text-kok-dark transition-colors hover:bg-kok/10";

export default function SitePrompts({ countdownTitle }: { countdownTitle?: string | null }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [introFinished, setIntroFinished] = useState(false);
  const [newsletterReady, setNewsletterReady] = useState(false);
  const finishIntro = useCallback(() => setIntroFinished(true), []);

  useEffect(() => {
    const panel = dialog.current;
    if (!introFinished || !panel) return;

    const openPreferences = () => {
      if (!panel.open) panel.showModal();
    };

    window.addEventListener(OPEN_COOKIE_PREFERENCES, openPreferences);
    if (readCookiePreference()) setNewsletterReady(true);
    else openPreferences();
    return () => window.removeEventListener(OPEN_COOKIE_PREFERENCES, openPreferences);
  }, [introFinished]);

  function choose(preference: CookiePreference) {
    saveCookiePreference(preference);
    dialog.current?.close();
  }

  return (
    <>
      <IntroLoader onComplete={finishIntro} />
      <dialog
        ref={dialog}
        id="cookie-preferences-dialog"
        aria-labelledby="cookie-preferences-title"
        aria-describedby="cookie-preferences-description"
        onClose={() => setNewsletterReady(true)}
        onKeyDown={(event) => {
          if (event.key === "Escape") event.stopPropagation();
        }}
        className="m-auto max-h-[calc(100dvh_-_2rem)] w-[calc(100%_-_2rem)] max-w-md overflow-auto border border-jet border-t-[3px] border-t-kok bg-paper p-5 text-jet shadow-[4px_4px_0_0_var(--color-kok-light)] backdrop:bg-jet/65 sm:p-7"
      >
        <div className="flex items-center gap-3">
          <Goz className="h-6 w-6 shrink-0 text-kok" />
          <h2 id="cookie-preferences-title" className="font-text text-[28px] leading-[1.1] sm:text-[34px]">
            Çerez tercihleri
          </h2>
        </div>
        <p id="cookie-preferences-description" className="mt-3 font-ui text-[15px] leading-[1.6]">
          Sitemizin sorunsuz çalışması ve size en iyi deneyimi sunabilmemiz için çerezlerden faydalanıyoruz. Tercihinizi aşağıdan belirleyebilirsiniz.
        </p>
        <div className="mt-5 grid grid-cols-2 gap-2.5 border-t border-ivory-dim pt-4">
          <button type="button" className={choiceClass} onClick={() => choose("rejected")}>
            Reddet
          </button>
          <button type="button" className={choiceClass} onClick={() => choose("accepted")}>
            Kabul et
          </button>
        </div>
      </dialog>
      {newsletterReady ? <SubscribePopup countdownTitle={countdownTitle} /> : null}
    </>
  );
}

export function CookiePreferencesLink({ className }: { className?: string }) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      aria-controls="cookie-preferences-dialog"
      className={className}
      onClick={() => window.dispatchEvent(new Event(OPEN_COOKIE_PREFERENCES))}
    >
      Çerez tercihleri
    </button>
  );
}
