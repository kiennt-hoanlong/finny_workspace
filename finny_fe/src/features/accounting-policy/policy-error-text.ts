import { CONTROL_SETTING_DEFINITIONS, EApiErrorCode, POLICY_TEXT_MAX_LENGTH } from '@finny/shared';

import { describePendingTarget } from '@/features/approval';
import {
  formatVnMomentText,
  getErrorTextKey,
  getWriteErrorText,
  hasErrorCode,
  isApiError,
} from '@/lib';

import type { IApiFieldError } from '@finny/shared';
import type { TFunction } from 'i18next';

/** The codes this feature writes its own sentence for (Quy chế 3a to 3g, 5a to 5e, Tham số 3a). */
const OWN_CODES = [
  EApiErrorCode.RegulationIssuedInFuture,
  EApiErrorCode.RegulationAppliesBeforeIssued,
  EApiErrorCode.RegulationReferencedByPolicy,
  EApiErrorCode.RegulationFieldLocked,
  EApiErrorCode.RegulationFileNotAttachable,
  EApiErrorCode.PolicyRegulationRequired,
  EApiErrorCode.PolicyReasonRequired,
  EApiErrorCode.PolicyReasonTooLong,
  EApiErrorCode.PolicyLegalBasisRequired,
  EApiErrorCode.PolicyAmountNotPositive,
  EApiErrorCode.PolicyMonthsOutOfRange,
  EApiErrorCode.PolicyFixed,
  EApiErrorCode.PolicyYearAlreadyApplied,
  EApiErrorCode.PolicyYearNotApplied,
  EApiErrorCode.ControlReasonRequired,
  EApiErrorCode.ControlReasonTooLong,
] as const;

/**
 * Quy chế 3b (QT-34 b): the regulation accounts were unlocked on, by the first of them and how many
 * others.
 */
export const describeUnlockedAccounts = (
  { documentNo, account, others }: { documentNo: string; account: string; others: number },
  t: TFunction<'accountingPolicy'>,
): string =>
  others > 0
    ? t('error.REGULATION_REFERENCED_BY_ACCOUNTS', { documentNo, account, others })
    : t('error.REGULATION_REFERENCED_BY_ACCOUNT', { documentNo, account });

/** What is said under a field of a policy choice (Lựa chọn bước 5), `name` the choice, `max` its longest value. */
export const getPolicyFieldErrorText = (
  code: string,
  name: string,
  t: TFunction<'accountingPolicy'>,
  max: number = POLICY_TEXT_MAX_LENGTH,
): string => t(`error.${code}`, { name, max });

/** The topic of a regulation is chosen from a list, its other fields are typed (MSG-CHUNG-14, 15). */
export const getRequiredKey = (field: string): 'error.required' | 'error.notPicked' =>
  field === 'topic' ? 'error.notPicked' : 'error.required';

/** What the backend says under a field of the regulation form (Quy chế 3a, 3c, 3d, 3e). */
export const getRegulationFieldErrorText = (
  { field, code, mentions }: IApiFieldError,
  label: string,
  t: TFunction<'accountingPolicy'>,
): string => {
  if (code === EApiErrorCode.FieldRequired) return t(getRequiredKey(field), { field: label });
  const [documentNo, company] = mentions;
  return t(`error.${code}`, { field: label, documentNo, company });
};

interface IStaleRecord {
  /** Under `stale`: the sentences of the kind of record. */
  kind: 'parameter' | 'ceoOption' | 'policyChoice';
  values: { name: string; year?: string };
  /** Who, their role and when; only when, if the caller saved it themselves. */
  change: string[];
}

const findStaleRecord = (error: unknown, t: TFunction<'accountingPolicy'>): IStaleRecord | null => {
  if (
    hasErrorCode(error, EApiErrorCode.ControlSettingChanged) ||
    hasErrorCode(error, EApiErrorCode.ControlSettingChangedByYou)
  ) {
    const [key = '', ...change] = error.mentions;
    const definition = CONTROL_SETTING_DEFINITIONS.find((item) => item.key === key);
    return {
      kind: definition?.isCeoOption ? 'ceoOption' : 'parameter',
      values: { name: t(`setting.short.${key}`) },
      change,
    };
  }
  if (
    hasErrorCode(error, EApiErrorCode.PolicyChoiceChanged) ||
    hasErrorCode(error, EApiErrorCode.PolicyChoiceChangedByYou)
  ) {
    const [key = '', year = '', ...change] = error.mentions;
    return { kind: 'policyChoice', values: { name: t(`policy.name.${key}`), year }, change };
  }
  return null;
};

/** MSG-CHUNG-02, 03: who saved it and when; their role only when they hold just one. */
const describeStaleRecord = (
  { kind, values, change }: IStaleRecord,
  isOwn: boolean,
  t: TFunction<'accountingPolicy'>,
  tCommon: TFunction<'common'>,
): string => {
  if (isOwn) {
    const [time = ''] = change;
    return t(`stale.${kind}.byYou`, { ...values, time: formatVnMomentText(time) });
  }
  const [who = '', role = '', time = ''] = change;
  if (!who || !time) return tCommon('error.changedSinceRead');
  return t(`stale.${kind}.${role ? 'changed' : 'changedNoRole'}`, {
    ...values,
    who,
    role: tCommon(`companyRole.${role}`, { defaultValue: role }),
    time: formatVnMomentText(time),
  });
};

/**
 * The feature's own codes, a record saved since it was read first, then the files of 3f, 3g; `null`
 * for a failure it has no words for.
 */
const findOwnErrorText = (
  error: unknown,
  t: TFunction<'accountingPolicy'>,
  tCommon: TFunction<'common'>,
): string | null => {
  const stale = findStaleRecord(error, t);
  if (stale) {
    const isOwn =
      hasErrorCode(error, EApiErrorCode.ControlSettingChangedByYou) ||
      hasErrorCode(error, EApiErrorCode.PolicyChoiceChangedByYou);
    return describeStaleRecord(stale, isOwn, t, tCommon);
  }
  if (hasErrorCode(error, EApiErrorCode.RegulationReferencedByAccount)) {
    const [documentNo = '', account = '', others = 0] = error.mentions;
    return describeUnlockedAccounts({ documentNo, account, others: Number(others) }, t);
  }
  if (hasErrorCode(error, EApiErrorCode.ControlValueOutOfRange)) {
    return t(`error.CONTROL_VALUE_OUT_OF_RANGE.${error.mentions[0] ?? ''}`);
  }
  if (hasErrorCode(error, EApiErrorCode.PolicyYearLocked)) {
    const [year = '', nextYear = ''] = error.mentions;
    return t('error.POLICY_YEAR_LOCKED', { year, nextYear });
  }
  if (hasErrorCode(error, EApiErrorCode.CeoOptionNotCeo)) {
    return t('error.CEO_OPTION_NOT_CEO', { company: error.mentions[0] ?? '' });
  }
  if (hasErrorCode(error, EApiErrorCode.UploadFileTooLarge)) {
    return t('error.fileTooLarge', { name: error.mentions[0] ?? '' });
  }
  if (hasErrorCode(error, EApiErrorCode.UploadFileNotStored)) {
    return t('error.fileNotStored');
  }
  // FIN-21 4.9 1d (MSG-CHUNG-09), as on every screen of a record waiting for the CEO.
  if (hasErrorCode(error, EApiErrorCode.ApprovalTargetLocked)) {
    return describePendingTarget(error.code, error.mentions, t) ?? t(`error.${error.code}`);
  }
  const own = OWN_CODES.find((code) => hasErrorCode(error, code));
  if (own) {
    return t(`error.${own}`);
  }
  return isApiError(error) && error.fieldErrors.length > 0
    ? t(`error.${error.fieldErrors[0]?.code ?? ''}`)
    : null;
};

/**
 * The sentence of a refusal on "Chính sách kế toán": the feature's own, or the one every write of
 * FIN-02 shares (timeouts, rights, outages).
 */
export const findPolicyErrorText = (
  error: unknown,
  t: TFunction<'accountingPolicy'>,
  tCommon: TFunction<'common'>,
): string => findOwnErrorText(error, t, tCommon) ?? getWriteErrorText(error, tCommon);

/**
 * "Áp dụng cho năm" that failed. A failure half way undid it all, and says so (MSG-CHUNG-36); one
 * with no answer from Finny does not know.
 */
export const findApplyErrorText = (
  error: unknown,
  t: TFunction<'accountingPolicy'>,
  tCommon: TFunction<'common'>,
): string => {
  const own = findOwnErrorText(error, t, tCommon);
  if (own !== null) return own;
  // The year was deleted meanwhile: trying again cannot help.
  const isGone = hasErrorCode(error, EApiErrorCode.NotFound);
  return isApiError(error) && !isGone && getErrorTextKey(error) === 'error.unexpected'
    ? t('policy.applyFailed')
    : getWriteErrorText(error, tCommon);
};
