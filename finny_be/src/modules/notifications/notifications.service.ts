import { LOGIN_PATH } from '@finny/shared';
import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OutboxStatus, Prisma } from '@prisma/client';
import { TEnv } from '../../config/env.schema';
import { PrismaService } from '../../database/prisma.service';
import { ISendOptions, MailSendError } from '../../mail/mail-transport';
import { MailService } from '../../mail/mail.service';
import { UsersService } from '../users/users.service';
import { ENotificationKind, INotificationPayloads, TNotificationKind } from './notification-kinds';
import {
  composeStoredMail,
  composeTemporaryPasswordMail,
  findStoredAddress,
  toMailMessage,
} from './notification-templates';

// FIN-04 QT-28.1: a notice that failed is sent again three times.
const MAX_RETRIES = 3;

const TEMPORARY_PASSWORD_NOTE = 'Đã gửi mật khẩu tạm';

type TStoredKind = Exclude<TNotificationKind, typeof ENotificationKind.TemporaryPassword>;

export interface INewNotice<K extends TStoredKind> {
  kind: K;
  recipientUserId: string;
  payload: INotificationPayloads[K];
}

export interface ITemporaryPasswordMail {
  userId: string;
  email: string;
  password: string;
  validUntil: Date;
}

interface IFailure {
  attempts: number;
  canRetry: boolean;
}

interface ISendFailure {
  reason: string;
  canRetry: boolean;
}

/** A refused connection comes without a message, only with a code. */
const messageOf = (error: unknown): string => {
  if (!(error instanceof Error)) {
    return String(error);
  }
  const { code } = error as { code?: unknown };
  return error.message || (typeof code === 'string' ? code : error.name);
};

/**
 * Sends notices by email as soon as the change they report is saved. There is no background
 * worker: `notification_outbox` is the record of each notice (waiting, sent or failed, how often
 * it was tried, the last error), not a queue something polls. A process that dies between the
 * save and the send leaves the notice waiting, where an operator can see it.
 */
@Injectable()
export class NotificationsService implements OnModuleDestroy {
  private readonly logger = new Logger(NotificationsService.name);

  private readonly retryMs: number;

  /** `null` when the address of the web application is not set. */
  private readonly loginUrl: string | null;

  private readonly retries = new Set<NodeJS.Timeout>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    private readonly users: UsersService,
    config: ConfigService<TEnv, true>,
  ) {
    this.retryMs = config.get('NOTIFICATION_RETRY_SECONDS', { infer: true }) * 1000;
    const webAppUrl = config.get('WEB_APP_URL', { infer: true });
    this.loginUrl = webAppUrl === '' ? null : `${webAppUrl}${LOGIN_PATH}`;
  }

  onModuleDestroy(): void {
    this.retries.forEach((timer) => {
      clearTimeout(timer);
    });
    this.retries.clear();
  }

  /** Writes a notice in the transaction of the change it reports; `dispatch` it once that is saved. */
  async record<K extends TStoredKind>(
    tx: Prisma.TransactionClient,
    { kind, recipientUserId, payload }: INewNotice<K>,
  ): Promise<string> {
    const notice = await tx.notificationOutbox.create({
      data: { kind, recipientUserIds: [recipientUserId], payload: { ...payload } },
      select: { id: true },
    });
    return notice.id;
  }

  /** The same notice for several people: one row each, so each is sent and retried on its own. */
  async recordForAll<K extends TStoredKind>(
    tx: Prisma.TransactionClient,
    recipientUserIds: string[],
    notice: Omit<INewNotice<K>, 'recipientUserId'>,
  ): Promise<string[]> {
    const noticeIds: string[] = [];
    // One after the other: a transaction has a single connection.
    for (const recipientUserId of recipientUserIds) {
      noticeIds.push(await this.record(tx, { ...notice, recipientUserId }));
    }
    return noticeIds;
  }

  /** `dispatch` for each of them. */
  dispatchAll(noticeIds: string[]): void {
    noticeIds.forEach((noticeId) => {
      this.dispatch(noticeId);
    });
  }

  /**
   * Sends a recorded notice without making the caller wait: what a user did must neither slow
   * down nor fail because the mail server does.
   */
  dispatch(noticeId: string): void {
    void this.deliver(noticeId);
  }

  /**
   * Sends a recorded notice and waits for the outcome: whether it is sent now. Never throws; a
   * failure is in the row and is tried again later.
   */
  async deliver(noticeId: string): Promise<boolean> {
    try {
      const failure = await this.attempt(noticeId);
      if (failure === null) {
        return true;
      }
      if (failure.canRetry && failure.attempts <= MAX_RETRIES) {
        this.retryLater(noticeId);
      }
    } catch (error) {
      this.logger.error(`Notice ${noticeId} could not be processed: ${messageOf(error)}`);
    }
    return false;
  }

  /** Whether the user was sent, or is waiting for, a notice of one of these kinds since `since`. */
  async hasRecent(
    tx: Prisma.TransactionClient,
    kinds: readonly TNotificationKind[],
    userId: string,
    since: Date,
  ): Promise<boolean> {
    const recent = await tx.notificationOutbox.count({
      where: {
        kind: { in: [...kinds] },
        recipientUserIds: { has: userId },
        createdAt: { gt: since },
      },
    });
    return recent > 0;
  }

  /**
   * A temporary password exists only in the mail (FIN-04 QT-41): it is sent here, once, and the
   * record keeps a fixed note in its place. A failure is not retried, because nothing holds the
   * password any more; the remedy is to issue a new one.
   */
  async sendTemporaryPassword({
    userId,
    email,
    password,
    validUntil,
  }: ITemporaryPasswordMail): Promise<boolean> {
    const outcome = await this.send(
      email,
      composeTemporaryPasswordMail(password, validUntil, this.loginUrl),
    );
    await this.prisma.notificationOutbox.create({
      data: {
        kind: ENotificationKind.TemporaryPassword,
        recipientUserIds: [userId],
        payload: { note: TEMPORARY_PASSWORD_NOTE },
        attempts: 1,
        ...(outcome === null
          ? { status: OutboxStatus.SENT, sentAt: new Date() }
          : { status: OutboxStatus.FAILED, lastError: outcome.reason }),
      },
    });
    return outcome === null;
  }

  /** Whether the mail of the temporary password issued at `since` was refused by the mail server. */
  async hasTemporaryPasswordFailed(
    db: Prisma.TransactionClient,
    userId: string,
    since: Date,
  ): Promise<boolean> {
    const failed = await db.notificationOutbox.count({
      where: {
        kind: ENotificationKind.TemporaryPassword,
        recipientUserIds: { has: userId },
        status: OutboxStatus.FAILED,
        createdAt: { gte: since },
      },
    });
    return failed > 0;
  }

  /**
   * One try. Answers `null` when there is nothing left to send, the failure otherwise. It reads,
   * sends and then writes in separate steps, which is safe only because one process sends a
   * notice through one chain of timers; a second sender (a "send again" button, another
   * instance) has to claim the row with a conditional update first.
   */
  private async attempt(noticeId: string): Promise<IFailure | null> {
    const notice = await this.prisma.notificationOutbox.findUnique({ where: { id: noticeId } });
    if (!notice || notice.status === OutboxStatus.SENT) {
      return null;
    }
    const outcome = await this.sendStored(notice);
    const updated = await this.prisma.notificationOutbox.update({
      where: { id: noticeId },
      data: {
        attempts: { increment: 1 },
        ...(outcome === null
          ? { status: OutboxStatus.SENT, sentAt: new Date(), lastError: null }
          : { status: OutboxStatus.FAILED, lastError: outcome.reason }),
      },
      select: { attempts: true },
    });
    return outcome && { canRetry: outcome.canRetry, attempts: updated.attempts };
  }

  /**
   * What is stored may be anything. A notice nobody can receive, or whose content cannot be
   * read, fails for good: sending it again would fail the same way.
   */
  private async sendStored({
    id,
    kind,
    payload,
    recipientUserIds: [recipientId],
  }: {
    id: string;
    kind: string;
    payload: unknown;
    recipientUserIds: string[];
  }): Promise<ISendFailure | null> {
    let content: Parameters<typeof toMailMessage>[1];
    let address: string | null;
    try {
      content = composeStoredMail(kind, payload);
      address = findStoredAddress(kind, payload);
    } catch (error) {
      return { reason: messageOf(error), canRetry: false };
    }
    const email = address ?? (recipientId ? await this.users.findEmail(recipientId) : null);
    if (!email) {
      return { reason: 'The notice has no recipient', canRetry: false };
    }
    // Every try of one notice carries the same key: a try that reached the mail service before
    // failing on the way back does not lead to a second mail.
    return this.send(email, content, { idempotencyKey: `notice/${id}` });
  }

  /** `null` when the mail service took the message, the failure otherwise. */
  private async send(
    to: string,
    content: Parameters<typeof toMailMessage>[1],
    options?: ISendOptions,
  ): Promise<ISendFailure | null> {
    try {
      await this.mail.send(toMailMessage(to, content), options);
      return null;
    } catch (error) {
      // Only the mail service knows a lasting refusal; anything else may pass.
      const canRetry = error instanceof MailSendError ? error.isRetryable : true;
      return { reason: messageOf(error), canRetry };
    }
  }

  private retryLater(noticeId: string): void {
    const timer = setTimeout(() => {
      this.retries.delete(timer);
      void this.deliver(noticeId);
    }, this.retryMs);
    // A pending retry must not keep a script or a shutting down server alive.
    timer.unref();
    this.retries.add(timer);
  }
}
