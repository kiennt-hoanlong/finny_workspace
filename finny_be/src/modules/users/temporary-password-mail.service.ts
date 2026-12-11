import { Injectable, Logger } from '@nestjs/common';
import {
  ITemporaryPasswordMail,
  NotificationsService,
} from '../notifications/notifications.service';

/**
 * Mails a temporary password after the change that issued it is saved. It is sent once and never
 * again (FIN-04 QT-41): when the mail fails, an administrator issues a new one.
 */
@Injectable()
export class TemporaryPasswordMailService {
  private readonly logger = new Logger(TemporaryPasswordMailService.name);

  constructor(private readonly notifications: NotificationsService) {}

  /** Whether the mail left. Never throws: the change it follows is already saved. */
  async send(mail: ITemporaryPasswordMail): Promise<boolean> {
    try {
      return await this.notifications.sendTemporaryPassword(mail);
    } catch (error) {
      // The mail may have gone out and only its record failed: say why, never the password.
      this.logger.error(
        `Temporary password of user ${mail.userId}: ${error instanceof Error ? error.message : 'failed'}`,
      );
      return false;
    }
  }
}
