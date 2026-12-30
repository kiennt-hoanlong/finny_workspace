import {
  ECashFlowIndicatorSource,
  ECompanyStatus,
  EJournalEntryKind,
  EJournalEntryStatus,
  ICashFlowLineDetail,
  ICashFlowLineView,
  ICodedRef,
  TCashFlowPart,
  TCashFlowPeriod,
} from '@finny/shared';
import { LockStatus, Prisma } from '@prisma/client';
import { fromDateColumn } from '../../database/date-column';
import {
  canEditCashFlowLine,
  composeAssignmentBasis,
  isPayrollEntry,
  readCashFlowSources,
} from './cash-flow-line.rules';
import { PAY_ORIGIN_SELECT, payOriginOf } from './journal-payroll.rules';
import { PAYROLL_EXPENSE_ITEM_CODE } from './ledger-catalog.rules';

const CODED_REF = { select: { id: true, code: true, name: true } } as const;

/** What a row of route 6.1 reads, in one query with its entry. */
export const CASH_FLOW_LINE_VIEW_SELECT = {
  id: true,
  version: true,
  journalLineId: true,
  groupNo: true,
  partNo: true,
  direction: true,
  amount: true,
  contraAccountText: true,
  classification: true,
  indicator: CODED_REF,
  source: true,
  contraPartner: { select: { internalCompanyId: true } },
  journalLine: {
    select: { description: true, account: CODED_REF, fundSource: CODED_REF },
  },
  journalEntry: {
    select: {
      id: true,
      entryNumber: true,
      documentNumber: true,
      postingDate: true,
      description: true,
      status: true,
      kind: true,
      revisionCount: true,
      reversesEntryId: true,
      ...PAY_ORIGIN_SELECT,
      company: { select: { status: true } },
      period: { select: { id: true, startDate: true, endDate: true, status: true } },
      // M-18: a change on a reversed entry is made on its reversal too, in the period of that one.
      reversedBy: {
        where: { status: EJournalEntryStatus.Posted },
        select: { period: { select: { status: true } } },
      },
      // QT-59 d: what tells whether the entry is about pay.
      lines: {
        select: { account: { select: { code: true } }, expenseItem: { select: { code: true } } },
      },
    },
  },
} satisfies Prisma.CashFlowLineSelect;

/** Route 6.5 reads also why the line has its indicator, and who chose it. */
export const CASH_FLOW_LINE_DETAIL_SELECT = {
  ...CASH_FLOW_LINE_VIEW_SELECT,
  autoClassification: true,
  autoIndicator: CODED_REF,
  sources: true,
  editedBy: { select: { id: true, name: true } },
  editedAt: true,
  editReason: true,
} satisfies Prisma.CashFlowLineSelect;

/** The parts of a group as the split box lists them. */
export const CASH_FLOW_PART_SELECT = {
  id: true,
  version: true,
  partNo: true,
  amount: true,
  classification: true,
  indicator: CODED_REF,
} satisfies Prisma.CashFlowLineSelect;

export type TCashFlowLineViewRow = Prisma.CashFlowLineGetPayload<{
  select: typeof CASH_FLOW_LINE_VIEW_SELECT;
}>;
type TDetailRow = Prisma.CashFlowLineGetPayload<{ select: typeof CASH_FLOW_LINE_DETAIL_SELECT }>;
type TPartRow = Prisma.CashFlowLineGetPayload<{ select: typeof CASH_FLOW_PART_SELECT }>;

/** The options of the reader. */
export interface ICashFlowViewOptions {
  /** QT-59 d: the reader sees what each person is paid. */
  canSeePayroll: boolean;
  /** `CashFlowMirrorService.findOwnLines` of the entries of the rows. */
  ownLines: ReadonlySet<string>;
}

const toCodedRef = (row: { id: string; code: string; name: string }): ICodedRef => ({
  id: row.id,
  code: row.code,
  name: row.name,
});

const toNullableCodedRef = (row: { id: string; code: string; name: string } | null) =>
  row === null ? null : toCodedRef(row);

/** A period as the rows name it: `formatMonth(startDate)` on the screen. */
export const toCashFlowPeriod = (period: {
  id: string;
  startDate: Date;
  endDate: Date;
  status: LockStatus;
}): TCashFlowPeriod => ({
  id: period.id,
  startDate: fromDateColumn(period.startDate),
  endDate: fromDateColumn(period.endDate),
  isLocked: period.status === LockStatus.LOCKED,
});

/** An entry in the books has its number (CHECK `journal_entries_status_check`). */
const numberOf = (entry: { id: string; entryNumber: string | null }): string => {
  if (entry.entryNumber === null) {
    throw new Error(`The cash line of entry ${entry.id} is read, but the entry has no number`);
  }
  return entry.entryNumber;
};

/** Route 6.1: a row of "Dòng tiền" (chốt 6b A2, A3). */
export const toCashFlowLineView = (
  row: TCashFlowLineViewRow,
  options: ICashFlowViewOptions,
): ICashFlowLineView => {
  const entry = row.journalEntry;
  const [reversal] = entry.reversedBy;
  const payrollMasked =
    !options.canSeePayroll &&
    isPayrollEntry(
      payOriginOf(entry),
      entry.lines.map((line) => ({
        accountCode: line.account.code,
        isPayrollItem: line.expenseItem?.code === PAYROLL_EXPENSE_ITEM_CODE,
      })),
    );
  return {
    id: row.id,
    version: row.version,
    postingDate: fromDateColumn(entry.postingDate),
    entry: { id: entry.id, entryNumber: numberOf(entry), documentNumber: entry.documentNumber },
    // A line without a description of its own stands under the description of its entry.
    description: payrollMasked ? null : (row.journalLine.description ?? entry.description),
    cashAccount: toCodedRef(row.journalLine.account),
    cashSource: toNullableCodedRef(row.journalLine.fundSource),
    contraAccountText: row.contraAccountText,
    direction: row.direction,
    amount: row.amount.toNumber(),
    classification: row.classification,
    indicator: toNullableCodedRef(row.indicator),
    source: row.source,
    // QT-78 h, Bảng 4.14 row 9: worked out when read, the partner may be tied to a company later.
    isInternal: row.contraPartner !== null && row.contraPartner.internalCompanyId !== null,
    period: toCashFlowPeriod(entry.period),
    canEdit: canEditCashFlowLine({
      status: entry.status,
      isOfOriginal: entry.kind === EJournalEntryKind.Reversal && !options.ownLines.has(row.id),
      periodIsOpen: entry.period.status === LockStatus.OPEN,
      reversalPeriodIsOpen:
        reversal === undefined ? null : reversal.period.status === LockStatus.OPEN,
      companyIsActive: entry.company.status === ECompanyStatus.Active,
    }),
    payrollMasked,
  };
};

const toPart = (row: TPartRow): TCashFlowPart => ({
  id: row.id,
  version: row.version,
  partNo: row.partNo,
  amount: row.amount.toNumber(),
  classification: row.classification,
  indicator: toNullableCodedRef(row.indicator),
});

/** Route 6.5 (chốt 6b A4, A5): the row, why it has its indicator, and every part of its group. */
export const toCashFlowLineDetail = (
  row: TDetailRow,
  parts: readonly TPartRow[],
  options: ICashFlowViewOptions,
): ICashFlowLineDetail => {
  const isChosen = row.source === ECashFlowIndicatorSource.Accountant;
  const groupParts = parts.map(toPart);
  return {
    ...toCashFlowLineView(row, options),
    assignment: {
      classification: row.autoClassification,
      indicator: toNullableCodedRef(row.autoIndicator),
      ...composeAssignmentBasis(readCashFlowSources(row.sources), row.journalEntry.origin),
    },
    editedBy:
      isChosen && row.editedBy !== null ? { id: row.editedBy.id, name: row.editedBy.name } : null,
    editedAt: isChosen ? (row.editedAt?.toISOString() ?? null) : null,
    editReason: isChosen ? row.editReason : null,
    group: {
      amount: groupParts.reduce((total, { amount }) => total + amount, 0),
      parts: groupParts,
    },
  };
};
