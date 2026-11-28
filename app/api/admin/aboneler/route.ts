import { NextResponse } from "next/server";
import { can, currentUser } from "@/lib/auth";
import { db } from "@/lib/db";

/** Aktif aboneleri CSV olarak indirir (mail servisine aktarmak için). */
export async function GET() {
  const u = await currentUser();
  if (!u || !can(u.role, "subscribers")) return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });
  const subs = await db.subscriber.findMany({ where: { unsubscribedAt: null }, orderBy: { createdAt: "asc" } });
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const csv = ["email,kaynak,tarih", ...subs.map((x) => [esc(x.email), esc(x.source ?? ""), x.createdAt.toISOString()].join(","))].join("\n");
  return new NextResponse("﻿" + csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="kok-aboneler-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
