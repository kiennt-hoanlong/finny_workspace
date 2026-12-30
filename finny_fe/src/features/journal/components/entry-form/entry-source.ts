import {
  ECashFlowIndicatorSource,
  EDocumentNumberSource,
  EExchangeRateType,
  EJournalEntryInputMode,
  EJournalEntryOrigin,
  EJournalEntryStatus,
  JOURNAL_LINES_MIN,
} from '@finny/shared';

import { trimDecimal } from '@mindra-ui';

import {
  EMPTY_ENTRY_LINE,
  EMPTY_ENTRY_PAIR,
  EMPTY_ENTRY_SIDE,
  LINE_REFS,
} from '../../form-schemas';
import { getDueDateBasis } from './due-date';
import { JOURNAL_PAIRS_MIN } from './entry-input';
import { getCostItem } from './line-usage';

import type {
  ICashFlowLine,
  IClearedJournalField,
  IJournalEntry,
  IJournalEntryCopy,
  IJournalEntryLine,
  TJournalEntryCopyLine,
} from '@finny/shared';

import type {
  TCashFlowChoice,
  TEntryFormValues,
  TEntryLineFormValues,
  TEntryPairFormValues,
  TEntrySideFormValues,
  TLineRef,
  TSavedLine,
} from '../../form-schemas';
import type { IAttachmentFile } from '../pickers';

/** A line as the form is filled from: of a copy, or of a saved draft with its `id`. */
type TSourceLine = TJournalEntryCopyLine &
  Partial<Pick<IJournalEntryLine, 'id' | 'isDeductible'>> &
  Pick<TEntryLineFormValues, 'cashFlowChoices' | 'saved' | 'stoppedRefs'>;

/** What the form is filled from: a copy, or a saved draft. */
type TEntrySource = Pick<
  IJournalEntryCopy,
  | 'postingDate'
  | 'documentDate'
  | 'documentType'
  | 'description'
  | 'currencyCode'
  | 'template'
  | 'inputMode'
> & {
  lines: Omit<TSourceLine, 'cashFlowChoices' | 'saved' | 'stoppedRefs'>[];
  /** Of a copy: a saved draft keeps what it names. */
  clearedFields?: IClearedJournalField[];
  /** Of a draft: the ones its author chose the indicator of are chosen on the form. */
  cashFlowLines?: ICashFlowLine[];
  isInBooks?: boolean;
};

/** A sub-item went with its project: another project has others, so only the project is asked for. */
const toStoppedRefs = (cleared: IClearedJournalField[], lineNo: number): TLineRef[] => {
  const fields = cleared.filter((item) => item.lineNo === lineNo).map(({ field }) => field);
  const refs = LINE_REFS.filter((ref) => fields.includes(`${ref}Id`));
  return refs.includes('project') ? refs.filter((ref) => ref !== 'projectItem') : refs;
};

const toCashFlowChoices = (cashFlowLines: ICashFlowLine[], lineNo: number): TCashFlowChoice[] =>
  cashFlowLines
    .filter((line) => line.lineNo === lineNo && line.source === ECashFlowIndicatorSource.Accountant)
    .flatMap(({ groupNo, contraAccountText, indicator }) =>
      indicator ? [{ groupNo, contraAccountText, indicator }] : [],
    );

const toSavedLine = (
  { id, account, dueDate, isDeductible = null, ...line }: TEntrySource['lines'][number],
  isInBooks: boolean,
): TSavedLine | null =>
  id === undefined
    ? null
    : {
        dueAccountId: isInBooks && dueDate !== null ? (account?.id ?? null) : null,
        costItemId: getCostItem(line)?.id ?? null,
        isDeductible,
      };

/** A copy takes the due dates of a new entry (quy-tac, "Nhân bản bút toán"): it brings none. */
const toDueDate = (line: TSourceLine, documentDate: string | null) =>
  line.id === undefined
    ? { dueDate: null, dueDateBasis: null }
    : { dueDate: line.dueDate, dueDateBasis: getDueDateBasis(line, line.account, documentDate) };

const toSide = (
  line: TSourceLine | undefined,
  documentDate: string | null,
): TEntrySideFormValues =>
  line
    ? {
        partner: line.partner,
        employee: line.employee,
        department: line.department,
        expenseItem: line.expenseItem,
        project: line.project,
        projectItem: line.projectItem,
        fundSource: line.fundSource,
        cashFlowChoices: line.cashFlowChoices,
        stoppedRefs: line.stoppedRefs,
        saved: line.saved,
        ...toDueDate(line, documentDate),
      }
    : EMPTY_ENTRY_SIDE;

/** An empty cell, not 0, on the side a line is not of. */
const orEmpty = (amount: number): number | null => (amount === 0 ? null : amount);

/** Only a line of an account that tracks the currency has a foreign amount, 0 when left blank. */
const toForeignPart = ({ rateType, foreignAmount }: TSourceLine) =>
  foreignAmount === null
    ? { rateType: null, isRateTypeChosen: false, foreignAmount: null }
    : {
        rateType: rateType ?? EExchangeRateType.Actual,
        isRateTypeChosen: rateType !== null,
        foreignAmount: trimDecimal(foreignAmount),
      };

const toLineRow = (line: TSourceLine, documentDate: string | null): TEntryLineFormValues => ({
  ...(line.id ? { id: line.id } : {}),
  account: line.account,
  debit: orEmpty(line.debit),
  credit: orEmpty(line.credit),
  ...toSide(line, documentDate),
  description: line.description ?? '',
  ...toForeignPart(line),
});

/** The two lines of each `pairNo` make one row of "Cặp Nợ Có", in the order of their numbers. */
const toPairRows = (lines: TSourceLine[], documentDate: string | null): TEntryPairFormValues[] => {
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
      debit: toSide(debit, documentDate),
      credit: toSide(credit, documentDate),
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
  const { clearedFields = [], cashFlowLines = [], isInBooks = false } = source;
  const lines = source.lines
    .map((line) => ({
      ...line,
      cashFlowChoices: toCashFlowChoices(cashFlowLines, line.lineNo),
      stoppedRefs: toStoppedRefs(clearedFields, line.lineNo),
      saved: toSavedLine(line, isInBooks),
    }))
    .sort((one, other) => one.lineNo - other.lineNo);
  const isPair = source.inputMode === EJournalEntryInputMode.Pair;
  const { documentDate } = source;
  const lineRows = isPair ? [] : lines.map((line) => toLineRow(line, documentDate));
  return {
    postingDate: source.postingDate,
    documentDate,
    documentTypeId: source.documentType?.id ?? '',
    savedType: source.documentType,
    isTypeStopped: clearedFields.some(
      ({ lineNo, field }) => lineNo === null && field === 'documentTypeId',
    ),
    documentNumberSource: EDocumentNumberSource.System,
    documentNumber: '',
    description: source.description,
    currencyCode: source.currencyCode,
    template: source.template,
    inputMode: source.inputMode,
    lines: fill(lineRows, JOURNAL_LINES_MIN, EMPTY_ENTRY_LINE),
    pairs: fill(isPair ? toPairRows(lines, documentDate) : [], JOURNAL_PAIRS_MIN, EMPTY_ENTRY_PAIR),
    chosenCashFlowLineIds: null,
    isDueDateSetOnPosting: false,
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
export const toSavedEntryFormValues = (entry: IJournalEntry): TEntryFormValues => {
  const isDraft = entry.status === EJournalEntryStatus.Draft;
  const cashFlowLines = isDraft ? entry.cashFlowLines : [];
  return {
    ...toEntryFormValues({ ...entry, cashFlowLines, isInBooks: !isDraft }),
    documentNumberSource: entry.documentNumberSource,
    documentNumber: entry.documentNumber ?? '',
    chosenCashFlowLineIds: isDraft ? null : getChosenCashFlowLineIds(entry),
    isDueDateSetOnPosting: isDraft && entry.origin === EJournalEntryOrigin.EntryImport,
  };
};

/** The files a saved entry has, as the box of "Tệp đính kèm" starts with them (A6). */
export const toAttachmentFiles = ({
  attachments,
}: Pick<IJournalEntry, 'attachments'>): IAttachmentFile[] =>
  attachments.map(({ storedFileId, fileName, byteSize }) => ({ storedFileId, fileName, byteSize }));
