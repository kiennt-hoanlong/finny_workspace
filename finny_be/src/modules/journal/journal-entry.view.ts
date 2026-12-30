import {
  EJournalEntryStatus,
  ICashFlowLine,
  ICodedRef,
  IJournalAttachment,
  IJournalEntry,
  IJournalEntryLine,
  IUserRef,
} from '@finny/shared';
import { Prisma } from '@prisma/client';
import { fromDateColumn } from '../../database/date-column';
import { toIndicatorRef } from './cash-flow-line.rules';
import { findMissingAttachmentReasons } from './journal-attachment.rules';
import { isCostDeductible } from './journal-deductible.rules';
import {
  IPayOrigin,
  maskDescriptionOf,
  maskPayrollLines,
  PAY_ORIGIN_SELECT,
  payOriginOf,
} from './journal-payroll.rules';
import {
  isAttachmentRequired,
  PAYROLL_EXPENSE_ITEM_CODE,
  PROJECT_COST_EXPENSE_ITEM_CODE,
  toAttachmentRule,
} from './ledger-catalog.rules';

export const USER_REF = { select: { id: true, name: true } } as const;
const CODED_REF = { select: { id: true, code: true, name: true } } as const;

/** The columns of a line that the API answers, and what the masking and the label read. */
export const LINE_VIEW_SELECT = {
  id: true,
  lineNo: true,
  pairNo: true,
  account: { select: { id: true, code: true, name: true, manualControlLevel: true } },
  debit: true,
  credit: true,
  partner: CODED_REF,
  employee: { select: { id: true, code: true, fullName: true } },
  employeeNameLogSeq: true,
  department: CODED_REF,
  expenseItem: { select: { ...CODED_REF.select, isDeductible: true } },
  project: CODED_REF,
  projectItem: {
    select: { ...CODED_REF.select, costType: { select: { isDeductible: true } } },
  },
  deductibleAtPosting: true,
  fundSource: CODED_REF,
  dueDate: true,
  foreignAmount: true,
  lineExchangeRate: true,
  rateType: true,
  suggestedBookRate: true,
  rateOverrideReason: true,
  description: true,
  contraAccountText: true,
  roundingAdjusted: true,
} satisfies Prisma.JournalEntryLineSelect;

/** An entry as the routes answer it, read in one query. */
export const ENTRY_VIEW_SELECT = {
  id: true,
  companyId: true,
  status: true,
  kind: true,
  ...PAY_ORIGIN_SELECT,
  postingDate: true,
  documentDate: true,
  documentType: {
    select: {
      id: true,
      code: true,
      name: true,
      attachmentRules: {
        select: { companyId: true, attachmentRequired: true, requiredSince: true },
      },
    },
  },
  documentNumber: true,
  expectedDocumentNumber: true,
  documentNumberSource: true,
  description: true,
  currencyCode: true,
  exchangeRate: true,
  template: CODED_REF,
  inputMode: true,
  entryNumber: true,
  totalAmount: true,
  reversesEntryId: true,
  reversalBasis: true,
  copiedFromEntryId: true,
  copyKind: true,
  revisionCount: true,
  version: true,
  createdBy: USER_REF,
  createdAt: true,
  updatedBy: USER_REF,
  updatedAt: true,
  postedBy: USER_REF,
  postedAt: true,
  cancelledBy: USER_REF,
  cancelledAt: true,
  cancelReason: true,
  lines: { orderBy: { lineNo: 'asc' }, select: LINE_VIEW_SELECT },
  attachments: {
    where: { detachedAt: null },
    orderBy: [{ attachedAt: 'asc' }, { id: 'asc' }],
    select: {
      id: true,
      storedFileId: true,
      storedFile: { select: { fileName: true, sizeBytes: true } },
      purpose: true,
      fileCategory: true,
      note: true,
      attachedBy: USER_REF,
      attachedAt: true,
      version: true,
    },
  },
  cashFlowLines: {
    orderBy: [{ journalLine: { lineNo: 'asc' } }, { groupNo: 'asc' }, { partNo: 'asc' }],
    select: {
      id: true,
      version: true,
      groupNo: true,
      partNo: true,
      direction: true,
      amount: true,
      contraAccountText: true,
      classification: true,
      indicator: CODED_REF,
      source: true,
      journalLine: { select: { lineNo: true } },
    },
  },
} satisfies Prisma.JournalEntrySelect;

export type TEntryViewRow = Prisma.JournalEntryGetPayload<{ select: typeof ENTRY_VIEW_SELECT }>;
type TLineViewRow = TEntryViewRow['lines'][number];

/** Rates and foreign amounts with the decimals of their column, as the checksum writes them. */
const RATE_DECIMALS = 6;
const FOREIGN_DECIMALS = 2;

const formatDecimal = (value: Prisma.Decimal | null, decimals: number): string | null =>
  value === null ? null : value.toFixed(decimals);

const formatDay = (value: Date | null): string | null =>
  value === null ? null : fromDateColumn(value);

const toUserRef = (user: { id: string; name: string } | null): IUserRef | null =>
  user === null ? null : { id: user.id, name: user.name };

const toCodedRef = (row: { id: string; code: string; name: string } | null): ICodedRef | null =>
  row === null ? null : { id: row.id, code: row.code, name: row.name };

/** The options of the reader. */
export interface IEntryViewOptions {
  /** QT-59 d: the reader sees what each person is paid. */
  canSeePayroll: boolean;
}

/** A posted line keeps what it was posted with, whatever its items say since. */
const readDeductible = (
  { deductibleAtPosting, expenseItem, projectItem }: TLineViewRow,
  status: EJournalEntryStatus,
): boolean | null => {
  if (status !== EJournalEntryStatus.Draft || expenseItem === null) {
    return deductibleAtPosting;
  }
  const { code, isDeductible } = expenseItem;
  return isCostDeductible(
    { isDeductible, isProjectCost: code === PROJECT_COST_EXPENSE_ITEM_CODE },
    projectItem?.costType,
  );
};

const toLine = (line: TLineViewRow, status: EJournalEntryStatus): IJournalEntryLine => ({
  id: line.id,
  lineNo: line.lineNo,
  pairNo: line.pairNo,
  account: { id: line.account.id, code: line.account.code, name: line.account.name },
  debit: line.debit.toNumber(),
  credit: line.credit.toNumber(),
  partner: toCodedRef(line.partner),
  employee:
    line.employee === null
      ? null
      : { id: line.employee.id, code: line.employee.code, name: line.employee.fullName },
  department: toCodedRef(line.department),
  expenseItem: toCodedRef(line.expenseItem),
  project: toCodedRef(line.project),
  projectItem: toCodedRef(line.projectItem),
  fundSource: toCodedRef(line.fundSource),
  dueDate: formatDay(line.dueDate),
  foreignAmount: formatDecimal(line.foreignAmount, FOREIGN_DECIMALS),
  lineExchangeRate: formatDecimal(line.lineExchangeRate, RATE_DECIMALS),
  rateType: line.rateType,
  suggestedBookRate: formatDecimal(line.suggestedBookRate, RATE_DECIMALS),
  rateOverrideReason: line.rateOverrideReason,
  description: line.description,
  isDeductible: readDeductible(line, status),
  contraAccountText: line.contraAccountText,
  roundingAdjusted: line.roundingAdjusted,
  payrollMasked: false,
});

/**
 * QT-59 d, D-13, through `maskPayrollLines` as every reading route: a reader who may not see pay
 * gets one line per account and side of the pay lines, standing at the first of them, without its
 * employee, its description, the dimensions the lines it adds up may not share, and its amount in a
 * foreign currency with its rate, which are of that one line. The lines of a revision snapshot
 * (route 3.6) go through it too.
 */
export const maskEntryLines = (
  entry: { id: string } & IPayOrigin,
  views: readonly IJournalEntryLine[],
  options: IEntryViewOptions,
): IJournalEntryLine[] => {
  const entryOrigin = payOriginOf(entry);
  const lines = views.map((view) => ({
    view,
    entryId: entry.id,
    entryOrigin,
    lineNo: view.lineNo,
    account: view.account,
    isPayrollItem: view.expenseItem?.code === PAYROLL_EXPENSE_ITEM_CODE,
    debit: view.debit,
    credit: view.credit,
    employeeId: view.employee?.id ?? null,
    contraAccountText: view.contraAccountText,
  }));
  return maskPayrollLines(lines, options).flatMap((visible) => {
    if (!visible.isPayrollTotal) return [visible.line.view];
    const { total } = visible;
    const first = lines.find(({ lineNo }) => lineNo === total.lineNo);
    if (first === undefined) return [];
    return [
      {
        ...first.view,
        debit: total.debit,
        credit: total.credit,
        contraAccountText: total.contraAccountText,
        partner: null,
        employee: null,
        department: null,
        expenseItem: null,
        project: null,
        projectItem: null,
        foreignAmount: null,
        lineExchangeRate: null,
        rateType: null,
        suggestedBookRate: null,
        rateOverrideReason: null,
        description: null,
        isDeductible: null,
        payrollMasked: true,
      },
    ];
  });
};

const toAttachment = (row: TEntryViewRow['attachments'][number]): IJournalAttachment => ({
  id: row.id,
  storedFileId: row.storedFileId,
  fileName: row.storedFile.fileName,
  byteSize: row.storedFile.sizeBytes,
  purpose: row.purpose,
  fileCategory: row.fileCategory,
  note: row.note,
  attachedBy: { id: row.attachedBy.id, name: row.attachedBy.name },
  attachedAt: row.attachedAt.toISOString(),
  version: row.version,
});

const toCashFlowLine = (row: TEntryViewRow['cashFlowLines'][number]): ICashFlowLine => ({
  id: row.id,
  version: row.version,
  lineNo: row.journalLine.lineNo,
  groupNo: row.groupNo,
  partNo: row.partNo,
  direction: row.direction,
  amount: row.amount.toNumber(),
  contraAccountText: row.contraAccountText,
  classification: row.classification,
  indicator: row.indicator && toIndicatorRef(row.indicator),
  source: row.source,
});

/** 5.12: worked out when the entry is read, since FIN-02 may stop asking for the file (QT-11 e). */
export const composeMissingAttachmentReasons = (row: TEntryViewRow) =>
  findMissingAttachmentReasons({
    origin: row.origin,
    isFileAskedByDocumentType: isAttachmentRequired(
      row.documentType?.attachmentRules
        .filter(({ companyId }) => companyId === null || companyId === row.companyId)
        .map(toAttachmentRule) ?? [],
      formatDay(row.documentDate),
    ),
    lines: row.lines.map((line) => ({
      manualEntryControl: line.account.manualControlLevel,
      rateType: line.rateType,
    })),
    attachedFileCount: row.attachments.length,
  });

/**
 * Whether some lines are shown to the reader as a total (QT-59 d). What they would send back holds
 * that total in place of the lines: it is not to be saved over them.
 */
export const hasHiddenLines = ({ lines }: Pick<IJournalEntry, 'lines'>): boolean =>
  lines.some(({ payrollMasked }) => payrollMasked);

/** The entry as the API answers it. */
export const toJournalEntryView = (
  row: TEntryViewRow,
  options: IEntryViewOptions,
): IJournalEntry => ({
  id: row.id,
  status: row.status,
  kind: row.kind,
  origin: row.origin,
  postingDate: fromDateColumn(row.postingDate),
  documentDate: formatDay(row.documentDate),
  documentType: toCodedRef(row.documentType),
  documentNumber: row.documentNumber,
  expectedDocumentNumber: row.expectedDocumentNumber,
  documentNumberSource: row.documentNumberSource,
  description: maskDescriptionOf(row, options) ?? '',
  currencyCode: row.currencyCode,
  exchangeRate: row.exchangeRate.toFixed(RATE_DECIMALS),
  template: toCodedRef(row.template),
  inputMode: row.inputMode,
  entryNumber: row.entryNumber,
  totalAmount: row.totalAmount.toNumber(),
  reversesEntryId: row.reversesEntryId,
  reversalBasis: row.reversalBasis,
  copiedFromEntryId: row.copiedFromEntryId,
  copyKind: row.copyKind,
  revisionCount: row.revisionCount,
  version: row.version,
  createdBy: { id: row.createdBy.id, name: row.createdBy.name },
  createdAt: row.createdAt.toISOString(),
  updatedBy: toUserRef(row.updatedBy),
  updatedAt: row.updatedAt.toISOString(),
  postedBy: toUserRef(row.postedBy),
  postedAt: row.postedAt?.toISOString() ?? null,
  cancelledBy: toUserRef(row.cancelledBy),
  cancelledAt: row.cancelledAt?.toISOString() ?? null,
  cancelReason: row.cancelReason,
  lines: maskEntryLines(
    row,
    row.lines.map((line) => toLine(line, row.status)),
    options,
  ),
  attachments: row.attachments.map(toAttachment),
  cashFlowLines: row.cashFlowLines.map(toCashFlowLine),
  missingAttachmentReasons: composeMissingAttachmentReasons(row),
});
