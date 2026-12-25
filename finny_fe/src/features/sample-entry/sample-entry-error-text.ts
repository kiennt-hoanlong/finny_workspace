import { EApiErrorCode, ECatalogStatus } from '@finny/shared';

import {
  formatVnMomentText,
  getErrorTextKey,
  isApiError,
  isConnectionLost,
  pickMentionValues,
} from '@/lib';

import type { TFunction } from 'i18next';

export interface ISampleEntryErrorTextContext {
  t: TFunction<'sampleEntry'>;
  /** The refusals every catalogue of FIN-02 shares are written once, with the chart of accounts. */
  tAccount: TFunction<'account'>;
  tCommon: TFunction<'common'>;
  /** The working company: an inactive one is named. */
  companyName: string;
  /** Holds the administrator role somewhere: refused with its own sentence (UC 4.1 4b). */
  isAdministrator: boolean;
}

/** The refusals of UC 4.11 and what they quote, in the order of `mentions`. */
const MENTIONS: Partial<Record<EApiErrorCode, readonly string[]>> = {
  [EApiErrorCode.SampleEntryCodeTaken]: ['code'],
  [EApiErrorCode.SampleEntryCodeReserved]: ['code'],
  [EApiErrorCode.SampleEntryCodeLocked]: [],
  [EApiErrorCode.SampleEntryNoLines]: [],
  [EApiErrorCode.SampleEntryLineAccountMissing]: [],
  [EApiErrorCode.SampleEntryNameRequired]: [],
  [EApiErrorCode.SampleEntryLineNoTaken]: ['lineNo'],
  [EApiErrorCode.SampleEntryAccountNotAllowed]: ['account'],
  [EApiErrorCode.SampleEntrySeeded]: [],
  [EApiErrorCode.SampleEntryInUse]: [],
};

/** Where the form shows a refusal of "Lưu" (Figma 1476:326567 puts 4c under the lines). */
export type TSampleEntryErrorField = 'code' | 'name' | 'lines';

const FIELD_OF_CODE: Partial<Record<EApiErrorCode, TSampleEntryErrorField>> = {
  [EApiErrorCode.SampleEntryCodeTaken]: 'code',
  [EApiErrorCode.SampleEntryCodeReserved]: 'code',
  [EApiErrorCode.SampleEntryCodeLocked]: 'code',
  [EApiErrorCode.SampleEntryNameRequired]: 'name',
  [EApiErrorCode.SampleEntryNoLines]: 'lines',
  [EApiErrorCode.SampleEntryLineAccountMissing]: 'lines',
  [EApiErrorCode.SampleEntryLineNoTaken]: 'lines',
};

/** The field a refusal of "Lưu" belongs to; `null` for one shown above the buttons. */
export const getSampleEntryErrorField = (error: unknown): TSampleEntryErrorField | null =>
  isApiError(error) ? (FIELD_OF_CODE[error.code] ?? null) : null;

/** MSG-CHUNG-02 and MSG-CHUNG-10: who saved or deleted the entry, and when. */
const describeActor = (
  key: 'SAMPLE_ENTRY_CHANGED' | 'SAMPLE_ENTRY_REMOVED',
  mentions: readonly string[],
  { t, tCommon }: ISampleEntryErrorTextContext,
): string => {
  const [code = '', name = '', role = '', time = ''] = mentions;
  if (!name || !time) return tCommon('error.changedSinceRead');
  const values = {
    code,
    name,
    role: tCommon(`companyRole.${role}`, { defaultValue: role }),
    time: formatVnMomentText(time),
  };
  return role ? t(`error.${key}`, values) : t(`error.${key}_NO_ROLE`, values);
};

const STATUS_VALUES: ReadonlySet<string> = new Set(Object.values(ECatalogStatus));

/** What `SampleEntryCatalogNotActive` names first. */
const CATALOG_KINDS: ReadonlySet<string> = new Set(['voucherType', 'expenseItem']);

/** The sentence of a failed request on the sample entries, word for word as UC 4.11 writes it. */
export const getSampleEntryErrorText = (
  error: unknown,
  context: ISampleEntryErrorTextContext,
): string => {
  const { t, tAccount, tCommon, companyName, isAdministrator } = context;
  if (isConnectionLost(error)) return t('error.connectionLost');
  if (!isApiError(error)) return tCommon(getErrorTextKey(error));
  const { code, mentions } = error;
  if (code === EApiErrorCode.SampleEntryChanged) {
    return describeActor('SAMPLE_ENTRY_CHANGED', mentions, context);
  }
  if (code === EApiErrorCode.SampleEntryChangedByYou) {
    const [entry = '', time = ''] = mentions;
    return t(`error.${code}`, { code: entry, time: formatVnMomentText(time) });
  }
  if (code === EApiErrorCode.SampleEntryRemoved) {
    return describeActor('SAMPLE_ENTRY_REMOVED', mentions, context);
  }
  if (code === EApiErrorCode.SampleEntryStatusChanged) {
    const [entry = '', status = ''] = mentions;
    const label = STATUS_VALUES.has(status) ? t(`status.${status}`) : status;
    return t(`error.${code}`, { code: entry, status: label });
  }
  if (code === EApiErrorCode.SampleEntryCatalogNotActive) {
    const [kind = '', catalogCode = ''] = mentions;
    if (CATALOG_KINDS.has(kind)) return t(`error.${code}.${kind}`, { code: catalogCode });
  }
  const names = MENTIONS[code];
  if (names) return t(`error.${code}`, pickMentionValues(error, names));
  // 2.3 dòng 9: the form was opened at another company than the one now worked in.
  if (code === EApiErrorCode.WorkingCompanyChanged) return t('error.workingCompanyChanged');
  if (code === EApiErrorCode.CompanyInactive) {
    return tAccount('error.companyInactive', { company: companyName });
  }
  if (code === EApiErrorCode.PermissionDenied) {
    return isAdministrator ? tAccount('error.administrator') : tAccount('error.forbidden');
  }
  return tCommon(getErrorTextKey(error));
};
