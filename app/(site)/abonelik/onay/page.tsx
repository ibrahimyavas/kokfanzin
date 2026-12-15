import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { confirmSubscription, isSubscriptionToken } from "@/lib/subscription";

export const metadata: Metadata = { title: "Abonelik onayı", robots: { index: false } };
export const dynamic = "force-dynamic";

async function confirm(form: FormData) {
  "use server";
  const token = form.get("t");
  const ok = isSubscriptionToken(token) && await confirmSubscription(token);
  redirect(ok ? "/abonelik/onay?sonuc=tamam" : "/abonelik/onay?sonuc=gecersiz");
}

export default async function SubscriptionConfirmation({ searchParams }: {
  searchParams: Promise<{ t?: string; sonuc?: string }>;
}) {
  const { t, sonuc } = await searchParams;
  const token = isSubscriptionToken(t) ? t : null;
  return (
    <div className="mx-auto max-w-xl py-24">
      <h1 className="font-text text-5xl">{sonuc === "tamam" ? "Aboneliğin onaylandı." : token ? "Aboneliğini onayla" : "Bağlantı geçersiz."}</h1>
      {token ? (
        <form action={confirm} className="mt-8">
          <input type="hidden" name="t" value={token} />
          <button className="border border-jet bg-jet px-5 py-2.5 font-ui text-xs font-bold uppercase tracking-[0.12em] text-ivory hover:border-kok hover:bg-kok">
            Aboneliği onayla
          </button>
        </form>
      ) : (
        <p className="mt-4 font-text text-xl text-jet/70">
          {sonuc === "tamam" ? "Yeni sayı haberlerini e-posta ile alacaksın." : "Yeni bir onay bağlantısı almak için ana sayfadan tekrar abone olabilirsin."}
        </p>
      )}
      <Link href="/" className="mt-8 inline-block border-b border-jet font-ui text-xs font-bold uppercase tracking-[0.12em] hover:border-kok hover:text-kok">
        Ana sayfaya dön
      </Link>
    </div>
  );
}
