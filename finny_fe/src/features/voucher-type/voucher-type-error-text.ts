import { EApiErrorCode, ENumberingIssue, ENumberingPart } from '@finny/shared';

import { getNumberingIssueKey } from '@/features/numbering-rule';
import { getWriteErrorText, isApiError, pickMentionValues } from '@/lib';

import { getRetentionsFrom, joinNames } from './voucher-type-view';

import type { TFunction } from 'i18next';

import type { ApiError } from '@/lib';

import type { IVoucherTypeFormValues } from './schemas';

export interface IVoucherTypeErrorTextContext {
  t: TFunction<'voucherType'>;
  /** The refusals every catalogue of FIN-02 shares are written once, with the chart of accounts. */
  tAccount: TFunction<'account'>;
  tCommon: TFunction<'common'>;
  /** The working company: an inactive one is named. */
  companyName: string;
  /** Holds the administrator role somewhere: refused with its own sentence (UC 4.1 4b). */
  isAdministrator: boolean;
}

/** The refusals of UC 4.10 that quote nothing, or what they quote in the order of `mentions`. */
const VOUCHER_TYPE_MENTIONS: Partial<Record<EApiErrorCode, readonly string[]>> = {
  [EApiErrorCode.VoucherTypeCodeTaken]: ['code'],
  [EApiErrorCode.VoucherTypeNameRequired]: [],
  [EApiErrorCode.VoucherTypeRetentionRequired]: [],
  [EApiErrorCode.VoucherTypeRetentionTooShort]: ['name'],
  [EApiErrorCode.VoucherTypeRegulationMissing]: [],
  [EApiErrorCode.VoucherTypeSystem]: [],
  [EApiErrorCode.VoucherTypeInUse]: [],
  [EApiErrorCode.VoucherTypeFieldLocked]: [],
  [EApiErrorCode.VoucherAttachmentRuleTaken]: ['company', 'type'],
};

/** Where the form shows a refusal: next to its field (Figma 1476:324230, 1476:324549). */
export type TVoucherTypeErrorField = keyof Pick<
  IVoucherTypeFormValues,
  'code' | 'name' | 'retention' | 'defaultPrefix' | 'suggestedPattern' | 'suggestedSeqLength'
>;

const FIELD_OF_CODE: Partial<Record<EApiErrorCode, TVoucherTypeErrorField>> = {
  [EApiErrorCode.VoucherTypeCodeTaken]: 'code',
  [EApiErrorCode.VoucherTypeNameRequired]: 'name',
  [EApiErrorCode.VoucherTypeRetentionRequired]: 'retention',
  [EApiErrorCode.VoucherTypeRetentionReduced]: 'retention',
  [EApiErrorCode.VoucherTypeRetentionTooShort]: 'retention',
};

/** The field a refusal of "Lưu" belongs to; `null` for one shown above the form. */
export const getVoucherTypeErrorField = (error: unknown): TVoucherTypeErrorField | null => {
  if (!isApiError(error)) return null;
  if (error.code !== EApiErrorCode.VoucherTypeNumberingInvalid) {
    return FIELD_OF_CODE[error.code] ?? null;
  }
  const [issue] = error.mentions;
  if (issue === ENumberingIssue.LengthOutOfRange) return 'suggestedSeqLength';
  return issue === ENumberingIssue.PrefixMissing ? 'defaultPrefix' : 'suggestedPattern';
};

/** 3h: "…không giảm thời hạn lưu từ 10 năm. Hãy chọn 10 năm hoặc Vĩnh viễn". */
const describeRetentionReduced = (error: ApiError, t: TFunction<'voucherType'>): string => {
  const [name = '', retention = ''] = error.mentions;
  const label = (period: string): string => t(`retention.${period}`, { defaultValue: period });
  const choices = getRetentionsFrom(retention).map(label);
  return t('error.VOUCHER_TYPE_RETENTION_REDUCED', {
    name,
    retention: label(retention),
    choices: joinNames(choices, t('list.separator'), t('list.or')),
  });
};

/** 3d: the sentence of 4.17 5a to 5f, 5h, by the issue the backend names (with the numbering). */
const describeNumberingIssue = (error: ApiError, t: TFunction<'voucherType'>): string | null => {
  const [named, namedPart] = error.mentions;
  const issue = Object.values(ENumberingIssue).find((value) => value === named);
  const part = Object.values(ENumberingPart).find((value) => value === namedPart);
  return issue ? t(getNumberingIssueKey({ issue, part })) : null;
};

/** QT-93 e: an earlier command changed the status; the sentence of the new status. */
const describeStatusChanged = (error: ApiError, t: TFunction<'voucherType'>): string => {
  const [code = '', status = ''] = error.mentions;
  return t(`error.statusChanged.${status}`, { code, defaultValue: t('error.statusChangedAny') });
};

const describeVoucherTypeRefusal = (
  error: ApiError,
  t: TFunction<'voucherType'>,
): string | null => {
  switch (error.code) {
    case EApiErrorCode.VoucherTypeRetentionReduced:
      return describeRetentionReduced(error, t);
    case EApiErrorCode.VoucherTypeNumberingInvalid:
      return describeNumberingIssue(error, t);
    case EApiErrorCode.VoucherTypeStatusChanged:
      return describeStatusChanged(error, t);
    default: {
      const mentions = VOUCHER_TYPE_MENTIONS[error.code];
      return mentions ? t(`error.${error.code}`, pickMentionValues(error, mentions)) : null;
    }
  }
};

/** The sentence of a failed request on the voucher types, word for word as UC 4.10 writes it. */
export const getVoucherTypeErrorText = (
  error: unknown,
  { t, tAccount, tCommon, companyName, isAdministrator }: IVoucherTypeErrorTextContext,
): string => {
  if (!isApiError(error)) return getWriteErrorText(error, tCommon);
  const own = describeVoucherTypeRefusal(error, t);
  if (own !== null) return own;
  if (error.code === EApiErrorCode.CompanyInactive) {
    return tAccount('error.companyInactive', { company: companyName });
  }
  if (error.code === EApiErrorCode.PermissionDenied) {
    return isAdministrator ? tAccount('error.administrator') : tAccount('error.forbidden');
  }
  return getWriteErrorText(error, tCommon);
};
