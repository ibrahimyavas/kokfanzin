import { can, currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { openPdf, pdfAsset, PDF_TYPE } from "@/lib/pdf-storage";
import { publishedArticleWhere } from "@/lib/queries";

type Context = { params: Promise<{ owner: string; name: string }> };
const privateHeaders = { "Cache-Control": "private, no-store" };

async function read(context: Context, headOnly = false) {
  const missing = () => new Response(null, { status: 404, headers: privateHeaders });
  const { owner, name } = await context.params;
  const asset = pdfAsset(owner, name);
  if (!asset) return missing();
  const published = await db.article.findFirst({
    where: { ...publishedArticleWhere(), format: "PDF", pdfUrl: asset.url }, select: { id: true },
  });
  if (!published) {
    const user = await currentUser();
    if (!user || user.mustChangePassword) return missing();
    if (user.id !== owner && !can(user.role, "allArticles")) {
      const assigned = user.authorId && await db.article.findFirst({
        where: { pdfUrl: asset.url, authors: { some: { authorId: user.authorId } } }, select: { id: true },
      });
      if (!assigned) return missing();
    }
  }
  const file = await openPdf(asset);
  if (!file) return missing();
  if (headOnly) await file.body.cancel();
  return new Response(headOnly ? null : file.body, {
    headers: {
      ...privateHeaders,
      "Content-Type": PDF_TYPE,
      "Content-Length": String(file.size),
      "Content-Disposition": `inline; filename="${asset.name}"`,
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export function GET(_request: Request, context: Context) {
  return read(context);
}

export function HEAD(_request: Request, context: Context) {
  return read(context, true);
}
