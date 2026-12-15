import { NextResponse } from "next/server";
import { apiAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

/** Aktif aboneleri CSV olarak indirir (mail servisine aktarmak için). */
export async function GET() {
  const auth = await apiAdmin("subscribers");
  if (!auth.user) return NextResponse.json({ error: "Yetkisiz" }, { status: auth.status });
  const subs = await db.subscriber.findMany({ where: { unsubscribedAt: null }, orderBy: { createdAt: "asc" } });
  const esc = (value: string) => {
    const text = /^(?:\s*[=+@\-\uFF1D\uFF0B\uFF0D\uFF20]|[\t\r\n])/.test(value) ? `'${value}` : value;
    return `"${text.replace(/"/g, '""')}"`;
  };
  const csv = ["email,kaynak,tarih", ...subs.map((x) => [esc(x.email), esc(x.source ?? ""), x.createdAt.toISOString()].join(","))].join("\n");
  return new NextResponse("﻿" + csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "cache-control": "private, no-store",
      "content-disposition": `attachment; filename="kok-aboneler-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
