import { NextResponse, type NextRequest } from "next/server";
import { can, currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { renderEmail, siteUrl } from "@/lib/newsletter";

/** Bülten önizlemesi: e-postanın abonelere gideceği hâli (?id=) */
export async function GET(req: NextRequest) {
  const u = await currentUser();
  if (!u || !can(u.role, "newsletter")) return new NextResponse("Yetkisiz", { status: 401 });
  const c = await db.campaign.findUnique({ where: { id: req.nextUrl.searchParams.get("id") ?? "" } });
  if (!c) return new NextResponse("Bulunamadı", { status: 404 });
  const { html } = renderEmail(c, `${siteUrl()}/abonelik/iptal`);
  return new NextResponse(html, { headers: { "content-type": "text/html; charset=utf-8" } });
}
