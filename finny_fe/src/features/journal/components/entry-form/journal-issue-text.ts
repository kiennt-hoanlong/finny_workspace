import { EJournalIssueCode, EJournalLineDimension } from '@finny/shared';

import { formatIsoAsVnDate, formatVnNumber } from '@mindra-ui';

import { formatMonth } from '../../format';

import type { IJournalIssue, TJournalIssueParam } from '@finny/shared';
import type { TFunction } from 'i18next';

import type { IEntryLineSlot } from './entry-input';

/** What the sentences quote of the form: the server names a line, the form knows its row. */
export interface IIssueTextContext {
  documentDate: string | null;
  /** Where each line sent sits on the form, by `lineNo` from 1. */
  slots: IEntryLineSlot[];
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

/** The boxes a line or a document can lack, by the name the server gives them. */
const ITEM_KEYS = {
  partnerId: 'entryForm.issue.item.partnerId',
  employeeId: 'entryForm.issue.item.employeeId',
  departmentId: 'entryForm.issue.item.departmentId',
  expenseItemId: 'entryForm.issue.item.expenseItemId',
  fundSourceId: 'entryForm.issue.item.fundSourceId',
  documentTypeId: 'entryForm.issue.item.documentTypeId',
  documentNumber: 'entryForm.issue.item.documentNumber',
  documentDate: 'entryForm.issue.item.documentDate',
} as const;

const isNamedItem = (field: string): field is keyof typeof ITEM_KEYS => field in ITEM_KEYS;

/** "loại chứng từ, ngày chứng từ": the boxes named, in the words of the form. */
const nameItems = (t: TFunction<'journal'>, fields: string[]): string =>
  fields.flatMap((field) => (isNamedItem(field) ? [t(ITEM_KEYS[field])] : [])).join(', ');

/** The numbering cycle as the design says it: "năm 2027", "tháng 03/2027"; empty for one sequence. */
const nameCycle = (t: TFunction<'journal'>, cycleKey: string): string => {
  if (/^\d{4}$/.test(cycleKey)) return t('entryForm.issue.cycleYear', { year: cycleKey });
  if (/^\d{4}-\d{2}$/.test(cycleKey)) {
    return t('entryForm.issue.cycleMonth', { month: asPeriod(cycleKey) });
  }
  return '';
};

const asList = (param: TJournalIssueParam | undefined): string[] =>
  Array.isArray(param) ? param.map(String) : [];

/**
 * The sentence design 4.2 and 4.4 draw for one thing wrong with an entry, or the one of the spec
 * where the design draws none. `null` for a code that has no sentence yet: the row or the box is
 * still marked.
 */
export const getJournalIssueText = (
  t: TFunction<'journal'>,
  { code, lineNo, field, params = {} }: IJournalIssue,
  { documentDate, slots, documentNumber, companyName }: IIssueTextContext,
): string | null => {
  const slot = lineNo === undefined ? undefined : slots[lineNo - 1];
  // A pair is one row of the form: its two lines are said by the number of the row.
  const rowNo = slot ? slot.row + 1 : lineNo;
  const accountCode = slot?.account?.code ?? asText(params.accountCode);
  const quoted = { lineNo: rowNo, accountCode, number: documentNumber };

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
    case EJournalIssueCode.DocumentNumberDuplicate: {
      const cycle = nameCycle(t, asText(params.cycleKey));
      return cycle
        ? t('entryForm.issue.DOCUMENT_NUMBER_DUPLICATE', { ...quoted, cycle })
        : t('entryForm.issue.DOCUMENT_NUMBER_DUPLICATE_ANY', quoted);
    }
    case EJournalIssueCode.DocumentNumberExceedsSequence:
      return t('entryForm.issue.DOCUMENT_NUMBER_EXCEEDS_SEQUENCE', {
        ...quoted,
        lastIssuedNumber: asText(params.lastIssuedNumber) || t('entryForm.issue.noIssuedNumber'),
      });
    case EJournalIssueCode.DocumentInfoMissing:
      return t('entryForm.issue.DOCUMENT_INFO_MISSING', {
        fields: nameItems(t, asList(params.missing)),
      });
    case EJournalIssueCode.DocumentSequenceClosed:
      return t('entryForm.issue.DOCUMENT_SEQUENCE_CLOSED', {
        documentType: asText(params.documentTypeName),
        period: asPeriod(asText(params.lockedPeriod)),
      });
    case EJournalIssueCode.ExchangeRateMissing:
      return t('entryForm.error.exchangeRateRequired');
    case EJournalIssueCode.LineAccountNotPostable:
      return t('entryForm.issue.LINE_ACCOUNT_NOT_POSTABLE', quoted);
    case EJournalIssueCode.LineReferenceInactive:
      return field && isNamedItem(field)
        ? t('entryForm.issue.LINE_REFERENCE_INACTIVE', { lineNo: rowNo, item: t(ITEM_KEYS[field]) })
        : null;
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
        lineNo: rowNo,
        dueDate: asDay(slot?.dueDate),
        documentDate: asDay(documentDate),
      });
    default:
      return null;
  }
};
