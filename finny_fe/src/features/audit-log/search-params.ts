import { EAuditAction, EAuditModule, EAuditObjectType, EAuditSource } from '@finny/shared';
import { createParser, parseAsString, parseAsStringLiteral } from 'nuqs';

import { parseAsIsoDay } from '@/lib';

import { readSeqText } from './filter-rules';

import type { inferParserType } from 'nuqs';

import type { IAuditLogFilter } from './filter-rules';

/** A whole number above zero; anything else in the address counts as not given. */
const parseAsCount = createParser({
  parse: (text) => (/^0*[1-9]\d{0,9}$/.test(text) ? Number(text) : null),
  serialize: String,
});

/** The number of one line, as the box "Số thứ tự" takes it; a text that is no number is dropped. */
const parseAsSeq = createParser({
  parse: (text) => readSeqText(text).seq,
  serialize: (seq: string) => seq,
});

/**
 * URL state of "Nhật ký truy cập" (FIN-21 UC-02): the last filter that was valid, the
 * page and the line whose details show. A box that holds something the list cannot be asked with
 * waits in the screen, not here. `seq` is also how another screen leads to one line.
 */
export const auditLogSearchParams = {
  page: parseAsCount.withDefault(1),
  from: parseAsIsoDay,
  to: parseAsIsoDay,
  companyId: parseAsString,
  actorId: parseAsString,
  module: parseAsStringLiteral(Object.values(EAuditModule)),
  action: parseAsStringLiteral(Object.values(EAuditAction)),
  objectType: parseAsStringLiteral(Object.values(EAuditObjectType)),
  traceId: parseAsString,
  subject: parseAsString,
  seq: parseAsSeq,
  source: parseAsStringLiteral(Object.values(EAuditSource)),
  /** The number of the line shown under the list. */
  line: parseAsCount,
};

export type TAuditLogParams = inferParserType<typeof auditLogSearchParams>;

/** Every filter back to step 1: what "Xóa lọc" sets. */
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

/** The filters behind "Bộ lọc khác": one of them set opens the panel, so no filter works unseen. */
const MORE_FILTERS = ['action', 'objectType', 'traceId', 'subject', 'seq', 'source'] as const;

export const hasMoreFilters = (params: TAuditLogParams): boolean =>
  MORE_FILTERS.some((name) => params[name] !== null);

/** The filter of the address, without the line that is open. */
export const toAuditLogFilter = ({ line: _line, ...filter }: TAuditLogParams): IAuditLogFilter =>
  filter;
