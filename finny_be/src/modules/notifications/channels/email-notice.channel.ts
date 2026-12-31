import { Injectable } from '@nestjs/common';
import { MailSendError } from '../../../mail/mail-transport';
import { MailService } from '../../../mail/mail.service';
import { UsersService } from '../../users/users.service';
import { toMailMessage } from './email-message';
import {
  ENoticeChannel,
  IOutgoingNotice,
  messageOf,
  NO_RECIPIENT_REASON,
  NoticeChannel,
  TSendResult,
} from './notice-channel';

/** Notices by mail, to the address the notice names or else the login email of the recipient. */
@Injectable()
export class EmailNoticeChannel extends NoticeChannel {
  readonly name = ENoticeChannel.Email;

  constructor(
    private readonly mail: MailService,
    private readonly users: UsersService,
  ) {
    super();
  }

  async send({
    recipientUserId,
    fixedAddress,
    content,
    idempotencyKey,
  }: IOutgoingNotice): Promise<TSendResult> {
    const email =
      fixedAddress ?? (recipientUserId ? await this.users.findEmail(recipientUserId) : null);
    if (!email) {
      return { outcome: 'permanent', reason: NO_RECIPIENT_REASON };
    }
    try {
      await this.mail.send(
        toMailMessage(email, content),
        idempotencyKey === undefined ? undefined : { idempotencyKey },
      );
      return { outcome: 'accepted', providerMessageId: null };
    } catch (error) {
      // Only the mail service knows a lasting refusal; anything else may pass.
      const canRetry = error instanceof MailSendError ? error.isRetryable : true;
      return { outcome: canRetry ? 'retryable' : 'permanent', reason: messageOf(error) };
    }
  }
}
