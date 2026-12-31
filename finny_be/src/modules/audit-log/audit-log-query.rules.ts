import {
  AUDIT_SHARED_COMPANY,
  AUDIT_SUBJECT_SEARCH_MAX_LENGTH,
  AUDIT_SYSTEM_ACTOR,
  AUDIT_TRACE_ID_MAX_LENGTH,
  EApiErrorCode,
  IAuditLogQuery,
} from '@finny/shared';
import { HttpStatus } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { escapeLikePattern } from '../../database/prisma-filters';
import { composeHistoryRange } from './record-history.rules';

/** `audit_logs.seq` is a 32-bit integer: a larger number is the number of no line. */
const SEQ_MAX = 2_147_483_647n;

const NOTHING = Prisma.sql`FALSE`;

const tooLong = (field: string, limit: number): AppException =>
  new AppException(
    HttpStatus.BAD_REQUEST,
    EApiErrorCode.AuditLogFilterTooLong,
    `The filter "${field}" holds more than ${limit} characters`,
    { mentions: [field, String(limit)] },
  );

/**
 * What the form of the screen checks before it asks (UC-02 E2, E3, filters 7 and 8), checked again
 * for a request sent straight to the server. A line number leaves the days aside (filter 9).
 */
export const assertAuditLogQuery = ({ seq, from, to, traceId, subject }: IAuditLogQuery): void => {
  if (traceId !== undefined && traceId.length > AUDIT_TRACE_ID_MAX_LENGTH) {
    throw tooLong('traceId', AUDIT_TRACE_ID_MAX_LENGTH);
  }
  if (subject !== undefined && subject.length > AUDIT_SUBJECT_SEARCH_MAX_LENGTH) {
    throw tooLong('subject', AUDIT_SUBJECT_SEARCH_MAX_LENGTH);
  }
  if (seq !== undefined) {
    return;
  }
  if (!from || !to || from > to) {
    throw new AppException(
      HttpStatus.BAD_REQUEST,
      EApiErrorCode.AuditLogRangeInvalid,
      'The audit log needs a first day that is not after the last day',
    );
  }
};

/** The lines the viewer may see at all (UC-02 A1): those of `viewedCompanyIds` and the shared ones. */
const scopeSql = (viewedCompanyIds: readonly string[]): Prisma.Sql =>
  Prisma.sql`(a."companyId" IS NULL OR a."companyId" = ANY(${[...viewedCompanyIds]}))`;

const companySql = (companyId: string, viewedCompanyIds: readonly string[]): Prisma.Sql => {
  if (companyId === AUDIT_SHARED_COMPANY) {
    return Prisma.sql`a."companyId" IS NULL`;
  }
  // A company the viewer holds no View cell at is never named to the database (QT-10 d).
  if (!viewedCompanyIds.includes(companyId)) {
    return NOTHING;
  }
  return Prisma.sql`(a."companyId" = ${companyId}
    OR a."relatedCompanyIds" @> ARRAY[${companyId}]::text[])`;
};

const filterSqls = (query: IAuditLogQuery, viewedCompanyIds: readonly string[]): Prisma.Sql[] => {
  const range = composeHistoryRange(query.from, query.to);
  const subject = query.subject?.trim();
  return [
    ...(range?.gte ? [Prisma.sql`a."occurredAt" >= ${range.gte}`] : []),
    ...(range?.lt ? [Prisma.sql`a."occurredAt" < ${range.lt}`] : []),
    ...(query.companyId ? [companySql(query.companyId, viewedCompanyIds)] : []),
    ...(query.actorId === AUDIT_SYSTEM_ACTOR ? [Prisma.sql`a."actorId" IS NULL`] : []),
    ...(query.actorId && query.actorId !== AUDIT_SYSTEM_ACTOR
      ? [Prisma.sql`a."actorId" = ${query.actorId}`]
      : []),
    ...(query.module ? [Prisma.sql`a."module" = ${query.module}`] : []),
    ...(query.action ? [Prisma.sql`a."action" = ${query.action}`] : []),
    ...(query.objectType ? [Prisma.sql`a."objectType" = ${query.objectType}`] : []),
    ...(query.source ? [Prisma.sql`a."source" = ${query.source}::"AuditSource"`] : []),
    ...(query.traceId ? [Prisma.sql`a."traceId" = ${query.traceId}`] : []),
    ...(subject
      ? [
          Prisma.sql`fold_search_text(a."objectLabel") LIKE fold_search_text(${`%${escapeLikePattern(subject)}%`})`,
        ]
      : []),
  ];
};

/**
 * The `WHERE` of the list on the lines `a` (UC-02 steps 1 to 4, table "Điều kiện lọc nhật ký").
 * Every filter has its index (migration fin21_audit_log_read).
 */
export const composeAuditLogConditions = (
  query: IAuditLogQuery,
  viewedCompanyIds: readonly string[],
): Prisma.Sql => {
  const scope = scopeSql(viewedCompanyIds);
  if (query.seq !== undefined) {
    const seq = BigInt(query.seq);
    return seq > SEQ_MAX ? NOTHING : Prisma.sql`${scope} AND a."seq" = ${Number(seq)}`;
  }
  return Prisma.join([scope, ...filterSqls(query, viewedCompanyIds)], ' AND ');
};

/**
 * The `ORDER BY` of the list, on the lines `a`: always the newest first (UC-02 step 2; no column
 * sorts, decided by the owner, 31/12/2026). The number of the line settles two lines of one time.
 */
export const AUDIT_LOG_ORDER = Prisma.sql`a."occurredAt" DESC, a."seq" DESC`;
