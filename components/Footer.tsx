import Link from "next/link";
import { BackToTopButton, JumpToSubmitLink } from "./FooterControls";
import Logo from "./Logo";
import MotifDivider from "./MotifDivider";
import SubmissionForm from "./SubmissionForm";
import { Goz } from "./motifs";

const instagramUrl = "https://www.instagram.com/kok.fanzin/";

const navLinkClass =
  "kok-footer-nav-link inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 py-1 text-sm text-ivory/80 transition-colors duration-150 hover:text-kok-light hover:underline hover:underline-offset-4 min-[571px]:min-h-9";

const navHeadingClass =
  "mb-3 border-b border-ivory/20 pb-2 font-ui text-xs font-bold uppercase tracking-[0.14em] text-ivory";

export default function Footer() {
  return (
    <footer className="kok-footer mt-24 bg-jet font-ui text-sm text-ivory" aria-label="Kök Fanzin altbilgi">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-9">
        <MotifDivider motif="elibelinde" className="pt-8" />

        <section
          id="gonder"
          aria-labelledby="kok-submission-title"
          className="grid scroll-mt-24 items-start gap-7 border-b border-ivory/20 py-9 sm:py-12 md:grid-cols-[1fr_1.4fr] md:gap-12 lg:py-14"
        >
          <div>
            <h2
              id="kok-submission-title"
              className="font-text text-[clamp(32px,4.4vw,44px)] font-medium leading-[1.1] tracking-[-0.02em] text-ivory [text-wrap:balance]"
            >
              Metnini gönder.
            </h2>
            <p className="mt-4 max-w-[34ch] font-text text-[17px] leading-relaxed text-ivory/80">
              Şiir, deneme, öykü, eleştiri… Kök okurlarının metinlerine açık. Gönderdiğin metin editörlerimize ulaşır;
              uygun bulunanlar sonraki sayılarda yayımlanır.
            </p>
          </div>
          <SubmissionForm />
        </section>

        <div className="grid grid-cols-2 gap-x-5 gap-y-7 py-9 min-[571px]:grid-cols-[1.35fr_repeat(3,minmax(0,1fr))] sm:gap-x-9">
          <div className="col-span-2 flex flex-col items-start gap-1.5 pb-2 min-[571px]:col-span-1 min-[571px]:pb-0">
            <Link
              href="/"
              aria-label="Kök Fanzin — ana sayfa"
              className="inline-flex min-h-[44px] items-center text-kok-light transition-colors duration-150 hover:text-ivory"
            >
              <Logo className="h-auto w-[68px]" />
            </Link>
            <p className="m-0 font-text text-base leading-snug tracking-[-0.01em] text-ivory/80">Türk’ü konu edinen fanzin</p>
          </div>

          <nav aria-labelledby="kok-nav-yayin">
            <h3 id="kok-nav-yayin" className={navHeadingClass}>
              Yayın
            </h3>
            <ul className="grid gap-0.5">
              <li>
                <Link href="/sayilar" className={navLinkClass}>
                  Sayılar
                </Link>
              </li>
              <li>
                <Link href="/arsiv" className={navLinkClass}>
                  Arşiv
                </Link>
              </li>
              <li>
                <Link href="/yazarlar" className={navLinkClass}>
                  Yazarlar
                </Link>
              </li>
            </ul>
          </nav>

          <nav aria-labelledby="kok-nav-takip">
            <h3 id="kok-nav-takip" className={navHeadingClass}>
              Takip et
            </h3>
            <ul className="grid gap-0.5">
              <li>
                <a
                  href={instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Instagram (yeni sekmede açılır)"
                  className={navLinkClass}
                >
                  <span>Instagram</span>
                  <svg
                    className="h-[13px] w-[13px] shrink-0 opacity-85"
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    aria-hidden="true"
                  >
                    <path d="M5 3h8v8M13 3L3 13" />
                  </svg>
                </a>
              </li>
            </ul>
          </nav>

          <nav aria-labelledby="kok-nav-katki">
            <h3 id="kok-nav-katki" className={navHeadingClass}>
              Katkı
            </h3>
            <ul className="grid gap-0.5">
              <li>
                <JumpToSubmitLink />
              </li>
            </ul>
          </nav>
        </div>

        <section
          aria-labelledby="kok-contact-title"
          className="flex flex-wrap items-center justify-between gap-x-7 gap-y-4 border-t border-ivory/20 pt-6 pb-7"
        >
          <div>
            <h2 id="kok-contact-title" className="font-text text-[28px] font-medium leading-[1.15] tracking-[-0.02em] text-ivory">
              Bize Ulaşın
            </h2>
            <p className="mt-2 font-text text-[15px] leading-relaxed text-ivory/80">
              Sorularınızı ve önerilerinizi Instagram üzerinden bizlere iletebilirsiniz.
            </p>
          </div>
          <a
            href={instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Instagram’da @kok.fanzin (yeni sekmede açılır)"
            className="inline-flex min-h-11 w-full items-center justify-between gap-2.5 border border-kok-light px-4 py-2.5 text-sm font-bold text-kok-light transition-colors duration-150 hover:border-ivory hover:bg-ivory hover:text-jet min-[461px]:w-auto"
          >
            <span>@kok.fanzin</span>
            <span aria-hidden="true">↗</span>
          </a>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-ivory/20 py-5 text-[13px] text-ivory/80">
          <p className="m-0">© {new Date().getFullYear()} Kök Fanzin. Tüm hakları saklıdır.</p>
          <div className="inline-flex items-center gap-3.5">
            <BackToTopButton />
            <Goz className="h-4 w-4 text-kok" />
          </div>
        </div>
      </div>
    </footer>
  );
}
