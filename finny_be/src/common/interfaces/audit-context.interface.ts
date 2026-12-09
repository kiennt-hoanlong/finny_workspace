import { EAuditSource } from '@finny/shared';

/**
 * Who is behind a change and where it comes from, for the audit log. A controller takes it from the
 * request with `@AuditContext()` and hands it to the service; a job builds it with
 * `composeSystemAuditContext`.
 */
export interface IAuditContext {
  source: EAuditSource;
  /** Empty when the system acts on its own. */
  actorId: string | null;
  /** The company the actor is working in. */
  companyId: string | null;
  ip: string | null;
  userAgent: string | null;
  /** Ties together the lines one operation produces. */
  traceId: string;
  /** Who ran an administration command, and under which signed document. */
  runBy: string | null;
}
