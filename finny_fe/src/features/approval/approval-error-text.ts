import { EApiErrorCode } from '@finny/shared';

import { getErrorTextKey, isApiError, pickMentionValues } from '@/lib';

import type { TFunction } from 'i18next';

/**
 * The refusals of FIN-21 UC 4.9 any module may meet, with what each quotes in the order of
 * `mentions`: 1a, 1c, 1d, 2b, 6a to 6f, the reason (bước 2) and the file store (kiểm thêm #11).
 */
const APPROVAL_MENTIONS: Partial<Record<EApiErrorCode, readonly string[]>> = {
  [EApiErrorCode.ApprovalAlreadyPending]: [],
  [EApiErrorCode.ApprovalNoDecider]: [],
  [EApiErrorCode.ApprovalTargetLocked]: [],
  [EApiErrorCode.ApprovalAlreadyHandled]: [],
  [EApiErrorCode.ApprovalWithdrawDecided]: [],
  [EApiErrorCode.ApprovalNoteRequired]: [],
  [EApiErrorCode.ApprovalCompanyInactive]: ['company'],
  [EApiErrorCode.ApprovalNotRequester]: [],
  [EApiErrorCode.ApprovalRequesterInactive]: [],
  [EApiErrorCode.ApprovalRequesterLacksPermission]: [],
  [EApiErrorCode.ApprovalCustodianIneligible]: ['name', 'company'],
  [EApiErrorCode.ApprovalAccountUnusable]: ['code'],
  [EApiErrorCode.ApprovalCurrencyInactive]: ['code'],
  [EApiErrorCode.ApprovalReasonTooLong]: [],
  [EApiErrorCode.ApprovalReasonRequired]: [],
  [EApiErrorCode.ApprovalFileNotAttachable]: [],
  [EApiErrorCode.UploadFileNotStored]: [],
};

/** The sentence of a refusal of FIN-21 UC 4.9; `null` for a code of another rule. */
export const findApprovalErrorText = (error: unknown, t: TFunction<'approval'>): string | null => {
  if (!isApiError(error)) return null;
  const mentions = APPROVAL_MENTIONS[error.code];
  return mentions ? t(`error.${error.code}`, pickMentionValues(error, mentions)) : null;
};

/**
 * The sentence of a failed request on "Xác nhận của Tổng giám đốc"; the common words for what
 * no rule of UC 4.9 explains.
 */
export const getApprovalErrorText = (
  error: unknown,
  t: TFunction<'approval'>,
  tCommon: TFunction<'common'>,
): string => findApprovalErrorText(error, t) ?? tCommon(getErrorTextKey(error));
