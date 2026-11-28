import { Resend } from "resend";

type Payload = { name: string; email: string; title: string; body: string };

/** Gönderiyi yapılandırılmış adrese iletir. Adres/anahtar yoksa sessizce false döner. */
export async function mailSubmission(p: Payload): Promise<boolean> {
  const to = process.env.SUBMISSION_MAIL_TO;
  const key = process.env.RESEND_API_KEY;
  if (!to || !key) return false;
  const resend = new Resend(key);
  const { error } = await resend.emails.send({
    from: process.env.SUBMISSION_MAIL_FROM || "Kök Fanzin <onboarding@resend.dev>",
    to,
    replyTo: p.email,
    subject: `[Kök] Okur gönderisi: ${p.title}`,
    text: `Gönderen: ${p.name} <${p.email}>\nBaşlık: ${p.title}\n\n${p.body}`,
  });
  return !error;
}
