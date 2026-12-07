import { randomUUID } from 'node:crypto';

import { apiErrorCodeForStatus } from '@finny/shared';

import type { EApiErrorCode, IApiErrorResponse } from '@finny/shared';
import type { HttpBindings } from '@hono/node-server';
import type { Context, MiddlewareHandler } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';

export const REQUEST_ID_HEADER = 'x-request-id';

export interface IAppEnv {
  /** Missing in unit tests, which call the app without a socket. */
  Bindings?: Partial<HttpBindings>;
  Variables: { requestId: string };
}

export type TAppContext = Context<IAppEnv>;

/**
 * Gives every request an id. It is sent to the backend, which logs under it and repeats it in
 * its error bodies, and back to the browser: one id finds the lines of both servers.
 * Always a new one: an id chosen by the browser would end up in the logs unchecked.
 */
export const assignRequestId: MiddlewareHandler<IAppEnv> = async (context, next) => {
  const requestId = randomUUID();
  context.set('requestId', requestId);
  await next();
  context.header(REQUEST_ID_HEADER, requestId);
};

interface IErrorBodyInput {
  statusCode: number;
  message: string;
  path: string;
  requestId: string;
  /** Defaults to the code the status implies. */
  code?: EApiErrorCode;
}

/** An error in the backend's shape, so the browser reads every failure the same way. */
export const composeErrorBody = ({
  statusCode,
  message,
  path,
  requestId,
  code = apiErrorCodeForStatus(statusCode),
}: IErrorBodyInput): IApiErrorResponse => ({
  success: false,
  statusCode,
  code,
  message,
  path,
  timestamp: new Date().toISOString(),
  requestId,
});

/** Answers with an error this server raises itself (the backend's own errors are relayed as-is). */
export const respondWithError = (
  context: TAppContext,
  statusCode: ContentfulStatusCode,
  message: string,
  code?: EApiErrorCode,
): Response =>
  context.json(
    composeErrorBody({
      statusCode,
      message,
      path: context.req.path,
      requestId: context.get('requestId'),
      code,
    }),
    statusCode,
  );
