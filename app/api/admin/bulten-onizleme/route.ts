import { NextResponse, type NextRequest } from "next/server";
import { apiAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { renderEmail, siteUrl } from "@/lib/newsletter";

/** Bülten önizlemesi: e-postanın abonelere gideceği hâli (?id=) */
export async function GET(req: NextRequest) {
  const auth = await apiAdmin("newsletter");
  if (!auth.user) return new NextResponse("Yetkisiz", { status: auth.status });
  const c = await db.campaign.findUnique({ where: { id: req.nextUrl.searchParams.get("id") ?? "" } });
  if (!c) return new NextResponse("Bulunamadı", { status: 404 });
  const { html } = renderEmail(c, `${siteUrl()}/abonelik/iptal`);
  return new NextResponse(html, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "private, no-store",
      "x-frame-options": "SAMEORIGIN",
      "content-security-policy": "default-src 'none'; img-src 'self' https:; style-src 'unsafe-inline'; frame-ancestors 'self'; base-uri 'none'; form-action 'none'",
    },
  });
}
