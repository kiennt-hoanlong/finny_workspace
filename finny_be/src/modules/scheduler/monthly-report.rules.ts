import { EAuditAction } from '@finny/shared';
import { BUSINESS_TIME_ZONE, calendarDateOf } from '../../common/rules/calendar';
import { describeChange, IChange } from './report-change.rules';

const DAY_MS = 24 * 60 * 60 * 1000;
/** QT-46.6: an open account not signed in for more than this goes in the report. */
const INACTIVE_DAYS = 90;
/** Viet Nam has no summer time: midnight there is 17:00 UTC the day before. */
const OFFSET_MS = 7 * 60 * 60 * 1000;

/**
 * What never goes in the report: a login and a logout change nothing (FIN-21, rows 12 and 24 of the
 * logged actions; a logout "không vào báo cáo ngoại lệ hằng tháng").
 */
export const NOT_REPORTED_ACTIONS: readonly EAuditAction[] = [
  EAuditAction.Login,
  EAuditAction.Logout,
];

/** The month a report covers: the calendar month before `now`, as moments. */
export const reportedMonthOf = (now: Date): { month: string; from: Date; to: Date } => {
  const [year, month] = calendarDateOf(now).split('-').map(Number) as [number, number];
  const startOf = (y: number, m: number): Date => new Date(Date.UTC(y, m - 1, 1) - OFFSET_MS);
  const previousYear = month === 1 ? year - 1 : year;
  const previousMonth = month === 1 ? 12 : month - 1;
  return {
    month: `${previousYear}-${String(previousMonth).padStart(2, '0')}`,
    from: startOf(previousYear, previousMonth),
    to: startOf(year, month),
  };
};

/** An audit line as the report reads it: when, who, what, and the record it is about. */
export interface IReportedLine extends IChange {
  occurredAt: Date;
  actorName: string | null;
  /** The record's code and name, or the account's name; null when the line is about no one. */
  subject: string | null;
}

/** Counted once per person, with how many times (QT-21a f, Bảng 3.3b). */
const COUNTED: Readonly<Record<string, string>> = {
  [EAuditAction.Reveal]: 'xem đủ số',
  [EAuditAction.Rejected]: 'bị từ chối',
};

const timeFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: BUSINESS_TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hourCycle: 'h23',
});

const formatMoment = (moment: Date): string => {
  const parts = Object.fromEntries(
    timeFormat.formatToParts(moment).map(({ type, value }) => [type, value]),
  );
  return `${parts.hour}:${parts.minute} ${parts.day}/${parts.month}/${parts.year}`;
};

/**
 * QT-46.2: one line per change, oldest first, naming when, who, what and on whom; looks at full
 * numbers and refusals once per person with their count. Values never appear: no number, masked or
 * not. The mail is plain text, so a name shows as it was typed.
 */
export const composeReportLines = (lines: readonly IReportedLine[]): string[] => {
  const ordered = [...lines].sort(
    (left, right) => left.occurredAt.getTime() - right.occurredAt.getTime(),
  );
  const changes: string[] = [];
  const counts = new Map<string, number>();
  for (const line of ordered) {
    const who = line.actorName ?? 'Hệ thống';
    const counted = COUNTED[line.action];
    if (counted) {
      const key = `${who} · ${counted}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    } else {
      const about = line.subject === null ? '' : ` · ${line.subject}`;
      changes.push(`${formatMoment(line.occurredAt)} · ${who} · ${describeChange(line)}${about}`);
    }
  }
  return [...changes, ...[...counts].map(([key, count]) => `${key} ${count} lần`)];
};

/** QT-46.6: open accounts whose last sign-in, or creation when never, is over 90 days back. */
export const findInactiveAccounts = (
  accounts: readonly { name: string; lastLoginAt: Date | null; createdAt: Date }[],
  at: Date,
): string[] =>
  accounts.flatMap(({ name, lastLoginAt, createdAt }) => {
    const days = Math.floor((at.getTime() - (lastLoginAt ?? createdAt).getTime()) / DAY_MS);
    return days > INACTIVE_DAYS ? [`${name} · ${days} ngày không đăng nhập`] : [];
  });
