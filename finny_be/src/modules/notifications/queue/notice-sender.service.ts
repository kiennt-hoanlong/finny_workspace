import {
  ENoticeReason,
  ENoticeStatus,
  NOTICE_GENERAL_REASONS,
  TNoticeGeneralReason,
} from '@finny/shared';
import { Injectable, Logger } from '@nestjs/common';
import { UsersService } from '../../users/users.service';
import { IQueuedNotice, messageOf, QueuedNoticeChannel } from '../channels/notice-channel';
import { NoticeChannels } from '../channels/notice-channels';
import { LarkSendStateService } from './lark-send-state.service';
import { NoticeFollowUpsService } from './notice-follow-ups.service';
import {
  decideAfterSend,
  decideBeforeAutoSend,
  decideBeforeManualSend,
  IDecision,
  INoticeRecipientState,
  TDelivery,
  toResendResult,
  TResendResult,
  TSendMode,
  waitForLark,
} from './notice-send.rules';
import { NoticeSettings } from './notice-settings';
import { IClaimedNotice, NoticeStoreService } from './notice-store.service';

/** Someone else is sending the notice, or it is no longer failed (MSG-CHUNG-04). */
export type TManualSend = TResendResult | { result: 'busy' };

/** A user that is gone from the database receives nothing. */
const GONE: INoticeRecipientState = { isLocked: false, lockedAt: null, hasResigned: true };

const toQueued = (notice: IClaimedNotice): IQueuedNotice => ({
  id: notice.id,
  recipientUserId: notice.recipientUserId,
  group: notice.group,
  title: notice.title,
  body: notice.body,
  hasRecord: notice.recordType !== null,
  fixedAccount: notice.larkAccount,
});

/**
 * Sends one notice a caller has claimed, and writes what follows from the answer (FIN-04 UC-01,
 * "Vòng đời"). What follows is decided by `notice-send.rules.ts`; this service reads, calls the
 * channel and writes.
 */
@Injectable()
export class NoticeSenderService {
  private readonly logger = new Logger(NoticeSenderService.name);

  constructor(
    private readonly store: NoticeStoreService,
    private readonly state: LarkSendStateService,
    private readonly channels: NoticeChannels,
    private readonly users: UsersService,
    private readonly followUps: NoticeFollowUpsService,
    private readonly settings: NoticeSettings,
  ) {}

  /** A turn of the queue for one notice. Answers whether sending is paused after it. */
  async sendFromQueue(notice: IClaimedNotice, mode: TSendMode, now: Date): Promise<boolean> {
    const recipient = (await this.users.findStanding(notice.recipientUserId)) ?? GONE;
    const settled = decideBeforeAutoSend(notice, recipient, now, this.settings);
    if (settled) {
      await this.settle(notice, settled, now);
      return false;
    }
    const channel = this.channels.findQueued(notice.channel);
    if (!channel?.isReady) {
      await this.pauseUnready(notice, now, false);
      return true;
    }
    const delivery = await this.deliver(notice, channel);
    const pauseReason = await this.recordOutcome(delivery, now);
    await this.settle(
      notice,
      decideAfterSend(notice, delivery, { mode, now, pauseReason }, this.settings),
      now,
    );
    return pauseReason !== null;
  }

  /** A press of "Gửi lại" on a failed notice (FIN-04 UC-02, steps 5 and 6). */
  async sendByHand(noticeId: string, now: Date): Promise<TManualSend> {
    const notice = await this.store.claimFailed(noticeId, now, this.settings.waitingMs);
    if (!notice) {
      return { result: 'busy' };
    }
    const recipient = (await this.users.findStanding(notice.recipientUserId)) ?? GONE;
    const refused = decideBeforeManualSend(recipient, now, this.settings);
    if (refused) {
      await this.store.finish(notice, refused.patch);
      return refused.result;
    }
    const before = await this.state.read();
    if (before.pauseReason !== null) {
      await this.store.finish(notice, waitForLark(notice, before.pauseReason, now, true));
      return { result: 'waiting', isPaused: true };
    }
    const channel = this.channels.findQueued(notice.channel);
    if (!channel?.isReady) {
      await this.pauseUnready(notice, now, true);
      return { result: 'waiting', isPaused: true };
    }
    const delivery = await this.deliver(notice, channel);
    const pauseReason = await this.recordOutcome(delivery, now);
    const { patch } = decideAfterSend(
      notice,
      delivery,
      { mode: 'manual', now, pauseReason },
      this.settings,
    );
    await this.store.finish(notice, patch);
    return toResendResult(delivery, pauseReason !== null);
  }

  private async settle(notice: IClaimedNotice, decision: IDecision, now: Date): Promise<void> {
    const { patch, shouldAlert } = decision;
    if (!(await this.store.finish(notice, patch))) {
      this.logger.warn(`Notice ${notice.id} was taken by another sender before its result`);
      return;
    }
    if (shouldAlert) {
      await this.followUps.tellAdministrators(notice.id, now);
    }
    const isOutOfReach = patch.status === ENoticeStatus.Stopped || patch.heldSince != null;
    if (isOutOfReach) {
      await this.followUps.replaceRecipients([notice.id], now);
    }
  }

  /** E1: the connection to Lark is not set up. Nothing is tried; a notice never tried stays so. */
  private async pauseUnready(notice: IClaimedNotice, now: Date, isTried: boolean): Promise<void> {
    await this.state.pause(ENoticeReason.LarkNotConfigured, now);
    await this.store.markWaitingFor(ENoticeReason.LarkNotConfigured);
    await this.store.finish(
      notice,
      waitForLark(notice, ENoticeReason.LarkNotConfigured, now, isTried),
    );
  }

  /** Finds where the notice goes, then sends it there under the key of that place. */
  private async deliver(notice: IClaimedNotice, channel: QueuedNoticeChannel): Promise<TDelivery> {
    const queued = toQueued(notice);
    try {
      const located = await channel.locate(queued);
      if (located.outcome !== 'located') {
        return located;
      }
      const sendKey =
        notice.sendKeyAccount === located.address
          ? notice.sendKey
          : await this.store.changeSendKey(notice, located.address);
      return await channel.deliver(queued, located.address, sendKey);
    } catch (error) {
      // A channel never throws; if the database does, nothing says the message left.
      this.logger.error(`Notice ${notice.id} could not be sent: ${messageOf(error)}`);
      return { outcome: 'unreachable' };
    }
  }

  /** Counts the answer towards pausing or resuming. Answers why sending is paused after it. */
  private async recordOutcome(
    delivery: TDelivery,
    now: Date,
  ): Promise<TNoticeGeneralReason | null> {
    switch (delivery.outcome) {
      case 'accepted':
      case 'refused': {
        const pausedFor = await this.state.recordAnswer(now);
        if (pausedFor !== null) {
          await this.store.wakeAll(now, NOTICE_GENERAL_REASONS);
        }
        return null;
      }
      case 'general':
        await this.state.pause(delivery.reason, now);
        await this.store.markWaitingFor(delivery.reason);
        return delivery.reason;
      case 'unreachable':
      case 'silent': {
        const after = await this.state.recordNoAnswer(now, this.settings.pauseAfterFailures);
        if (after.hasJustPaused) {
          await this.store.markWaitingFor(ENoticeReason.LarkSilent);
        }
        return after.pauseReason;
      }
    }
  }
}
