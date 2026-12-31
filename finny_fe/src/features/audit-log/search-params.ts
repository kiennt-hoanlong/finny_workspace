import {
  EAuditAction,
  EAuditLogSort,
  EAuditLogSortDirection,
  EAuditModule,
  EAuditObjectType,
  EAuditSource,
} from '@finny/shared';
import { parseAsInteger, parseAsString, parseAsStringLiteral } from 'nuqs';

import { parseAsIsoDay } from '@/lib';

import type { inferParserType } from 'nuqs';

import type { IAuditLogFilter } from './filter-rules';

/**
 * URL state of "Nhật ký truy cập" (FIN-21 UC-02): the last filter that was valid, the order, the
 * page and the line whose details show. A box that holds something the list cannot be asked with
 * waits in the screen, not here. `seq` is also how another screen leads to one line.
 */
export const auditLogSearchParams = {
  page: parseAsInteger.withDefault(1),
  from: parseAsIsoDay,
  to: parseAsIsoDay,
  companyId: parseAsString,
  actorId: parseAsString,
  module: parseAsStringLiteral(Object.values(EAuditModule)),
  action: parseAsStringLiteral(Object.values(EAuditAction)),
  objectType: parseAsStringLiteral(Object.values(EAuditObjectType)),
  traceId: parseAsString,
  subject: parseAsString,
  seq: parseAsString,
  source: parseAsStringLiteral(Object.values(EAuditSource)),
  sort: parseAsStringLiteral(Object.values(EAuditLogSort)).withDefault(EAuditLogSort.OccurredAt),
  direction: parseAsStringLiteral(Object.values(EAuditLogSortDirection)).withDefault(
    EAuditLogSortDirection.Desc,
  ),
  /** The number of the line shown under the list. */
  line: parseAsInteger,
};

export type TAuditLogParams = inferParserType<typeof auditLogSearchParams>;

/** Every filter back to step 1, the order kept: what "Xóa lọc" sets. */
export const CLEARED_FILTERS = {
  page: null,
  from: null,
  to: null,
  companyId: null,
  actorId: null,
  module: null,
  action: null,
  objectType: null,
  traceId: null,
  subject: null,
  seq: null,
  source: null,
  line: null,
} satisfies Partial<Record<keyof TAuditLogParams, null>>;

/** The filter of the address, without the line that is open. */
export const toAuditLogFilter = ({ line: _line, ...filter }: TAuditLogParams): IAuditLogFilter =>
  filter;
