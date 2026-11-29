import { isTamga, kilimVariant, MOTIF_PATHS, tamgaOf } from "@/lib/kilim-art";

/**
 * Kapak görseli olmayan içerik için yer tutucu: sitenin renkleri ve halı motifleriyle
 * üretilmiş, içeriğe göre sabit bir desen. Kabını tamamen doldurur (object-cover gibi).
 */
export default function KilimArt({ seed, className = "" }: { seed: string; className?: string }) {
  const v = kilimVariant(seed);
  const { bg, fg, accent } = v.palette;
  const id = v.key;
  const cell = v.scale === 1 ? 50 : 80; // desen hücresi
  const m = cell * 0.62; // motif boyutu
  const off = (cell - m) / 2;
  // Tamgalar çizgi olarak (köşeli uçlarla), halı motifleri dolgu olarak çizilir
  const tamgaGlyph = (d: string, x: number, y: number, size: number, color: string, k: string | number) => (
    <g key={k} transform={`translate(${x} ${y}) scale(${size / 24})`}>
      <path d={d} fill="none" stroke={color} strokeWidth="2.6" strokeLinecap="square" strokeLinejoin="miter" />
    </g>
  );
  const motif = (x: number, y: number, size: number, fill: string, k: string | number) =>
    isTamga(v.motif) ? (
      tamgaGlyph(tamgaOf(v.motif).d, x, y, size, fill, k)
    ) : (
      // Motif yolu <defs> içinde bir kez tanımlanır, burada yeniden kullanılır
      <use key={k} href={`#${id}-m`} transform={`translate(${x} ${y}) scale(${size / 24})`} fill={fill} />
    );
  const seal = v.seal ? tamgaOf(v.seal) : null;

  return (
    <svg viewBox="0 0 300 400" preserveAspectRatio="xMidYMid slice" className={`block h-full w-full ${className}`} aria-hidden>
      <defs>
        {!isTamga(v.motif) ? <path id={`${id}-m`} d={MOTIF_PATHS[v.motif].d} fillRule="evenodd" /> : null}
        {/* Sıra sıra motif: tek sıralarda vurgu rengiyle, yarım hücre kaydırılmış */}
        <pattern id={`${id}-g`} width={cell} height={cell * 2} patternUnits="userSpaceOnUse">
          {motif(off, off, m, fg, "a")}
          {motif(off - cell / 2, cell + off, m, accent, "b")}
          {motif(off + cell / 2, cell + off, m, accent, "c")}
        </pattern>
        {/* Kilim kenar şeridi: zikzak */}
        <pattern id={`${id}-z`} width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M0 15 L5 5 L10 15 L15 5 L20 15" fill="none" stroke={accent} strokeWidth="3" />
        </pattern>
        {/* Baklava kafes */}
        <pattern id={`${id}-l`} width={cell} height={cell} patternUnits="userSpaceOnUse">
          <path d={`M${cell / 2} 0 L${cell} ${cell / 2} L${cell / 2} ${cell} L0 ${cell / 2} Z`} fill="none" stroke={fg} strokeWidth={cell * 0.08} />
          <path d={`M${cell / 2} ${cell * 0.38} L${cell * 0.62} ${cell / 2} L${cell / 2} ${cell * 0.62} L${cell * 0.38} ${cell / 2} Z`} fill={accent} />
        </pattern>
      </defs>
      <rect width="300" height="400" fill={bg} />

      {v.layout === "grid" ? <rect width="300" height="400" fill={`url(#${id}-g)`} /> : null}

      {v.layout === "medallion" ? (
        <>
          {/* Kenarlarda kilim şeritleri, ortada büyük madalyon motif */}
          <rect y="0" width="300" height="20" fill={`url(#${id}-z)`} />
          <rect y="380" width="300" height="20" fill={`url(#${id}-z)`} />
          <rect x="0" y="28" width="300" height="4" fill={fg} />
          <rect x="0" y="368" width="300" height="4" fill={fg} />
          <path d="M150 70 L270 200 L150 330 L30 200 Z" fill="none" stroke={accent} strokeWidth="6" />
          {motif(70, 120, 160, fg, "big")}
        </>
      ) : null}

      {v.layout === "lattice" ? (
        <>
          <rect width="300" height="400" fill={`url(#${id}-l)`} />
          <rect x="60" y="130" width="180" height="140" fill={bg} />
          <rect x="66" y="136" width="168" height="128" fill="none" stroke={accent} strokeWidth="3" />
          {motif(110, 160, 80, fg, "center")}
        </>
      ) : null}

      {seal ? (
        // Mühür: köşede zemin renginde kare, içinde çerçeveli tek büyük tamga
        <g>
          <title>{`${seal.name} tamgası`}</title>
          <rect x="196" y="296" width="88" height="88" fill={bg} />
          <rect x="202" y="302" width="76" height="76" fill="none" stroke={accent} strokeWidth="3" />
          {tamgaGlyph(seal.d, 214, 314, 52, accent, "seal")}
        </g>
      ) : null}
    </svg>
  );
}
