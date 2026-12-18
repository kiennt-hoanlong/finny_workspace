import { EJournalIssueCode, EJournalLineDimension } from '@finny/shared';

import { formatIsoAsVnDate, formatVnNumber } from '@mindra-ui';

import { formatMonth } from '../overview-period';

import type { IJournalIssue, TJournalIssueParam } from '@finny/shared';
import type { TFunction } from 'i18next';

import type { TEntryFormValues } from '../../form-schemas';

/** What the sentences quote of the form: the server names a line, the form knows its account. */
export interface IIssueTextContext {
  values: Pick<TEntryFormValues, 'documentDate' | 'lines'>;
  /** The document number on screen: typed, or the one expected. */
  documentNumber: string;
  companyName: string;
}

const asText = (param: TJournalIssueParam | undefined): string =>
  typeof param === 'string' || typeof param === 'number' ? String(param) : '';

const asDay = (day: string | null | undefined): string => (day ? formatIsoAsVnDate(day) : '');

/** `2027-01` as the books name a period: `01/2027`. */
const asPeriod = (period: string): string => (period ? formatMonth(`${period}-01`) : '');

/** The sentence of each thing an account asks of a line (UC 4.4), by what is missing. */
const DIMENSION_KEYS = {
  [EJournalLineDimension.Department]: 'entryForm.issue.dimension.DEPARTMENT',
  [EJournalLineDimension.ExpenseItem]: 'entryForm.issue.dimension.EXPENSE_ITEM',
  [EJournalLineDimension.Employee]: 'entryForm.issue.dimension.EMPLOYEE',
} as const;

const isDrawnDimension = (dimension: string): dimension is keyof typeof DIMENSION_KEYS =>
  dimension in DIMENSION_KEYS;

/**
 * The sentence design 4.2 and 4.4 draw for one thing wrong with an entry, or the one of the spec
 * where the design draws none. `null` for a code that has no sentence yet: the row or the box is
 * still marked.
 */
export const getJournalIssueText = (
  t: TFunction<'journal'>,
  { code, lineNo, params = {} }: IJournalIssue,
  { values, documentNumber, companyName }: IIssueTextContext,
): string | null => {
  const line = lineNo === undefined ? undefined : values.lines[lineNo - 1];
  const accountCode = line?.account?.code ?? asText(params.accountCode);
  const quoted = { lineNo, accountCode, number: documentNumber };

  switch (code) {
    case EJournalIssueCode.PeriodNotOpen:
      return t('entryForm.issue.PERIOD_NOT_OPEN', { period: asPeriod(asText(params.period)) });
    case EJournalIssueCode.PeriodNotFound:
      return t('entryForm.issue.PERIOD_NOT_FOUND', { date: asDay(asText(params.date)) });
    case EJournalIssueCode.PeriodBeforeFirst:
      return t('errors.PERIOD_BEFORE_FIRST', {
        date: asDay(asText(params.date)),
        firstPeriod: asPeriod(asText(params.firstPeriod)),
      });
    case EJournalIssueCode.EntryUnbalanced:
      return t('entryForm.issue.ENTRY_UNBALANCED', {
        difference: formatVnNumber(Number(params.difference ?? 0), 0),
      });
    case EJournalIssueCode.EntryTooFewLines:
      return t('entryForm.lines.minLines');
    case EJournalIssueCode.LineAmountInvalid:
      return t('entryForm.issue.LINE_AMOUNT_INVALID', quoted);
    case EJournalIssueCode.DocumentNumberDuplicate:
      return t('entryForm.issue.DOCUMENT_NUMBER_DUPLICATE', quoted);
    case EJournalIssueCode.DocumentNumberExceedsSequence:
      return t('entryForm.issue.DOCUMENT_NUMBER_EXCEEDS_SEQUENCE', {
        ...quoted,
        lastIssuedNumber: asText(params.lastIssuedNumber) || t('entryForm.issue.noIssuedNumber'),
      });
    case EJournalIssueCode.LineAccountManualBlocked:
      return t('entryForm.issue.LINE_ACCOUNT_MANUAL_BLOCKED', quoted);
    case EJournalIssueCode.LinePartyRequired:
      return t('entryForm.issue.LINE_PARTY_REQUIRED', quoted);
    case EJournalIssueCode.LineFundSourceRequired:
      return t('entryForm.issue.LINE_FUND_SOURCE_REQUIRED', quoted);
    case EJournalIssueCode.LineDimensionRequired: {
      const dimension = asText(params.dimension);
      return isDrawnDimension(dimension) ? t(DIMENSION_KEYS[dimension], quoted) : null;
    }
    case EJournalIssueCode.LineEmployeeNotInCompany:
      return t('entryForm.issue.LINE_EMPLOYEE_NOT_IN_COMPANY', { company: companyName });
    case EJournalIssueCode.LineDueDateBeforeDocumentDate:
      return t('entryForm.issue.LINE_DUE_DATE_BEFORE_DOCUMENT_DATE', {
        lineNo,
        dueDate: asDay(line?.dueDate),
        documentDate: asDay(values.documentDate),
      });
    default:
      return null;
  }
};
