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
    let code = 'INTERNAL_ERROR';
    let message = 'Internal server error'; // FIX: generic message for unexpected errors

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const exceptionResponse = exception.getResponse();
      code = 'UNKNOWN_ERROR';
      message = exception.message;
      if (
        typeof exceptionResponse === 'object' &&
        exceptionResponse !== null &&
        'code' in exceptionResponse
      ) {
        code = (exceptionResponse as any).code;
        message = (exceptionResponse as any).message;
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
      error: { code, message },
      meta: {
        requestId, // FIX: same ID as interceptor
        timestamp: new Date().toISOString(),
      },
    });
  }
}
