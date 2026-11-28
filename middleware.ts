import { NextResponse, type NextRequest } from "next/server";

/**
 * Admin sayfalarına oturum çerezi olmadan gelenleri giriş sayfasına yollar. Asıl doğrulama ve
 * rol denetimi sunucuda yapılır. Panel düzeni yolu bilsin diye x-pathname başlığı eklenir.
 */
export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname.startsWith("/admin") && !pathname.startsWith("/admin/giris") && !req.cookies.has("kok_admin")) {
    return NextResponse.redirect(new URL("/admin/giris", req.url));
  }
  const headers = new Headers(req.headers);
  headers.set("x-pathname", pathname);
  return NextResponse.next({ request: { headers } });
}

export const config = { matcher: ["/admin/:path*"] };
