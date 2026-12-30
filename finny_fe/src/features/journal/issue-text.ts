import {
  EApiErrorCode,
  EJournalBlockerCode,
  EJournalIssueCode,
  EJournalLineDimension,
} from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { toOwnSentence } from '@/lib';
import { formatIsoAsVnDate, formatVnNumber } from '@mindra-ui';

import { describeMarkIssue } from './entry-import-text';
import { formatForeignAmount, formatMonth } from './format';
import { readPayHolder } from './pay-holder';

import type { ICodedRef, IJournalIssue, TJournalIssueParam } from '@finny/shared';
import type { TFunction } from 'i18next';

/** Where a line the server numbers sits on a screen that shows the entry its own way. */
export interface IJournalIssueLineSlot {
  /** The row on screen, from 0. A pair of "Cặp Nợ Có" is one row of two lines. */
  row: number;
  account: ICodedRef | null;
}

/**
 * What a screen knows beyond the issue itself, all optional: the sentence then quotes it, and
 * otherwise says what the issue carries.
 */
export interface IJournalIssueContext {
  /** By `lineNo` from 1: rows on screen that differ from line numbers, as on the form. */
  slots?: IJournalIssueLineSlot[];
  /** The document number on screen: typed, or the one expected. */
  documentNumber?: string;
  companyName?: string;
  /** The entry is in the books and is being amended: it is saved, not posted (UC 4.5, 4a). */
  isAmendment?: boolean;
}

const asText = (param: TJournalIssueParam | undefined): string =>
  typeof param === 'string' || typeof param === 'number' ? String(param) : '';

const asDay = (day: string): string => (day ? formatIsoAsVnDate(day) : '');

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
  [EJournalLineDimension.RateType]: 'entryForm.issue.dimension.RATE_TYPE',
} as const;

const isDrawnDimension = (dimension: string): dimension is keyof typeof DIMENSION_KEYS =>
  dimension in DIMENSION_KEYS;

/** What a line points to in a catalogue, by the name the server gives the box. */
const ITEM_KEYS = {
  partnerId: 'entryForm.issue.item.partnerId',
  departmentId: 'entryForm.issue.item.departmentId',
  expenseItemId: 'entryForm.issue.item.expenseItemId',
  projectId: 'entryForm.issue.item.projectId',
  projectItemId: 'entryForm.issue.item.projectItemId',
  fundSourceId: 'entryForm.issue.item.fundSourceId',
} as const;

const isNamedItem = (field: string): field is keyof typeof ITEM_KEYS => field in ITEM_KEYS;

/** The same for the general part of the entry. */
const ENTRY_REFERENCE_KEYS = {
  documentTypeId: 'entryForm.issue.entryReference.documentTypeId',
  currencyCode: 'entryForm.issue.entryReference.currencyCode',
} as const;

const isEntryReference = (field: string): field is keyof typeof ENTRY_REFERENCE_KEYS =>
  field in ENTRY_REFERENCE_KEYS;

/** The box of an amount, as its column names it: a pair has one for its two lines. */
const getAmountKey = ({ pairNo, field }: IJournalIssue) => {
  if (pairNo !== undefined) return 'entryForm.pairs.amount';
  return field === 'credit' ? 'entryForm.lines.credit' : 'entryForm.lines.debit';
};

/** The numbering cycle as the design says it: "năm 2027", "tháng 03/2027"; empty for one sequence. */
export const nameCycle = (t: TFunction<'journal'>, cycleKey: string): string => {
  if (/^\d{4}$/.test(cycleKey)) return t('entryForm.issue.cycleYear', { year: cycleKey });
  if (/^\d{4}-\d{2}$/.test(cycleKey)) {
    return t('entryForm.issue.cycleMonth', { month: asPeriod(cycleKey) });
  }
  return '';
};

/**
 * The sentence design 4.2 and 4.4 draw for one thing wrong with an entry, or the one of the spec
 * where the design draws none, out of the code, the line and the params of the issue. A screen
 * that knows more passes it as `context`. `null` for a code that has no sentence yet: a screen
 * still marks the row or the box.
 */
export const formatJournalIssue = (
  t: TFunction<'journal'>,
  issue: IJournalIssue,
  context: IJournalIssueContext = {},
): string | null => {
  const { code, lineNo, field, params = {} } = issue;
  const slot = lineNo === undefined ? undefined : context.slots?.[lineNo - 1];
  // A pair is one row of the form: its two lines are said by the number of the row.
  const rowNo = slot ? slot.row + 1 : lineNo;
  // The account the server refused, not the one put in its place since.
  const accountCode = asText(params.accountCode) || (slot?.account?.code ?? '');
  const documentNumber = context.documentNumber ?? asText(params.documentNumber);
  const reference = asText(params.reference);
  const companyName = context.companyName ?? asText(params.companyName);
  const quoted = { lineNo: rowNo, accountCode, number: documentNumber };
  const ofLine = (sentence: string): string =>
    t('entryForm.error.ofLine', { lineNo: rowNo, sentence });

  switch (code) {
    case EJournalIssueCode.PeriodNotOpen:
      return t('entryForm.issue.PERIOD_NOT_OPEN', { period: asPeriod(asText(params.period)) });
    case EJournalIssueCode.PeriodNotFound:
      return t('entryForm.issue.PERIOD_NOT_FOUND', { date: asDay(asText(params.date)) });
    case EJournalIssueCode.PeriodBeforeFirst:
      return t('errors.PERIOD_BEFORE_FIRST', {
        date: asDay(asText(params.date)),
        firstPeriod: asPeriod(asText(params.firstPeriod)),
        firstDay: asDay(`${asText(params.firstPeriod)}-01`),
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
      return context.isAmendment
        ? t('entryForm.issue.DOCUMENT_INFO_MISSING_AMENDED')
        : t('entryForm.issue.DOCUMENT_INFO_MISSING');
    case EJournalIssueCode.DocumentSequenceClosed:
      return t('entryForm.issue.DOCUMENT_SEQUENCE_CLOSED', {
        documentType: asText(params.documentTypeName),
        cycle: nameCycle(t, asText(params.cycleKey)),
        period: asPeriod(asText(params.lockedPeriod)),
      });
    // UC 4.5, câu 4c, 4d and 4e (1k): the dates an entry in the books cannot move to.
    case EJournalBlockerCode.PostingDateOtherFiscalYear:
      return t('entryForm.issue.POSTING_DATE_OTHER_FISCAL_YEAR', {
        date: asDay(asText(params.date)),
      });
    case EJournalBlockerCode.DocumentDateOtherCycle:
      return t('entryForm.issue.DOCUMENT_DATE_OTHER_CYCLE', {
        ...quoted,
        date: asDay(asText(params.date)),
      });
    case EJournalBlockerCode.ReversalDateBeforeOriginal:
      return t('entryForm.issue.REVERSAL_DATE_BEFORE_ORIGINAL', {
        date: asDay(asText(params.originalDate)),
      });
    // UC 4.2, câu 4e and 4a; UC 4.4, câu 6j says the same at posting.
    case EJournalIssueCode.EntryReferenceInactive:
      return field && isEntryReference(field)
        ? t(ENTRY_REFERENCE_KEYS[field], { reference })
        : null;
    // UC 4.4, câu 6i (QT-24).
    case EJournalIssueCode.RestatedYearNotIssued:
      return t('entryForm.issue.RESTATED_YEAR_NOT_ISSUED', { year: asText(params.fiscalYear) });
    // UC 4.16, câu 2i: whose pay it is goes unsaid to who may not see it (QT-59 d).
    case EJournalIssueCode.EmployeePaidAlready: {
      const employeeCode = asText(params.employeeCode);
      const employee = employeeCode
        ? t('entryForm.issue.paid.employee', { code: employeeCode })
        : t('entryForm.issue.paid.someone');
      const paid = { employee, month: asPeriod(asText(params.salaryMonth)) };
      const { number = '', date = '' } = readPayHolder([issue]) ?? {};
      return number
        ? t('entryForm.issue.EMPLOYEE_PAID_ALREADY', { ...paid, number })
        : t('entryForm.issue.EMPLOYEE_PAID_ALREADY_DRAFT', { ...paid, date: asDay(date) });
    }
    case EJournalIssueCode.LineAccountNotPostable: {
      const substitute = asText(params.substituteCode);
      return substitute
        ? t('entryForm.issue.LINE_ACCOUNT_NOT_POSTABLE_SUBSTITUTE', { ...quoted, substitute })
        : t('entryForm.issue.LINE_ACCOUNT_NOT_POSTABLE', quoted);
    }
    case EJournalIssueCode.LineReferenceInactive: {
      if (!field || !isNamedItem(field)) return null;
      const item = t(ITEM_KEYS[field]);
      // The server does not name one it cannot find, nor the department of a pay it hides.
      return reference
        ? t('entryForm.issue.LINE_REFERENCE_INACTIVE', { lineNo: rowNo, item, reference })
        : t('entryForm.issue.LINE_REFERENCE_UNNAMED', { lineNo: rowNo, item });
    }
    case EJournalIssueCode.LineFundSourceOtherAccount:
      return t('entryForm.issue.LINE_FUND_SOURCE_OTHER_ACCOUNT', { ...quoted, reference });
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
      return t('entryForm.issue.LINE_DUE_DATE_BEFORE_DOCUMENT_DATE', { lineNo: rowNo });
    // UC 4.2, câu 5a and 5d.
    case EJournalIssueCode.LineDongMissing:
      return t('entryForm.issue.LINE_DONG_MISSING', {
        ...quoted,
        amount: formatForeignAmount(asText(params.foreignAmount)),
        currency: asText(params.currencyCode),
      });
    case EJournalIssueCode.LineForeignCashInDong:
      return t('entryForm.issue.LINE_FOREIGN_CASH_IN_DONG', quoted);
    case EJournalIssueCode.PairInvalid:
      return t('entryForm.issue.PAIR_INVALID', { lineNo: rowNo });
    // UC 4.2, Bảng 4.2b rows 2, 3 and 10.
    case EJournalIssueCode.LineAmountTooLong:
      return ofLine(
        t('entryForm.issue.LINE_AMOUNT_TOO_LONG', {
          field: t(getAmountKey(issue)),
          max: asText(params.maxDigits),
        }),
      );
    case EJournalIssueCode.LineForeignAmountTooLong:
      return ofLine(
        t('entryForm.issue.LINE_FOREIGN_AMOUNT_TOO_LONG', { max: asText(params.maxDigits) }),
      );
    // UC 4.17, câu 5a: what its catch-up file has there cannot be used, and nothing was put instead.
    case EJournalIssueCode.ImportMarkStanding: {
      const sentence = describeMarkIssue(t, issue, companyName);
      if (sentence === null) return null;
      return lineNo === undefined ? toOwnSentence(sentence) : ofLine(sentence);
    }
    // MSG-CHUNG-21.
    case EJournalIssueCode.EntryTextTooLong:
      return t('common:input.tooLong', {
        field: t('entryForm.general.description'),
        max: asText(params.maxLength),
      });
    case EJournalIssueCode.LineTextTooLong:
      return ofLine(
        t('common:input.tooLong', {
          field: t('entryForm.lines.lineDescription'),
          max: asText(params.maxLength),
        }),
      );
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
      return t('entryActions.outcome.chiefAccountantMissing', { company: companyName });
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
