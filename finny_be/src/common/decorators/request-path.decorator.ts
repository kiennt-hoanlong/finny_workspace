import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Request } from 'express';

/** The path a request asked for, without its query: what a refusal is logged under. */
export const RequestPath = createParamDecorator((_data: unknown, ctx: ExecutionContext): string => {
  const { originalUrl } = ctx.switchToHttp().getRequest<Request>();
  return originalUrl.split('?')[0] ?? originalUrl;
});
