import {
  EApiErrorCode,
  ELockStatus,
  EPeriodLockAction,
  IAccountingPeriodRights,
} from '@finny/shared';
import { addMonths } from '../../common/rules/calendar';
import { EPeriodChange, TPeriodChange } from '../journal/period-changes.rules';
import { IChangedEntry } from '../journal/period-lock.service';
import { TPeriodLedgerChange } from '../notifications/notification-kinds';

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

/** Each "Khóa kỳ" of a period with the one right before it. `events` are the newest first. */
export const pairRelocks = <T extends { action: EPeriodLockAction }>(
  events: readonly T[],
): { lock: T; previous: T }[] => {
  const locks = events.filter((event) => event.action === EPeriodLockAction.Lock);
  return locks.flatMap((lock, place) => {
    const previous = locks[place + 1];
    return previous ? [{ lock, previous }] : [];
  });
};

/** A moment a hash was stored on a period. */
export interface ISeal {
  ledgerHash: string | null;
  occurredAt: Date;
}

/** The hash a period had at `at`; `null` when none was stored yet. `seals` are the newest first. */
export const findSealAt = (seals: readonly ISeal[], at: Date): string | null =>
  seals.find(({ occurredAt }) => occurredAt <= at)?.ledgerHash ?? null;

/** The hash of a lock, and the hash of the period before that it was made from (QT-22 b). */
interface IChainedHash {
  ledgerHash: string | null;
  chainedTo: string | null;
}

/**
 * QT-22 e: how the books of a period changed between two locks, for the notice of the second one
 * and for its mark in the history (Lịch sử bước 2); `null` when they did not. The hash chains to
 * the period before, so another hash with no numbered entry added, amended or cancelled is that
 * period's change, but only if its hash did change: otherwise these books were changed outside
 * Finny, which is told with no entry to list.
 */
export const composeLedgerChange = (
  previous: (IChainedHash & Pick<ISeal, 'occurredAt'>) | null,
  { ledgerHash, chainedTo }: IChainedHash,
  entries: readonly Pick<IChangedEntry, 'change' | 'entryNumber'>[],
): TPeriodLedgerChange | null => {
  if (previous === null || previous.ledgerHash === ledgerHash) {
    return null;
  }
  const numbersOf = (change: TPeriodChange): string[] =>
    entries.flatMap((entry) =>
      entry.change === change && entry.entryNumber !== null ? [entry.entryNumber] : [],
    );
  const added = numbersOf(EPeriodChange.Added);
  const amended = numbersOf(EPeriodChange.Amended);
  const cancelled = numbersOf(EPeriodChange.Cancelled);
  const isListEmpty = added.length + amended.length + cancelled.length === 0;
  return isListEmpty && previous.chainedTo !== chainedTo
    ? null
    : { previousLockedAt: previous.occurredAt.toISOString(), added, amended, cancelled };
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
