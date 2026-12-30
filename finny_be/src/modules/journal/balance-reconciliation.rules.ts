import {
  EDiscrepancyResolution,
  EEntrySide,
  IDiscrepancyDifferences,
  ISidedAmount,
} from '@finny/shared';
import { Prisma } from '@prisma/client';
import {
  IDailyTime,
  lastDueTime,
  vietnamDayEnd,
  vietnamDayStart,
} from '../../common/jobs/daily-time';
import { calendarDateOf } from '../../common/rules/calendar';
import { composeDiscrepancyKey, IComparedBalance } from './balance-comparison.rules';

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

/** What someone sends with "Đánh dấu đã xử lý", and who sends it. */
export interface IMarking {
  actorId: string;
  /** As it is kept: trimmed. */
  note: string;
  storedFileIds: readonly string[];
}

/** What is kept on a line that was closed, whoever or whatever closed it. */
export interface IClosedLine {
  resolution: string | null;
  resolvedById: string | null;
  note: string | null;
  attachments: readonly { storedFileId: string }[];
}

/**
 * FIN-01 mục 6, dòng 7: the same person sends the same note and files again, by a second press or
 * after an answer that never came. That is the marking already made. Another note or other files,
 * or a line closed by anyone or anything else, is not.
 */
export const isSameMarking = (
  { resolution, resolvedById, note, attachments }: IClosedLine,
  marking: IMarking,
): boolean => {
  const sent = new Set(marking.storedFileIds);
  return (
    resolution === EDiscrepancyResolution.Manual &&
    resolvedById === marking.actorId &&
    note === marking.note &&
    attachments.length === sent.size &&
    attachments.every(({ storedFileId }) => sent.has(storedFileId))
  );
};

/** What a line is about, in whatever run found it. */
export interface IDiscrepancyBalance {
  periodId: string;
  accountId: string;
  partyKey: string;
  employeeId: string | null;
}

/** In place of the party of an employee, for someone who does not see pay. */
const EVERY_EMPLOYEE = 'E';

/**
 * How many rows of "Dòng chưa xử lý" these lines are: one for each period, account and party, however
 * many runs found it. The employees of an account are one for someone who does not see pay (UC 4.13,
 * "Che dòng lương").
 */
export const countOpenRows = (lines: readonly IDiscrepancyBalance[], seesPay: boolean): number =>
  new Set(
    lines.map(({ employeeId, partyKey, ...balance }) =>
      composeDiscrepancyKey({
        ...balance,
        partyKey: employeeId === null || seesPay ? partyKey : EVERY_EMPLOYEE,
      }),
    ),
  ).size;

/** A closing balance as it is kept, positive on the debit side. 0 is on neither: `DEBIT` stands. */
export const toSidedAmount = (signed: Prisma.Decimal): ISidedAmount => ({
  side: signed.isNegative() && !signed.isZero() ? EEntrySide.Credit : EEntrySide.Debit,
  amount: signed.abs().toNumber(),
});

/**
 * QT-56 a, "Chênh lệch" of each pair: recomputed minus stored, the closing balance on the side of
 * the stored figure. A stored balance of 0 has no side: that of the ledger counts, so that a balance
 * nobody kept reads as missing money, whichever its side.
 */
export const computeDifferences = ({
  debit,
  credit,
  closing,
}: IComparedBalance): IDiscrepancyDifferences => {
  const side = closing.stored.isZero() ? closing.recomputed : closing.stored;
  const difference = closing.recomputed.minus(closing.stored);
  const isTurned = side.isNegative() && !difference.isZero();
  return {
    debit: debit.recomputed.minus(debit.stored).toNumber(),
    credit: credit.recomputed.minus(credit.stored).toNumber(),
    closing: (isTurned ? difference.negated() : difference).toNumber(),
  };
};

/**
 * The one difference that stands for a line: of the closing balance when it differs, else of the
 * first pair that does, debit before credit; 0 when only the amounts in a foreign currency differ.
 */
export const computeDifference = (balance: IComparedBalance): number => {
  const { debit, credit, closing } = computeDifferences(balance);
  return [closing, debit, credit].find((difference) => difference !== 0) ?? 0;
};
