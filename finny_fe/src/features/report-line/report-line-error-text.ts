import {
  BY_SUB_ACCOUNT_MENTION,
  EApiErrorCode,
  REPORT_LINE_ACCOUNT_REQUIRED_FIELDS,
} from '@finny/shared';

import {
  formatVnMomentText,
  getErrorTextKey,
  isApiError,
  isConnectionLost,
  pickMentionValues,
} from '@/lib';

import type { TFunction } from 'i18next';

import type { ApiError } from '@/lib';

import type { IReportLineAccountFormValues } from './schemas';

export interface IReportLineErrorTextContext {
  t: TFunction<'reportLine'>;
  /** The refusals every catalogue of FIN-02 shares are written once, with the chart of accounts. */
  tAccount: TFunction<'account'>;
  tCommon: TFunction<'common'>;
  /** The working company: an inactive one is named. */
  companyName: string;
  /** Holds the administrator role somewhere: refused with its own sentence (UC 4.1 4b). */
  isAdministrator: boolean;
}

export type TReportLineField = keyof IReportLineAccountFormValues;

/** The refusals of UC 4.5 and what they quote, in the order of `mentions`. */
const MENTIONS: Partial<Record<EApiErrorCode, readonly string[]>> = {
  [EApiErrorCode.ReportLineAccountTaken]: [],
  [EApiErrorCode.ReportLineAccountMethodNotAllowed]: ['account'],
  [EApiErrorCode.ReportLineAccountContraNotTurnover]: [],
  [EApiErrorCode.ReportLineAccountTermNotAllowed]: ['account'],
  [EApiErrorCode.ReportLineAccountCashEquivalent]: ['account'],
  [EApiErrorCode.ReportLineAccountPrivate]: ['account', 'company'],
  [EApiErrorCode.ReportLineAccountInactive]: ['account'],
  [EApiErrorCode.ReportLineAccountContraOnB01]: [],
  [EApiErrorCode.ReportLineAccountCashFlowMethod]: [],
  [EApiErrorCode.ReportLineLocked]: [],
  [EApiErrorCode.ReportLineAccountSeeded]: [],
  [EApiErrorCode.WorkingCompanyChanged]: [],
};

const FIELD_OF_CODE: Partial<Record<EApiErrorCode, TReportLineField>> = {
  [EApiErrorCode.ReportLineAccountMethodNotAllowed]: 'method',
  [EApiErrorCode.ReportLineAccountCashFlowMethod]: 'method',
  [EApiErrorCode.ReportLineAccountContraNotTurnover]: 'contraAccountId',
  [EApiErrorCode.ReportLineAccountContraOnB01]: 'contraAccountId',
  [EApiErrorCode.ReportLineAccountTermNotAllowed]: 'term',
  [EApiErrorCode.ReportLineAccountCashEquivalent]: 'term',
};

/** The refusals about either account of the row, and where `mentions` says which one. */
const ACCOUNT_FIELD_PLACE: Partial<Record<EApiErrorCode, number>> = {
  [EApiErrorCode.ReportLineAccountPrivate]: 2,
  [EApiErrorCode.ReportLineAccountInactive]: 1,
};

/** The fields a refusal of "Lưu" marks, the sentence under the first; none: above the buttons. */
export const getReportLineErrorFields = (error: unknown): TReportLineField[] => {
  if (!isApiError(error)) return [];
  if (error.code === EApiErrorCode.ReportLineAccountFieldRequired) {
    return REPORT_LINE_ACCOUNT_REQUIRED_FIELDS.filter((field) => error.mentions.includes(field));
  }
  const place = ACCOUNT_FIELD_PLACE[error.code];
  if (place !== undefined) {
    return [error.mentions[place] === 'contraAccountId' ? 'contraAccountId' : 'accountId'];
  }
  const field = FIELD_OF_CODE[error.code];
  return field ? [field] : [];
};

const SOMEONE_ELSE_CODES: ReadonlySet<EApiErrorCode> = new Set([
  EApiErrorCode.ReportLineAccountChanged,
  EApiErrorCode.ReportLineAccountRemoved,
]);

/** MSG-CHUNG-02, 10: who saved or deleted the row, their role when they hold one, and when. */
const describeSomeoneElse = (
  { code, mentions }: ApiError,
  { t, tCommon }: IReportLineErrorTextContext,
): string => {
  const [account = '', line = '', name = '', role = '', time = ''] = mentions;
  if (!name || !time) return tCommon('error.changedSinceRead');
  return t(`error.${code}${role ? '' : '_NO_ROLE'}`, {
    account,
    line,
    name,
    role: tCommon(`companyRole.${role}`, { defaultValue: role }),
    time: formatVnMomentText(time),
  });
};

/** The sentence of a write refused on the rows of a line, word for word as UC 4.5 writes it. */
export const getReportLineErrorText = (
  error: unknown,
  context: IReportLineErrorTextContext,
): string => {
  const { t, tAccount, tCommon, companyName, isAdministrator } = context;
  if (isConnectionLost(error)) return t('error.connectionLost');
  if (!isApiError(error)) return tCommon(getErrorTextKey(error));
  const { code, mentions } = error;
  if (SOMEONE_ELSE_CODES.has(code)) return describeSomeoneElse(error, context);
  if (code === EApiErrorCode.ReportLineAccountChangedByYou) {
    const [account = '', line = '', time = ''] = mentions;
    return t(`error.${code}`, { account, line, time: formatVnMomentText(time) });
  }
  if (code === EApiErrorCode.ReportLineAccountFieldRequired) {
    const [field] = getReportLineErrorFields(error);
    return field ? t(`error.required.${field}`) : tCommon(getErrorTextKey(error));
  }
  if (
    code === EApiErrorCode.ReportLineAccountMethodNotAllowed &&
    mentions.includes(BY_SUB_ACCOUNT_MENTION)
  ) {
    return t(`error.${code}_BY_SUB_ACCOUNT`, { account: mentions[0] ?? '' });
  }
  const names = MENTIONS[code];
  if (names) return t(`error.${code}`, pickMentionValues(error, names));
  if (code === EApiErrorCode.CompanyInactive) {
    return tAccount('error.companyInactive', { company: companyName });
  }
  if (code === EApiErrorCode.PermissionDenied) {
    return isAdministrator ? tAccount('error.administrator') : tAccount('error.forbidden');
  }
  return tCommon(getErrorTextKey(error));
};
