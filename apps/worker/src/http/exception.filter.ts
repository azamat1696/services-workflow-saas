import { randomUUID } from "node:crypto";

import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from "@nestjs/common";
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
      response.status(exception.getStatus()).json({
        error: { code: "HTTP_ERROR", message: "Request rejected." },
        requestId,
      });
      return;
    }

    const name = exception instanceof Error ? exception.name : "UnknownError";
    this.logger.error(`Unhandled ${name}`);
    response.status(500).json({
      error: { code: "INTERNAL", message: "Unexpected error." },
      requestId,
    });
  }
}
