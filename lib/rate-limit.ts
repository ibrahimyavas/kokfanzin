import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { db } from "./db";
import { getRateLimitSecret } from "./security";

export function requestIp(headers: Headers) {
  const forwarded = process.env.VERCEL ? headers.get("x-vercel-forwarded-for") : headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim();
  return ip && isIP(ip) ? ip : "unknown";
}

export async function takeRateLimit(scope: string, key: string, limit: number, windowMs: number) {
  const hash = createHmac("sha256", getRateLimitSecret())
    .update(`${scope}:${key}`)
    .digest("hex");
  const now = new Date();
  const expiresAt = new Date(now.getTime() + windowMs);
  const rows = await db.$queryRaw<{ hits: number }[]>`
    INSERT INTO "RateLimit" ("key", "hits", "expiresAt") VALUES (${hash}, 1, ${expiresAt})
    ON CONFLICT ("key") DO UPDATE SET
      "hits" = CASE WHEN "RateLimit"."expiresAt" <= ${now} THEN 1 ELSE "RateLimit"."hits" + 1 END,
      "expiresAt" = CASE WHEN "RateLimit"."expiresAt" <= ${now} THEN ${expiresAt} ELSE "RateLimit"."expiresAt" END
    WHERE "RateLimit"."expiresAt" <= ${now} OR "RateLimit"."hits" < ${limit}
    RETURNING "hits"
  `;
  if (rows.length && Math.random() < 0.01) {
    await db.$executeRaw`
      DELETE FROM "RateLimit" WHERE "key" IN (
        SELECT "key" FROM "RateLimit" WHERE "expiresAt" < ${new Date(now.getTime() - 86_400_000)}
        ORDER BY "expiresAt" LIMIT 500
      ) AND "expiresAt" <= ${now}
    `.catch(() => undefined);
  }
  return rows.length > 0;
}
