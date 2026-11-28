/**
 * Anadolu halı/kilim motifleri — 24×24 ızgarada, tamamen köşeli SVG çizimleri.
 * Hepsi currentColor kullanır.
 */
type P = { className?: string; title?: string };

function Svg({ className, title, children }: P & { children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden={title ? undefined : true} role={title ? "img" : undefined}>
      {title ? <title>{title}</title> : null}
      {children}
    </svg>
  );
}

/** Elibelinde — ellerini beline koymuş kadın figürü: bereket, analık. */
export function Elibelinde(p: P) {
  return (
    <Svg {...p}>
      <path d="M12 1 L15 4 L12 7 L9 4 Z" />
      <path d="M11 7 H13 V10 H17 V8 H19 V12 H13 V13 L18 18 V22 H16 V19 L12 15 L8 19 V22 H6 V18 L11 13 V12 H5 V8 H7 V10 H11 Z" />
    </Svg>
  );
}

/** Koçboynuzu — güç, kahramanlık. */
export function Kocboynuzu(p: P) {
  return (
    <Svg {...p}>
      <path d="M11 22 V12 H4 V4 H10 V8 H8 V6 H6 V10 H11 V2 H13 V10 H18 V6 H16 V8 H14 V4 H20 V12 H13 V22 Z" />
    </Svg>
  );
}

/** Göz / nazarlık — kötülükten korunma. */
export function Goz(p: P) {
  return (
    <Svg {...p}>
      <path fillRule="evenodd" d="M12 1 L23 12 L12 23 L1 12 Z M12 5 L5 12 L12 19 L19 12 Z" />
      <path d="M12 9 L15 12 L12 15 L9 12 Z" />
    </Svg>
  );
}

/** Yıldız — mutluluk, sekiz köşeli. */
export function Yildiz(p: P) {
  return (
    <Svg {...p}>
      <path d="M12 0 L14.5 6 L20.5 3.5 L18 9.5 L24 12 L18 14.5 L20.5 20.5 L14.5 18 L12 24 L9.5 18 L3.5 20.5 L6 14.5 L0 12 L6 9.5 L3.5 3.5 L9.5 6 Z" />
    </Svg>
  );
}

/** Bereket — kancalı baklava. */
export function Bereket(p: P) {
  return (
    <Svg {...p}>
      <path fillRule="evenodd" d="M12 3 L21 12 L12 21 L3 12 Z M12 8 L8 12 L12 16 L16 12 Z" />
      <path d="M11 0 H13 V3 H11 Z M11 21 H13 V24 H11 Z M0 11 H3 V13 H0 Z M21 11 H24 V13 H21 Z" />
      <path d="M13 0 H16 V2 H13 Z M8 22 H11 V24 H8 Z M0 13 H2 V16 H0 Z M22 8 H24 V11 H22 Z" />
    </Svg>
  );
}

/** Muska — üçgen, koruma. */
export function Muska(p: P) {
  return (
    <Svg {...p}>
      <path fillRule="evenodd" d="M12 2 L22 22 H2 Z M12 9 L7 19 H17 Z" />
      <path d="M11 0 H13 V2 H11 Z" />
    </Svg>
  );
}

export const MOTIFS = [Elibelinde, Kocboynuzu, Goz, Yildiz, Bereket, Muska] as const;
