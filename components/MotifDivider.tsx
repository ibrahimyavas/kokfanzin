import { Bereket, Elibelinde, Goz, Kocboynuzu, Muska, Yildiz } from "./motifs";

const CENTER = { elibelinde: Elibelinde, kocboynuzu: Kocboynuzu, goz: Goz, yildiz: Yildiz, bereket: Bereket, muska: Muska };

/**
 * Kilim kenarı gibi yatay ayırıcı: iki yanda "su yolu" zikzak, ortada bir motif.
 */
export default function MotifDivider({
  motif = "goz",
  className = "",
  tone = "text-kok",
}: {
  motif?: keyof typeof CENTER;
  className?: string;
  tone?: string;
}) {
  const Center = CENTER[motif];
  const id = `suyolu-${motif}`;
  return (
    <div className={`flex items-center gap-3 ${tone} ${className}`} aria-hidden>
      <Band id={`${id}-l`} />
      <Center className="h-7 w-7 shrink-0" />
      <Band id={`${id}-r`} />
    </div>
  );
}

function Band({ id }: { id: string }) {
  return (
    <svg className="h-3 flex-1" preserveAspectRatio="none">
      <defs>
        <pattern id={id} width="12" height="12" patternUnits="userSpaceOnUse">
          <path d="M0 9 L3 3 L6 9 L9 3 L12 9" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="miter" />
        </pattern>
      </defs>
      <rect width="100%" height="12" fill={`url(#${id})`} />
    </svg>
  );
}
