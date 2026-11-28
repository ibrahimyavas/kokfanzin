import Link from "next/link";
import Logo from "./Logo";

const NAV = [
  { href: "/sayilar", label: "Sayılar" },
  { href: "/arsiv", label: "Arşiv" },
  { href: "/yazarlar", label: "Yazarlar" },
  { href: "/#gonder", label: "Metin Gönder" },
];

export default function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-jet bg-ivory/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" aria-label="Kök — ana sayfa" className="text-kok transition-colors hover:text-jet">
          <Logo className="h-9 w-auto sm:h-11" />
        </Link>
        <nav className="font-ui text-[13px] font-bold uppercase tracking-[0.12em]">
          <ul className="flex flex-wrap justify-end gap-x-5 gap-y-1">
            {NAV.map((n) => (
              <li key={n.href}>
                <Link href={n.href} className="border-b border-transparent pb-0.5 hover:border-kok hover:text-kok">
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}
