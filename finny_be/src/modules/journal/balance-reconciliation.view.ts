import {
  EDiscrepancyField,
  EDiscrepancyStatus,
  EReconciliationRunKind,
  EReconciliationRunStatus,
  ELedgerPartyKind,
  IBalanceDiscrepancy,
  IClosingRunRef,
  IDiscrepancySubject,
  ILedgerParty,
  IOpenDiscrepancyGroup,
  IReconciliationRun,
  IReconciliationRunRef,
  TDiscrepancyPeriod,
} from '@finny/shared';
import { Prisma } from '@prisma/client';
import { fromDateColumn } from '../../database/date-column';
import { IComparedBalance } from './balance-comparison.rules';
import {
  computeDifference,
  computeDifferences,
  toSidedAmount,
} from './balance-reconciliation.rules';

export const DISCREPANCY_PERIOD_SELECT = {
  id: true,
  startDate: true,
  endDate: true,
} satisfies Prisma.AccountingPeriodSelect;

const RUN_REF_SELECT = {
  id: true,
  kind: true,
  startedAt: true,
  triggeredBy: { select: { id: true, name: true } },
} satisfies Prisma.BalanceReconciliationRunSelect;

type TRunRefRow = Prisma.BalanceReconciliationRunGetPayload<{ select: typeof RUN_REF_SELECT }>;

const CLOSING_RUN_SELECT = {
  ...RUN_REF_SELECT,
  note: true,
} satisfies Prisma.BalanceReconciliationRunSelect;

type TClosingRunRow = Prisma.BalanceReconciliationRunGetPayload<{
  select: typeof CLOSING_RUN_SELECT;
}>;

/** A run with the lines it found that are still open, and all those it closed. */
export const RUN_SELECT = {
  ...RUN_REF_SELECT,
  status: true,
  finishedAt: true,
  discrepancyCount: true,
  note: true,
  _count: {
    select: {
      discrepancies: { where: { status: EDiscrepancyStatus.Open } },
      closedDiscrepancies: true,
    },
  },
} satisfies Prisma.BalanceReconciliationRunSelect;

type TRunRow = Prisma.BalanceReconciliationRunGetPayload<{ select: typeof RUN_SELECT }>;

export const LINE_SELECT = {
  id: true,
  periodId: true,
  accountId: true,
  partyKey: true,
  mismatchedFields: true,
  storedDebit: true,
  recomputedDebit: true,
  storedCredit: true,
  recomputedCredit: true,
  storedClosing: true,
  recomputedClosing: true,
  status: true,
  resolution: true,
  note: true,
  resolvedAt: true,
  period: { select: DISCREPANCY_PERIOD_SELECT },
  account: { select: { id: true, code: true, name: true } },
  partner: { select: { id: true, code: true, name: true } },
  employee: { select: { id: true, code: true, fullName: true } },
  run: { select: RUN_REF_SELECT },
  resolvedBy: { select: { id: true, name: true } },
  closedByRun: { select: CLOSING_RUN_SELECT },
  attachments: {
    // Those of one "Đánh dấu đã xử lý" are attached at one time: they stay as they were uploaded.
    orderBy: [{ attachedAt: 'asc' }, { storedFile: { uploadedAt: 'asc' } }, { id: 'asc' }],
    select: {
      id: true,
      storedFileId: true,
      storedFile: { select: { fileName: true, sizeBytes: true } },
    },
  },
} satisfies Prisma.BalanceDiscrepancySelect;

export type TLineRow = Prisma.BalanceDiscrepancyGetPayload<{ select: typeof LINE_SELECT }>;

/** The figures of a line, as its columns keep them. */
export type TDiscrepancyFigures = Pick<
  TLineRow,
  | 'storedDebit'
  | 'recomputedDebit'
  | 'storedCredit'
  | 'recomputedCredit'
  | 'storedClosing'
  | 'recomputedClosing'
>;

export const toComparedBalance = (line: TDiscrepancyFigures): IComparedBalance => ({
  debit: { stored: line.storedDebit, recomputed: line.recomputedDebit },
  credit: { stored: line.storedCredit, recomputed: line.recomputedCredit },
  closing: { stored: line.storedClosing, recomputed: line.recomputedClosing },
});

/** What merging reads of a line; the rest of it goes with the line that stands for the others. */
interface IMergeableLine extends TDiscrepancyFigures {
  mismatchedFields: string[];
  status: EDiscrepancyStatus;
  resolvedAt: Date | null;
  note: string | null;
  attachments: { storedFileId: string }[];
  run: { startedAt: Date | null };
}

/** Whether they all have one note and the same files, as one press of "Đánh dấu đã xử lý" gives. */
const shareOneMarking = (lines: readonly IMergeableLine[]): boolean => {
  const markings = lines.map(({ note, attachments }) =>
    JSON.stringify([note, attachments.map(({ storedFileId }) => storedFileId).toSorted()]),
  );
  return new Set(markings).size === 1;
};

const timeOf = (moment: Date | null): number => moment?.getTime() ?? 0;

/** Which of two lines stands for both: an open one, else the one closed last. */
const pickStandIn = <TLine extends IMergeableLine>(left: TLine, right: TLine): TLine => {
  if (left.status === EDiscrepancyStatus.Open || right.status === EDiscrepancyStatus.Open) {
    return left.status === EDiscrepancyStatus.Open ? left : right;
  }
  return timeOf(right.resolvedAt) > timeOf(left.resolvedAt) ? right : left;
};

/**
 * The one row that lines, of which there is at least one, make for someone who does not see pay
 * (UC 4.13, "Che dòng lương"): what each pair adds up to over them, with the fields that differ in
 * any of them. The row is open while one of them is. Its id, and how it was closed, are those of the
 * line that stands for them; its run is the last that found one. A note or a file only some of them
 * have may name the person it is about: the row has them when they are of every line.
 */
export const mergeLines = <TLine extends IMergeableLine>(lines: readonly TLine[]): TLine => {
  const addUp = (figure: keyof TDiscrepancyFigures): Prisma.Decimal =>
    lines.reduce((total, line) => total.plus(line[figure]), new Prisma.Decimal(0));
  return {
    ...lines.reduce(pickStandIn),
    ...(shareOneMarking(lines) ? {} : { note: null, attachments: [] }),
    storedDebit: addUp('storedDebit'),
    recomputedDebit: addUp('recomputedDebit'),
    storedCredit: addUp('storedCredit'),
    recomputedCredit: addUp('recomputedCredit'),
    storedClosing: addUp('storedClosing'),
    recomputedClosing: addUp('recomputedClosing'),
    mismatchedFields: [...new Set(lines.flatMap(({ mismatchedFields }) => mismatchedFields))],
    run: lines
      .map(({ run }) => run)
      .reduce((last, run) => (timeOf(run.startedAt) > timeOf(last.startedAt) ? run : last)),
  };
};

export const toDiscrepancyPeriod = ({
  id,
  startDate,
  endDate,
}: {
  id: string;
  startDate: Date;
  endDate: Date;
}): TDiscrepancyPeriod => ({
  id,
  startDate: fromDateColumn(startDate),
  endDate: fromDateColumn(endDate),
});

export const toRunRef = ({
  id,
  kind,
  startedAt,
  triggeredBy,
}: TRunRefRow): IReconciliationRunRef => {
  // The column may be empty, yet every run is made with it: the lists leave one without it out.
  if (startedAt === null) {
    throw new Error(`The reconciliation run ${id} has no start`);
  }
  return { id, kind, startedAt: startedAt.toISOString(), triggeredBy };
};

/** "Ghi chú nguyên nhân" (QT-76 a): only a recalculation has one. */
const noteOf = ({ kind, note }: Pick<TClosingRunRow, 'kind' | 'note'>): string | null =>
  kind === EReconciliationRunKind.Recalculation ? note : null;

/**
 * A line keeps no note of the run that closed it: "Đã tính lại từ sổ: …" is longer than its column
 * when the cause takes all of its own, and the run has the cause.
 */
const toClosingRunRef = (run: TClosingRunRow): IClosingRunRef => ({
  ...toRunRef(run),
  note: noteOf(run),
});

export const toRun = (run: TRunRow): IReconciliationRun => ({
  ...toRunRef(run),
  status: run.status,
  finishedAt: run.finishedAt?.toISOString() ?? null,
  discrepancyCount: run.status === EReconciliationRunStatus.Done ? run.discrepancyCount : null,
  openDiscrepancyCount: run._count.discrepancies,
  note: noteOf(run),
});

const toParty = ({ partner, employee }: TLineRow): ILedgerParty | null => {
  if (partner !== null) {
    return { kind: ELedgerPartyKind.Partner, ...partner };
  }
  if (employee !== null) {
    const { id, code, fullName } = employee;
    return { kind: ELedgerPartyKind.Employee, id, code, name: fullName };
  }
  return null;
};

/**
 * QT-59 d, for a caller who does not see pay: a balance does not say which of its lines are about
 * pay, and those of 141 and 1388 hold what was kept back from it. So nobody is named on any account,
 * as in "Số dư theo đối tượng", and the lines of an account come here as one (`mergeLines`).
 */
const isPayrollMasked = (line: TLineRow, seesPay: boolean): boolean =>
  !seesPay && line.employee !== null;

/** In the order of the enum, whatever order the column has them in. */
const toFields = (fields: readonly string[]): EDiscrepancyField[] =>
  Object.values(EDiscrepancyField).filter((field) => fields.includes(field));

const toSubject = (line: TLineRow, seesPay: boolean): IDiscrepancySubject => {
  const payrollMasked = isPayrollMasked(line, seesPay);
  const balance = toComparedBalance(line);
  return {
    period: toDiscrepancyPeriod(line.period),
    account: line.account,
    party: payrollMasked ? null : toParty(line),
    payrollMasked,
    mismatchedFields: toFields(line.mismatchedFields),
    storedDebit: line.storedDebit.toNumber(),
    recomputedDebit: line.recomputedDebit.toNumber(),
    storedCredit: line.storedCredit.toNumber(),
    recomputedCredit: line.recomputedCredit.toNumber(),
    storedClosing: toSidedAmount(line.storedClosing),
    recomputedClosing: toSidedAmount(line.recomputedClosing),
    differences: computeDifferences(balance),
    difference: computeDifference(balance),
    attachments: line.attachments.map(({ id, storedFile }) => ({
      id,
      fileName: storedFile.fileName,
      byteSize: storedFile.sizeBytes,
    })),
  };
};

export const toDiscrepancy = (line: TLineRow, seesPay: boolean): IBalanceDiscrepancy => ({
  ...toSubject(line, seesPay),
  id: line.id,
  status: line.status,
  resolution: line.resolution,
  note: line.note,
  resolvedBy: line.resolvedBy,
  resolvedAt: line.resolvedAt?.toISOString() ?? null,
  closedByRun: line.closedByRun === null ? null : toClosingRunRef(line.closedByRun),
});

export const toOpenGroup = (
  newest: TLineRow,
  firstRun: TRunRefRow,
  seesPay: boolean,
): IOpenDiscrepancyGroup => ({
  ...toSubject(newest, seesPay),
  discrepancyId: newest.id,
  firstRun: toRunRef(firstRun),
  lastRun: toRunRef(newest.run),
});

/** The first run of each group of open lines, read with this. */
export const GROUP_RUN_SELECT = {
  periodId: true,
  accountId: true,
  partyKey: true,
  run: { select: RUN_REF_SELECT },
} satisfies Prisma.BalanceDiscrepancySelect;
