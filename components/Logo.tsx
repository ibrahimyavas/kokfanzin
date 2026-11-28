/**
 * "kök" logosu — Instagram profil görselindeki logodan yeniden çizildi.
 * Rengi currentColor'dan alır; her zeminde çalışır.
 */
function K({ x = 0, wide = false }: { x?: number; wide?: boolean }) {
  const r = wide ? 14 : 13;
  return (
    <g transform={`translate(${x} 0)`}>
      <rect x="0" y="5" width="2.6" height="24" />
      <path d={`M2.6 13 L2.6 11.2 C2.6 7.2 4.6 5 8 5 L${r} 5 L${r} 13 Z`} />
      <rect x="2.6" y="16.4" width="4" height="2.6" />
      <rect x="6.4" y="14.6" width={r - 6.4} height="14.4" />
    </g>
  );
}

export default function Logo({ className, title = "Kök" }: { className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 48 30" className={className} fill="currentColor" role="img" aria-label={title}>
      <title>{title}</title>
      <K />
      {/* ö */}
      <path
        fillRule="evenodd"
        d="M16 9.5 C16 6.5 18.5 5 24.5 5 C30.5 5 33 6.5 33 9.5 L33 24.5 C33 27.5 30.5 29 24.5 29 C18.5 29 16 27.5 16 24.5 Z
           M19.6 14 L19.6 20 C19.6 22.6 20.8 23.4 24.5 23.4 C28.2 23.4 29.4 22.6 29.4 20 L29.4 14 C29.4 11.4 28.2 10.6 24.5 10.6 C20.8 10.6 19.6 11.4 19.6 14 Z"
      />
      <rect x="20.6" y="0.6" width="2.4" height="2.4" />
      <rect x="26" y="0.6" width="2.4" height="2.4" />
      <K x={34} wide />
    </svg>
  );
}
