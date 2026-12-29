import { ENoticeStatus } from '@finny/shared';
import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TEnv } from '../../../config/env.schema';
import { messageOf } from '../channels/notice-channel';
import { LarkSendStateService } from './lark-send-state.service';
import { NoticeFollowUpsService } from './notice-follow-ups.service';
import { releaseHeld } from './notice-send.rules';
import { NoticeSenderService } from './notice-sender.service';
import { NoticeSettings } from './notice-settings';
import { NoticeStoreService } from './notice-store.service';

/** How often the queue looks for notices due. A new notice does not wait for it: see `nudge`. */
const TICK_MS = 5_000;

/** Notices sent in one pass, so that a pass also gets to what changed meanwhile. */
const PASS_SIZE = 100;

/**
 * Sends the notices of `notices` (FIN-04 UC-01): the new ones at once, the others when they are
 * due, oldest first, one at a time. A notice due while the system was down is sent as soon as it
 * starts again, because what is due is read from the table and not kept in memory. Of several
 * backends on one database each notice is sent by one: a send starts with a claim.
 *
 * Nothing is sent until `start` is called, which only the server does (`NoticeQueueWorker`): a
 * command that runs and ends, as the administration command does, leaves its notices to it.
 */
@Injectable()
export class NoticeQueueService implements OnModuleDestroy {
  private readonly logger = new Logger(NoticeQueueService.name);

  private readonly isEnabled: boolean;

  private isStarted = false;

  private timer: NodeJS.Timeout | undefined;

  private pass: Promise<void> = Promise.resolve();

  private isRunning = false;

  private isAskedAgain = false;

  private isStopping = false;

  constructor(
    private readonly store: NoticeStoreService,
    private readonly state: LarkSendStateService,
    private readonly sender: NoticeSenderService,
    private readonly followUps: NoticeFollowUpsService,
    private readonly settings: NoticeSettings,
    config: ConfigService<TEnv, true>,
  ) {
    // The e2e suite makes each pass itself, with the time it wants it to be.
    this.isEnabled = config.get('SCHEDULED_JOBS_ENABLED', { infer: true });
  }

  /** Begins to send: what is due now, then a look every few seconds. */
  start(): void {
    if (!this.isEnabled || this.isStarted) {
      return;
    }
    this.isStarted = true;
    this.nudge();
    this.timer = setInterval(() => {
      this.nudge();
    }, TICK_MS);
    this.timer.unref();
  }

  /** Waits for the send under way: it is not cut short. */
  async onModuleDestroy(): Promise<void> {
    this.isStopping = true;
    clearInterval(this.timer);
    await this.pass;
  }

  /**
   * Asks for a pass now, without waiting for it: a notice just saved leaves within seconds. A
   * request that comes during a pass makes one more pass follow it.
   */
  nudge(): void {
    if (!this.isStarted || this.isStopping) {
      return;
    }
    if (this.isRunning) {
      this.isAskedAgain = true;
      return;
    }
    this.isRunning = true;
    this.pass = this.runPasses().finally(() => {
      this.isRunning = false;
    });
  }

  /**
   * One pass with `now` as the time it is. For tests, and for nothing else: two passes at once
   * are safe, each notice still goes once, but they only repeat each other's work.
   */
  async runOnce(now: Date): Promise<void> {
    await this.runPass(() => now);
  }

  private async runPasses(): Promise<void> {
    do {
      this.isAskedAgain = false;
      try {
        await this.runPass(() => new Date());
      } catch (error) {
        this.logger.error(`A pass of the notice queue failed: ${messageOf(error)}`);
      }
    } while (this.isAskedAgain && !this.isStopping);
  }

  private async runPass(clock: () => Date): Promise<void> {
    await this.sweep(clock());
    const { pauseReason } = await this.state.read();
    if (pauseReason !== null) {
      await this.store.markWaitingFor(pauseReason);
      if (!(await this.probe(clock()))) {
        return;
      }
    }
    for (let sent = 0; sent < PASS_SIZE && !this.isStopping; sent += 1) {
      const now = clock();
      const notice = await this.store.claimNext(now, false);
      if (!notice) {
        return;
      }
      const mode = notice.status === ENoticeStatus.Waiting ? 'first' : 'retry';
      if (await this.sender.sendFromQueue(notice, mode, now)) {
        return;
      }
    }
    this.isAskedAgain = true;
  }

  /**
   * "Thử lại": while paused, one try a minute, always with the oldest notice that waits. Answers
   * whether sending resumed: because that try passed, or because nothing waits any more.
   */
  private async probe(now: Date): Promise<boolean> {
    if (!(await this.store.hasWaiting())) {
      await this.state.resume(now);
      return true;
    }
    if (!(await this.state.claimProbe(now, this.settings.probeMs))) {
      return false;
    }
    const notice = await this.store.claimNext(now, true);
    if (!notice) {
      return false;
    }
    return !(await this.sender.sendFromQueue(notice, 'probe', now));
  }

  /** What time alone, or a change to the recipient, did to the notices that wait. */
  private async sweep(now: Date): Promise<void> {
    const stopped = await this.store.stopForGone(now, this.settings.lockedMs);
    const held = await this.store.holdForLocked(now);
    await this.followUps.replaceRecipients([...stopped, ...held], now);
    for (const notice of await this.store.findReleasable()) {
      const { patch, shouldAlert } = releaseHeld(notice, now, this.settings);
      const isReleased = await this.store.release(notice.id, notice.heldSince, patch);
      if (isReleased && shouldAlert) {
        await this.followUps.tellAdministrators(notice.id, now);
      }
    }
    await this.store.failOverdue(now);
    for (const noticeId of await this.store.failUnanswered(now, this.settings.unknownMs)) {
      await this.followUps.tellAdministrators(noticeId, now);
    }
  }
}
