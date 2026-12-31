import { EApiErrorCode, ENoticeReason, ENoticeResendResult, ENoticeStatus } from '@finny/shared';

import { formatVnDateTime, getErrorTextKey, getNoSaveErrorText, hasErrorCode } from '@/lib';

import type {
  INoticeDetail,
  INoticeListItem,
  INoticeResendBatch,
  INoticeResendOutcome,
} from '@finny/shared';
import type { TFunction } from 'i18next';

/** `t` of `useTranslation('notice')`. */
type TTranslate = TFunction<'notice'>;

const LIST_SEPARATOR = ', ';

/** A moment of the API as `dd/MM/yyyy HH:mm` in Vietnam time; a dash when there is none. */
export const formatNoticeTime = (iso: string | null, t: TTranslate): string =>
  iso ? formatVnDateTime(new Date(iso)) : t('none');

/** A moment inside a sentence: the time first, `HH:mm dd/MM/yyyy` (FIN-01, yêu cầu chung 23). */
export const formatNoticeMoment = (iso: string): string => {
  const [day, time] = formatVnDateTime(new Date(iso)).split(' ');
  return `${time} ${day}`;
};

/** The reasons "Việc làm theo lý do gửi lỗi" has a line for. */
const TODO_REASONS = [
  ENoticeReason.RecipientNotFound,
  ENoticeReason.RecipientOutOfScope,
  ENoticeReason.MessagingRefused,
  ENoticeReason.InvalidContent,
  ENoticeReason.Rejected,
  ENoticeReason.LinkedToOtherUser,
  ENoticeReason.DeliveryUnknown,
  ENoticeReason.WaitedTooLong,
] as const;

type TTodoReason = (typeof TODO_REASONS)[number];

const isTodoReason = (reason: ENoticeReason | null): reason is TTodoReason =>
  (TODO_REASONS as readonly (ENoticeReason | null)[]).includes(reason);

/** "Việc cần làm" of a failed notice (UC-02, step 3); `null` for any other notice. */
export const findNoticeTodo = (
  { status, reason }: Pick<INoticeDetail, 'status' | 'reason'>,
  t: TTranslate,
): string | null =>
  status === ENoticeStatus.Failed && isTodoReason(reason) ? t(`todo.${reason}`) : null;

/** The rows a question about sending again has more to say of (UC-02 A9, A10). */
export const countResendDoubts = (
  notices: readonly Pick<INoticeListItem, 'lostRoleName' | 'reason'>[],
): { lostRole: number; maybeReceived: number } => ({
  lostRole: notices.filter(({ lostRoleName }) => lostRoleName !== null).length,
  maybeReceived: notices.filter(({ reason }) => reason === ENoticeReason.DeliveryUnknown).length,
});

/** Every notice of the batch was sent: the closing sentence has nothing to look at. */
export const isBatchClean = ({ sent, total }: INoticeResendBatch): boolean => sent === total;

/**
 * The closing sentence of a batch (UC-02 A2): "Đã gửi lại <n> thông báo" always, then a part for
 * each count above zero, in the order of the spec.
 */
export const composeBatchSummary = (batch: INoticeResendBatch, t: TTranslate): string => {
  const parts = (['failed', 'waiting', 'stopped', 'locked', 'skipped'] as const)
    .filter((part) => batch[part] > 0)
    .map((part) => t(`resend.summary.${part}`, { count: batch[part] }));
  return [t('resend.summary.sent', { count: batch.sent }), ...parts].join(LIST_SEPARATOR);
};

/** The two lines of the box that tells how one press of "Gửi lại" ended. */
export interface IResendResultText {
  /** What happened. */
  title: string;
  /** What to do, from the word "Hãy"; `null` for a failure of the request itself. */
  action: string | null;
}

const composeWaitingText = (isPaused: boolean, t: TTranslate): IResendResultText => ({
  title: t(isPaused ? 'resend.paused' : 'resend.unreachable'),
  action: t('resend.waitAction'),
});

const composeFailedText = (reason: ENoticeReason | null, t: TTranslate): IResendResultText => ({
  title: t('resend.failed', { reason: t(`reason.${reason ?? ENoticeReason.Rejected}`) }),
  action: t(
    reason === ENoticeReason.DeliveryUnknown ? 'resend.unknownAction' : 'resend.failedAction',
  ),
});

/** UC-02 E2, E5, E6, E7; `null` when the notice was sent: that is told in the corner. */
export const composeOutcomeText = (
  { result, reason, isPaused }: INoticeResendOutcome,
  t: TTranslate,
): IResendResultText | null => {
  if (result === ENoticeResendResult.Sent) return null;
  if (result === ENoticeResendResult.Failed) return composeFailedText(reason, t);
  if (result === ENoticeResendResult.Waiting) return composeWaitingText(isPaused, t);
  if (result === ENoticeResendResult.Stopped) {
    return { title: t('resend.stopped'), action: t('resend.stoppedAction') };
  }
  return { title: t('resend.locked'), action: t('resend.lockedAction') };
};

/** UC-02 A6 for a press someone else was faster at; the common sentence for any other refusal. */
export const composeRefusalText = (
  error: unknown,
  t: TTranslate,
  tCommon: TFunction<'common'>,
): IResendResultText =>
  hasErrorCode(error, EApiErrorCode.NoticeAlreadyHandled)
    ? { title: t('resend.taken'), action: t('resend.takenAction') }
    : {
        title: getNoSaveErrorText(error, tCommon, (failure) => tCommon(getErrorTextKey(failure))),
        action: null,
      };
