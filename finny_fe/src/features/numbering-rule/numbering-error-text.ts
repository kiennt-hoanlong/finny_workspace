import { EApiErrorCode, ENumberingIssue, ENumberingPart } from '@finny/shared';

import { getErrorTextKey, hasErrorCode, isApiError } from '@/lib';
import { formatIsoAsVnDate } from '@mindra-ui';

import { getNumberingIssueField, getNumberingIssueKey } from './numbering-view';

import type { TFunction } from 'i18next';

import type { TNumberingField } from './types';

export interface INumberingErrorContext {
  t: TFunction<['numberingRule', 'common']>;
  /** The refusals every catalogue of FIN-02 shares are written once, with the chart of accounts. */
  tAccount: TFunction<'account'>;
  companyName: string;
  isAdministrator: boolean;
  /** 2a, Xóa 2a: the user sees "Đổi từ ngày", or must ask someone who holds Sửa. */
  canUpdate: boolean;
}

/** A refusal: its sentence, and the field it is told under (`null`: above the buttons). */
export interface INumberingErrorText {
  field: TNumberingField | null;
  text: string;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}/;

/** A date the backend names, as the screen writes dates. */
const formatMentionDate = (value: string): string =>
  ISO_DATE.test(value) ? formatIsoAsVnDate(value.slice(0, 10)) : value;

const isIssue = (value: string): value is ENumberingIssue =>
  (Object.values(ENumberingIssue) as string[]).includes(value);

const isPart = (value: string): value is ENumberingPart =>
  (Object.values(ENumberingPart) as string[]).includes(value);

/** 5a to 5f, 5h: the check the backend names, under its field. */
const describeInvalidRule = (
  [issue = '', part = '']: readonly string[],
  t: INumberingErrorContext['t'],
): INumberingErrorText | null => {
  if (!isIssue(issue)) return null;
  return {
    field: getNumberingIssueField(issue),
    text: t(getNumberingIssueKey({ issue, part: isPart(part) ? part : undefined })),
  };
};

/** The refusals of 4.17 the screen writes word for word, with what each quotes. */
const describeNumberingRefusal = (
  code: EApiErrorCode,
  mentions: readonly string[],
  { t, canUpdate }: INumberingErrorContext,
): INumberingErrorText | null => {
  const [first = '', second = ''] = mentions;
  const version = canUpdate ? 'update' : 'view';
  switch (code) {
    case EApiErrorCode.NumberingRuleInvalid:
      return describeInvalidRule(mentions, t);
    case EApiErrorCode.NumberingEffectiveDateTaken:
      return {
        field: 'effectiveFrom',
        text: t(`numberingRule:error.${code}`, {
          // The journal entry numbers have no type: the backend names none.
          type: first === '' ? t('numberingRule:journalRow') : first,
          date: formatMentionDate(second),
        }),
      };
    case EApiErrorCode.NumberingNotNextCycle:
      return {
        field: 'effectiveFrom',
        text: t(`numberingRule:error.${code}.${first}`, { date: formatMentionDate(second) }),
      };
    case EApiErrorCode.NumberingEffectiveDatePast:
      return { field: 'effectiveFrom', text: t(`numberingRule:error.${code}`) };
    case EApiErrorCode.NumberingNumberIssued:
      return { field: 'pattern', text: t(`numberingRule:error.${code}`, { number: first }) };
    case EApiErrorCode.NumberingRuleLocked:
    case EApiErrorCode.NumberingRuleInUse:
      return { field: null, text: t(`numberingRule:error.${code}.${version}`) };
    default:
      return null;
  }
};

/** The sentence of a failed write on the numbering rules, word for word as UC 4.17 writes it. */
export const getNumberingErrorText = (
  error: unknown,
  context: INumberingErrorContext,
): INumberingErrorText => {
  const { t, tAccount, companyName, isAdministrator } = context;
  if (!isApiError(error)) return { field: null, text: t(`common:${getErrorTextKey(error)}`) };
  const own = describeNumberingRefusal(error.code, error.mentions, context);
  if (own) return own;
  if (hasErrorCode(error, EApiErrorCode.WorkingCompanyChanged)) {
    return { field: null, text: t('numberingRule:error.workingCompanyChanged') };
  }
  if (hasErrorCode(error, EApiErrorCode.CompanyInactive)) {
    return { field: null, text: tAccount('error.companyInactive', { company: companyName }) };
  }
  if (hasErrorCode(error, EApiErrorCode.PermissionDenied)) {
    const key = isAdministrator ? 'error.administrator' : 'error.forbidden';
    return { field: null, text: tAccount(key) };
  }
  return { field: null, text: t(`common:${getErrorTextKey(error)}`) };
};
