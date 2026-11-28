"use client";

import { useEffect, useState } from "react";
import Logo from "./Logo";
import OrhunSequence from "./OrhunSequence";

const KEY = "kok_intro_seen";

/** İlk açılışta (oturum başına bir kez) gösterilen yükleme ekranı. Tıklayınca geçilir. */
export default function IntroLoader() {
  const [show, setShow] = useState(false);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    let seen = false;
    try { seen = sessionStorage.getItem(KEY) === "1"; } catch {}
    if (seen) return;
    setShow(true);
    try { sessionStorage.setItem(KEY, "1"); } catch {}
    const t = setTimeout(() => close(), 3200);
    return () => clearTimeout(t);
  }, []);

  function close() {
    setLeaving(true);
    setTimeout(() => setShow(false), 350);
  }

  if (!show) return null;
  return (
    <div
      onClick={close}
      role="dialog"
      aria-label="Kök yükleniyor"
      className={`fixed inset-0 z-[100] flex cursor-pointer flex-col items-center justify-center bg-jet text-ivory transition-opacity duration-300 ${leaving ? "opacity-0" : "opacity-100"}`}
    >
      <Logo className="w-48 text-kok sm:w-64" />
      <OrhunSequence interval={1500} className="mt-10 px-4 text-ivory" />
      <div className="absolute bottom-0 left-0 h-1 w-full bg-kok bar-grow" />
      <span className="absolute bottom-4 right-4 font-ui text-xs uppercase tracking-widest text-ivory/50">geçmek için tıkla</span>
    </div>
  );
}
