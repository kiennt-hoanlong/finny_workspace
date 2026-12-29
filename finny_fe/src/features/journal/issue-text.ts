import {
  EApiErrorCode,
  EExchangeRateType,
  EJournalIssueCode,
  EJournalLineDimension,
} from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { formatIsoAsVnDate, formatVnNumber } from '@mindra-ui';

import { formatMonth } from './format';

import type { ICodedRef, IJournalIssue, TJournalIssueParam } from '@finny/shared';
import type { TFunction } from 'i18next';

/** Where a line the server numbers sits on a screen that shows the entry its own way. */
export interface IJournalIssueLineSlot {
  /** The row on screen, from 0. A pair of "Cặp Nợ Có" is one row of two lines. */
  row: number;
  account: ICodedRef | null;
  dueDate: string | null;
}

/**
 * What a screen knows beyond the issue itself, all optional: the sentence then quotes it, and
 * otherwise says what the issue carries.
 */
export interface IJournalIssueContext {
  documentDate?: string | null;
  /** By `lineNo` from 1: rows on screen that differ from line numbers, as on the form. */
  slots?: IJournalIssueLineSlot[];
  /** The document number on screen: typed, or the one expected. */
  documentNumber?: string;
  companyName?: string;
}

const asText = (param: TJournalIssueParam | undefined): string =>
  typeof param === 'string' || typeof param === 'number' ? String(param) : '';

const asDay = (day: string | null | undefined): string => (day ? formatIsoAsVnDate(day) : '');

/** `2027-01` as the books name a period: `01/2027`. */
const asPeriod = (period: string): string => (period ? formatMonth(`${period}-01`) : '');

/** The sentence of each thing an account asks of a line (UC 4.4), by what is missing. */
const DIMENSION_KEYS = {
  [EJournalLineDimension.Department]: 'entryForm.issue.dimension.DEPARTMENT',
  [EJournalLineDimension.Project]: 'entryForm.issue.dimension.PROJECT',
  [EJournalLineDimension.ProjectItem]: 'entryForm.issue.dimension.PROJECT_ITEM',
  [EJournalLineDimension.ExpenseItem]: 'entryForm.issue.dimension.EXPENSE_ITEM',
  [EJournalLineDimension.Employee]: 'entryForm.issue.dimension.EMPLOYEE',
  [EJournalLineDimension.ForeignAmount]: 'entryForm.issue.dimension.FOREIGN_AMOUNT',
  [EJournalLineDimension.LineRate]: 'entryForm.issue.dimension.LINE_RATE',
  [EJournalLineDimension.RateType]: 'entryForm.issue.dimension.RATE_TYPE',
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

/** QT-15 j: câu 9i for "Ghi sổ", QT-15 g for "Ứng trước", one sentence for any other type. */
const getWrongSideKey = (rateType: TJournalIssueParam | undefined) => {
  if (rateType === EExchangeRateType.Book) return 'entryForm.issue.LINE_RATE_TYPE_WRONG_SIDE';
  if (rateType === EExchangeRateType.Advance) {
    return 'entryForm.issue.LINE_RATE_TYPE_WRONG_SIDE_ADVANCE';
  }
  return 'entryForm.issue.LINE_RATE_TYPE_WRONG_SIDE_OTHER';
};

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
 * where the design draws none, out of the code, the line and the params of the issue. A screen
 * that knows more passes it as `context`. `null` for a code that has no sentence yet: a screen
 * still marks the row or the box.
 */
export const formatJournalIssue = (
  t: TFunction<'journal'>,
  { code, lineNo, field, params = {} }: IJournalIssue,
  context: IJournalIssueContext = {},
): string | null => {
  const slot = lineNo === undefined ? undefined : context.slots?.[lineNo - 1];
  // A pair is one row of the form: its two lines are said by the number of the row.
  const rowNo = slot ? slot.row + 1 : lineNo;
  const accountCode = slot?.account?.code ?? asText(params.accountCode);
  const documentNumber = context.documentNumber ?? asText(params.documentNumber);
  const documentDate = context.documentDate ?? asText(params.documentDate);
  const companyName = context.companyName ?? asText(params.companyName);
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
    case EJournalIssueCode.PostingDateOutsidePeriod:
      return t('entryForm.issue.POSTING_DATE_OUTSIDE_PERIOD', {
        period: asPeriod(asText(params.period)),
        from: asDay(asText(params.from)),
        to: asDay(asText(params.to)),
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
    // FIN-02 UC 4.15 3d (QT-40 b): "Chi phí cho dự án" on a line with an internal project.
    case EJournalIssueCode.ProjectWithoutCustomer:
      return t('entryForm.issue.PROJECT_WITHOUT_CUSTOMER');
    case EJournalIssueCode.LineDueDateBeforeDocumentDate:
      return t('entryForm.issue.LINE_DUE_DATE_BEFORE_DOCUMENT_DATE', {
        lineNo: rowNo,
        dueDate: asDay(slot?.dueDate ?? asText(params.dueDate)),
        documentDate: asDay(documentDate),
      });
    case EJournalIssueCode.LineRateTypeWrongSide:
      return t(getWrongSideKey(params.rateType), { lineNo: rowNo });
    case EJournalIssueCode.PairInvalid:
      return t('entryForm.issue.PAIR_INVALID', { lineNo: rowNo });
    case EJournalIssueCode.ReversalOriginalNotPosted:
      return t('entryForm.issue.REVERSAL_ORIGINAL_NOT_POSTED', {
        entryNumber: asText(params.originalEntryNumber),
      });
    default:
      return null;
  }
};

/**
 * The refusals that stop a save or a posting on their own (G2 mục 6), one sentence each; `null`
 * for a code that is not one of them, which the common sentences of the app then say.
 */
export const formatJournalErrorCode = (
  t: TFunction<'journal'>,
  code: EApiErrorCode | null,
  companyName: string,
): string | null => {
  switch (code) {
    case EApiErrorCode.LedgerBusy:
      return t('errors.LEDGER_BUSY');
    case EApiErrorCode.CompanyInactive:
      return t('errors.COMPANY_INACTIVE', { company: companyName });
    case EApiErrorCode.JournalEntryStale:
      return t('errors.JOURNAL_ENTRY_STALE');
    case EApiErrorCode.JournalEntryNotDraft:
      return t('entryActions.outcome.notDraft');
    case EApiErrorCode.ChiefAccountantMissing:
      return t('entryActions.outcome.chiefAccountantMissing');
    case EApiErrorCode.PeriodLocking:
      return t('errors.PERIOD_LOCKING');
    case EApiErrorCode.JournalEntryInPayrollImport:
      return t('errors.JOURNAL_ENTRY_IN_PAYROLL_IMPORT');
    default:
      return null;
  }
};

/**
 * `formatJournalIssue` with the words of the page and the name of the working company, for any
 * screen that lists what an entry lacks.
 */
export const useJournalIssueText = () => {
  const { t } = useTranslation('journal');
  const companyName = useSessionQuery().data?.activeCompany?.name ?? '';
  return (issue: IJournalIssue, context: IJournalIssueContext = {}): string | null =>
    formatJournalIssue(t, issue, { companyName, ...context });
};
