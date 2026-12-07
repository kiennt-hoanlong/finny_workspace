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
import { TooManyLoginAttemptsException } from '../exceptions/too-many-login-attempts.exception';
import { IApiErrorResponse } from '../interfaces/api-response.interface';

interface IResolvedError {
  statusCode: number;
  message: string;
  errors?: string[];
  retryAfterSeconds?: number;
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();
    const resolved = this.resolve(exception);

    if (resolved.statusCode >= 500) {
      this.logger.error(exception instanceof Error ? exception.stack : String(exception));
    }

    const body: IApiErrorResponse = {
      success: false,
      statusCode: resolved.statusCode,
      message: resolved.message,
      ...(resolved.errors ? { errors: resolved.errors } : {}),
      ...(resolved.retryAfterSeconds ? { retryAfterSeconds: resolved.retryAfterSeconds } : {}),
      path: request.url,
      timestamp: new Date().toISOString(),
      requestId: typeof request.id === 'string' ? request.id : undefined,
    };
    if (resolved.retryAfterSeconds) {
      response.setHeader('Retry-After', String(resolved.retryAfterSeconds));
    }
    response.status(resolved.statusCode).json(body);
  }

  private resolve(exception: unknown): IResolvedError {
    if (exception instanceof TooManyLoginAttemptsException) {
      return {
        statusCode: exception.getStatus(),
        message: exception.message,
        retryAfterSeconds: exception.retryAfterSeconds,
      };
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const payload = exception.getResponse();
      if (typeof payload === 'string') {
        return { statusCode: status, message: payload };
      }
      const { message, error } = payload as { message?: string | string[]; error?: string };
      if (Array.isArray(message)) {
        return { statusCode: status, message: error ?? 'Bad Request', errors: message };
      }
      return { statusCode: status, message: message ?? exception.message };
    }

    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === 'P2002') {
        return { statusCode: HttpStatus.CONFLICT, message: 'Resource already exists' };
      }
      if (exception.code === 'P2025') {
        return { statusCode: HttpStatus.NOT_FOUND, message: 'Resource not found' };
      }
    }

    return { statusCode: HttpStatus.INTERNAL_SERVER_ERROR, message: 'Internal server error' };
  }
}
