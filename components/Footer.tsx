import Link from "next/link";
import Logo from "./Logo";
import MotifDivider from "./MotifDivider";
import { CookiePreferencesLink } from "./SitePrompts";
import SubmissionForm from "./SubmissionForm";
import { SubscribeLink } from "./SubscribePopup";

export default function Footer() {
  return (
    <footer className="mt-24 bg-jet text-ivory">
      <MotifDivider motif="elibelinde" className="mx-auto max-w-6xl px-4 pt-10" />
      <div id="gonder" className="mx-auto grid max-w-6xl scroll-mt-24 gap-10 px-4 py-14 md:grid-cols-[1fr_1.4fr]">
        <div>
          <h2 className="font-text text-4xl leading-tight">Metnini gönder.</h2>
          <p className="mt-4 max-w-sm font-text text-lg text-ivory/75">
            Şiir, deneme, öykü, eleştiri… Kök okurlarının metinlerine açık. Gönderdiğin metin editörlerimize ulaşır;
            uygun bulunanlar sonraki sayılarda yayımlanır.
          </p>
        </div>
        <SubmissionForm />
      </div>
      <div className="border-t border-ivory/20">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-6 font-ui text-xs uppercase tracking-[0.12em]">
          <Link href="/" aria-label="Kök — ana sayfa" className="text-kok hover:text-ivory">
            <Logo className="h-7 w-auto" />
          </Link>
          <nav className="flex flex-wrap gap-5">
            <Link href="/sayilar" className="hover:text-kok">Sayılar</Link>
            <Link href="/arsiv" className="hover:text-kok">Arşiv</Link>
            <Link href="/yazarlar" className="hover:text-kok">Yazarlar</Link>
            <SubscribeLink className="uppercase tracking-[0.12em] hover:text-kok">Haber al</SubscribeLink>
            <CookiePreferencesLink className="cursor-pointer uppercase tracking-[0.12em] hover:text-kok" />
            <a href="https://www.instagram.com/kok.fanzin/" target="_blank" rel="noopener noreferrer" className="hover:text-kok">Instagram</a>
          </nav>
          <span className="text-ivory/50">© {new Date().getFullYear()} Kök Fanzin</span>
        </div>
      </div>
    </footer>
  );
}
