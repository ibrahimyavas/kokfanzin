import { createHash, randomBytes } from "node:crypto";
import { Resend } from "resend";
import { db } from "./db";
import { mailConfig, siteUrl } from "./newsletter";

const DAY_MS = 86_400_000;
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function sendSubscriptionConfirmation(email: string, source: string | null) {
  const config = mailConfig();
  if (!config.key || !config.from) return false;
  const subscriber = await db.subscriber.findUnique({ where: { email }, select: { unsubscribedAt: true } });
  if (subscriber && subscriber.unsubscribedAt === null) return true;

  const token = randomBytes(32).toString("hex");
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + DAY_MS);
  await db.subscriptionRequest.upsert({
    where: { email }, create: { email, tokenHash, expiresAt, source }, update: { tokenHash, expiresAt, source },
  });

  const url = new URL("/abonelik/onay", siteUrl());
  url.searchParams.set("t", token);
  const result = await new Resend(config.key).emails.send({
    from: config.from,
    to: email,
    subject: "Kök Fanzin aboneliğini onayla",
    text: `Yeni sayı haberlerini almak için bağlantıyı açıp aboneliğini onayla. Bağlantı 24 saat geçerli.\n\n${url}\n\nBu isteği sen göndermediysen e-postayı yok sayabilirsin.`,
  }).catch(() => null);
  if (!result || result.error) {
    await db.subscriptionRequest.deleteMany({ where: { email, tokenHash } });
    return false;
  }
  if (Math.random() < 0.05) {
    await db.subscriptionRequest.deleteMany({ where: { expiresAt: { lt: new Date(Date.now() - DAY_MS) } } }).catch(() => undefined);
  }
  return true;
}

export function isSubscriptionToken(token: unknown): token is string {
  return typeof token === "string" && /^[a-f0-9]{64}$/.test(token);
}

export async function confirmSubscription(token: string) {
  const tokenHash = hashToken(token);
  const now = new Date();
  return db.$transaction(async (tx) => {
    const request = await tx.subscriptionRequest.findUnique({ where: { tokenHash } });
    if (!request || request.expiresAt <= now) return false;
    const deleted = await tx.subscriptionRequest.deleteMany({ where: { tokenHash, expiresAt: { gt: now } } });
    if (!deleted.count) return false;
    await tx.subscriber.upsert({
      where: { email: request.email },
      update: { unsubscribedAt: null },
      create: { email: request.email, source: request.source, token: randomBytes(32).toString("hex") },
    });
    return true;
  });
}
