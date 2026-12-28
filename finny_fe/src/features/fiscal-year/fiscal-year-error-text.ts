import { EApiErrorCode } from '@finny/shared';

import { describePendingTarget } from '@/features/approval';
import { ApiError, formatVnMomentText, getWriteErrorText, isApiError } from '@/lib';
import { formatIsoAsVnDate } from '@mindra-ui';

import type { TFunction } from 'i18next';

import type { TFiscalYearFormValues } from './schemas';

interface IFiscalYearErrorTextContext {
  t: TFunction<'fiscalYear'>;
  /** The refusals every catalogue of FIN-02 shares are written once, with the chart of accounts. */
  tAccount: TFunction<'account'>;
  tCommon: TFunction<'common'>;
  /** The working company: an inactive one is named. */
  companyName: string;
  /** Holds the administrator role somewhere: refused with its own sentence (UC 4.1 4b). */
  isAdministrator: boolean;
}

type TMentionKind = 'text' | 'date' | 'role' | 'time';

/** What each refusal quotes, in the order of `mentions`, and how each value is written. */
const MENTIONS: Partial<Record<EApiErrorCode, readonly (readonly [string, TMentionKind])[]>> = {
  [EApiErrorCode.FiscalYearTaken]: [
    ['company', 'text'],
    ['year', 'text'],
  ],
  [EApiErrorCode.FiscalYearStartNotContiguous]: [
    ['date', 'date'],
    ['year', 'text'],
  ],
  [EApiErrorCode.FiscalYearBeforeFirst]: [
    ['company', 'text'],
    ['firstYear', 'text'],
    ['year', 'text'],
  ],
  [EApiErrorCode.FiscalYearEndMismatch]: [
    ['year', 'text'],
    ['date', 'date'],
  ],
  [EApiErrorCode.FiscalYearNotTwelveMonths]: [['date', 'date']],
  // 5g, 3e: the store refused the file, named by `uploadFile`.
  [EApiErrorCode.UploadFileTooLarge]: [['name', 'text']],
  [EApiErrorCode.FirstFiscalYearTooShort]: [['date', 'date']],
  [EApiErrorCode.FirstFiscalYearEndNotQuarter]: [['date', 'date']],
  [EApiErrorCode.FiscalYearGapWithNext]: [
    ['year', 'text'],
    ['other', 'text'],
  ],
  [EApiErrorCode.FiscalYearGapWithPrevious]: [
    ['year', 'text'],
    ['other', 'text'],
  ],
  [EApiErrorCode.FiscalYearHasData]: [['year', 'text']],
  [EApiErrorCode.FiscalYearChanged]: [
    ['year', 'text'],
    ['name', 'text'],
    ['role', 'role'],
    ['time', 'time'],
  ],
  [EApiErrorCode.FiscalYearRemoved]: [
    ['year', 'text'],
    ['name', 'text'],
    ['role', 'role'],
    ['time', 'time'],
  ],
};

/** The field of the form each refusal is about: its sentence shows under that field. */
const FIELD_BY_CODE: Partial<Record<EApiErrorCode, keyof TFiscalYearFormValues>> = {
  [EApiErrorCode.FiscalYearTaken]: 'year',
  [EApiErrorCode.FiscalYearBeforeFirst]: 'year',
  [EApiErrorCode.FiscalYearEndMismatch]: 'year',
  [EApiErrorCode.FiscalYearStartNotContiguous]: 'startDate',
  [EApiErrorCode.FiscalYearStartNotQuarter]: 'startDate',
  [EApiErrorCode.FiscalYearGapWithPrevious]: 'startDate',
  [EApiErrorCode.FiscalYearNotTwelveMonths]: 'endDate',
  [EApiErrorCode.FirstFiscalYearTooLong]: 'endDate',
  [EApiErrorCode.FirstFiscalYearTooShort]: 'endDate',
  [EApiErrorCode.FirstFiscalYearEndNotQuarter]: 'endDate',
  [EApiErrorCode.FiscalYearEndNotAfterStart]: 'endDate',
  [EApiErrorCode.FiscalYearGapWithNext]: 'endDate',
  [EApiErrorCode.FsIssuedOnInvalid]: 'fsIssuedOn',
  [EApiErrorCode.FsIssuedOnCannotClear]: 'fsIssuedOn',
  [EApiErrorCode.FirstPeriodChiefAccountantOnly]: 'firstPeriodStart',
};

/**
 * The other fields a refusal is about, beside the one it shows under: 5f is under "Năm" and is
 * about the end date as much, the length of a year is about both of its dates.
 */
const OTHER_SOURCE_FIELDS: Partial<
  Record<EApiErrorCode, readonly (keyof TFiscalYearFormValues)[]>
> = {
  [EApiErrorCode.FiscalYearEndMismatch]: ['endDate'],
  [EApiErrorCode.FiscalYearNotTwelveMonths]: ['startDate'],
  [EApiErrorCode.FirstFiscalYearTooLong]: ['startDate'],
  [EApiErrorCode.FirstFiscalYearTooShort]: ['startDate'],
  [EApiErrorCode.FirstFiscalYearEndNotQuarter]: ['startDate'],
  [EApiErrorCode.FiscalYearEndNotAfterStart]: ['startDate'],
  [EApiErrorCode.FsIssuedOnInvalid]: ['endDate'],
};

/** The codes of UC 4.3 that have a sentence of their own. */
const FISCAL_YEAR_CODES: ReadonlySet<string> = new Set([
  ...Object.keys(FIELD_BY_CODE),
  EApiErrorCode.UploadFileTooLarge,
  EApiErrorCode.UploadFileNotStored,
  EApiErrorCode.FiscalYearFieldLocked,
  EApiErrorCode.FiscalYearHasData,
  EApiErrorCode.FiscalYearBetweenYears,
  EApiErrorCode.FiscalYearChanged,
  EApiErrorCode.FiscalYearRemoved,
]);

/** The year was changed or deleted by someone else since the form read it (issue #10, 5). */
const SOMEONE_ELSE_CODES: ReadonlySet<string> = new Set([
  EApiErrorCode.FiscalYearChanged,
  EApiErrorCode.FiscalYearRemoved,
]);

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** A mention is written for the reader; a value that is already text is kept as it came. */
const writeMention = (value: string, kind: TMentionKind, tCommon: TFunction<'common'>): string => {
  if (kind === 'date') return ISO_DAY.test(value) ? formatIsoAsVnDate(value) : value;
  if (kind === 'role') return tCommon(`companyRole.${value}`, { defaultValue: value });
  if (kind === 'time') return formatVnMomentText(value);
  return value;
};

/** The field of the form a refused save is about, or `null` when it is about the whole year. */
export const getFiscalYearErrorField = (error: unknown): keyof TFiscalYearFormValues | null =>
  isApiError(error) ? (FIELD_BY_CODE[error.code] ?? null) : null;

/**
 * Bước 5: a refusal for each field that is wrong, each about its own field and with its own
 * sentence. A refusal that names no field, or one this form does not show, stays as it came.
 */
export const splitFiscalYearError = (error: unknown): unknown[] => {
  if (!isApiError(error) || error.fieldErrors.length === 0) return [error];
  const parts = error.fieldErrors.map(
    ({ code, mentions }) => new ApiError(error.status, error.message, { code, mentions }),
  );
  return parts.every((part) => getFiscalYearErrorField(part) !== null) ? parts : [error];
};

/**
 * The fields whose values a refused save is about: once one of them changes, its sentence no
 * longer describes the form. None for a refusal about the whole year.
 */
export const getFiscalYearErrorSourceFields = (error: unknown): (keyof TFiscalYearFormValues)[] => {
  const field = getFiscalYearErrorField(error);
  if (field === null || !isApiError(error)) return [];
  return [field, ...(OTHER_SOURCE_FIELDS[error.code] ?? [])];
};

/** The sentence of a failed request on the fiscal years, word for word as UC 4.3 writes it. */
export const getFiscalYearErrorText = (
  error: unknown,
  { t, tAccount, tCommon, companyName, isAdministrator }: IFiscalYearErrorTextContext,
): string => {
  if (!isApiError(error)) return getWriteErrorText(error, tCommon);
  if (FISCAL_YEAR_CODES.has(error.code)) {
    const values = Object.fromEntries(
      (MENTIONS[error.code] ?? []).map(([name, kind], index) => [
        name,
        writeMention(error.mentions[index] ?? '', kind, tCommon),
      ]),
    );
    if (SOMEONE_ELSE_CODES.has(error.code)) {
      // That sentence names who and when: without both, the common words. The role is left out
      // of it when the person holds none at the company.
      if (!values.name || !values.time) return tCommon('error.changedSinceRead');
      if (!values.role) return t(`error.${error.code}_NO_ROLE`, values);
    }
    return t(`error.${error.code}`, values);
  }
  if (error.code === EApiErrorCode.CompanyInactive) {
    return tAccount('error.companyInactive', { company: companyName });
  }
  if (error.code === EApiErrorCode.PermissionDenied) {
    return isAdministrator ? tAccount('error.administrator') : tAccount('error.forbidden');
  }
  return describePendingTarget(error.code, error.mentions, t) ?? getWriteErrorText(error, tCommon);
};
