"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { db } from "@/lib/db";
import { mailSubmission } from "@/lib/mail";
import { requestIp, takeRateLimit } from "@/lib/rate-limit";
import { sendSubscriptionConfirmation } from "@/lib/subscription";
import { hasVisibleText } from "@/lib/text";

export type SubmitState = { ok: boolean; message: string } | null;

const schema = z.object({
  name: z.string().trim().min(2, "Adınızı yazın").max(120),
  email: z.string().trim().email("Geçerli bir e-posta yazın").max(200),
  title: z.string().trim().min(2, "Bir başlık yazın").max(200),
  body: z.string().trim().min(30, "Metin en az 30 karakter olmalı").max(60000)
    .refine(hasVisibleText, "Okunabilir bir metin girin."),
  consent: z.literal("on", { message: "Onay kutusunu işaretleyin" }),
});

export async function submitText(_prev: SubmitState, form: FormData): Promise<SubmitState> {
  // Honeypot: botlar bu gizli alanı doldurur
  if (form.get("website")) return { ok: true, message: "Teşekkürler, metniniz bize ulaştı." };

  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Form hatalı" };
  if (!(await takeRateLimit("submission", requestIp(await headers()), 3, 10 * 60_000))) {
    return { ok: false, message: "Çok fazla gönderim yaptınız, biraz sonra tekrar deneyin." };
  }

  const { consent: _c, ...data } = parsed.data;
  const sub = await db.submission.create({ data });

  const mailed = await mailSubmission(data).catch(() => false);
  if (mailed) await db.submission.update({ where: { id: sub.id }, data: { mailedAt: new Date() } });

  return { ok: true, message: "Teşekkürler, metniniz bize ulaştı. Okuyup size döneceğiz." };
}

export type SubscribeState = { ok: boolean; message: string } | null;

export async function subscribe(_prev: SubscribeState, form: FormData): Promise<SubscribeState> {
  const success = { ok: true, message: "Aboneliği tamamlamak için e-postandaki bağlantıyı aç." };
  if (form.get("website")) return success;
  const parsed = z.string().trim().toLowerCase().email().max(200).safeParse(form.get("email"));
  if (!parsed.success) return { ok: false, message: "Geçerli bir e-posta yazın." };

  if (!(await takeRateLimit("subscribe-ip", requestIp(await headers()), 5, 10 * 60_000))) {
    return { ok: false, message: "Biraz sonra tekrar deneyin." };
  }
  if (!(await takeRateLimit("subscribe-email", parsed.data, 1, 3 * 60_000))) return success;
  const source = form.get("source") === "popup" ? "popup" : null;
  if (!(await sendSubscriptionConfirmation(parsed.data, source))) {
    return { ok: false, message: "Onay e-postası şu an gönderilemiyor. Biraz sonra tekrar dene." };
  }
  return success;
}
