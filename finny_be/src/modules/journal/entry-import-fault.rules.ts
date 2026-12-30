import {
  ACCOUNTING_CURRENCY,
  CASH_SOURCE_CODE_MAX_LENGTH,
  countCharacters,
  DOCUMENT_NUMBER_MAX_LENGTH,
  EEntryImportColumn,
  EEntryImportFaultCode,
  FOREIGN_AMOUNT_DECIMALS,
  FOREIGN_AMOUNT_MAX_DIGITS,
  IAccountingCatchUpRange,
  JOURNAL_AMOUNT_MAX_DIGITS,
  JOURNAL_DESCRIPTION_MAX_LENGTH,
  MISA_ACCOUNT_CODE_MAX_LENGTH,
  TEntryImportFault,
} from '@finny/shared';
import { IReadCell } from './entry-import-cells';
import { IEntryImportRow } from './entry-import-file.rules';
import type { IPostingPeriod } from './ledger-catalog.service';

/** The days of a company a file is checked against. */
export interface IEntryImportCalendar {
  /** QT-82; `null` for a company with nothing to catch up on. */
  range: IAccountingCatchUpRange | null;
  /** Those of the company, the ones before its first left in: the range keeps them out. */
  periods: readonly IPostingPeriod[];
}

type TFault = Omit<TEntryImportFault, 'rowNo'>;

const faultIf = (
  condition: boolean,
  code: EEntryImportFaultCode,
  params: TFault['params'] = {},
): TFault[] => (condition ? [{ code, params }] : []);

const isWrong = ({ text, value }: IReadCell): boolean => text !== '' && value === null;

const isBroken = ({ brokenCells }: IEntryImportRow, column: EEntryImportColumn): boolean =>
  brokenCells.some((cell) => cell.column === column);

/** A cell that shows an error is not an empty one: what the document has there is not known. */
const findBrokenCellFaults = ({ brokenCells }: IEntryImportRow): TFault[] =>
  brokenCells.map(({ header: column, error }): TFault =>
    error === ''
      ? { code: EEntryImportFaultCode.FormulaWithoutValue, params: { column } }
      : { code: EEntryImportFaultCode.CellInError, params: { column, error } },
  );

/** The document date, unless the file gives another; `null` when the one that counts is wrong. */
export const postingDayOf = (row: IEntryImportRow): string | null => {
  const { documentDate, postingDate } = row;
  const isEmpty = postingDate.text === '' && !isBroken(row, EEntryImportColumn.PostingDate);
  return isEmpty ? documentDate.value : postingDate.value;
};

/** 2c: the period of a day of the range. */
const findPeriodFaults = (date: string, periods: readonly IPostingPeriod[]): TFault[] => {
  const period = periods.find(({ startDate, endDate }) => startDate <= date && date <= endDate);
  if (period === undefined) {
    return faultIf(true, EEntryImportFaultCode.PeriodNotFound, { date });
  }
  return faultIf(!period.isOpen, EEntryImportFaultCode.PeriodLocked, {
    period: period.startDate.slice(0, 7),
  });
};

/**
 * 2b, 2c: the range, the period and the year go by the posting date. Which of the two days the
 * sentence names is the one the file gives it by.
 */
const findDayFaults = (
  row: IEntryImportRow,
  { range, periods }: IEntryImportCalendar,
): TFault[] => {
  const isDocumentDateWrong =
    row.documentDate.value === null && !isBroken(row, EEntryImportColumn.DocumentDate);
  const wrong = [
    ...faultIf(isDocumentDateWrong, EEntryImportFaultCode.DocumentDateInvalid),
    ...faultIf(isWrong(row.postingDate), EEntryImportFaultCode.PostingDateInvalid),
  ];
  const date = postingDayOf(row);
  if (date === null) {
    return wrong;
  }
  // No first period, or one after 2026: no day of the file belongs to one.
  if (range === null) {
    return [...wrong, ...faultIf(true, EEntryImportFaultCode.PeriodNotFound, { date })];
  }
  if (date < range.from || date > range.to) {
    const code =
      row.postingDate.text === ''
        ? EEntryImportFaultCode.DocumentDateOutOfRange
        : EEntryImportFaultCode.PostingDateOutOfRange;
    return [...wrong, ...faultIf(true, code, { date, from: range.from, to: range.to })];
  }
  return [...wrong, ...findPeriodFaults(date, periods)];
};

/** 2q, and an old account: what is longer than the entry can keep. */
const findLengthFaults = (row: IEntryImportRow): TFault[] => {
  const tooLong = (text: string, max: number, code: EEntryImportFaultCode): TFault[] => {
    const length = countCharacters(text);
    return faultIf(length > max, code, { length, max });
  };
  const { DocumentNumberTooLong, DescriptionTooLong, MisaAccountTooLong, FundSourceTooLong } =
    EEntryImportFaultCode;
  return [
    ...tooLong(row.documentNumber, DOCUMENT_NUMBER_MAX_LENGTH, DocumentNumberTooLong),
    ...tooLong(row.description, JOURNAL_DESCRIPTION_MAX_LENGTH, DescriptionTooLong),
    ...tooLong(row.debit.misaAccountCode, MISA_ACCOUNT_CODE_MAX_LENGTH, MisaAccountTooLong),
    ...tooLong(row.credit.misaAccountCode, MISA_ACCOUNT_CODE_MAX_LENGTH, MisaAccountTooLong),
    ...tooLong(row.debit.fundSourceCode, CASH_SOURCE_CODE_MAX_LENGTH, FundSourceTooLong),
    ...tooLong(row.credit.fundSourceCode, CASH_SOURCE_CODE_MAX_LENGTH, FundSourceTooLong),
  ];
};

/** The digits of a plain decimal on each side of its dot, "1000.5": 4 and 1. */
const countDigits = (value: string): { whole: number; decimals: number } => {
  const [whole = '', decimals = ''] = value.split('.');
  return { whole: whole.length, decimals: decimals.length };
};

/** 2d, 2q: whole dong above 0, with 15 digits at most. */
const findAmountFaults = (row: IEntryImportRow): TFault[] => {
  if (isBroken(row, EEntryImportColumn.Amount)) {
    return [];
  }
  const { value } = row.amount;
  if (value === null || value === '0' || countDigits(value).decimals > 0) {
    return faultIf(true, EEntryImportFaultCode.AmountInvalid);
  }
  const digits = countDigits(value).whole;
  return faultIf(digits > JOURNAL_AMOUNT_MAX_DIGITS, EEntryImportFaultCode.AmountTooLong, {
    digits,
    max: JOURNAL_AMOUNT_MAX_DIGITS,
  });
};

/**
 * 2q, and what 2d says of the dong: a negative amount, or no number at all, is no empty cell, which
 * a revaluation may have. In dong the cell has no use and is not looked at.
 */
const findForeignAmountFaults = ({ currencyCode, foreignAmount }: IEntryImportRow): TFault[] => {
  const { text, value } = foreignAmount;
  if (currencyCode === ACCOUNTING_CURRENCY || text === '') {
    return [];
  }
  if (value === null) {
    return faultIf(true, EEntryImportFaultCode.ForeignAmountInvalid, { value: text });
  }
  const { whole: digits, decimals } = countDigits(value);
  return [
    ...faultIf(
      decimals > FOREIGN_AMOUNT_DECIMALS,
      EEntryImportFaultCode.ForeignAmountTooManyDecimals,
      { value, decimals, max: FOREIGN_AMOUNT_DECIMALS },
    ),
    ...faultIf(digits > FOREIGN_AMOUNT_MAX_DIGITS, EEntryImportFaultCode.ForeignAmountTooLong, {
      digits,
      max: FOREIGN_AMOUNT_MAX_DIGITS,
    }),
  ];
};

/**
 * Everything that keeps the document of a row out of the books by the row alone (2b, 2c, 2d, 2q),
 * all at once: the accountant corrects the file once.
 */
export const findRowFaults = (
  row: IEntryImportRow,
  calendar: IEntryImportCalendar,
): TEntryImportFault[] =>
  [
    ...findBrokenCellFaults(row),
    ...findDayFaults(row, calendar),
    ...findLengthFaults(row),
    ...findAmountFaults(row),
    ...findForeignAmountFaults(row),
  ].map((fault) => ({ rowNo: row.rowNo, ...fault }));
