import type { Request, Response } from "express";

export function sessionCookieName(appEnv: string): string {
  return appEnv === "production" ? "__Host-sf_session" : "sf_session";
}

export function csrfCookieName(appEnv: string): string {
  return appEnv === "production" ? "__Host-sf_csrf" : "sf_csrf";
}

export function readCookie(header: string | undefined, name: string): string | undefined {
  if (!header) {
    return undefined;
  }
  for (const part of header.split(";")) {
    const separator = part.indexOf("=");
    if (separator <= 0) {
      continue;
    }
    const key = part.slice(0, separator).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(separator + 1).trim());
    }
  }
  return undefined;
}

export function setCookie(
  response: Response,
  name: string,
  value: string,
  appEnv: string,
  maxAgeSeconds: number,
): void {
  const secure = appEnv === "production" ? "; Secure" : "";
  response.append(
    "Set-Cookie",
    `${name}=${encodeURIComponent(value)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${maxAgeSeconds}${secure}`,
  );
}

export function clearCookie(response: Response, name: string, appEnv: string): void {
  setCookie(response, name, "", appEnv, 0);
}

export function sessionTokenFrom(request: Request, appEnv: string): string | undefined {
  const header = request.headers.cookie;
  return readCookie(typeof header === "string" ? header : undefined, sessionCookieName(appEnv));
}

export function csrfTokenFrom(request: Request, appEnv: string): string | undefined {
  const header = request.headers.cookie;
  return readCookie(typeof header === "string" ? header : undefined, csrfCookieName(appEnv));
}
