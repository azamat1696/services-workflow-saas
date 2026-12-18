import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { isLocale } from "./lib/locales";

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/health") || pathname.startsWith("/_next")) {
    return NextResponse.next();
  }

  const segment = pathname.split("/").filter((part) => part.length > 0)[0];
  if (!segment || !isLocale(segment)) {
    const url = request.nextUrl.clone();
    url.pathname = `/tr${pathname === "/" ? "" : pathname}`;
    return NextResponse.redirect(url);
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-locale", segment);
  return NextResponse.next({ request: { headers: requestHeaders } });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
