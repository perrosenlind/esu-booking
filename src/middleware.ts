import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

const useSecureCookies = (process.env.NEXTAUTH_URL ?? "").startsWith("https://");

export async function middleware(request: NextRequest) {
  const token = await getToken({
    req: request,
    secret: process.env.NEXTAUTH_SECRET,
    secureCookie: useSecureCookies,
  });

  const { pathname } = request.nextUrl;

  // A null token (deliberately invalidated, e.g. user deleted) or a
  // token with no `id` is treated as unauthenticated.
  const isAuthenticated = !!token && !!token.id;

  if (pathname.startsWith("/admin")) {
    if (!isAuthenticated || token.role !== "ADMIN") {
      return NextResponse.redirect(new URL("/login", request.url));
    }
  }

  if (pathname.startsWith("/dashboard")) {
    if (!isAuthenticated) {
      return NextResponse.redirect(new URL("/login", request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/admin/:path*"],
};
