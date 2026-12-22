import { EApiErrorCode } from '@finny/shared';

import { describePendingTarget } from '@/features/approval';
import { getErrorTextKey, hasErrorCode, isApiError } from '@/lib';

import type { TFunction } from 'i18next';

/** The codes this feature writes its own sentence for (Quy chế 3a to 3g, 5a to 5e, Tham số 3a). */
const OWN_CODES = [
  EApiErrorCode.RegulationDocumentNoTaken,
  EApiErrorCode.RegulationIssuedInFuture,
  EApiErrorCode.RegulationAppliesBeforeIssued,
  EApiErrorCode.RegulationReferencedByPolicy,
  EApiErrorCode.RegulationFieldLocked,
  EApiErrorCode.RegulationFileNotAttachable,
  EApiErrorCode.PolicyRegulationRequired,
  EApiErrorCode.PolicyReasonRequired,
  EApiErrorCode.PolicyLegalBasisRequired,
  EApiErrorCode.PolicyAmountNotPositive,
  EApiErrorCode.PolicyMonthsOutOfRange,
  EApiErrorCode.PolicyFixed,
  EApiErrorCode.PolicyYearAlreadyApplied,
  EApiErrorCode.PolicyYearNotApplied,
  EApiErrorCode.ControlReasonRequired,
] as const;

/**
 * The sentence of a refusal on "Chính sách kế toán": the feature's own codes, then the files of
 * 3f, 3g, then whatever `common:error` says for the rest (timeouts, rights, outages).
 */
export const findPolicyErrorText = (
  error: unknown,
  t: TFunction<'accountingPolicy'>,
  tCommon: TFunction<'common'>,
): string => {
  if (hasErrorCode(error, EApiErrorCode.RegulationReferencedByAccount)) {
    const [documentNo = '', accounts = ''] = error.mentions;
    return t('error.REGULATION_REFERENCED_BY_ACCOUNT', { documentNo, accounts });
  }
  if (hasErrorCode(error, EApiErrorCode.ControlValueOutOfRange)) {
    return t(`error.CONTROL_VALUE_OUT_OF_RANGE.${error.mentions[0] ?? ''}`);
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
    : tCommon(getErrorTextKey(error));
};
