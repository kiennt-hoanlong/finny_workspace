import { FISCAL_YEAR_MONTHS } from '@finny/shared';

import type {
  ICreateFiscalYearInput,
  IFiscalYearDefaults,
  IFiscalYearFile,
  IFiscalYearView,
  IUpdateFiscalYearInput,
} from '@finny/shared';

import type { TFiscalYearFormFile, TFiscalYearFormValues } from './schemas';
import type { IFiscalYearDatesBase, IFiscalYearFileIds, IMonthlyPeriod } from './types';

const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
/** No fiscal year is longer than 15 months; a span far beyond that is a typing slip, not a year. */
const MAX_PERIODS = 36;

const toIso = (date: Date): string => date.toISOString().slice(0, 10);

/** The day as a UTC date, or `null` for text that is not a real calendar day. */
const parseIso = (iso: string | null): Date | null => {
  const match = iso === null ? null : ISO_DAY.exec(iso);
  if (!match) return null;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return toIso(date) === iso ? date : null;
};

const lastDayOfMonth = (year: number, month: number): Date =>
  new Date(Date.UTC(year, month + 1, 0));

const isLastDayOfMonth = (date: Date): boolean =>
  date.getUTCDate() === lastDayOfMonth(date.getUTCFullYear(), date.getUTCMonth()).getUTCDate();

/**
 * The periods Finny makes of a year (QT-14): one a calendar month, numbered from 1. A year that
 * starts mid-month has a first period from that day to the end of the month (5e1).
 */
export const getMonthlyPeriods = (
  startDate: string | null,
  endDate: string | null,
): IMonthlyPeriod[] => {
  const start = parseIso(startDate);
  const end = parseIso(endDate);
  if (!start || !end || end < start) return [];
  const periods: IMonthlyPeriod[] = [];
  let from = start;
  while (from <= end) {
    if (periods.length === MAX_PERIODS) return [];
    const monthEnd = lastDayOfMonth(from.getUTCFullYear(), from.getUTCMonth());
    periods.push({
      number: periods.length + 1,
      startDate: toIso(from),
      endDate: toIso(monthEnd < end ? monthEnd : end),
    });
    from = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + 1, 1));
  }
  return periods;
};

/** A period by its first day, as Bảng 4.3 row 11 writes it: `07/2025`. */
export const getPeriodLabel = (periodStart: string): string => {
  const [year = '', month = ''] = periodStart.split('-');
  return `${month}/${year}`;
};

const PERIOD_MENTION = /^(\d{4})-(\d{2})$/;

/** A period as the backend names it, `2027-12`, as the screen writes it: `12/2027`. */
export const formatPeriodMention = (value: string): string => {
  const match = PERIOD_MENTION.exec(value);
  return match ? `${match[2]}/${match[1]}` : value;
};

const HASH_SHOWN = 12;
const HASH_GROUP = /.{1,4}/g;

/**
 * Mã kiểm tra sổ as the history shows it (Figma 752:24732): its first 12 characters in capitals,
 * in groups of four, `C27D-91E4-5A0B`. The whole hash stays in the title of the cell.
 */
export const formatLedgerHash = (hash: string): string =>
  (hash.slice(0, HASH_SHOWN).toUpperCase().match(HASH_GROUP) ?? []).join('-');

/** `iso` moved by whole years; the last day of a month stays the last day (29/02). */
const shiftYears = (iso: string, years: number): string => {
  const date = parseIso(iso);
  if (!date) return iso;
  const monthEnd = lastDayOfMonth(date.getUTCFullYear() + years, date.getUTCMonth());
  const day = isLastDayOfMonth(date)
    ? monthEnd.getUTCDate()
    : Math.min(date.getUTCDate(), monthEnd.getUTCDate());
  return toIso(new Date(Date.UTC(monthEnd.getUTCFullYear(), monthEnd.getUTCMonth(), day)));
};

/**
 * The two dates a change of "Năm" fills (Bảng 4.3 row 2): the calendar year for the first year of
 * a company (3a), the dates the form opened with moved by as many years for a later one.
 */
export const getDatesForYear = (
  year: number,
  base: IFiscalYearDatesBase,
): { startDate: string; endDate: string } => {
  if (base.isFirstYear) return { startDate: `${year}-01-01`, endDate: `${year}-12-31` };
  const years = year - base.year;
  return { startDate: shiftYears(base.startDate, years), endDate: shiftYears(base.endDate, years) };
};

/** Whether the two dates make a year of exactly twelve months (QT-13). */
export const isTwelveMonths = (startDate: string | null, endDate: string | null): boolean => {
  const start = parseIso(startDate);
  const end = parseIso(endDate);
  if (!start || !end) return false;
  const nextStart = new Date(
    Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + FISCAL_YEAR_MONTHS, start.getUTCDate()),
  );
  return nextStart.getTime() - end.getTime() === 24 * 60 * 60 * 1000;
};

/** "Mở năm tài chính" as it opens (UC 4.3 bước 3, 3a). */
export const toCreateFormValues = (defaults: IFiscalYearDefaults): TFiscalYearFormValues => ({
  year: String(defaults.year),
  startDate: defaults.startDate,
  endDate: defaults.endDate,
  firstPeriodStart: defaults.isFirstYear ? defaults.startDate : '',
  taxNoticeNo: '',
  taxNoticeDate: null,
  taxNoticeFile: null,
  fsIssuedOn: null,
  fsFile: null,
});

const toFormFile = (file: IFiscalYearFile | null): TFiscalYearFormFile | null =>
  file ? { id: file.id, fileName: file.fileName, file: null } : null;

/** "Sửa" as it opens: the year as saved. */
export const toEditFormValues = (year: IFiscalYearView): TFiscalYearFormValues => ({
  year: String(year.year),
  startDate: year.startDate,
  endDate: year.endDate,
  firstPeriodStart: year.isFirstYear ? (year.firstPeriodStart ?? year.startDate) : '',
  taxNoticeNo: year.taxNoticeNo ?? '',
  taxNoticeDate: year.taxNoticeDate,
  taxNoticeFile: toFormFile(year.taxNoticeFile),
  fsIssuedOn: year.fsIssuedOn,
  fsFile: toFormFile(year.fsFile),
});

const confirmation = (isConfirmed: boolean): { isUnusualFirstYearConfirmed?: true } =>
  isConfirmed ? { isUnusualFirstYearConfirmed: true } : {};

/** The body of `POST /fiscal-years`. The schema of the form has checked the two dates are set. */
export const composeCreateInput = (
  values: TFiscalYearFormValues,
  defaults: Pick<IFiscalYearDefaults, 'isFirstYear' | 'canChooseFirstPeriod'>,
  files: IFiscalYearFileIds,
  isConfirmed: boolean,
): ICreateFiscalYearInput => ({
  year: Number(values.year),
  startDate: values.startDate ?? '',
  endDate: values.endDate ?? '',
  // QT-14.1 a: only the chief accountant sends a first period; left out, it is period 1.
  ...(defaults.isFirstYear && defaults.canChooseFirstPeriod
    ? { firstPeriodStart: values.firstPeriodStart }
    : {}),
  taxNoticeNo: values.taxNoticeNo === '' ? null : values.taxNoticeNo,
  taxNoticeDate: values.taxNoticeDate,
  taxNoticeFileId: files.taxNoticeFileId,
  fsIssuedOn: values.fsIssuedOn,
  fsFileId: files.fsFileId,
  ...confirmation(isConfirmed),
});

/**
 * The body of `PATCH /fiscal-years/:id`: only what the form changed, so a field the rules lock
 * (QT-15 c, QT-14.1 e, an issue date already filled) is never sent back.
 */
export const composeUpdateInput = (
  year: IFiscalYearView,
  values: TFiscalYearFormValues,
  files: IFiscalYearFileIds,
  isConfirmed: boolean,
): IUpdateFiscalYearInput => {
  const before = toEditFormValues(year);
  const taxNoticeNo = values.taxNoticeNo === '' ? null : values.taxNoticeNo;
  return {
    expectedUpdatedAt: year.updatedAt,
    ...(values.year === before.year ? {} : { year: Number(values.year) }),
    ...(values.startDate === null || values.startDate === before.startDate
      ? {}
      : { startDate: values.startDate }),
    ...(values.endDate === null || values.endDate === before.endDate
      ? {}
      : { endDate: values.endDate }),
    ...(values.firstPeriodStart === before.firstPeriodStart
      ? {}
      : { firstPeriodStart: values.firstPeriodStart }),
    ...(taxNoticeNo === year.taxNoticeNo ? {} : { taxNoticeNo }),
    ...(values.taxNoticeDate === year.taxNoticeDate ? {} : { taxNoticeDate: values.taxNoticeDate }),
    ...(files.taxNoticeFileId === (year.taxNoticeFile?.id ?? null)
      ? {}
      : { taxNoticeFileId: files.taxNoticeFileId }),
    ...(values.fsIssuedOn === year.fsIssuedOn ? {} : { fsIssuedOn: values.fsIssuedOn }),
    ...(files.fsFileId === (year.fsFile?.id ?? null) ? {} : { fsFileId: files.fsFileId }),
    ...confirmation(isConfirmed),
  };
};

/**
 * QT-93 b: the row selected once `id` is deleted. The list has no levels, so the row above; the
 * row below when the first row goes; none when the list is left empty.
 */
export const getRowAfterDelete = (rows: readonly IFiscalYearView[], id: string): string | null => {
  const index = rows.findIndex((row) => row.id === id);
  const next = rows[index - 1] ?? rows[index + 1];
  return index === -1 || !next ? null : next.id;
};

/** 3e: the year has an issue date and no file of the statements, so it shows "Thiếu tệp". */
export const isFsFileMissing = ({ fsIssuedOn, fsFile }: IFiscalYearView): boolean =>
  fsIssuedOn !== null && fsFile === null;

/**
 * The line under the title of "Sửa" when a rule locks fields (issue #16): a year with a period
 * once locked keeps its year and dates (QT-15 c), and the first year its first period too
 * (QT-14.1 e). `null` when nothing is locked: a first period read only for whoever is not chief
 * accountant has its own note under the field.
 */
export const getLockedDescriptionKey = ({
  areDatesLocked,
  isFirstYear,
}: Pick<IFiscalYearView, 'areDatesLocked' | 'isFirstYear'>):
  'dialog.lockedFirstYear' | 'dialog.lockedYear' | null => {
  if (!areDatesLocked) return null;
  return isFirstYear ? 'dialog.lockedFirstYear' : 'dialog.lockedYear';
};

/**
 * The statements go with their issue date (Bảng 4.3 row 12): a file picked for a date that is
 * no longer there is not saved.
 */
export const dropStatementsWithoutDate = (values: TFiscalYearFormValues): TFiscalYearFormValues =>
  values.fsIssuedOn === null && values.fsFile?.file ? { ...values, fsFile: null } : values;
