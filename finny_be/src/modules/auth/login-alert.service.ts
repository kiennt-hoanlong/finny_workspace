import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TEnv } from '../../config/env.schema';
import { PrismaService } from '../../database/prisma.service';
import { ENotificationKind } from '../notifications/notification-kinds';
import { NotificationsService } from '../notifications/notifications.service';
import { WRONG_PASSWORD_NOTICE_INTERVAL_MS, WRONG_PASSWORD_NOTICES } from './auth.rules';
import { IRecentFailures } from './login-failure-window.service';

/**
 * What follows when an email reaches the limit of wrong passwords at login within the hour (FIN-01
 * QT-05b): its owner is told and its answers come later. It never locks the email, which would let
 * a stranger shut the owner out.
 */
@Injectable()
export class LoginAlertService {
  private readonly logger = new Logger(LoginAlertService.name);

  private readonly limit: number;

  private readonly delayMs: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    config: ConfigService<TEnv, true>,
  ) {
    this.limit = config.get('LOGIN_ALERT_ATTEMPTS', { infer: true });
    this.delayMs = config.get('LOGIN_ALERT_DELAY_MS', { infer: true });
  }

  /**
   * Holds an answer back once the email is at the limit. It rests on the count alone, which an
   * email without an account has too, so the time says nothing about the account (QT-05b d). Call
   * it last: nothing may be held open meanwhile, neither a transaction nor a connection.
   */
  async holdBack(failures: number): Promise<void> {
    if (failures < this.limit) {
      return;
    }
    await new Promise((resolve) => {
      setTimeout(resolve, this.delayMs);
    });
  }

  /**
   * Mails the owner about the failures of the hour. `userId` is null when there is nobody to tell.
   * The caller does not wait: only an email with an account comes this far, and the time of the
   * answer must not show it. A notice that cannot be saved is tried again by the next failure.
   */
  tellOwner(userId: string | null, recent: IRecentFailures): void {
    if (userId === null || recent.count < this.limit) {
      return;
    }
    void this.queueNotice(userId, recent);
  }

  private async queueNotice(userId: string, { count, addresses }: IRecentFailures): Promise<void> {
    try {
      const noticeId = await this.prisma.serializable(async (tx) => {
        const since = new Date(Date.now() - WRONG_PASSWORD_NOTICE_INTERVAL_MS);
        if (await this.notifications.hasRecent(tx, WRONG_PASSWORD_NOTICES, userId, since)) {
          return null;
        }
        return this.notifications.record(tx, {
          kind: ENotificationKind.RepeatedWrongPasswords,
          recipientUserId: userId,
          payload: { failures: count, addresses },
        });
      });
      if (noticeId !== null) {
        this.notifications.dispatch(noticeId);
      }
    } catch (error) {
      this.logger.error(
        `User ${userId} not told of repeated wrong passwords: ${error instanceof Error ? error.message : 'failed'}`,
      );
    }
  }
}
