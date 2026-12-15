import { Resend } from "resend";
import { stripHeaderNewlines } from "./security";

type Payload = { name: string; email: string; title: string; body: string };

/** Gönderiyi yapılandırılmış adrese iletir. Adres/anahtar yoksa sessizce false döner. */
export async function mailSubmission(p: Payload): Promise<boolean> {
  const to = process.env.SUBMISSION_MAIL_TO;
  const key = process.env.RESEND_API_KEY;
  if (!to || !key) return false;
  const resend = new Resend(key);
  const safeTitle = stripHeaderNewlines(p.title, 200);
  const safeName = stripHeaderNewlines(p.name, 120);
  const { error } = await resend.emails.send({
    from: process.env.SUBMISSION_MAIL_FROM || "Kök Fanzin <onboarding@resend.dev>",
    to,
    replyTo: stripHeaderNewlines(p.email, 200),
    subject: `[Kök] Okur gönderisi: ${safeTitle}`,
    text: `Gönderen: ${safeName} <${p.email}>\nBaşlık: ${safeTitle}\n\n${p.body}`,
  });
  return !error;
}
