import { EJournalEntryInputMode, EJournalIssueCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { DATE_INVALID_KEY, getWriteErrorText, isApiError } from '@/lib';

import { formatEntryChange } from '../../entry-change-text';
import { formatJournalErrorCode, useJournalIssueText } from '../../issue-text';
import { readJournalIssues } from '../../issues';
import { useRefusedEntry } from './use-refused-entry';

import type { IJournalIssue } from '@finny/shared';
import type { FieldErrors } from 'react-hook-form';

import type { TEntryFormValues } from '../../form-schemas';

/** The boxes of "Thông tin chung" a sentence can go under. */
const FIELD_NAMES = [
  'postingDate',
  'documentDate',
  'documentTypeId',
  'documentNumber',
  'currencyCode',
] as const;

export type TEntryFieldName = (typeof FIELD_NAMES)[number];

/** Where a refused save is said: under a box, under the table, or in the notice above the table. */
export interface IEntryFormReport {
  fieldTexts: Partial<Record<TEntryFieldName, string>>;
  /** Rows to mark in red, from 0. */
  invalidRows: number[];
  /** Sentences under the table. */
  lineTexts: string[];
  /** The body of "Chưa lưu được bút toán"; `null` while nothing was refused. */
  notice: string | null;
}

/** The box an issue without a line is about: the server names it, or its code tells. */
const getFieldOf = ({ code, field }: IJournalIssue): TEntryFieldName | null => {
  const isPeriod =
    code === EJournalIssueCode.PeriodNotOpen ||
    code === EJournalIssueCode.PeriodNotFound ||
    code === EJournalIssueCode.PeriodBeforeFirst;
  if (isPeriod) return 'postingDate';
  const isNumber =
    code === EJournalIssueCode.DocumentNumberDuplicate ||
    code === EJournalIssueCode.DocumentNumberExceedsSequence ||
    code === EJournalIssueCode.DocumentSequenceClosed;
  if (isNumber) return 'documentNumber';
  return FIELD_NAMES.find((name) => name === field) ?? null;
};

/** The rows the form itself refused to send, each with its sentence. */
const getUnfilledRows = (
  errors: FieldErrors<TEntryFormValues>,
  values: TEntryFormValues,
): { row: number; key: string }[] => {
  if (values.inputMode === EJournalEntryInputMode.Pair) {
    return values.pairs.flatMap((_pair, row) => {
      const pairErrors = errors.pairs?.[row];
      const keys = [
        pairErrors?.debitAccount?.message,
        pairErrors?.creditAccount?.message,
        // Said once for the row, whichever side it is on.
        pairErrors?.debit?.dueDate?.message ?? pairErrors?.credit?.dueDate?.message,
      ];
      return keys.flatMap((key) => (key ? [{ row, key }] : []));
    });
  }
  return values.lines.flatMap((_line, row) => {
    const lineErrors = errors.lines?.[row];
    const keys = [lineErrors?.account?.message, lineErrors?.dueDate?.message];
    return keys.flatMap((key) => (key ? [{ row, key }] : []));
  });
};

interface IEntryFormReportInput {
  errors: FieldErrors<TEntryFormValues>;
  /** Why the last save was refused, if it was. */
  error: unknown;
  values: TEntryFormValues;
  /** The document number on screen. */
  documentNumber: string;
  /** Of the rows of the way chosen, in order. */
  rowKeys: string[];
  /** The rows, from 0, a save stopped for because of their due date. */
  unsureRows: number[];
  /** The entry is in the books: what it lacks is said for "Lưu", not for posting it. */
  isAmendment: boolean;
}

/**
 * Design 4.2, as agreed for D11: a sentence about a box goes under the box, one about a row under
 * the table with the row in red. The notice says the one thing wrong when that is all there is and
 * it is about no box and no row; otherwise it points at what is marked.
 */
export const useEntryFormReport = ({
  errors,
  error,
  values,
  documentNumber,
  rowKeys,
  unsureRows,
  isAmendment,
}: IEntryFormReportInput): IEntryFormReport => {
  const { t } = useTranslation('journal');
  const { t: tCommon } = useTranslation('common');
  const companyName = useSessionQuery().data?.activeCompany?.name ?? '';
  const refused = useRefusedEntry(error, { values, documentNumber, rowKeys });
  const { slots } = refused;
  const describe = useJournalIssueText();
  const tell = (issue: IJournalIssue): string | null =>
    describe(issue, { slots, documentNumber: refused.documentNumber, isAmendment });

  const isChanged = (name: TEntryFieldName): boolean =>
    name === 'documentNumber'
      ? refused.documentNumber !== documentNumber
      : refused.values[name] !== values[name];
  /** Over once its box holds something else, or its row is taken away. */
  const isOver = (issue: IJournalIssue): boolean => {
    if (issue.lineNo !== undefined) return slots[issue.lineNo - 1]?.row === -1;
    const name = getFieldOf(issue);
    return name !== null && isChanged(name);
  };
  const found = readJournalIssues(error);
  const issues = found.filter((issue) => !isOver(issue));

  const fieldTexts: IEntryFormReport['fieldTexts'] = {};
  // MSG-CHUNG-16 names the box of a date that is no real day.
  if (errors.postingDate?.message) {
    const field = t('entryForm.general.postingDate');
    fieldTexts.postingDate = t(errors.postingDate.message, { field });
  }
  if (errors.documentDate?.message) {
    const field = t('entryForm.general.documentDate');
    fieldTexts.documentDate = t(errors.documentDate.message, { field });
  }
  const unfilled = [
    ...getUnfilledRows(errors, values),
    ...unsureRows.map((row) => ({ row, key: 'entryForm.error.dueDateUnsure' })),
  ];
  const tellRow = (key: string, lineNo: number): string =>
    key === DATE_INVALID_KEY
      ? t('entryForm.error.ofLine', {
          lineNo,
          sentence: t(DATE_INVALID_KEY, { field: t('entryForm.lines.dueDate') }),
        })
      : t(key, { lineNo });
  const lineTexts = unfilled.map(({ row, key }) => tellRow(key, row + 1));
  const invalidRows = unfilled.map(({ row }) => row);
  const general: string[] = [];

  issues.forEach((issue) => {
    const text = tell(issue);
    const field = issue.lineNo === undefined ? getFieldOf(issue) : null;
    if (issue.lineNo !== undefined) {
      invalidRows.push(slots[issue.lineNo - 1]?.row ?? issue.lineNo - 1);
      if (text) lineTexts.push(text);
    } else if (field) {
      fieldTexts[field] ??= text ?? undefined;
    } else if (text) {
      general.push(text);
    }
  });

  const isMarked = Object.keys(fieldTexts).length > 0 || invalidRows.length > 0;
  const getNotice = (): string | null => {
    if (!isMarked && general.length === 1) return general[0] ?? null;
    if (isMarked || general.length > 0) return t('entryForm.saveFailed.marked');
    if (!error || issues.length < found.length) return null;
    // The form keeps what was typed and the version it was filled from: only a reload helps.
    const changed = formatEntryChange(t, tCommon, error);
    const own = isApiError(error) ? formatJournalErrorCode(t, error.code, companyName) : null;
    return changed ?? own ?? getWriteErrorText(error, tCommon);
  };
  const notice = getNotice();
  const isGeneralInNotice = !isMarked && general.length === 1;

  return {
    fieldTexts,
    invalidRows,
    lineTexts: isGeneralInNotice ? lineTexts : [...lineTexts, ...general],
    notice,
  };
};
