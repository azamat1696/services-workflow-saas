import { Body, Controller, Get, HttpCode, HttpException, Inject, Param, Patch, Post, Req, Res } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { IdentityError, IdentityService } from "@serviceflow/application";
import type { ApiEnv } from "@serviceflow/config";
import type { Response } from "express";

import { requestIdOf } from "../../request-id";
import { API_ENV } from "../health/health.service";
import {
  clearCookie,
  csrfCookieName,
  sessionCookieName,
  sessionTokenFrom,
  setCookie,
} from "./cookies";
import {
  AcceptInviteDto,
  ChangeMemberDto,
  ForgotPasswordDto,
  InviteDto,
  LoginDto,
  RegisterDto,
  ResetPasswordDto,
  SwitchTenantDto,
  TokenDto,
  UpdateSettingsDto,
} from "./identity.dto";
import type { RequestWithAuth } from "./identity.guard";
import { IDENTITY } from "./identity.tokens";
import { Public } from "./public";

const SESSION_MAX_AGE = 7 * 24 * 60 * 60;
const CSRF_MAX_AGE = 7 * 24 * 60 * 60;

@ApiTags("auth")
@Controller()
export class IdentityController {
  constructor(
    @Inject(IDENTITY) private readonly identity: IdentityService,
    @Inject(API_ENV) private readonly env: ApiEnv,
  ) {}

  @Public()
  @Get("auth/csrf")
  async csrf(@Req() request: RequestWithAuth, @Res({ passthrough: true }) response: Response) {
    const token = await this.identity.issueCsrf(sessionTokenFrom(request, this.env.APP_ENV));
    setCookie(response, csrfCookieName(this.env.APP_ENV), token, this.env.APP_ENV, CSRF_MAX_AGE);
    return { data: { csrfToken: token }, meta: { requestId: requestIdOf(request) } };
  }

  @Public()
  @Post("auth/register")
  @HttpCode(201)
  async register(@Body() body: RegisterDto, @Req() request: RequestWithAuth) {
    try {
      const result = await this.identity.register({
        ...body,
        defaultCurrency: body.defaultCurrency ?? "TRY",
      });
      return {
        data: {
          status: "pending_verification",
          ...(this.env.APP_ENV === "test" ? { verificationToken: result.verificationToken } : {}),
        },
        meta: { requestId: requestIdOf(request) },
      };
    } catch (error) {
      throw this.asHttp(error, request);
    }
  }

  @Public()
  @Post("auth/verify-email")
  @HttpCode(200)
  async verify(@Body() body: TokenDto, @Req() request: RequestWithAuth) {
    try {
      await this.identity.verifyEmail(body.token);
      return { data: { status: "verified" }, meta: { requestId: requestIdOf(request) } };
    } catch (error) {
      throw this.asHttp(error, request);
    }
  }

  @Public()
  @Post("auth/login")
  @HttpCode(200)
  async login(
    @Body() body: LoginDto,
    @Req() request: RequestWithAuth,
    @Res({ passthrough: true }) response: Response,
  ) {
    try {
      const result = await this.identity.login(body);
      this.writeSession(response, result.sessionToken, result.csrfToken);
      return {
        data: { activeTenantId: result.activeTenantId, csrfToken: result.csrfToken },
        meta: { requestId: requestIdOf(request) },
      };
    } catch (error) {
      throw this.asHttp(error, request);
    }
  }

  @Post("auth/logout")
  @HttpCode(200)
  async logout(@Req() request: RequestWithAuth, @Res({ passthrough: true }) response: Response) {
    await this.identity.logout(sessionTokenFrom(request, this.env.APP_ENV) ?? "");
    clearCookie(response, sessionCookieName(this.env.APP_ENV), this.env.APP_ENV);
    clearCookie(response, csrfCookieName(this.env.APP_ENV), this.env.APP_ENV);
    return { data: { status: "logged_out" }, meta: { requestId: requestIdOf(request) } };
  }

  @Get("auth/me")
  me(@Req() request: RequestWithAuth) {
    const auth = this.requireAuth(request);
    return {
      data: {
        userId: auth.user.id,
        email: auth.user.emailNormalized,
        displayName: auth.user.displayName,
        emailVerifiedAt: auth.user.emailVerifiedAt?.toISOString() ?? null,
        activeTenantId: auth.session.activeTenantId,
        memberships: auth.memberships.map((membership) => ({
          id: membership.id,
          tenantId: membership.tenantId,
          tenantName: membership.tenantName,
          role: membership.role,
          status: membership.status,
        })),
      },
      meta: { requestId: requestIdOf(request) },
    };
  }

  @Post("auth/switch-tenant")
  @HttpCode(200)
  async switchTenant(
    @Body() body: SwitchTenantDto,
    @Req() request: RequestWithAuth,
    @Res({ passthrough: true }) response: Response,
  ) {
    try {
      const result = await this.identity.switchTenant(this.requireAuth(request), body.tenantId);
      this.writeSession(response, result.sessionToken, result.csrfToken);
      return {
        data: { activeTenantId: result.activeTenantId, csrfToken: result.csrfToken },
        meta: { requestId: requestIdOf(request) },
      };
    } catch (error) {
      throw this.asHttp(error, request);
    }
  }

  @Public()
  @Post("auth/forgot-password")
  @HttpCode(200)
  async forgot(@Body() body: ForgotPasswordDto, @Req() request: RequestWithAuth) {
    const result = await this.identity.forgotPassword(body.email);
    return {
      data: {
        status: "accepted",
        ...(this.env.APP_ENV === "test" && result.resetToken ? { resetToken: result.resetToken } : {}),
      },
      meta: { requestId: requestIdOf(request) },
    };
  }

  @Public()
  @Post("auth/reset-password")
  @HttpCode(200)
  async reset(@Body() body: ResetPasswordDto, @Req() request: RequestWithAuth) {
    try {
      await this.identity.resetPassword(body);
      return { data: { status: "reset" }, meta: { requestId: requestIdOf(request) } };
    } catch (error) {
      throw this.asHttp(error, request);
    }
  }

  @Get("tenant/settings")
  async settings(@Req() request: RequestWithAuth) {
    try {
      const settings = await this.identity.settings(this.requireAuth(request));
      return { data: settings, meta: { requestId: requestIdOf(request) } };
    } catch (error) {
      throw this.asHttp(error, request);
    }
  }

  @Patch("tenant/settings")
  async updateSettings(@Body() body: UpdateSettingsDto, @Req() request: RequestWithAuth) {
    try {
      const settings = await this.identity.updateSettings(this.requireAuth(request), body);
      return { data: settings, meta: { requestId: requestIdOf(request) } };
    } catch (error) {
      throw this.asHttp(error, request);
    }
  }

  @Get("members")
  async members(@Req() request: RequestWithAuth) {
    try {
      const members = await this.identity.listMembers(this.requireAuth(request));
      return {
        data: members.map(toMember),
        meta: { requestId: requestIdOf(request) },
      };
    } catch (error) {
      throw this.asHttp(error, request);
    }
  }

  @Get("members/:id")
  async member(@Param("id") id: string, @Req() request: RequestWithAuth) {
    try {
      return { data: toMember(await this.identity.getMember(this.requireAuth(request), id)), meta: { requestId: requestIdOf(request) } };
    } catch (error) {
      throw this.asHttp(error, request);
    }
  }

  @Patch("members/:id")
  async changeMember(@Param("id") id: string, @Body() body: ChangeMemberDto, @Req() request: RequestWithAuth) {
    try {
      await this.identity.changeMember(this.requireAuth(request), id, body);
      return { data: { status: "updated" }, meta: { requestId: requestIdOf(request) } };
    } catch (error) {
      throw this.asHttp(error, request);
    }
  }

  @Post("members/:id/disable")
  @HttpCode(200)
  async disable(@Param("id") id: string, @Req() request: RequestWithAuth) {
    try {
      await this.identity.changeMember(this.requireAuth(request), id, { status: "DISABLED" });
      return { data: { status: "disabled" }, meta: { requestId: requestIdOf(request) } };
    } catch (error) {
      throw this.asHttp(error, request);
    }
  }

  @Post("invites")
  @HttpCode(201)
  async invite(@Body() body: InviteDto, @Req() request: RequestWithAuth) {
    try {
      const result = await this.identity.invite(this.requireAuth(request), body);
      return {
        data: {
          status: "invited",
          ...(this.env.APP_ENV === "test" ? { inviteToken: result.inviteToken } : {}),
        },
        meta: { requestId: requestIdOf(request) },
      };
    } catch (error) {
      throw this.asHttp(error, request);
    }
  }

  @Public()
  @Post("invites/accept")
  @HttpCode(200)
  async accept(@Body() body: AcceptInviteDto, @Req() request: RequestWithAuth) {
    try {
      await this.identity.acceptInvite(body);
      return { data: { status: "accepted" }, meta: { requestId: requestIdOf(request) } };
    } catch (error) {
      throw this.asHttp(error, request);
    }
  }

  private writeSession(response: Response, sessionToken: string, csrfToken: string): void {
    setCookie(response, sessionCookieName(this.env.APP_ENV), sessionToken, this.env.APP_ENV, SESSION_MAX_AGE);
    setCookie(response, csrfCookieName(this.env.APP_ENV), csrfToken, this.env.APP_ENV, CSRF_MAX_AGE);
  }

  private requireAuth(request: RequestWithAuth) {
    if (!request.auth) {
      throw this.asHttp(new IdentityError("UNAUTHENTICATED", 401, "Authentication is required."), request);
    }
    return request.auth;
  }

  private asHttp(error: unknown, request: RequestWithAuth): HttpException {
    if (error instanceof HttpException) {
      return error;
    }
    if (error instanceof IdentityError) {
      return new HttpException(
        { error: { code: error.code, message: error.message }, requestId: requestIdOf(request) },
        error.status,
      );
    }
    throw error;
  }
}

function toMember(membership: {
  id: string;
  tenantId: string;
  userId: string;
  role: string;
  status: string;
  tenantName: string;
}): {
  id: string;
  tenantId: string;
  role: string;
  status: string;
  tenantName: string;
} {
  return {
    id: membership.id,
    tenantId: membership.tenantId,
    role: membership.role,
    status: membership.status,
    tenantName: membership.tenantName,
  };
}
