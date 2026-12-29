import { Injectable } from '@nestjs/common';
import { LarkError } from '../../../lark/lark-error';
import { ELarkReceiveIdType, LarkService } from '../../../lark/lark.service';
import { UsersService } from '../../users/users.service';
import { INoticeContent } from '../notice-content';
import {
  ENoticeChannel,
  IOutgoingNotice,
  messageOf,
  NO_RECIPIENT_REASON,
  NoticeChannel,
  TSendResult,
} from './notice-channel';

/** The subject first, as Lark shows a text message without a title; the alert before the text. */
const toLarkText = ({ subject, text, alert }: INoticeContent): string =>
  [subject, ...(alert === undefined ? [] : [alert]), text].join('\n');

/**
 * Notices as messages of the Finny app on Lark. The recipient is found on Lark by the login email
 * of Finny (FIN-04, "Tìm tài khoản Lark của người nhận"); an address a notice names for itself is
 * an email address and means nothing here.
 */
@Injectable()
export class LarkNoticeChannel extends NoticeChannel {
  readonly name = ENoticeChannel.Lark;

  constructor(
    private readonly lark: LarkService,
    private readonly users: UsersService,
  ) {
    super();
  }

  async send({ recipientUserId, content, idempotencyKey }: IOutgoingNotice): Promise<TSendResult> {
    const email = recipientUserId ? await this.users.findEmail(recipientUserId) : null;
    if (!email) {
      return { outcome: 'permanent', reason: NO_RECIPIENT_REASON };
    }
    try {
      const { messageId } = await this.lark.sendText({
        receiveIdType: ELarkReceiveIdType.Email,
        receiveId: email,
        text: toLarkText(content),
        uuid: idempotencyKey,
      });
      return { outcome: 'accepted', providerMessageId: messageId };
    } catch (error) {
      // Only Lark knows a lasting refusal; anything else may pass.
      const canRetry = error instanceof LarkError ? error.isRetryable : true;
      return { outcome: canRetry ? 'retryable' : 'permanent', reason: messageOf(error) };
    }
  }
}
