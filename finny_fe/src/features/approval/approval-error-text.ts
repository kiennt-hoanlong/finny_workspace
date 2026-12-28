import {
  EApiErrorCode,
  EApprovalBlockedAction,
  EApprovalRequestKind,
  EApprovalTargetType,
} from '@finny/shared';

import {
  getErrorTextKey,
  getWriteErrorText,
  hasErrorCode,
  isApiError,
  pickMentionValues,
} from '@/lib';

import type { TFunction } from 'i18next';

/**
 * The refusals of FIN-21 UC 4.9 any module may meet, with what each quotes in the order of
 * `mentions`: 1a, 1c, 1d, 2b, 6a to 6f, the reason (bước 2) and the file store (kiểm thêm #11).
 */
const APPROVAL_MENTIONS: Partial<Record<EApiErrorCode, readonly string[]>> = {
  [EApiErrorCode.ApprovalNoDecider]: [],
  [EApiErrorCode.ApprovalAlreadyHandled]: [],
  [EApiErrorCode.ApprovalWithdrawDecided]: [],
  [EApiErrorCode.ApprovalNoteRequired]: [],
  [EApiErrorCode.ApprovalCompanyInactive]: ['company'],
  [EApiErrorCode.ApprovalNotRequester]: [],
  [EApiErrorCode.ApprovalRequesterTemporarilyLocked]: [],
  [EApiErrorCode.ApprovalRequesterInactive]: [],
  [EApiErrorCode.ApprovalRequesterLacksPermission]: [],
  [EApiErrorCode.ApprovalCustodianIneligible]: ['name', 'company'],
  [EApiErrorCode.ApprovalAccountUnusable]: ['code'],
  [EApiErrorCode.ApprovalCurrencyInactive]: ['code'],
  [EApiErrorCode.ApprovalCashSourceHasBalance]: ['source'],
  [EApiErrorCode.ApprovalReasonTooLong]: [],
  [EApiErrorCode.ApprovalReasonRequired]: [],
  [EApiErrorCode.ApprovalFileNotAttachable]: [],
  [EApiErrorCode.UploadFileNotStored]: [],
};

const isTargetType = (value: string): value is EApprovalTargetType =>
  Object.values<string>(EApprovalTargetType).includes(value);

const isBlockedAction = (value: string): value is EApprovalBlockedAction =>
  Object.values<string>(EApprovalBlockedAction).includes(value);

const PENDING_CODES: readonly EApiErrorCode[] = [
  EApiErrorCode.ApprovalAlreadyPending,
  EApiErrorCode.ApprovalTargetLocked,
];

/**
 * FIN-21 4.9 1a, 1d (MSG-CHUNG-09): the record that has a request waiting, named by its kind and
 * label (`mentions` [target type, label, and for 1d the deed refused]). Without them, the
 * sentence of US-03 that names nothing. `null` for any other code. Any namespace's `t` reads
 * them: the keys name their own.
 */
export const describePendingTarget = (
  code: EApiErrorCode,
  mentions: readonly string[],
  t: TFunction,
): string | null => {
  if (!PENDING_CODES.includes(code)) return null;
  const [type = '', label = '', action = ''] = mentions;
  const isLocked = code === EApiErrorCode.ApprovalTargetLocked;
  if (!isTargetType(type) || (isLocked && !isBlockedAction(action))) {
    return t(`approval:error.${code}_UNNAMED`);
  }
  const target = t(`approval:targetName.${type}`, { label });
  return isLocked
    ? t(`approval:error.${code}`, { target, action: t(`approval:blockedAction.${action}`) })
    : t(`approval:error.${code}`, { target });
};

/** The sentence of a refusal of FIN-21 UC 4.9; `null` for a code of another rule. */
export const findApprovalErrorText = (error: unknown, t: TFunction<'approval'>): string | null => {
  if (!isApiError(error)) return null;
  const pending = describePendingTarget(error.code, error.mentions, t);
  if (pending) return pending;
  const mentions = APPROVAL_MENTIONS[error.code];
  return mentions ? t(`error.${error.code}`, pickMentionValues(error, mentions)) : null;
};

/**
 * FIN-02 4.4 Mở lại 4b: the requester of a reopening lost "Mở lại". `mentions`: their name, their
 * role at the company (a code, empty when none), the company. Named by the role, as the spec
 * writes it, else by the name.
 */
const findReopenLacksText = (
  error: unknown,
  kind: EApprovalRequestKind | undefined,
  t: TFunction<'approval'>,
  tCommon: TFunction<'common'>,
): string | null => {
  if (kind !== EApprovalRequestKind.PeriodReopen) return null;
  if (!hasErrorCode(error, EApiErrorCode.ApprovalRequesterLacksPermission)) return null;
  const [name = '', role = '', company = ''] = error.mentions;
  if (company === '') return null;
  const who = role === '' ? name : tCommon(`companyRole.${role}`, { defaultValue: name });
  return t('error.APPROVAL_REQUESTER_LACKS_PERMISSION_PERIOD_REOPEN', { who, company });
};

/**
 * The sentence of a failed request on "Xác nhận của Tổng giám đốc"; the common words for what
 * no rule of UC 4.9 explains. `kind`: the request it is about, for the sentences of a kind.
 */
export const getApprovalErrorText = (
  error: unknown,
  t: TFunction<'approval'>,
  tCommon: TFunction<'common'>,
  kind?: EApprovalRequestKind,
): string =>
  findReopenLacksText(error, kind, t, tCommon) ??
  findApprovalErrorText(error, t) ??
  // FIN-21: the sentence of FIN-01 for a company moved in another tab, not the one of FIN-02.
  (hasErrorCode(error, EApiErrorCode.WorkingCompanyChanged)
    ? tCommon(getErrorTextKey(error))
    : getWriteErrorText(error, tCommon));
