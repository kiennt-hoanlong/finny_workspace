import {
  EApiErrorCode,
  ELockStatus,
  EPeriodLockAction,
  IAccountingPeriodRights,
} from '@finny/shared';
import { addMonths } from '../../common/rules/calendar';

/** A rule of UC 4.4 the request breaks, and what its message quotes. */
export interface IPeriodRefusal {
  code: EApiErrorCode;
  mentions: string[];
}

/** A period by its month, `YYYY-MM`, as every message of UC 4.4 names it. */
export const monthOf = (day: string): string => day.slice(0, 7);

/** What the reopening of a period is checked against (QT-20.1, QT-14.1). Periods are `YYYY-MM`. */
export interface IReopenFacts {
  period: string;
  status: ELockStatus;
  isPreLocked: boolean;
  /** A reopen request of the period waits for the CEO. */
  hasPendingReopen: boolean;
  /** The company's period locked last by someone; `null` for none. */
  lastLocked: string | null;
  /** "Kỳ đầu tiên dùng Finny" of the company. */
  firstPeriod: string | null;
}

/** Mở lại 1c, 1b, 2b, 2a in the order of the flow chart; `null` when the period may reopen. */
export const findReopenRefusal = (facts: IReopenFacts): IPeriodRefusal | null => {
  if (facts.status === ELockStatus.Open) {
    return { code: EApiErrorCode.PeriodNotLocked, mentions: [facts.period] };
  }
  if (facts.hasPendingReopen) {
    return { code: EApiErrorCode.PeriodReopenPending, mentions: [facts.period] };
  }
  if (facts.isPreLocked) {
    return {
      code: EApiErrorCode.PeriodPreLocked,
      mentions: [facts.period, facts.firstPeriod ?? ''],
    };
  }
  if (facts.lastLocked !== facts.period) {
    return { code: EApiErrorCode.PeriodNotLastLocked, mentions: [facts.lastLocked ?? ''] };
  }
  return null;
};

/** QT-20.2 c, 4a: the year's statements are issued and the caller is not a CEO there. */
export const needsReopenApproval = (facts: {
  fsIssuedOn: string | null;
  isCeo: boolean;
}): boolean => facts.fsIssuedOn !== null && !facts.isCeo;

const withDay = (date: string, day: number): string =>
  `${date.slice(0, 8)}${String(day).padStart(2, '0')}`;

/** QT-86 a: day `deadlineDay` ("Hạn khóa kỳ") of the month after the period ends. */
export const composeLockDeadline = (periodEndDate: string, deadlineDay: number): string =>
  withDay(addMonths(`${periodEndDate.slice(0, 8)}01`, 1), deadlineDay);

/** QT-86 d: the first day `deadlineDay` of a month that is not before the reopening. */
export const composeRelockDeadline = (reopenedOn: string, deadlineDay: number): string => {
  const thisMonth = withDay(reopenedOn, deadlineDay);
  return thisMonth >= reopenedOn
    ? thisMonth
    : withDay(addMonths(`${reopenedOn.slice(0, 8)}01`, 1), deadlineDay);
};

interface IHistoryLine {
  action: EPeriodLockAction;
  ledgerHash: string | null;
}

/**
 * Lịch sử bước 2: a lock whose hash differs from the lock right before it is marked; reopenings
 * and "Lấy mốc mới sau sự cố" never are. `events` are the newest first.
 */
export const markLedgerChanges = <T extends IHistoryLine>(
  events: readonly T[],
): (T & { isLedgerChanged: boolean })[] => {
  const locks = events.filter((event) => event.action === EPeriodLockAction.Lock);
  return events.map((event) => {
    const place = locks.indexOf(event);
    const before = place >= 0 ? locks[place + 1] : undefined;
    return {
      ...event,
      isLedgerChanged: before !== undefined && before.ledgerHash !== event.ledgerHash,
    };
  });
};

/** What the buttons of a row follow (bước 1, QT-67, FIN-01 QT-16.2). */
export interface IPeriodRightsFacts {
  status: ELockStatus;
  isPreLocked: boolean;
  isLastLocked: boolean;
  hasPendingReopen: boolean;
  isCompanyActive: boolean;
  /** Holds "Khóa kỳ" at the company. */
  mayLock: boolean;
  /** Holds "Mở lại" at the company. */
  mayReopen: boolean;
  reopenNeedsApproval: boolean;
}

export const composePeriodRights = (facts: IPeriodRightsFacts): IAccountingPeriodRights => {
  const isLocked = facts.status === ELockStatus.Locked;
  return {
    canLock: facts.isCompanyActive && facts.mayLock && !isLocked,
    canReopen:
      facts.isCompanyActive &&
      facts.mayReopen &&
      isLocked &&
      !facts.isPreLocked &&
      facts.isLastLocked &&
      !facts.hasPendingReopen,
    reopenNeedsApproval: facts.reopenNeedsApproval,
    canCheckLedger: isLocked && !facts.isPreLocked,
  };
};
