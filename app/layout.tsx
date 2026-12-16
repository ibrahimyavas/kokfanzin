import type { Metadata } from "next";
import { Bricolage_Grotesque, Noto_Sans_Old_Turkic } from "next/font/google";
import "./globals.css";

const bricolage = Bricolage_Grotesque({
  subsets: ["latin", "latin-ext"],
  variable: "--font-bricolage",
  display: "swap",
  axes: ["opsz"],
});

const oldTurkic = Noto_Sans_Old_Turkic({
  weight: "400",
  subsets: ["old-turkic"],
  variable: "--font-old-turkic",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Kök Fanzin", template: "%s — Kök Fanzin" },
  description: "Kök — bağımsız fanzin. Sayılar, yazılar, arşiv.",
  icons: { icon: "/icon.svg" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr" className={`${bricolage.variable} ${oldTurkic.variable}`}>
      <body className="min-h-screen bg-ivory text-jet">{children}</body>
    </html>
  );
}
