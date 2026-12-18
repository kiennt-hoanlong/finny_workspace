import {
  apiErrorCodeForStatus,
  EApiErrorCode,
  IApiErrorResponse,
  PARTNER_IMPORT_MAX_BODY_BYTES,
} from '@finny/shared';
import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Request, Response } from 'express';
import { AppException } from '../exceptions/app.exception';
import { TooManyLoginAttemptsException } from '../exceptions/too-many-login-attempts.exception';
import {
  FISCAL_YEAR_UPLOAD_MAX_BODY_BYTES,
  isFiscalYearFileUpload,
  isPartnerImportUpload,
} from '../http/json-body';

type TResolvedError = Pick<
  IApiErrorResponse,
  | 'statusCode'
  | 'code'
  | 'message'
  | 'errors'
  | 'fieldErrors'
  | 'mentions'
  | 'details'
  | 'retryAfterSeconds'
  | 'failedAttempts'
>;

/**
 * An error of the JSON body parser, before any route: it names the client error to answer with,
 * such as 413 with type `entity.too.large`. A body that is not JSON reaches here as a 400 already.
 */
const readBodyParserError = (
  exception: unknown,
): { statusCode: number; type: string; message: string } | null =>
  exception instanceof Error &&
  'type' in exception &&
  typeof exception.type === 'string' &&
  'status' in exception &&
  typeof exception.status === 'number' &&
  exception.status >= 400 &&
  exception.status < 500
    ? { statusCode: exception.status, type: exception.type, message: exception.message }
    : null;

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();
    const resolved = this.resolveBodyError(exception, request) ?? this.resolve(exception);

    if (resolved.statusCode >= 500) {
      this.logger.error(exception instanceof Error ? exception.stack : String(exception));
    }

    // The rate limiter sets the header itself before it throws; an AppException carries the value.
    const retryAfterSeconds =
      resolved.retryAfterSeconds ?? this.readRetryAfter(response, resolved.statusCode);
    if (resolved.retryAfterSeconds) {
      response.setHeader('Retry-After', String(resolved.retryAfterSeconds));
    }

    const body: IApiErrorResponse = {
      success: false,
      statusCode: resolved.statusCode,
      code: resolved.code,
      message: resolved.message,
      ...(resolved.errors ? { errors: resolved.errors } : {}),
      ...(resolved.fieldErrors ? { fieldErrors: resolved.fieldErrors } : {}),
      ...(resolved.mentions ? { mentions: resolved.mentions } : {}),
      ...(resolved.details ? { details: resolved.details } : {}),
      ...(retryAfterSeconds ? { retryAfterSeconds } : {}),
      ...(resolved.failedAttempts ? { failedAttempts: resolved.failedAttempts } : {}),
      path: request.url,
      timestamp: new Date().toISOString(),
      requestId: typeof request.id === 'string' ? request.id : undefined,
    };
    response.status(resolved.statusCode).json(body);
  }

  private readRetryAfter(response: Response, statusCode: number): number | undefined {
    if (statusCode !== (HttpStatus.TOO_MANY_REQUESTS as number)) {
      return undefined;
    }
    const seconds = Number(response.getHeader('Retry-After'));
    return Number.isFinite(seconds) && seconds > 0 ? seconds : undefined;
  }

  /**
   * P0-T12: an import too large has its own code, which the import page explains. So has a file of
   * a fiscal year (FIN-02 UC 4.3 5g, 3e).
   */
  private resolveBodyError(exception: unknown, request: Request): TResolvedError | null {
    const error = readBodyParserError(exception);
    if (error === null) {
      return null;
    }
    const upload = { method: request.method, url: request.originalUrl };
    if (error.type === 'entity.too.large' && isPartnerImportUpload(upload)) {
      return {
        statusCode: HttpStatus.PAYLOAD_TOO_LARGE,
        code: EApiErrorCode.PartnerImportTooLarge,
        message: `An import takes at most ${PARTNER_IMPORT_MAX_BODY_BYTES} bytes`,
      };
    }
    if (error.type === 'entity.too.large' && isFiscalYearFileUpload(upload)) {
      return {
        statusCode: HttpStatus.PAYLOAD_TOO_LARGE,
        code: EApiErrorCode.FiscalYearFileTooLarge,
        message: `The upload of a file takes at most ${FISCAL_YEAR_UPLOAD_MAX_BODY_BYTES} bytes`,
      };
    }
    return {
      statusCode: error.statusCode,
      code: apiErrorCodeForStatus(error.statusCode),
      message: error.message,
    };
  }

  private resolve(exception: unknown): TResolvedError {
    if (exception instanceof AppException) {
      return {
        statusCode: exception.getStatus(),
        code: exception.code,
        message: exception.message,
        fieldErrors: exception.fieldErrors,
        mentions: exception.mentions,
        details: exception.details,
        retryAfterSeconds: exception.retryAfterSeconds,
        failedAttempts:
          exception instanceof TooManyLoginAttemptsException ? exception.failedAttempts : undefined,
      };
    }

    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      const code = apiErrorCodeForStatus(statusCode);
      const payload = exception.getResponse();
      if (typeof payload === 'string') {
        return { statusCode, code, message: payload };
      }
      const { message, error } = payload as { message?: string | string[]; error?: string };
      // Only ValidationPipe answers with a list: one entry per rejected field.
      if (Array.isArray(message)) {
        return {
          statusCode,
          code: EApiErrorCode.ValidationFailed,
          message: error ?? 'Bad Request',
          errors: message,
        };
      }
      return { statusCode, code, message: message ?? exception.message };
    }

    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === 'P2002') {
        return {
          statusCode: HttpStatus.CONFLICT,
          code: EApiErrorCode.Conflict,
          message: 'Resource already exists',
        };
      }
      if (exception.code === 'P2025') {
        return {
          statusCode: HttpStatus.NOT_FOUND,
          code: EApiErrorCode.NotFound,
          message: 'Resource not found',
        };
      }
    }

    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      code: EApiErrorCode.Internal,
      message: 'Internal server error',
    };
  }
}
