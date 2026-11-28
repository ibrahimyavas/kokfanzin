"use client";

import { useEffect, useState } from "react";
import { ORHUN_SAYINGS } from "@/lib/orhun";
import { MOTIFS } from "./motifs";
import OrhunLine from "./OrhunLine";

/** Sözleri sırayla gösterir; her söz değişiminde bir halı motifi belirir. */
export default function OrhunSequence({ interval = 2600, start = 0, className = "" }: { interval?: number; start?: number; className?: string }) {
  const [i, setI] = useState(start % ORHUN_SAYINGS.length);
  useEffect(() => {
    const t = setInterval(() => setI((n) => (n + 1) % ORHUN_SAYINGS.length), interval);
    return () => clearInterval(t);
  }, [interval]);
  const Motif = MOTIFS[i % MOTIFS.length];
  return (
    <div className={`flex flex-col items-center gap-5 ${className}`}>
      <Motif key={`m${i}`} className="motif-pop h-8 w-8 text-kok" />
      <OrhunLine key={`s${i}`} saying={ORHUN_SAYINGS[i]} className="min-h-[2.5em] text-center text-2xl sm:text-3xl" />
    </div>
  );
}
