import Footer from "@/components/Footer";
import Header from "@/components/Header";
import SitePrompts from "@/components/SitePrompts";
import { activeCountdown, getSettings } from "@/lib/settings";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const countdown = activeCountdown(await getSettings());
  return (
    <>
      <Header />
      <main className="mx-auto max-w-6xl px-4">{children}</main>
      <Footer />
      <SitePrompts countdownTitle={countdown?.title} />
    </>
  );
}
