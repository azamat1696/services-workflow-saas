import { CanActivate, ExecutionContext, HttpException, Inject, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { ApiEnv } from "@serviceflow/config";
import { IdentityError, IdentityService, type AuthContext } from "@serviceflow/application";
import type { Request } from "express";

import { API_ENV } from "../health/health.service";
import { csrfTokenFrom, sessionTokenFrom } from "./cookies";
import { IDENTITY } from "./identity.tokens";
import { IS_PUBLIC } from "./public";

export type RequestWithAuth = Request & { auth?: AuthContext };

@Injectable()
export class CsrfGuard implements CanActivate {
  constructor(
    @Inject(IDENTITY) private readonly identity: IdentityService,
    @Inject(API_ENV) private readonly env: ApiEnv,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithAuth>();
    const method = request.method.toUpperCase();
    if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
      return true;
    }
    const origin = request.headers.origin;
    const referer = request.headers.referer;
    const allowed = this.env.WEB_ORIGIN;
    const originOk = origin === allowed || (typeof referer === "string" && referer.startsWith(`${allowed}/`));
    if (!originOk) {
      throw envelope(new IdentityError("ORIGIN_REJECTED", 403, "Origin is not allowed."), request);
    }
    const sessionToken = sessionTokenFrom(request, this.env.APP_ENV);
    const session = sessionToken ? (await this.identity.authenticate(sessionToken))?.session ?? null : null;
    const header = request.headers["x-csrf-token"];
    try {
      this.identity.assertCsrf(
        session,
        typeof header === "string" ? header : undefined,
        csrfTokenFrom(request, this.env.APP_ENV),
      );
    } catch (error) {
      if (error instanceof IdentityError) {
        throw envelope(error, request);
      }
      throw error;
    }
    return true;
  }
}

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    @Inject(IDENTITY) private readonly identity: IdentityService,
    @Inject(API_ENV) private readonly env: ApiEnv,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [
      context.getHandler(),
      context.getClass(),
    ]);
    const request = context.switchToHttp().getRequest<RequestWithAuth>();
    const auth = await this.identity.authenticate(sessionTokenFrom(request, this.env.APP_ENV));
    if (auth) {
      request.auth = auth;
    }
    if (isPublic) {
      return true;
    }
    if (!auth) {
      throw envelope(new IdentityError("UNAUTHENTICATED", 401, "Authentication is required."), request);
    }
    return true;
  }
}

function envelope(error: IdentityError, request: Request): HttpException {
  const requestId = typeof request.id === "string" ? request.id : "req_unknown";
  return new HttpException(
    { error: { code: error.code, message: error.message }, requestId },
    error.status,
  );
}
