import {
  ECashFlowIndicatorSource,
  EDocumentNumberSource,
  EEntrySide,
  EJournalEntryInputMode,
  JOURNAL_LINES_MIN,
} from '@finny/shared';

import { EMPTY_ENTRY_LINE, EMPTY_ENTRY_PAIR, EMPTY_ENTRY_SIDE } from '../../form-schemas';
import { JOURNAL_PAIRS_MIN } from './entry-input';

import type { IJournalEntry, IJournalEntryCopy, TJournalEntryCopyLine } from '@finny/shared';

import type {
  TEntryFormValues,
  TEntryLineFormValues,
  TEntryPairFormValues,
  TEntrySideFormValues,
} from '../../form-schemas';
import type { IAttachmentFile } from '../pickers';

/** A line as the form is filled from: of a copy, or of a saved draft with its `id`. */
type TSourceLine = TJournalEntryCopyLine & { id?: string };

/** What the form is filled from: a copy, or a saved draft. */
type TEntrySource = Pick<
  IJournalEntryCopy,
  | 'postingDate'
  | 'documentDate'
  | 'documentType'
  | 'description'
  | 'currencyCode'
  | 'exchangeRate'
  | 'template'
  | 'inputMode'
> & { lines: TSourceLine[] };

const toSide = (line: TSourceLine | undefined): TEntrySideFormValues =>
  line
    ? {
        partner: line.partner,
        employee: line.employee,
        department: line.department,
        expenseItem: line.expenseItem,
        fundSource: line.fundSource,
        dueDate: line.dueDate,
      }
    : EMPTY_ENTRY_SIDE;

/** An empty cell, not 0, on the side a line is not of. */
const orEmpty = (amount: number): number | null => (amount === 0 ? null : amount);

const orNumber = (value: string | null): number | null => (value === null ? null : Number(value));

/** QT-15: a line in a foreign currency keeps its foreign amount, its rate and its side. */
const toForeignPart = ({ rateType, foreignAmount, lineExchangeRate, credit }: TSourceLine) => {
  if (rateType === null)
    return { rateType, foreignAmount: null, lineExchangeRate: null, side: null };
  return {
    rateType,
    foreignAmount: orNumber(foreignAmount),
    lineExchangeRate: orNumber(lineExchangeRate),
    side: credit > 0 ? EEntrySide.Credit : EEntrySide.Debit,
  };
};

const toLineRow = (line: TSourceLine): TEntryLineFormValues => ({
  ...(line.id ? { id: line.id } : {}),
  account: line.account,
  debit: orEmpty(line.debit),
  credit: orEmpty(line.credit),
  ...toSide(line),
  description: line.description ?? '',
  ...toForeignPart(line),
});

/** The two lines of each `pairNo` make one row of "Cặp Nợ Có", in the order of their numbers. */
const toPairRows = (lines: TSourceLine[]): TEntryPairFormValues[] => {
  const pairNos = [...new Set(lines.map(({ pairNo }) => pairNo ?? 0))];
  return pairNos.map((pairNo) => {
    const ofPair = lines.filter((line) => (line.pairNo ?? 0) === pairNo);
    const debit = ofPair.find((line) => line.debit > 0) ?? ofPair[0];
    const credit = ofPair.find((line) => line !== debit);
    return {
      ...(debit?.id ? { debitLineId: debit.id } : {}),
      ...(credit?.id ? { creditLineId: credit.id } : {}),
      debitAccount: debit?.account ?? null,
      creditAccount: credit?.account ?? null,
      amount: orEmpty(debit?.debit ?? 0),
      description: debit?.description ?? credit?.description ?? '',
      debit: toSide(debit),
      credit: toSide(credit),
    };
  });
};

/** Rows up to the fewest the table shows. */
const fill = <TRow>(rows: TRow[], fewest: number, empty: TRow): TRow[] => [
  ...rows,
  ...Array.from({ length: Math.max(0, fewest - rows.length) }, () => ({ ...empty })),
];

/**
 * The form filled from an entry (QT-77, UC 4.2 bước 1 of a draft), in the way it was typed. The
 * number is the system's again: a copy takes a number of its own.
 */
export const toEntryFormValues = (source: TEntrySource): TEntryFormValues => {
  const lines = [...source.lines].sort((one, other) => one.lineNo - other.lineNo);
  const isPair = source.inputMode === EJournalEntryInputMode.Pair;
  return {
    postingDate: source.postingDate,
    documentDate: source.documentDate,
    documentTypeId: source.documentType?.id ?? '',
    documentNumberSource: EDocumentNumberSource.System,
    documentNumber: '',
    description: source.description,
    currencyCode: source.currencyCode,
    exchangeRate: Number(source.exchangeRate),
    template: source.template,
    inputMode: source.inputMode,
    lines: fill(isPair ? [] : lines.map(toLineRow), JOURNAL_LINES_MIN, EMPTY_ENTRY_LINE),
    pairs: fill(isPair ? toPairRows(lines) : [], JOURNAL_PAIRS_MIN, EMPTY_ENTRY_PAIR),
    chosenCashFlowLineIds: [],
  };
};

/** The lines whose indicator is not the one of the mapping: split, or chosen by an accountant. */
const getChosenCashFlowLineIds = ({ lines, cashFlowLines }: IJournalEntry): string[] => {
  const chosenLineNos = cashFlowLines
    .filter(({ source }) => source !== ECashFlowIndicatorSource.Auto)
    .map(({ lineNo }) => lineNo);
  return lines.filter(({ lineNo }) => chosenLineNos.includes(lineNo)).map(({ id }) => id);
};

/**
 * A saved entry as the form opens it again: a draft (UC 4.2, sửa nháp) or a posted entry (UF-2,
 * sửa thẳng). In the way it was typed, its lines keeping their ids, with its number. The number of
 * the system shows only where it is locked: elsewhere the form shows the one it expects.
 */
export const toSavedEntryFormValues = (entry: IJournalEntry): TEntryFormValues => ({
  ...toEntryFormValues(entry),
  documentNumberSource: entry.documentNumberSource,
  documentNumber: entry.documentNumber ?? '',
  chosenCashFlowLineIds: getChosenCashFlowLineIds(entry),
});

/** The files a saved entry has, as the box of "Tệp đính kèm" starts with them (A6). */
export const toAttachmentFiles = ({
  attachments,
}: Pick<IJournalEntry, 'attachments'>): IAttachmentFile[] =>
  attachments.map(({ storedFileId, fileName, byteSize }) => ({ storedFileId, fileName, byteSize }));
