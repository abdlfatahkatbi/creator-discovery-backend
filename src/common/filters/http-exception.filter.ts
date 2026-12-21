import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger, // FIX: for error logging
} from '@nestjs/common';
import { Request, Response } from 'express'; // FIX: need Request to reuse requestId
import { randomUUID } from 'crypto';

// FIX: generic fallback codes for exceptions NestJS or a library throws on
// its own (ThrottlerException, Passport's UnauthorizedException, the
// built-in 404 when no route matches...) — anything that reaches here
// WITHOUT our own {code, message} shape attached. Approved 2026-10-11,
// implemented now.
const STATUS_CODE_FALLBACK: Record<number, { code: string; message: string }> =
  {
    401: {
      code: 'TOKEN_MISSING_OR_INVALID_AUTH',
      message: 'Access token is missing or invalid',
    },
    403: {
      code: 'FORBIDDEN_ROLE_AUTH',
      message: 'You do not have permission to perform this action',
    },
    404: { code: 'ROUTE_NOT_FOUND', message: 'Route not found' },
    429: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many requests, please try again later',
    },
  };

@Catch() // FIX: was @Catch(HttpException) — now catches all errors
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name); // FIX: log server errors

  catch(exception: unknown, host: ArgumentsHost) {
    // FIX: was HttpException only
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request & { requestId?: string }>(); // FIX: reuse shared requestId
    const requestId = request.requestId ?? randomUUID(); // FIX: same ID as interceptor

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = 'INTERNAL_SERVER_ERROR'; // FIX: renamed from INTERNAL_ERROR to match the approved generic code list
    let message = 'Internal server error';
    let errors: { field: string; message: string }[] | undefined;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const exceptionResponse = exception.getResponse();

      // FIX: start from the generic fallback for this status (if we have
      // one), THEN let our own thrown {code, message} override it below.
      // This way a library-thrown exception (no code of its own) still
      // gets a sensible, documented code instead of UNKNOWN_ERROR.
      const fallback = STATUS_CODE_FALLBACK[status];
      code = fallback?.code ?? 'UNKNOWN_ERROR';
      message = fallback?.message ?? exception.message;

      if (
        typeof exceptionResponse === 'object' &&
        exceptionResponse !== null &&
        'code' in exceptionResponse
      ) {
        code = (exceptionResponse as any).code;
        message = (exceptionResponse as any).message;
        if ('errors' in exceptionResponse) {
          errors = (exceptionResponse as any).errors;
        }
      }
      if (status >= 500) {
        // FIX: log server errors only
        this.logger.error(
          `[${requestId}] ${request.method} ${request.url}`,
          (exception as Error).stack,
        );
      }
    } else {
      // FIX: unexpected error (TypeError etc.) — log it, hide details from client
      this.logger.error(
        `[${requestId}] ${request.method} ${request.url}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    response.status(status).json({
      error: { code, message, ...(errors && { errors }) },
      meta: {
        requestId, // FIX: same ID as interceptor
        timestamp: new Date().toISOString(),
      },
    });
  }
}
