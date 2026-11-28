import Link from "next/link";
import Logo from "@/components/Logo";
import OrhunSequence from "@/components/OrhunSequence";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-8 bg-jet px-4 text-ivory">
      <Link href="/" aria-label="Ana sayfa" className="text-kok hover:text-ivory">
        <Logo className="w-40" />
      </Link>
      <OrhunSequence />
      <p className="font-text text-2xl">Aradığın sayfa bu topraklarda yok.</p>
      <Link href="/" className="border border-kok px-5 py-2 font-ui text-xs font-bold uppercase tracking-[0.15em] hover:bg-kok">
        Ana sayfaya dön
      </Link>
    </div>
  );
}
