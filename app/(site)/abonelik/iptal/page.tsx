import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requestIp, takeRateLimit } from "@/lib/rate-limit";
import { maskEmail } from "@/lib/security";

export const metadata: Metadata = { title: "Abonelikten çık", robots: { index: false } };
export const dynamic = "force-dynamic";

function validToken(value: unknown): value is string {
  return typeof value === "string" && /^[a-zA-Z0-9_-]{16,128}$/.test(value);
}

async function unsubscribe(form: FormData) {
  "use server";
  const token = form.get("t");
  if (!validToken(token)) return;
  if (!(await takeRateLimit("unsubscribe", requestIp(await headers()), 15, 10 * 60_000))) return;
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
  const token = validToken(t) ? t : null;
  const allowed = token ? await takeRateLimit("unsubscribe-view", requestIp(await headers()), 30, 10 * 60_000) : true;
  const sub = token && allowed ? await db.subscriber.findUnique({ where: { token }, select: { email: true, unsubscribedAt: true } }) : null;
  const masked = sub ? maskEmail(sub.email) : "";

  return (
    <div className="mx-auto max-w-xl py-24">
      {!allowed ? (
        <>
          <h1 className="font-text text-5xl">Çok fazla deneme.</h1>
          <p className="mt-4 font-text text-xl text-jet/70">Biraz bekleyip bağlantıyı yeniden açabilirsin.</p>
        </>
      ) : !sub ? (
        <>
          <h1 className="font-text text-5xl">Bağlantı geçersiz.</h1>
          <p className="mt-4 font-text text-xl text-jet/70">Bu bağlantı eski ya da hatalı olabilir.</p>
        </>
      ) : sub.unsubscribedAt ? (
        <>
          <h1 className="font-text text-5xl">Abonelikten çıktın.</h1>
          <p className="mt-4 font-text text-xl text-jet/70">{masked} adresine artık yeni sayı e-postası göndermeyeceğiz.</p>
        </>
      ) : (
        <>
          <h1 className="font-text text-5xl">Abonelikten çıkmak istiyor musun?</h1>
          <p className="mt-4 font-text text-xl text-jet/70">{masked} adresine yeni sayı haberleri gönderiyoruz.</p>
          <form action={unsubscribe} className="mt-8">
            <input type="hidden" name="t" value={token ?? ""} />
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
