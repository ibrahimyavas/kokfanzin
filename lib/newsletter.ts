import { Resend } from "resend";
import { db } from "./db";
import { sanitizeHttpUrl, stripHeaderNewlines } from "./security";
import { plainTextToHtml } from "./text";

const BATCH = 100; // Resend toplu gönderim sınırı

export function mailConfig() {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.NEWSLETTER_FROM || process.env.SUBMISSION_MAIL_FROM;
  return { ready: Boolean(key && from), key, from, missing: [!key && "RESEND_API_KEY", !from && "NEWSLETTER_FROM"].filter(Boolean) as string[] };
}

export function siteUrl() {
  return (process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3100")).replace(/\/$/, "");
}

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

type EmailInput = { subject: string; preheader?: string | null; body: string; ctaLabel?: string | null; ctaUrl?: string | null };

/** Bülten e-postası: tablo tabanlı, köşesiz, Kök renkleri. Gövde düz metindir (boş satır = paragraf). */
export function renderEmail(c: EmailInput, unsubscribeUrl: string) {
  const base = sanitizeHttpUrl(siteUrl()) ?? "http://localhost:3100";
  const safeUnsub = sanitizeHttpUrl(unsubscribeUrl) ?? `${base}/abonelik/iptal`;
  const safeCtaUrl = sanitizeHttpUrl(c.ctaUrl);
  const safeSubject = stripHeaderNewlines(c.subject, 240);
  const paragraphs = plainTextToHtml(c.body).replace(/<p>/g, '<p style="margin:0 0 16px;font-family:\'Times New Roman\',Times,serif;font-size:18px;line-height:1.6;color:#2b2b2b">');
  const cta =
    c.ctaLabel && safeCtaUrl
      ? `<tr><td style="padding:8px 40px 32px"><a href="${esc(safeCtaUrl)}" style="display:inline-block;background:#2b7b84;color:#f3efe3;font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:bold;letter-spacing:.12em;text-transform:uppercase;text-decoration:none;padding:14px 24px">${esc(c.ctaLabel)} →</a></td></tr>`
      : "";
  const html = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(safeSubject)}</title></head>
<body style="margin:0;padding:0;background:#e7e2d3">
<span style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(c.preheader ?? "")}</span>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#e7e2d3"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#f3efe3;border:1px solid #2b2b2b">
<tr><td style="background:#2b7b84;padding:0 40px"><a href="${esc(base)}" style="display:block;font-family:Helvetica,Arial,sans-serif;font-size:28px;font-weight:bold;color:#e6e5e0;text-decoration:none"><img src="${esc(base)}/logo-email.png" width="150" height="100" alt="kök" style="display:block;border:0;color:#e6e5e0"></a></td></tr>
<tr><td style="padding:36px 40px 8px"><h1 style="margin:0 0 20px;font-family:'Times New Roman',Times,serif;font-size:32px;line-height:1.15;font-weight:normal;color:#2b2b2b">${esc(safeSubject)}</h1>${paragraphs}</td></tr>
${cta}
<tr><td style="border-top:1px solid #2b2b2b;padding:18px 40px;font-family:Helvetica,Arial,sans-serif;font-size:11px;line-height:1.6;color:#6b6b6b">
Bu e-postayı Kök Fanzin'in yeni sayı haberlerine abone olduğun için aldın.<br>
<a href="${esc(safeUnsub)}" style="color:#2b7b84">Abonelikten çık</a> · <a href="${esc(base)}" style="color:#2b7b84">kok-fanzin</a>
</td></tr></table></td></tr></table></body></html>`;
  const text = `${safeSubject}\n\n${c.body}\n\n${c.ctaLabel && safeCtaUrl ? `${c.ctaLabel}: ${safeCtaUrl}\n\n` : ""}Abonelikten çık: ${safeUnsub}`;
  return { html, text };
}

/** Tek adrese deneme gönderimi (abonelere gitmez, kayda geçmez). */
export async function sendTest(campaignId: string, to: string) {
  const cfg = mailConfig();
  if (!cfg.ready) throw new Error(`Eksik ayar: ${cfg.missing.join(", ")}`);
  const c = await db.campaign.findUniqueOrThrow({ where: { id: campaignId } });
  const { html, text } = renderEmail(c, `${siteUrl()}/abonelik/iptal`);
  const safeSubject = stripHeaderNewlines(c.subject, 240);
  const { error } = await new Resend(cfg.key).emails.send({ from: cfg.from!, to, subject: `[Deneme] ${safeSubject}`, html, text });
  if (error) throw new Error(error.message);
}

/**
 * Bülteni listedeki tüm aktif abonelere gönderir. Yalnızca DRAFT (ya da yeniden deneme için
 * PARTIAL/FAILED) durumundaki bültenler gönderilebilir; aynı adrese ikinci kez gitmez.
 */
export async function sendCampaign(campaignId: string) {
  const cfg = mailConfig();
  if (!cfg.ready) throw new Error(`Eksik ayar: ${cfg.missing.join(", ")}`);

  // Çift tıklamaya karşı kilit: durum SENDING'e atomik geçer
  const lock = await db.campaign.updateMany({
    where: { id: campaignId, status: { in: ["DRAFT", "PARTIAL", "FAILED"] } },
    data: { status: "SENDING" },
  });
  if (lock.count === 0) throw new Error("Bu bülten zaten gönderiliyor ya da gönderildi.");

  try {
    return await deliver(campaignId, cfg.key!, cfg.from!);
  } catch (e) {
    // Yarıda kalırsa kilit açılır; yeniden denemede yalnızca gitmeyenlere gönderilir
    await db.campaign.update({ where: { id: campaignId }, data: { status: "PARTIAL" } });
    throw e;
  }
}

async function deliver(campaignId: string, key: string, from: string) {
  const c = await db.campaign.findUniqueOrThrow({ where: { id: campaignId } });
  const done = new Set(
    (await db.delivery.findMany({ where: { campaignId, status: "SENT" }, select: { email: true } })).map((d) => d.email),
  );
  const subs = (await db.subscriber.findMany({ where: { unsubscribedAt: null }, orderBy: { createdAt: "asc" } })).filter(
    (s) => !done.has(s.email),
  );
  const resend = new Resend(key);
  const base = siteUrl();

  for (let i = 0; i < subs.length; i += BATCH) {
    const chunk = subs.slice(i, i + BATCH);
    const payload = chunk.map((s) => {
      const unsub = `${base}/abonelik/iptal?t=${s.token}`;
      const { html, text } = renderEmail(c, unsub);
      return {
        from,
        to: s.email,
        subject: stripHeaderNewlines(c.subject, 240),
        html,
        text,
        headers: { "List-Unsubscribe": `<${unsub}>` },
      };
    });
    let ids: string[] = [];
    let err: string | null = null;
    try {
      const { data, error } = await resend.batch.send(payload);
      if (error) err = error.message;
      else ids = (data?.data ?? []).map((d) => d.id);
    } catch (e) {
      err = e instanceof Error ? e.message : "Bilinmeyen hata";
    }
    for (const [k, s] of chunk.entries()) {
      await db.delivery.upsert({
        where: { campaignId_email: { campaignId, email: s.email } },
        update: { status: err ? "FAILED" : "SENT", providerId: ids[k] ?? null, error: err },
        create: { campaignId, subscriberId: s.id, email: s.email, status: err ? "FAILED" : "SENT", providerId: ids[k] ?? null, error: err },
      });
    }
  }

  const [sent, failed] = await Promise.all([
    db.delivery.count({ where: { campaignId, status: "SENT" } }),
    db.delivery.count({ where: { campaignId, status: "FAILED" } }),
  ]);
  const status = failed === 0 ? "SENT" : sent === 0 ? "FAILED" : "PARTIAL";
  await db.campaign.update({
    where: { id: campaignId },
    data: { status, sentCount: sent, failedCount: failed, recipients: sent + failed, sentAt: new Date() },
  });
  return { sent, failed };
}
