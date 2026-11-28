import Footer from "@/components/Footer";
import Header from "@/components/Header";
import IntroLoader from "@/components/IntroLoader";
import SubscribePopup from "@/components/SubscribePopup";
import { activeCountdown, getSettings } from "@/lib/settings";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const countdown = activeCountdown(await getSettings());
  return (
    <>
      <IntroLoader />
      <Header />
      <main className="mx-auto max-w-6xl px-4">{children}</main>
      <Footer />
      <SubscribePopup countdownTitle={countdown?.title} />
    </>
  );
}
