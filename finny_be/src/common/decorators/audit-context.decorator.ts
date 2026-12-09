import { randomUUID } from 'node:crypto';
import { EAuditSource } from '@finny/shared';
import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { IAuditContext } from '../interfaces/audit-context.interface';
import { IAuthUser } from '../interfaces/auth-user.interface';

/** The longest trace id the audit log stores. */
const TRACE_ID_MAX_LENGTH = 64;

/** What of a request the audit log needs. `id` is the request id set by the logger. */
export interface IAuditRequest {
  user?: IAuthUser;
  ip?: string;
  id?: unknown;
  headers: { 'user-agent'?: string };
}

export const composeAuditContext = (request: IAuditRequest): IAuditContext => ({
  source: EAuditSource.User,
  actorId: request.user?.id ?? null,
  // A session does not carry the company the user works in yet.
  companyId: null,
  ip: request.ip ?? null,
  userAgent: request.headers['user-agent'] ?? null,
  // The request id may come from the caller (`x-request-id`). One that cannot be stored is replaced,
  // so the lines of one operation always share an id.
  traceId:
    typeof request.id === 'string' && request.id !== '' && request.id.length <= TRACE_ID_MAX_LENGTH
      ? request.id
      : randomUUID(),
  runBy: null,
});

/** For what runs without a request: a scheduled job, the setup, an administration command. */
export const composeSystemAuditContext = (
  source: EAuditSource,
  runBy: string | null = null,
): IAuditContext => ({
  source,
  actorId: null,
  companyId: null,
  ip: null,
  userAgent: null,
  traceId: randomUUID(),
  runBy,
});

/** The audit context of the current request, to hand to the service that records the change. */
export const AuditContext = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): IAuditContext =>
    composeAuditContext(ctx.switchToHttp().getRequest<IAuditRequest>()),
);
