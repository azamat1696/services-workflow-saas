import { randomUUID } from "node:crypto";

import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  Logger,
} from "@nestjs/common";
import { isErrorEnvelope } from "@serviceflow/contracts";
import type { Request, Response } from "express";

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const response = http.getResponse<Response>();
    const request = http.getRequest<Request>();
    const requestId = typeof request.id === "string" && request.id.length > 0 ? request.id : `req_${randomUUID()}`;

    if (exception instanceof HttpException) {
      const body = exception.getResponse();
      if (isErrorEnvelope(body)) {
        response.status(exception.getStatus()).json(body);
        return;
      }
      const status = exception.getStatus();
      response.status(status).json({
        error: {
          code: codeForStatus(status),
          message: "Request rejected.",
        },
        requestId,
      });
      return;
    }

    const name = exception instanceof Error ? exception.name : "UnknownError";
    this.logger.error(`Unhandled ${name}`);
    response.status(500).json({
      error: {
        code: "INTERNAL",
        message: "Unexpected error.",
      },
      requestId,
    });
  }
}

function codeForStatus(status: number): string {
  if (status === 400) return "VALIDATION";
  if (status === 401) return "UNAUTHENTICATED";
  if (status === 403) return "FORBIDDEN";
  if (status === 404) return "NOT_FOUND";
  if (status === 429) return "RATE_LIMITED";
  return "HTTP_ERROR";
}
