import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Request } from 'express';

/** The path a request asked for, without its query: what a refusal is logged under. */
export const pathOf = ({ originalUrl }: Pick<Request, 'originalUrl'>): string =>
  originalUrl.split('?')[0] ?? originalUrl;

/** That path, for a controller to hand to its service. */
export const RequestPath = createParamDecorator((_data: unknown, ctx: ExecutionContext): string =>
  pathOf(ctx.switchToHttp().getRequest<Request>()),
);
