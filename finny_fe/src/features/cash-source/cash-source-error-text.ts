import { BASE_CURRENCY_CODE, EApiErrorCode } from '@finny/shared';

import { describePendingTarget, findApprovalErrorText } from '@/features/approval';
import { formatVnd, getErrorTextKey, isApiError, pickMentionValues } from '@/lib';
import { formatVnNumber } from '@mindra-ui';

import type { IApiFieldError } from '@finny/shared';
import type { TFunction } from 'i18next';

export interface ICashSourceErrorTextContext {
  t: TFunction<'cashSource'>;
  tApproval: TFunction<'approval'>;
  /** The refusals every catalogue of FIN-02 shares are written once, with the chart of accounts. */
  tAccount: TFunction<'account'>;
  tCommon: TFunction<'common'>;
  /** The working company: an inactive one is named. */
  companyName: string;
  /** Holds the administrator role somewhere: refused with its own sentence (UC 4.1 4b). */
  isAdministrator: boolean;
}

/** The refusals of UC 4.16 and issues #21, #25, with what each quotes in the order of `mentions`. */
const CASH_SOURCE_MENTIONS: Partial<Record<EApiErrorCode, readonly string[]>> = {
  [EApiErrorCode.CashSourceCodeTaken]: ['code', 'company'],
  [EApiErrorCode.CashSourceNameRequired]: [],
  [EApiErrorCode.CashSourceAccountRequired]: [],
  [EApiErrorCode.CashSourceAccountNotCash]: [],
  [EApiErrorCode.CashSourceAccountMismatch]: [],
  [EApiErrorCode.CashSourceBankRequired]: [],
  [EApiErrorCode.CashSourceAmountNegative]: [],
  [EApiErrorCode.CashSourceMaxBalanceRequired]: [],
  [EApiErrorCode.CashSourceAccountNumberTaken]: ['source'],
  [EApiErrorCode.CashSourceCurrencyUnusable]: ['currency'],
  [EApiErrorCode.CashSourceAccountUnusable]: ['account'],
  [EApiErrorCode.CashSourceCodeLocked]: [],
  [EApiErrorCode.CashSourceInactiveLocked]: ['source'],
  [EApiErrorCode.CashSourceSameCustodian]: ['name', 'source'],
  [EApiErrorCode.CashSourceReactivateCurrencyInactive]: ['source', 'currency'],
  [EApiErrorCode.CashSourceReactivateAccountUnusable]: ['source', 'account'],
  [EApiErrorCode.CashSourceStatusChanged]: [],
  [EApiErrorCode.CashSourceInUse]: [],
  [EApiErrorCode.UploadFileTooLarge]: ['name'],
  [EApiErrorCode.UploadFileNotStored]: [],
};

/** Sửa 1a: the locked fields an edit tried to change, by the names of the form. */
const describeLockedFields = (fields: string[], t: TFunction<'cashSource'>): string =>
  fields.map((field) => t(`lockedField.${field}`, { defaultValue: field })).join(', ');

/**
 * The second mention of 3g: the company keeps cash with its cashiers only (no "Được kiêm
 * nhiệm"). The backend sends it as text, with no constant in @finny/shared.
 */
const CASHIER_ONLY_RULE = 'CASHIER';

/** 3g: the sentence of the company with or without "Được kiêm nhiệm" (QT-80 b). */
const describeIneligibleCustodian = (
  mentions: readonly string[],
  t: TFunction<'cashSource'>,
): string => {
  const [company = '', rule] = mentions;
  return rule === CASHIER_ONLY_RULE
    ? t('error.custodianCashierOnly', { company })
    : t('error.custodianDualRole', { company });
};

/** Ngừng dùng 3a (QT-59 g): what the books leave in the source, in dong or in its own currency. */
const describeSourceLeft = (mentions: readonly string[], t: TFunction<'cashSource'>): string => {
  const [source = '', amount = '', currency = '', decimals = ''] = mentions;
  if (currency === BASE_CURRENCY_CODE) {
    return t('error.CASH_SOURCE_HAS_BALANCE', { source, amount: formatVnd(Number(amount), t) });
  }
  const left = `${formatVnNumber(Number(amount), Number(decimals))} ${currency}`;
  return t('error.CASH_SOURCE_HAS_BALANCE_FOREIGN', { source, amount: left });
};

/** The sentence of one wrong field of a refused form (`FIELDS_REJECTED`). */
export const getCashSourceFieldErrorText = (
  { code, mentions }: IApiFieldError,
  context: ICashSourceErrorTextContext,
): string => {
  if (code === EApiErrorCode.CashSourceCustodianIneligible) {
    return describeIneligibleCustodian(mentions, context.t);
  }
  const pending = describePendingTarget(code, mentions, context.tApproval);
  if (pending) return pending;
  const names = CASH_SOURCE_MENTIONS[code] ?? [];
  const values = Object.fromEntries(names.map((name, index) => [name, mentions[index] ?? '']));
  return context.t(`error.${code}`, values);
};

/** The sentence of a failed request on the cash sources, word for word as UC 4.16 writes it. */
export const getCashSourceErrorText = (
  error: unknown,
  context: ICashSourceErrorTextContext,
): string => {
  const { t, tApproval, tAccount, tCommon, companyName, isAdministrator } = context;
  if (!isApiError(error)) return tCommon(getErrorTextKey(error));
  const [firstField] = error.fieldErrors;
  if (firstField) return getCashSourceFieldErrorText(firstField, context);
  if (error.code === EApiErrorCode.CashSourceFieldLocked) {
    const [source = '', ...fields] = error.mentions;
    return t('error.CASH_SOURCE_FIELD_LOCKED', {
      source,
      fields: describeLockedFields(fields, t),
    });
  }
  if (error.code === EApiErrorCode.CashSourceHasBalance)
    return describeSourceLeft(error.mentions, t);
  const mentions = CASH_SOURCE_MENTIONS[error.code];
  if (mentions) return t(`error.${error.code}`, pickMentionValues(error, mentions));
  const approvalText = findApprovalErrorText(error, tApproval);
  if (approvalText) return approvalText;
  if (error.code === EApiErrorCode.WorkingCompanyChanged) return t('error.workingCompanyChanged');
  if (error.code === EApiErrorCode.CompanyInactive) {
    return tAccount('error.companyInactive', { company: companyName });
  }
  if (error.code === EApiErrorCode.PermissionDenied) {
    return isAdministrator ? tAccount('error.administrator') : tAccount('error.forbidden');
  }
  return tCommon(getErrorTextKey(error));
};
