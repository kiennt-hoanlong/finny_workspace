import { ENoticeReason, ENoticeStatus, TNoticeGeneralReason } from '@finny/shared';
import { INoticeSettings } from './notice-settings';

/**
 * How a send through a queued channel ended (FIN-04 "Hai loại tin chưa gửi được"):
 * - `accepted`: the service has the message.
 * - `refused`: a failure of this notice alone; sending it again fails the same way.
 * - `general`: the service refuses everything (wrong key, missing permission, not set up).
 * - `unreachable`: nothing left Finny, or the service said "not now": the message is not there.
 * - `silent`: the message left and no answer came: the person may have it.
 */
export type TDelivery =
  | { outcome: 'accepted'; providerMessageId: string }
  | { outcome: 'refused'; reason: ENoticeReason }
  | { outcome: 'general'; reason: TNoticeGeneralReason }
  | { outcome: 'unreachable' }
  | { outcome: 'silent' };

export type TDeliveryFailure = Exclude<TDelivery, { outcome: 'accepted' }>;

/**
 * Why the send is made:
 * - `first`: the notice was never tried.
 * - `retry`: the queue sends it again on its own.
 * - `probe`: the one try a minute made while sending is paused.
 * - `manual`: someone pressed "Gửi lại".
 */
export type TSendMode = 'first' | 'retry' | 'probe' | 'manual';

/** The part of a notice the rules read and change. */
export interface INoticeProgress {
  status: ENoticeStatus;
  reason: ENoticeReason | null;
  autoRetries: number;
  firstSilentAt: Date | null;
  deadlineAt: Date;
  heldSince: Date | null;
}

export interface INoticeRecipientState {
  isLocked: boolean;
  lockedAt: Date | null;
  hasResigned: boolean;
}

export interface INoticePatch {
  status?: ENoticeStatus;
  reason?: ENoticeReason | null;
  autoRetries?: number;
  firstSilentAt?: Date | null;
  sentAt?: Date;
  providerMessageId?: string;
  nextAttemptAt?: Date | null;
  heldSince?: Date | null;
  deadlineAt?: Date;
}

/** What the person who pressed "Gửi lại" is told (FIN-04 UC-02, step 6). */
export type TResendResult =
  | { result: 'sent' }
  | { result: 'failed'; reason: ENoticeReason }
  /** Left to the queue: sending is paused, or Lark could not be reached. */
  | { result: 'waiting'; isPaused: boolean }
  | { result: 'stopped' }
  | { result: 'locked' };

export interface IDecision {
  patch: INoticePatch;
  /** An administrator is told once that this notice failed for good (A7). */
  shouldAlert: boolean;
}

const later = (now: Date, ms: number): Date => new Date(now.getTime() + ms);

const isOlderThan = (since: Date | null, now: Date, ms: number): boolean =>
  since !== null && now.getTime() - since.getTime() >= ms;

/** A notice Lark once left unanswered keeps saying so until it is sent or refused. */
const waitingReason = (
  { firstSilentAt }: Pick<INoticeProgress, 'firstSilentAt'>,
  otherwise: ENoticeReason | null,
): ENoticeReason | null => (firstSilentAt === null ? otherwise : ENoticeReason.DeliveryUnknown);

/** "Người nhận đã nghỉ việc hoặc Đã khóa": resigned everywhere, or locked longer than 14 days. */
export const isRecipientGone = (
  { isLocked, lockedAt, hasResigned }: INoticeRecipientState,
  now: Date,
  { lockedMs }: Pick<INoticeSettings, 'lockedMs'>,
): boolean => hasResigned || (isLocked && isOlderThan(lockedAt, now, lockedMs));

const STOPPED: INoticePatch = {
  status: ENoticeStatus.Stopped,
  reason: ENoticeReason.RecipientGone,
  nextAttemptAt: null,
  heldSince: null,
};

/**
 * What is settled before anything is sent, on its own turn in the queue: `null` when the notice
 * is to be sent. The order is that of the flow chart of UC-01: the 24 hours, then the recipient,
 * then a send Lark left unanswered more than 55 minutes ago.
 */
export const decideBeforeAutoSend = (
  notice: INoticeProgress,
  recipient: INoticeRecipientState,
  now: Date,
  settings: INoticeSettings,
): IDecision | null => {
  if (now >= notice.deadlineAt) {
    return {
      patch: {
        status: ENoticeStatus.Failed,
        reason: waitingReason(notice, ENoticeReason.WaitedTooLong),
        nextAttemptAt: null,
      },
      shouldAlert: false,
    };
  }
  if (isRecipientGone(recipient, now, settings)) {
    return { patch: STOPPED, shouldAlert: false };
  }
  if (recipient.isLocked) {
    return {
      patch: {
        reason: ENoticeReason.RecipientLocked,
        heldSince: recipient.lockedAt ?? now,
        nextAttemptAt: null,
      },
      shouldAlert: false,
    };
  }
  if (isOlderThan(notice.firstSilentAt, now, settings.unknownMs)) {
    return {
      patch: {
        status: ENoticeStatus.Failed,
        reason: ENoticeReason.DeliveryUnknown,
        nextAttemptAt: null,
      },
      shouldAlert: true,
    };
  }
  return null;
};

/** The same for a press of "Gửi lại" (UC-02 A7, A8): `null` when the notice is to be sent. */
export const decideBeforeManualSend = (
  recipient: INoticeRecipientState,
  now: Date,
  settings: INoticeSettings,
): { patch: INoticePatch; result: TResendResult } | null => {
  if (isRecipientGone(recipient, now, settings)) {
    return { patch: STOPPED, result: { result: 'stopped' } };
  }
  if (recipient.isLocked) {
    return { patch: {}, result: { result: 'locked' } };
  }
  return null;
};

/** A notice that waits because Lark as a whole fails: tried ones are "Đang tự gửi lại". */
export const waitForLark = (
  notice: INoticeProgress,
  reason: TNoticeGeneralReason,
  now: Date,
  isTried: boolean,
): INoticePatch => ({
  status: isTried ? ENoticeStatus.Retrying : notice.status,
  reason: waitingReason(notice, reason),
  nextAttemptAt: now,
});

export interface ISendContext {
  mode: TSendMode;
  now: Date;
  /**
   * Why sending is paused after this send, or was already; `null` while it is not. When it is
   * paused, Lark takes no other notice either.
   */
  pauseReason: TNoticeGeneralReason | null;
}

/**
 * The row of "Vòng đời" a send leads to. A pause matters for two cases. A notice Lark could not be
 * reached for names the failure of Lark as a whole, as every waiting notice does. A third retry
 * without an answer fails the notice only while Lark still takes other notices; otherwise the
 * failure is Lark's, and the notice waits out its 55 minutes.
 */
export const decideAfterSend = (
  notice: INoticeProgress,
  delivery: TDelivery,
  { mode, now, pauseReason }: ISendContext,
  settings: INoticeSettings,
): IDecision => {
  switch (delivery.outcome) {
    case 'accepted':
      return {
        patch: {
          status: ENoticeStatus.Sent,
          reason: null,
          sentAt: now,
          providerMessageId: delivery.providerMessageId,
          nextAttemptAt: null,
        },
        shouldAlert: false,
      };
    case 'refused':
      return {
        patch: { status: ENoticeStatus.Failed, reason: delivery.reason, nextAttemptAt: null },
        // A7 "Theo tình huống": a press of "Gửi lại" that fails tells no administrator again.
        shouldAlert: mode !== 'manual',
      };
    case 'general':
      return { patch: waitForLark(notice, delivery.reason, now, true), shouldAlert: false };
    case 'unreachable':
      return {
        patch: {
          status: ENoticeStatus.Retrying,
          reason: waitingReason(notice, pauseReason ?? ENoticeReason.LarkUnreachable),
          nextAttemptAt: later(now, settings.retryMs),
        },
        shouldAlert: false,
      };
    case 'silent':
      return decideAfterSilence(notice, { mode, now, pauseReason }, settings);
  }
};

const decideAfterSilence = (
  notice: INoticeProgress,
  { mode, now, pauseReason }: ISendContext,
  settings: INoticeSettings,
): IDecision => {
  if (mode === 'manual') {
    // "Bấm Gửi lại mà ... Lark không trả lời": stays failed, with the reason of this send.
    return {
      patch: {
        status: ENoticeStatus.Failed,
        reason: ENoticeReason.DeliveryUnknown,
        firstSilentAt: now,
        nextAttemptAt: null,
      },
      shouldAlert: false,
    };
  }
  const firstSilentAt = notice.firstSilentAt ?? now;
  // Only a retry the queue made on its own counts: not the first send, not a try while paused.
  const autoRetries = notice.autoRetries + (mode === 'retry' ? 1 : 0);
  const isOutOfRetries =
    mode === 'retry' && autoRetries >= settings.retryLimit && pauseReason === null;
  if (isOutOfRetries || isOlderThan(firstSilentAt, now, settings.unknownMs)) {
    return {
      patch: {
        status: ENoticeStatus.Failed,
        reason: ENoticeReason.DeliveryUnknown,
        firstSilentAt,
        autoRetries,
        nextAttemptAt: null,
      },
      shouldAlert: true,
    };
  }
  return {
    patch: {
      status: ENoticeStatus.Retrying,
      reason: ENoticeReason.DeliveryUnknown,
      firstSilentAt,
      autoRetries,
      nextAttemptAt: later(now, settings.retryMs),
    },
    shouldAlert: false,
  };
};

/** What the person who pressed "Gửi lại" is told about the send that was made. */
export const toResendResult = (delivery: TDelivery, isPaused: boolean): TResendResult => {
  switch (delivery.outcome) {
    case 'accepted':
      return { result: 'sent' };
    case 'refused':
      return { result: 'failed', reason: delivery.reason };
    case 'silent':
      return { result: 'failed', reason: ENoticeReason.DeliveryUnknown };
    case 'general':
      return { result: 'waiting', isPaused: true };
    case 'unreachable':
      return { result: 'waiting', isPaused };
  }
};

/**
 * The recipient was unlocked within the 14 days: the time locked does not count towards the 24
 * hours, the 55 minutes are real time.
 */
export const releaseHeld = (
  notice: INoticeProgress,
  now: Date,
  settings: INoticeSettings,
): IDecision => {
  const heldMs = notice.heldSince === null ? 0 : now.getTime() - notice.heldSince.getTime();
  const deadlineAt = later(notice.deadlineAt, Math.max(heldMs, 0));
  if (isOlderThan(notice.firstSilentAt, now, settings.unknownMs)) {
    return {
      patch: {
        status: ENoticeStatus.Failed,
        reason: ENoticeReason.DeliveryUnknown,
        heldSince: null,
        deadlineAt,
        nextAttemptAt: null,
      },
      shouldAlert: true,
    };
  }
  return {
    patch: { reason: waitingReason(notice, null), heldSince: null, deadlineAt, nextAttemptAt: now },
    shouldAlert: false,
  };
};
