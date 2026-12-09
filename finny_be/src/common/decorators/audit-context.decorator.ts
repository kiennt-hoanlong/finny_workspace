import { randomUUID } from 'node:crypto';
import { EAuditSource } from '@finny/shared';
import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { IAuditContext } from '../interfaces/audit-context.interface';
import { IAuthUser } from '../interfaces/auth-user.interface';

/** What of a request the audit log needs. */
export interface IAuditRequest {
  user?: IAuthUser;
  ip?: string;
  headers: { 'user-agent'?: string };
  /** Kept on the request so that everything recorded for it shares one id. */
  auditTraceId?: string;
}

/**
 * The trace id is made here, never taken from `x-request-id`: a caller could otherwise give
 * unrelated operations the same id (FIN-21 QT-02).
 */
export const composeAuditContext = (request: IAuditRequest): IAuditContext => {
  request.auditTraceId ??= randomUUID();
  return {
    source: EAuditSource.User,
    actorId: request.user?.id ?? null,
    companyId: request.user?.activeCompanyId ?? null,
    ip: request.ip ?? null,
    userAgent: request.headers['user-agent'] ?? null,
    traceId: request.auditTraceId,
    runBy: null,
  };
};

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
