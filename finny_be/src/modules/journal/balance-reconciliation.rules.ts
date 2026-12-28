import { EEntrySide, ISidedAmount } from '@finny/shared';
import { Prisma } from '@prisma/client';
import {
  IDailyTime,
  lastDueTime,
  vietnamDayEnd,
  vietnamDayStart,
} from '../../common/jobs/daily-time';
import { calendarDateOf } from '../../common/rules/calendar';
import { IComparedBalance } from './balance-comparison.rules';

/** FIN-13 system-jobs: the nightly comparison and check are due at 23:00, in Viet Nam time. */
export const NIGHTLY_CHECK_TIME: IDailyTime = { hour: 23, minute: 0 };

/** A timer may fire a moment early: 22:59:59 is already tonight's run, not yesterday's again. */
const EARLY_START_MS = 60_000;

/** A run whose heart stopped for this long died with its process (data-design 5.9). */
export const RUN_LOST_AFTER_MS = 15 * 60_000;

/** The foreign key from a comparison to the period it was run for, as Postgres names it. */
export const RUN_PERIOD_KEY = 'balance_reconciliation_runs_periodId_fkey';

/** The foreign key from a line of a comparison to the period it is about. */
export const LINE_PERIOD_KEY = 'balance_discrepancies_periodId_fkey';

/**
 * The day a nightly run started at `now` is for: the last 23:00 that came. A run made up in the
 * morning, after the backend was down in the night, is still the one of the night before.
 */
export const composeNightlyDay = (now: Date): string =>
  calendarDateOf(lastDueTime(new Date(now.getTime() + EARLY_START_MS), NIGHTLY_CHECK_TIME));

/** The moments of the days `from` to `to` in Viet Nam, both included; an end left out is open. */
export const composeStartedRange = (
  from: string | undefined,
  to: string | undefined,
): { gte?: Date; lt?: Date } => ({
  ...(from === undefined ? {} : { gte: vietnamDayStart(from) }),
  ...(to === undefined ? {} : { lt: vietnamDayEnd(to) }),
});

/** A closing balance as it is kept, positive on the debit side. 0 is on neither: `DEBIT` stands. */
export const toSidedAmount = (signed: Prisma.Decimal): ISidedAmount => ({
  side: signed.isNegative() && !signed.isZero() ? EEntrySide.Credit : EEntrySide.Debit,
  amount: signed.abs().toNumber(),
});

/**
 * QT-56 a, "Chênh lệch": recomputed minus stored, on the side of the stored figure. Of the closing
 * balance when it differs, else of the first pair that does, debit before credit; 0 when only the
 * amounts in a foreign currency differ. A stored balance of 0 has no side: that of the ledger
 * counts, so that a balance nobody kept reads as missing money, whichever its side.
 */
export const computeDifference = ({ debit, credit, closing }: IComparedBalance): number => {
  if (!closing.stored.equals(closing.recomputed)) {
    const side = closing.stored.isZero() ? closing.recomputed : closing.stored;
    const difference = closing.recomputed.minus(closing.stored);
    return (side.isNegative() ? difference.negated() : difference).toNumber();
  }
  const pair = debit.stored.equals(debit.recomputed) ? credit : debit;
  return pair.recomputed.minus(pair.stored).toNumber();
};
