"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { db } from "@/lib/db";
import { mailSubmission } from "@/lib/mail";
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

const recent = new Map<string, number[]>();

export async function submitText(_prev: SubmitState, form: FormData): Promise<SubmitState> {
  // Honeypot: botlar bu gizli alanı doldurur
  if (form.get("website")) return { ok: true, message: "Teşekkürler, metniniz bize ulaştı." };

  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const now = Date.now();
  const hits = (recent.get(ip) ?? []).filter((t) => now - t < 10 * 60_000);
  if (hits.length >= 3) return { ok: false, message: "Çok fazla gönderim yaptınız, biraz sonra tekrar deneyin." };

  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Form hatalı" };

  const { consent: _c, ...data } = parsed.data;
  const sub = await db.submission.create({ data });
  recent.set(ip, [...hits, now]);

  const mailed = await mailSubmission(data).catch(() => false);
  if (mailed) await db.submission.update({ where: { id: sub.id }, data: { mailedAt: new Date() } });

  return { ok: true, message: "Teşekkürler, metniniz bize ulaştı. Okuyup size döneceğiz." };
}

export type SubscribeState = { ok: boolean; message: string } | null;

const subHits = new Map<string, number[]>();

export async function subscribe(_prev: SubscribeState, form: FormData): Promise<SubscribeState> {
  if (form.get("website")) return { ok: true, message: "Teşekkürler!" };
  const parsed = z.string().trim().toLowerCase().email().max(200).safeParse(form.get("email"));
  if (!parsed.success) return { ok: false, message: "Geçerli bir e-posta yazın." };

  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const now = Date.now();
  const hits = (subHits.get(ip) ?? []).filter((t) => now - t < 10 * 60_000);
  if (hits.length >= 5) return { ok: false, message: "Biraz sonra tekrar deneyin." };
  subHits.set(ip, [...hits, now]);

  const source = typeof form.get("source") === "string" ? String(form.get("source")).slice(0, 40) : null;
  await db.subscriber.upsert({
    where: { email: parsed.data },
    update: { unsubscribedAt: null },
    create: { email: parsed.data, source },
  });
  return { ok: true, message: "Tamam! Yeni sayı çıktığında ilk sen duyacaksın." };
}
