import {
  EEntryImportFaultCode,
  EJournalEntryStatus,
  EMergedRowsState,
  IEntryImport,
  IEntryImportDetail,
  IEntryImportListEntry,
  IEntryImportMergedDocument,
  IEntryImportMergeTarget,
  IEntryImportPosting,
  IEntryImportSkippedDocument,
  IEntryImportTakenInDocument,
  IMadeEntryImport,
  TEntryImportFault,
} from '@finny/shared';
import { Prisma } from '@prisma/client';
import { fromDateColumn } from '../../database/date-column';
import {
  IKeptSkippedDocument,
  readMergedDocuments,
  readSkippedDocuments,
  TKeptMergedDocument,
} from './entry-import-saved.rules';
import { findEntryImportStatus, IEntryImportCounts } from './entry-import-status.rules';
import { findMergedRowsState } from './entry-import-take-out.rules';
import { IEntryViewOptions } from './journal-entry.view';

const USER_REF = { select: { id: true, name: true } } as const;

export const MADE_ENTRY_IMPORT_SELECT = {
  id: true,
  storedFile: { select: { fileName: true } },
  entryCount: true,
  skippedDocuments: true,
  mergedDocuments: true,
} satisfies Prisma.EntryImportSelect;

export const ENTRY_IMPORT_SELECT = {
  id: true,
  storedFile: { select: { fileName: true } },
  fromMonth: true,
  toMonth: true,
  createdBy: USER_REF,
  createdAt: true,
  cancelledAt: true,
  version: true,
} satisfies Prisma.EntryImportSelect;

export const ENTRY_IMPORT_DETAIL_SELECT = {
  ...ENTRY_IMPORT_SELECT,
  rowCount: true,
  documentCount: true,
  skippedDocuments: true,
  mergedDocuments: true,
  lastPostedBy: USER_REF,
  lastPostedAt: true,
  cancelledBy: USER_REF,
  cancelReason: true,
} satisfies Prisma.EntryImportSelect;

export const ENTRY_IMPORT_ENTRY_SELECT = {
  id: true,
  entryImportRow: true,
  entryNumber: true,
  documentNumber: true,
  postingDate: true,
  description: true,
  totalAmount: true,
  status: true,
} satisfies Prisma.JournalEntrySelect;

export const MERGE_TARGET_SELECT = {
  id: true,
  entryNumber: true,
  documentNumber: true,
  status: true,
  lines: { select: { debit: true, credit: true, entryImportId: true } },
} satisfies Prisma.JournalEntrySelect;

type TMadeRow = Prisma.EntryImportGetPayload<{ select: typeof MADE_ENTRY_IMPORT_SELECT }>;
type TImportRow = Prisma.EntryImportGetPayload<{ select: typeof ENTRY_IMPORT_SELECT }>;
type TDetailRow = Prisma.EntryImportGetPayload<{ select: typeof ENTRY_IMPORT_DETAIL_SELECT }>;
type TEntryRow = Prisma.JournalEntryGetPayload<{ select: typeof ENTRY_IMPORT_ENTRY_SELECT }>;
export type TMergeTargetRow = Prisma.JournalEntryGetPayload<{ select: typeof MERGE_TARGET_SELECT }>;

export const toMadeEntryImport = (row: TMadeRow): IMadeEntryImport => ({
  id: row.id,
  fileName: row.storedFile.fileName,
  entryCount: row.entryCount,
  mergedCount: readMergedDocuments(row.mergedDocuments).length,
  skippedCount: readSkippedDocuments(row.skippedDocuments).length,
});

const toMonth = (firstDay: Date | null): string | null =>
  firstDay === null ? null : fromDateColumn(firstDay).slice(0, 7);

export const NO_ENTRIES: IEntryImportCounts = { entryCount: 0, draftCount: 0, postedCount: 0 };

const sumCounts = (groups: readonly { count: number }[]): number =>
  groups.reduce((sum, { count }) => sum + count, 0);

/** The entries of an import, given one by one or together, `count` of them in a status. */
export const countEntries = (
  groups: readonly { status: EJournalEntryStatus; count: number }[],
): IEntryImportCounts => {
  const countOf = (status: EJournalEntryStatus): number =>
    sumCounts(groups.filter((group) => group.status === status));
  return {
    entryCount: sumCounts(groups),
    draftCount: countOf(EJournalEntryStatus.Draft),
    postedCount: countOf(EJournalEntryStatus.Posted),
  };
};

/** `counts`: of the entries as they are now. */
export const toEntryImport = (row: TImportRow, counts: IEntryImportCounts): IEntryImport => ({
  id: row.id,
  fileName: row.storedFile.fileName,
  fromMonth: toMonth(row.fromMonth),
  toMonth: toMonth(row.toMonth),
  createdBy: row.createdBy,
  createdAt: row.createdAt.toISOString(),
  status: findEntryImportStatus({ ...counts, cancelledAt: row.cancelledAt }),
  ...counts,
  version: row.version,
});

/** The faults that quote what the row pays in its own currency. */
const FAULTS_WITH_AMOUNT: readonly EEntryImportFaultCode[] = [
  EEntryImportFaultCode.ForeignAmountInvalid,
  EEntryImportFaultCode.ForeignAmountTooManyDecimals,
];

const hideAmount = (fault: TEntryImportFault): TEntryImportFault =>
  FAULTS_WITH_AMOUNT.includes(fault.code)
    ? { ...fault, params: { ...fault.params, value: null } }
    : fault;

/** QT-59 d: a document about pay is told without its amounts to a reader who may not see any. */
export const toSkippedView = (
  { hasPay, ...document }: IKeptSkippedDocument,
  { canSeePayroll }: IEntryViewOptions,
): IEntryImportSkippedDocument =>
  hasPay && !canSeePayroll
    ? { ...document, totalAmount: null, faults: document.faults.map(hideAmount) }
    : document;

/** An entry that took merged rows, and where they are now. */
export interface IMergeTargetView {
  entry: IEntryImportMergeTarget;
  rowsState: EMergedRowsState;
}

export const toMergeTargetView = (
  { lines, ...entry }: TMergeTargetRow,
  entryImportId: string,
): IMergeTargetView => ({
  entry,
  rowsState: findMergedRowsState(
    {
      status: entry.status,
      lines: lines.map((line) => ({
        debit: line.debit.toNumber(),
        credit: line.credit.toNumber(),
        entryImportId: line.entryImportId,
      })),
    },
    entryImportId,
  ),
});

const toMergedView = (
  { hasPay, journalEntryId, ...document }: TKeptMergedDocument,
  targets: ReadonlyMap<string, IMergeTargetView>,
  { canSeePayroll }: IEntryViewOptions,
): IEntryImportMergedDocument => ({
  ...document,
  totalAmount: hasPay && !canSeePayroll ? null : document.totalAmount,
  // An entry that is not there any more has none of them.
  ...(targets.get(journalEntryId) ?? { entry: null, rowsState: EMergedRowsState.TakenOut }),
});

/** What the page of an import is told besides its row. */
export interface IEntryImportFacts {
  counts: IEntryImportCounts;
  /** "Tổng Nợ" of its entries. */
  totalAmount: number;
  /** Whether one of its lines, or of those it left out, is about pay. */
  hasPay: boolean;
  /** The entries that took merged rows, those that are left. */
  targets: ReadonlyMap<string, IMergeTargetView>;
  takenIn: IEntryImportTakenInDocument[];
  hasPayrollImport: boolean;
  lastPosting: IEntryImportPosting | null;
}

export const toEntryImportDetail = (
  row: TDetailRow,
  {
    counts,
    totalAmount,
    hasPay,
    targets,
    takenIn,
    hasPayrollImport,
    lastPosting,
  }: IEntryImportFacts,
  options: IEntryViewOptions,
): IEntryImportDetail => {
  const payrollMasked = hasPay && !options.canSeePayroll;
  return {
    ...toEntryImport(row, counts),
    rowCount: row.rowCount,
    documentCount: row.documentCount,
    totalAmount: payrollMasked ? null : totalAmount,
    payrollMasked,
    skipped: readSkippedDocuments(row.skippedDocuments).map((document) =>
      toSkippedView(document, options),
    ),
    merged: readMergedDocuments(row.mergedDocuments).map((document) =>
      toMergedView(document, targets, options),
    ),
    takenIn,
    hasPayrollImport,
    lastPostedBy: row.lastPostedBy,
    lastPostedAt: row.lastPostedAt?.toISOString() ?? null,
    lastPosting,
    cancelledBy: row.cancelledBy,
    cancelledAt: row.cancelledAt?.toISOString() ?? null,
    cancelReason: row.cancelReason,
  };
};

/** `isAmountHidden`: it is about pay, which the reader may not see. */
export const toEntryImportListEntry = (
  row: TEntryRow,
  isAmountHidden: boolean,
): IEntryImportListEntry => {
  if (row.entryImportRow === null) {
    throw new Error(`The entry ${row.id} is not of an import`);
  }
  return {
    id: row.id,
    rowNo: row.entryImportRow,
    entryNumber: row.entryNumber,
    documentNumber: row.documentNumber,
    postingDate: fromDateColumn(row.postingDate),
    description: row.description,
    totalAmount: isAmountHidden ? null : row.totalAmount.toNumber(),
    status: row.status,
  };
};
