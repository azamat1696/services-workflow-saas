import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { isLocale } from "./lib/locales";

function apiOrigin(): string {
  const configured = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:3001/api/v1";
  try {
    return new URL(configured).origin;
  } catch {
    return "http://127.0.0.1:3001";
  }
}

function contentSecurityPolicy(nonce: string): string {
  const scriptSrc =
    process.env.NODE_ENV === "production"
      ? `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`
      : `script-src 'self' 'nonce-${nonce}' 'unsafe-eval'`;
  return [
    "default-src 'self'",
    scriptSrc,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self'",
    `connect-src 'self' ${apiOrigin()}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

function withSecurityPolicy(response: NextResponse, policy: string): NextResponse {
  response.headers.set("Content-Security-Policy", policy);
  return response;
}

export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const policy = contentSecurityPolicy(nonce);
  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/health") || pathname.startsWith("/_next")) {
    return withSecurityPolicy(NextResponse.next(), policy);
  }

  const segment = pathname.split("/").filter((part) => part.length > 0)[0];
  if (!segment || !isLocale(segment)) {
    const url = request.nextUrl.clone();
    url.pathname = `/tr${pathname === "/" ? "" : pathname}`;
    return withSecurityPolicy(NextResponse.redirect(url), policy);
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-locale", segment);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", policy);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  return withSecurityPolicy(response, policy);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
