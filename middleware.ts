import { NextResponse, type NextRequest } from "next/server";

/**
 * Admin sayfalarına oturum çerezi olmadan gelenleri giriş sayfasına yollar. Asıl doğrulama ve
 * rol denetimi sunucuda yapılır. Panel düzeni yolu bilsin diye x-pathname başlığı eklenir.
 */
export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const nonce = btoa(crypto.randomUUID());
  const dev = process.env.NODE_ENV === "development";
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' https: data: blob:",
    "font-src 'self' data:",
    "connect-src 'self' https://vercel.com/api/blob https://vercel.com/api/blob/ https://blob.vercel-storage.com https://*.blob.vercel-storage.com",
    "frame-src 'self'",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
  const headers = new Headers(req.headers);
  headers.set("x-pathname", pathname);
  headers.set("content-security-policy", csp);
  const response = pathname !== "/admin/giris" && !req.cookies.has("kok_admin")
    ? NextResponse.redirect(new URL("/admin/giris", req.url))
    : NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", csp);
  response.headers.set("X-Frame-Options", "DENY");
  return response;
}

export const config = { matcher: ["/admin/:path*"] };
