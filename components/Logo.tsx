/**
 * "kök" logosu — 70'ler esintili, kıvrımlı display harfler.
 * Gönderilen logo görselinden SVG olarak yeniden çizildi; rengi currentColor'dan alır.
 * Gerçek vektör dosyası gelirse yalnızca bu dosyadaki yollar değiştirilir.
 */
const STEM = "M0 24 L30 24 C24 62 22 100 22 128 C22 160 24 200 30 229 L0 229 C6 200 8 160 8 128 C8 100 6 62 0 24 Z";
const LIMBS =
  "M23 116 C23 66 32 24 50 24 L112 24 L112 84 C84 78 56 86 38 110 C58 96 92 94 112 102 L112 229 L52 229 " +
  "C52 180 48 143 36 143 C28 143 23 150 23 162 Z";
const O_RING =
  "M196 27 C247 27 264 62 264 128 C264 194 247 229 196 229 C145 229 128 194 128 128 C128 62 145 27 196 27 Z " +
  "M196 84 C231 84 247 100 247 126 C247 152 231 169 196 169 C161 169 145 152 145 126 C145 100 161 84 196 84 Z";

function K({ x = 0, sx = 1 }: { x?: number; sx?: number }) {
  return (
    <g transform={`translate(${x} 0) scale(${sx} 1)`}>
      <path d={STEM} />
      <path d={LIMBS} />
    </g>
  );
}

export default function Logo({ className, title = "Kök" }: { className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 380 232" className={className} fill="currentColor" role="img" aria-label={title}>
      <title>{title}</title>
      <K />
      <path d={O_RING} fillRule="evenodd" />
      <circle cx="180" cy="9" r="8.5" />
      <circle cx="205" cy="9" r="8.5" />
      <K x={262} sx={1.05} />
    </svg>
  );
}
