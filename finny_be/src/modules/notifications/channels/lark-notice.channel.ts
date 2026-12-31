import {
  canRolesSignInByLark,
  composeLarkOpenPath,
  ENoticeGroup,
  ENoticeReason,
} from '@finny/shared';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TEnv } from '../../../config/env.schema';
import { PrismaService } from '../../../database/prisma.service';
import { composeNoticeCard, ILarkCardButton, TLarkTagColor } from '../../../lark/lark-card';
import { ELarkFailure, LarkError } from '../../../lark/lark-error';
import { ELarkReceiveIdType, LarkService, TLarkReceiveIdType } from '../../../lark/lark.service';
import { LarkLinksService } from '../../lark-accounts/lark-links.service';
import { UsersService } from '../../users/users.service';
import { TDelivery, TDeliveryFailure } from '../queue/notice-send.rules';
import {
  ENoticeChannel,
  IQueuedNotice,
  messageOf,
  QueuedNoticeChannel,
  TLocated,
} from './notice-channel';

/** FIN-04 "Nhãn nhóm ở tiêu đề tin Lark": the name of the group, in one of Lark's colours. */
const TAGS: Readonly<Record<ENoticeGroup, { text: string; color: TLarkTagColor }>> = {
  [ENoticeGroup.Control]: { text: 'Kiểm soát', color: 'red' },
  [ENoticeGroup.Approval]: { text: 'Duyệt', color: 'purple' },
  [ENoticeGroup.Task]: { text: 'Việc cần xử lý', color: 'orange' },
  [ENoticeGroup.Info]: { text: 'Thông tin', color: 'blue' },
};

const OPEN_BUTTON_TEXT = 'Mở trong Finny';

/**
 * What Lark answers when a message cannot go to this person, by the fixed reason Finny shows for
 * it ("Việc làm theo lý do gửi lỗi"). 230001 and 230013 were met with the test app; the others
 * are as Lark documents them. Any other refusal is "Lark từ chối gửi".
 */
const REASON_BY_CODE: Readonly<Record<number, ENoticeReason>> = {
  // The receive id names nobody the app can see.
  230001: ENoticeReason.RecipientNotFound,
  // The person is outside the people the app is available to.
  230013: ENoticeReason.RecipientOutOfScope,
  // The person stopped the bot, or the bot may not start a chat with them.
  230035: ENoticeReason.MessagingRefused,
  230053: ENoticeReason.MessagingRefused,
  // The content is too long, or is not a card Lark can show.
  230025: ENoticeReason.InvalidContent,
  230099: ENoticeReason.InvalidContent,
};

const ADDRESS_SEPARATOR = ':';

const toAddress = (type: TLarkReceiveIdType, id: string): string =>
  `${type}${ADDRESS_SEPARATOR}${id}`;

const fromAddress = (address: string): { type: TLarkReceiveIdType; id: string } => {
  const at = address.indexOf(ADDRESS_SEPARATOR);
  return { type: address.slice(0, at) as TLarkReceiveIdType, id: address.slice(at + 1) };
};

/**
 * Notices as cards of the Finny app on Lark (FIN-04 UC-01, steps 3 to 5). The recipient is
 * reached at the Lark account they linked; without one, at the account with their login email,
 * which is then kept as a link (A4); without that either, the send is tried by email so that
 * Lark names the reason (E2).
 */
@Injectable()
export class LarkNoticeChannel extends QueuedNoticeChannel {
  readonly name = ENoticeChannel.Lark;

  private readonly logger = new Logger(LarkNoticeChannel.name);

  private readonly webAppUrl: string;

  private readonly applinkUrl: string;

  constructor(
    private readonly lark: LarkService,
    private readonly users: UsersService,
    private readonly links: LarkLinksService,
    private readonly prisma: PrismaService,
    config: ConfigService<TEnv, true>,
  ) {
    super();
    this.webAppUrl = config.get('WEB_APP_URL', { infer: true });
    this.applinkUrl = config.get('LARK_APPLINK_URL', { infer: true });
  }

  get isReady(): boolean {
    return this.lark.isConfigured;
  }

  async locate({ recipientUserId, fixedAccount }: IQueuedNotice): Promise<TLocated> {
    if (fixedAccount !== null) {
      return { outcome: 'located', address: toAddress(ELarkReceiveIdType.UnionId, fixedAccount) };
    }
    const link = await this.links.findCurrentOf(recipientUserId);
    if (link) {
      return { outcome: 'located', address: toAddress(ELarkReceiveIdType.UnionId, link.unionId) };
    }
    const user = await this.users.findOne(recipientUserId);
    try {
      const account = await this.lark.findAccountByEmail(user.email);
      if (account === null) {
        return { outcome: 'located', address: toAddress(ELarkReceiveIdType.Email, user.email) };
      }
      const saved = await this.links.saveEmailMatch(recipientUserId, {
        openId: account.openId,
        unionId: account.unionId,
        displayName: account.name ?? user.name,
        email: account.email,
      });
      return saved
        ? { outcome: 'located', address: toAddress(ELarkReceiveIdType.UnionId, saved.unionId) }
        : { outcome: 'refused', reason: ENoticeReason.LinkedToOtherUser };
    } catch (error) {
      // Looking someone up changes nothing on Lark: no answer means nothing was sent.
      const failure = this.toFailure(error);
      return failure.outcome === 'silent' ? { outcome: 'unreachable' } : failure;
    }
  }

  async deliver(notice: IQueuedNotice, address: string, sendKey: string): Promise<TDelivery> {
    const { type, id } = fromAddress(address);
    try {
      const { messageId } = await this.lark.sendCard({
        receiveIdType: type,
        receiveId: id,
        card: composeNoticeCard({
          tag: TAGS[notice.group],
          title: notice.title,
          body: notice.body,
          button: notice.hasRecord ? await this.composeButton(notice) : null,
        }),
        uuid: sendKey,
      });
      return { outcome: 'accepted', providerMessageId: messageId };
    } catch (error) {
      return this.toFailure(error);
    }
  }

  /**
   * FIN-04 "Nơi mở khi bấm nút": someone who signs in through Lark opens Finny inside Lark
   * everywhere; anyone else opens the browser on a computer and Lark on a phone. The roles are
   * those of the moment the notice is sent.
   */
  private async composeButton({ id, recipientUserId }: IQueuedNotice): Promise<ILarkCardButton> {
    const path = composeLarkOpenPath(id);
    const inBrowser = `${this.webAppUrl}${path}`;
    const query = new URLSearchParams({ appId: this.lark.appId, path });
    const inLark = `${this.applinkUrl}/client/web_app/open?${query.toString()}`;
    const roles = await this.prisma.userCompanyRole.findMany({
      where: { userId: recipientUserId },
      select: { role: true },
    });
    const opensInLark = canRolesSignInByLark(roles.map(({ role }) => role));
    return {
      text: OPEN_BUTTON_TEXT,
      url: inBrowser,
      desktopUrl: opensInLark ? inLark : inBrowser,
      phoneUrl: inLark,
    };
  }

  private toFailure(error: unknown): TDeliveryFailure {
    if (!(error instanceof LarkError)) {
      // Not an answer of Lark: nothing says the message left.
      this.logger.error(`A send through Lark broke: ${messageOf(error)}`);
      return { outcome: 'unreachable' };
    }
    // What Lark said stays in the server log: a notice only keeps a fixed reason.
    this.logger.warn(`Lark: ${error.message}`);
    switch (error.kind) {
      case ELarkFailure.Credentials:
        return { outcome: 'general', reason: ENoticeReason.LarkBadCredentials };
      case ELarkFailure.Permission:
        return { outcome: 'general', reason: ENoticeReason.LarkMissingPermission };
      case ELarkFailure.NotConfigured:
        return { outcome: 'general', reason: ENoticeReason.LarkNotConfigured };
      case ELarkFailure.Unreachable:
        return { outcome: 'unreachable' };
      case ELarkFailure.Silent:
        return { outcome: 'silent' };
      case ELarkFailure.Refused:
        return {
          outcome: 'refused',
          reason: REASON_BY_CODE[error.code ?? 0] ?? ENoticeReason.Rejected,
        };
    }
  }
}
