import { CASH_FLOW_MAPPING_REQUIRED_FIELDS, EApiErrorCode } from '@finny/shared';

import {
  formatVnMomentText,
  getErrorTextKey,
  isApiError,
  isConnectionLost,
  pickMentionValues,
} from '@/lib';

import { composeMappingName } from './cash-flow-mapping-view';

import type { TFunction } from 'i18next';

import type { ApiError } from '@/lib';

import type { ICashFlowMappingFormValues } from './schemas';

export interface ICashFlowMappingErrorTextContext {
  t: TFunction<'cashFlowMapping'>;
  /** The refusals every catalogue of FIN-02 shares are written once, with the chart of accounts. */
  tAccount: TFunction<'account'>;
  tCommon: TFunction<'common'>;
  /** The working company: an inactive one is named. */
  companyName: string;
  /** Holds the administrator role somewhere: refused with its own sentence (UC 4.1 4b). */
  isAdministrator: boolean;
}

export type TCashFlowMappingField = keyof ICashFlowMappingFormValues;

/** The refusals of UC 4.19 and what they quote, in the order of `mentions`. */
const MENTIONS: Partial<Record<EApiErrorCode, readonly string[]>> = {
  [EApiErrorCode.CashFlowMappingAccountPrivate]: ['account', 'company'],
  [EApiErrorCode.CashFlowMappingLineIsTotal]: ['line'],
  [EApiErrorCode.CashFlowMappingLineNotMapped]: ['line'],
  [EApiErrorCode.CashFlowMappingEntryMismatch]: ['entry', 'account'],
  [EApiErrorCode.CashFlowMappingAccountInactive]: ['account'],
  [EApiErrorCode.CashFlowMappingEntryInactive]: ['entry'],
  [EApiErrorCode.CashFlowMappingLocked]: [],
  [EApiErrorCode.CashFlowMappingSeeded]: [],
  [EApiErrorCode.WorkingCompanyChanged]: [],
};

const FIELD_OF_CODE: Partial<Record<EApiErrorCode, TCashFlowMappingField>> = {
  [EApiErrorCode.CashFlowMappingAccountPrivate]: 'contraAccountId',
  [EApiErrorCode.CashFlowMappingAccountInactive]: 'contraAccountId',
  [EApiErrorCode.CashFlowMappingEntryMismatch]: 'sampleEntryId',
  [EApiErrorCode.CashFlowMappingEntryInactive]: 'sampleEntryId',
  [EApiErrorCode.CashFlowMappingLineIsTotal]: 'indicatorId',
  [EApiErrorCode.CashFlowMappingLineNotMapped]: 'indicatorId',
};

/** The fields a refusal of "Lưu" marks, the sentence under the first; none: above the buttons. */
export const getCashFlowMappingErrorFields = (error: unknown): TCashFlowMappingField[] => {
  if (!isApiError(error)) return [];
  if (error.code === EApiErrorCode.CashFlowMappingFieldRequired) {
    return CASH_FLOW_MAPPING_REQUIRED_FIELDS.filter((field) => error.mentions.includes(field));
  }
  const field = FIELD_OF_CODE[error.code];
  return field ? [field] : [];
};

/** The parts that name a row come first in `mentions`: direction, account, sample transaction. */
const ROW_PARTS = 3;

/** MSG-CHUNG-02, 03, 10: who saved or deleted the row, their role when they hold one, and when. */
const describeStaleRow = (
  { code, mentions }: ApiError,
  { t, tCommon }: ICashFlowMappingErrorTextContext,
): string => {
  const row = composeMappingName(t, mentions);
  if (code === EApiErrorCode.CashFlowMappingChangedByYou) {
    return t(`error.${code}`, { row, time: formatVnMomentText(mentions[ROW_PARTS] ?? '') });
  }
  const [name = '', role = '', time = ''] = mentions.slice(ROW_PARTS);
  if (!name || !time) return tCommon('error.changedSinceRead');
  return t(`error.${code}${role ? '' : '_NO_ROLE'}`, {
    row,
    name,
    role: tCommon(`companyRole.${role}`, { defaultValue: role }),
    time: formatVnMomentText(time),
  });
};

const STALE_CODES: ReadonlySet<EApiErrorCode> = new Set([
  EApiErrorCode.CashFlowMappingChanged,
  EApiErrorCode.CashFlowMappingChangedByYou,
  EApiErrorCode.CashFlowMappingRemoved,
]);

/** 5a names the row that is already there, with its sample transaction or without one. */
const describeTakenRow = (
  { code, mentions }: ApiError,
  { t }: ICashFlowMappingErrorTextContext,
): string => {
  const [direction = '', account = '', entry = ''] = mentions;
  return t(`error.${code}${entry ? '' : '_NO_ENTRY'}`, {
    direction: composeMappingName(t, [direction]),
    account,
    entry,
  });
};

/** The sentence of a refusal on the mapping, word for word as UC 4.19 writes it. */
export const getCashFlowMappingErrorText = (
  error: unknown,
  context: ICashFlowMappingErrorTextContext,
): string => {
  const { t, tAccount, tCommon, companyName, isAdministrator } = context;
  if (isConnectionLost(error)) return t('error.connectionLost');
  if (!isApiError(error)) return tCommon(getErrorTextKey(error));
  const { code } = error;
  if (STALE_CODES.has(code)) return describeStaleRow(error, context);
  if (code === EApiErrorCode.CashFlowMappingTaken) return describeTakenRow(error, context);
  if (code === EApiErrorCode.CashFlowMappingFieldRequired) {
    const [field] = getCashFlowMappingErrorFields(error);
    return field ? t(`error.required.${field}`) : tCommon(getErrorTextKey(error));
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
