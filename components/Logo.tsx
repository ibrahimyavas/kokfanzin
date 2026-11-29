import logo from "./logo-path.json";

/**
 * "kök" logosu — tasarımcının logo görselinden (WhatsApp, 29 Kasım 2026) potrace ile izlenmiş vektör.
 * Rengi currentColor'dan alır. Yol components/logo-path.json içinde; değişirse
 * `node scripts/build-logo-assets.mjs` ile public/ altındaki logo dosyaları da yenilenir.
 */
export default function Logo({ className, title = "Kök" }: { className?: string; title?: string }) {
  return (
    <svg viewBox={logo.viewBox} className={className} fill="currentColor" role="img" aria-label={title}>
      <title>{title}</title>
      <path d={logo.d} fillRule="evenodd" />
    </svg>
  );
}
