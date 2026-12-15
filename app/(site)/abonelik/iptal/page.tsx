import type { Metadata } from "next";
import Link from "next/link";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Abonelikten çık", robots: { index: false } };
export const dynamic = "force-dynamic";

async function unsubscribe(form: FormData) {
  "use server";
  const token = String(form.get("t") ?? "");
  if (!token) return;
  await db.$transaction(async (tx) => {
    const subscriber = await tx.subscriber.findUnique({ where: { token }, select: { email: true } });
    if (!subscriber) return;
    await tx.subscriptionRequest.deleteMany({ where: { email: subscriber.email } });
    await tx.subscriber.updateMany({ where: { token, unsubscribedAt: null }, data: { unsubscribedAt: new Date() } });
  });
  revalidatePath("/abonelik/iptal");
}

/**
 * E-postalardaki "abonelikten çık" bağlantısı: /abonelik/iptal?t=<token>
 * E-posta tarayıcıları bağlantıları otomatik açabildiği için çıkış bir düğmeyle onaylanır.
 */
export default async function Unsubscribe({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t } = await searchParams;
  const sub = t ? await db.subscriber.findUnique({ where: { token: t } }) : null;

  return (
    <div className="mx-auto max-w-xl py-24">
      {!sub ? (
        <>
          <h1 className="font-text text-5xl">Bağlantı geçersiz.</h1>
          <p className="mt-4 font-text text-xl text-jet/70">Bu bağlantı eski ya da hatalı olabilir.</p>
        </>
      ) : sub.unsubscribedAt ? (
        <>
          <h1 className="font-text text-5xl">Abonelikten çıktın.</h1>
          <p className="mt-4 font-text text-xl text-jet/70">{sub.email} adresine artık yeni sayı e-postası göndermeyeceğiz.</p>
        </>
      ) : (
        <>
          <h1 className="font-text text-5xl">Abonelikten çıkmak istiyor musun?</h1>
          <p className="mt-4 font-text text-xl text-jet/70">{sub.email} adresine yeni sayı haberleri gönderiyoruz.</p>
          <form action={unsubscribe} className="mt-8">
            <input type="hidden" name="t" value={t} />
            <button className="border border-jet bg-jet px-5 py-2.5 font-ui text-xs font-bold uppercase tracking-[0.12em] text-ivory hover:border-kok hover:bg-kok">
              Evet, aboneliğimi bitir
            </button>
          </form>
        </>
      )}
      <Link href="/" className="mt-8 inline-block border-b border-jet font-ui text-xs font-bold uppercase tracking-[0.12em] hover:border-kok hover:text-kok">
        Ana sayfaya dön
      </Link>
    </div>
  );
}
