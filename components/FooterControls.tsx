"use client";

export function JumpToSubmitLink() {
  function handleClick(event: React.MouseEvent<HTMLAnchorElement>) {
    const section = document.getElementById("gonder");
    if (!section) return;
    event.preventDefault();
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    section.scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
    window.setTimeout(() => {
      document.getElementById("kok-name")?.focus({ preventScroll: true });
    }, reduced ? 0 : 260);
  }

  return (
    <a
      href="#gonder"
      onClick={handleClick}
      className="kok-footer-nav-link inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 py-1 text-sm font-bold text-kok-light transition-colors duration-150 hover:text-ivory hover:underline hover:underline-offset-4 min-[571px]:min-h-9"
    >
      <span>Metnini gönder</span>
      <svg
        className="h-[13px] w-[13px] shrink-0 opacity-85"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        aria-hidden="true"
      >
        <path d="M8 13V3M3.5 7.5L8 3l4.5 4.5" />
      </svg>
    </a>
  );
}

export function BackToTopButton() {
  function handleClick() {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className="kok-footer-nav-link inline-flex min-h-9 cursor-pointer items-center gap-1.5 py-1 font-ui text-[11px] font-bold uppercase tracking-[0.12em] text-ivory/65 transition-colors duration-150 hover:text-kok-light"
    >
      <span>Başa dön</span>
      <span aria-hidden="true">↑</span>
    </button>
  );
}
