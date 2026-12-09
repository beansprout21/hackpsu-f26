// Next 16 proxy (formerly middleware): mounts the Auth0 routes (/auth/login, /auth/callback,
// /auth/logout, /auth/profile, ...). Every page is public: Sprout needs no account (the plan lives in the browser).
import { NextResponse, type NextRequest } from "next/server";
import { auth0 } from "@/lib/auth0";
import { authBypassed } from "@/lib/server/auth";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (authBypassed() && !pathname.startsWith("/auth")) {
    // Emergency demo switch (#39): no login redirect; requireSession() returns a demo session.
    // Auth0 is skipped entirely here, so a missing or broken Auth0 config can't 500 every page (#97).
    return NextResponse.next();
  }

  const authResponse = await auth0.middleware(request);
  if (pathname.startsWith("/auth")) return authResponse;

  return authResponse;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt).*)"],
};
