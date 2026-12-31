import { AUDIT_LOG_PAGE_SIZE, AUDIT_SEQ_MAX_DIGITS } from '@finny/shared';

import { isRangeBackwards, isUnreadableDay } from '@/lib';

import type {
  EAuditAction,
  EAuditLogSort,
  EAuditLogSortDirection,
  EAuditModule,
  EAuditObjectType,
  EAuditSource,
  IAuditLogQuery,
} from '@finny/shared';

import type { IHistoryRange } from '@/lib';

/** The filter the list was last asked with, as the address keeps it. */
export interface IAuditLogFilter {
  page: number;
  /** `null`: the default of step 1, the seven days that end today. */
  from: string | null;
  to: string | null;
  companyId: string | null;
  actorId: string | null;
  module: EAuditModule | null;
  action: EAuditAction | null;
  objectType: EAuditObjectType | null;
  traceId: string | null;
  subject: string | null;
  seq: string | null;
  source: EAuditSource | null;
  sort: EAuditLogSort;
  direction: EAuditLogSortDirection;
}

const DAYS_BEFORE_TODAY = 6;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** The seven days that end `today` (`YYYY-MM-DD`), today included (UC-02 step 1). */
export const getDefaultRange = (today: string): { from: string; to: string } => ({
  // An ISO day is read as its midnight in UTC, so whole days are taken off it.
  from: new Date(Date.parse(today) - DAYS_BEFORE_TODAY * MS_PER_DAY).toISOString().slice(0, 10),
  to: today,
});

const SEQ = new RegExp(`^\\d{1,${AUDIT_SEQ_MAX_DIGITS}}$`);

/** The box "Số thứ tự" (filter 9): empty, a whole number above zero, or a text that is neither. */
export const readSeqText = (text: string): { seq: string | null; isInvalid: boolean } => {
  const typed = text.trim();
  if (typed === '') return { seq: null, isInvalid: false };
  const digits = typed.replace(/^0+/, '');
  if (!SEQ.test(typed) || digits === '') return { seq: null, isInvalid: true };
  return { seq: digits, isInvalid: false };
};

/** What is wrong with a date box: left empty (MSG-CHUNG-14), or no real day (MSG-CHUNG-16). */
export type TDayIssue = 'required' | 'invalid' | null;

export interface IDaysCheck {
  from: TDayIssue;
  to: TDayIssue;
  /** E2: "Từ ngày" is after "Đến ngày". */
  isBackwards: boolean;
}

const issueOf = (day: string | null): TDayIssue => {
  if (!day) return 'required';
  return isUnreadableDay(day) ? 'invalid' : null;
};

/** The two date boxes (E2, E3). A line number leaves them aside, whatever they hold (filter 9). */
export const checkDays = ({ from, to }: IHistoryRange, hasSeq: boolean): IDaysCheck => {
  if (hasSeq) return { from: null, to: null, isBackwards: false };
  const issues = { from: issueOf(from), to: issueOf(to) };
  return {
    ...issues,
    isBackwards: issues.from === null && issues.to === null && isRangeBackwards({ from, to }),
  };
};

const textOrNothing = (text: string | null): string | undefined => {
  const typed = text?.trim();
  return typed === undefined || typed === '' ? undefined : typed;
};

/** What `GET /audit-logs` is asked: a line number alone, or the days with every chosen filter. */
export const toAuditLogQuery = (filter: IAuditLogFilter, today: string): IAuditLogQuery => {
  const order = { sort: filter.sort, direction: filter.direction };
  const page = { page: filter.page, limit: AUDIT_LOG_PAGE_SIZE };
  if (filter.seq) return { ...page, seq: filter.seq, ...order };
  const week = getDefaultRange(today);
  return {
    ...page,
    from: filter.from ?? week.from,
    to: filter.to ?? week.to,
    companyId: filter.companyId ?? undefined,
    actorId: filter.actorId ?? undefined,
    module: filter.module ?? undefined,
    action: filter.action ?? undefined,
    objectType: filter.objectType ?? undefined,
    traceId: textOrNothing(filter.traceId),
    subject: textOrNothing(filter.subject),
    source: filter.source ?? undefined,
    ...order,
  };
};
