import { ENoticeGroup, ENoticeReason } from '@finny/shared';
import { ConfigService } from '@nestjs/config';
import { TEnv } from '../../../config/env.schema';
import { PrismaService } from '../../../database/prisma.service';
import { ELarkFailure, LarkError } from '../../../lark/lark-error';
import { ILarkCardMessage, LarkService } from '../../../lark/lark.service';
import { ILarkIdentity } from '../../lark-accounts/lark-link.view';
import { LarkLinksService } from '../../lark-accounts/lark-links.service';
import { UsersService } from '../../users/users.service';
import { LarkNoticeChannel } from './lark-notice.channel';
import { IQueuedNotice } from './notice-channel';

const NOTICE: IQueuedNotice = {
  id: 'notice-1',
  recipientUserId: 'user-1',
  group: ENoticeGroup.Task,
  title: 'Finny: nhớ đổi mã bên MISA',
  body: 'Nhớ đổi mã này bên MISA của Hoàn Long: DT00126 thành DT00200',
  hasRecord: false,
  fixedAccount: null,
};
const ACCOUNT = { openId: 'ou_1', unionId: 'on_1', name: 'Kế toán trưởng', email: 'ktt@lark.vn' };

interface ISentCard {
  header: { text_tag_list: { text: { content: string }; color: string }[] };
  elements: { actions?: { multi_url: Record<string, string> }[] }[];
}

describe('LarkNoticeChannel', () => {
  const lark = {
    isConfigured: true,
    appId: 'cli_a61f0c',
    findAccountByEmail: jest.fn(),
    sendCard: jest.fn<Promise<{ messageId: string }>, [ILarkCardMessage]>(),
  };
  const users = { findOne: jest.fn() };
  const links = {
    findCurrentOf: jest.fn(),
    saveEmailMatch: jest.fn<Promise<unknown>, [string, ILarkIdentity]>(),
  };
  const prisma = { userCompanyRole: { findMany: jest.fn() } };
  const channel = new LarkNoticeChannel(
    lark as unknown as LarkService,
    users as unknown as UsersService,
    links as unknown as LarkLinksService,
    prisma as unknown as PrismaService,
    {
      get: (key: keyof TEnv) =>
        key === 'WEB_APP_URL' ? 'https://finny.test' : 'https://applink.larksuite.com',
    } as unknown as ConfigService<TEnv, true>,
  );

  /** The card of the first send made. */
  const sentCard = (): ISentCard => lark.sendCard.mock.calls[0]?.[0].card as unknown as ISentCard;

  beforeEach(() => {
    jest.resetAllMocks();
    users.findOne.mockResolvedValue({ email: 'ktt@hoanlong.vn', name: 'Kế toán trưởng' });
    links.findCurrentOf.mockResolvedValue(null);
  });

  describe('finding the Lark account of the recipient ("Tìm tài khoản Lark của người nhận")', () => {
    it('takes the account the notice names for itself, and looks for no other', async () => {
      await expect(channel.locate({ ...NOTICE, fixedAccount: 'on_old' })).resolves.toEqual({
        outcome: 'located',
        address: 'union_id:on_old',
      });
      expect(links.findCurrentOf).not.toHaveBeenCalled();
    });

    it('takes the linked account', async () => {
      links.findCurrentOf.mockResolvedValue({ unionId: 'on_linked' });

      await expect(channel.locate(NOTICE)).resolves.toEqual({
        outcome: 'located',
        address: 'union_id:on_linked',
      });
      expect(lark.findAccountByEmail).not.toHaveBeenCalled();
    });

    it('without a link, finds the account by the login email and keeps it as a link (A4)', async () => {
      lark.findAccountByEmail.mockResolvedValue(ACCOUNT);
      links.saveEmailMatch.mockResolvedValue({ unionId: 'on_1' });

      await expect(channel.locate(NOTICE)).resolves.toEqual({
        outcome: 'located',
        address: 'union_id:on_1',
      });
      expect(lark.findAccountByEmail).toHaveBeenCalledWith('ktt@hoanlong.vn');
      expect(links.saveEmailMatch).toHaveBeenCalledWith('user-1', {
        openId: 'ou_1',
        unionId: 'on_1',
        displayName: 'Kế toán trưởng',
        email: 'ktt@lark.vn',
      });
    });

    it('names the link after the Finny user when Lark gives no name', async () => {
      lark.findAccountByEmail.mockResolvedValue({ ...ACCOUNT, name: null });
      links.saveEmailMatch.mockResolvedValue({ unionId: 'on_1' });

      await channel.locate(NOTICE);

      expect(links.saveEmailMatch.mock.calls[0]?.[1].displayName).toBe('Kế toán trưởng');
    });

    it('fails the notice when the account belongs to another user who is not locked (E3)', async () => {
      lark.findAccountByEmail.mockResolvedValue(ACCOUNT);
      links.saveEmailMatch.mockResolvedValue(null);

      await expect(channel.locate(NOTICE)).resolves.toEqual({
        outcome: 'refused',
        reason: ENoticeReason.LinkedToOtherUser,
      });
    });

    it('when no account has the email, tries the email itself so that Lark names the reason (E2)', async () => {
      lark.findAccountByEmail.mockResolvedValue(null);

      await expect(channel.locate(NOTICE)).resolves.toEqual({
        outcome: 'located',
        address: 'email:ktt@hoanlong.vn',
      });
    });

    it('knows nothing was sent when the look-up got no answer', async () => {
      lark.findAccountByEmail.mockRejectedValue(new LarkError('timeout', ELarkFailure.Silent));

      await expect(channel.locate(NOTICE)).resolves.toEqual({ outcome: 'unreachable' });
    });

    it('passes on a general failure met while looking up', async () => {
      lark.findAccountByEmail.mockRejectedValue(
        new LarkError('Lark 99991672', ELarkFailure.Permission, 99991672),
      );

      await expect(channel.locate(NOTICE)).resolves.toEqual({
        outcome: 'general',
        reason: ENoticeReason.LarkMissingPermission,
      });
    });
  });

  describe('sending', () => {
    it('sends a card with the tag of the group, under the key given, and answers the id of the message', async () => {
      lark.sendCard.mockResolvedValue({ messageId: 'om_8f2c41d7' });

      await expect(channel.deliver(NOTICE, 'union_id:on_1', 'key-1')).resolves.toEqual({
        outcome: 'accepted',
        providerMessageId: 'om_8f2c41d7',
      });
      expect(lark.sendCard.mock.calls[0]?.[0]).toMatchObject({
        receiveIdType: 'union_id',
        receiveId: 'on_1',
        uuid: 'key-1',
      });
      expect(sentCard().header.text_tag_list[0]).toMatchObject({
        text: { content: 'Việc cần xử lý' },
        color: 'orange',
      });
      expect(sentCard().elements).toHaveLength(1);
    });

    it.each([
      [ENoticeGroup.Control, 'Kiểm soát', 'red'],
      [ENoticeGroup.Approval, 'Duyệt', 'purple'],
      [ENoticeGroup.Task, 'Việc cần xử lý', 'orange'],
      [ENoticeGroup.Info, 'Thông tin', 'blue'],
    ])('tags group %s "%s" in %s', async (group, text, color) => {
      lark.sendCard.mockResolvedValue({ messageId: 'om_1' });

      await channel.deliver({ ...NOTICE, group }, 'union_id:on_1', 'key-1');

      expect(sentCard().header.text_tag_list[0]).toMatchObject({
        text: { content: text },
        color,
      });
    });

    it.each([
      [230001, ENoticeReason.RecipientNotFound],
      [230013, ENoticeReason.RecipientOutOfScope],
      [230053, ENoticeReason.MessagingRefused],
      [230025, ENoticeReason.InvalidContent],
      [123456, ENoticeReason.Rejected],
    ])('turns the refusal %d of Lark into the fixed reason %s', async (code, reason) => {
      lark.sendCard.mockRejectedValue(new LarkError(`Lark ${code}`, ELarkFailure.Refused, code));

      await expect(channel.deliver(NOTICE, 'email:ktt@hoanlong.vn', 'key-1')).resolves.toEqual({
        outcome: 'refused',
        reason,
      });
    });

    it.each([
      [ELarkFailure.Credentials, { outcome: 'general', reason: ENoticeReason.LarkBadCredentials }],
      [
        ELarkFailure.Permission,
        { outcome: 'general', reason: ENoticeReason.LarkMissingPermission },
      ],
      [ELarkFailure.NotConfigured, { outcome: 'general', reason: ENoticeReason.LarkNotConfigured }],
      [ELarkFailure.Unreachable, { outcome: 'unreachable' }],
      [ELarkFailure.Silent, { outcome: 'silent' }],
    ])('tells a failure of kind "%s" to the queue', async (kind, expected) => {
      lark.sendCard.mockRejectedValue(new LarkError('no', kind));

      await expect(channel.deliver(NOTICE, 'union_id:on_1', 'key-1')).resolves.toEqual(expected);
    });

    it('takes an error that is not of Lark for a message that did not leave', async () => {
      lark.sendCard.mockRejectedValue(new Error('boom'));

      await expect(channel.deliver(NOTICE, 'union_id:on_1', 'key-1')).resolves.toEqual({
        outcome: 'unreachable',
      });
    });
  });

  describe('the button "Mở trong Finny" ("Nơi mở khi bấm nút")', () => {
    const inLark =
      'https://applink.larksuite.com/client/web_app/open?appId=cli_a61f0c&path=%2Flark%2Fopen%2Fnotice-1';
    const inBrowser = 'https://finny.test/lark/open/notice-1';
    const buttonFor = async (roles: string[]) => {
      prisma.userCompanyRole.findMany.mockResolvedValue(roles.map((role) => ({ role })));
      lark.sendCard.mockResolvedValue({ messageId: 'om_1' });
      await channel.deliver({ ...NOTICE, hasRecord: true }, 'union_id:on_1', 'key-1');
      return sentCard().elements[1]?.actions?.[0]?.multi_url;
    };

    it('opens Finny inside Lark everywhere for someone who signs in through Lark', async () => {
      await expect(buttonFor(['REQUESTER', 'MANAGER'])).resolves.toEqual({
        url: inBrowser,
        pc_url: inLark,
        ios_url: inLark,
        android_url: inLark,
      });
    });

    it('opens the browser on a computer and Lark on a phone for anyone who types a password', async () => {
      await expect(buttonFor(['MANAGER', 'CHIEF_ACCOUNTANT'])).resolves.toEqual({
        url: inBrowser,
        pc_url: inBrowser,
        ios_url: inLark,
        android_url: inLark,
      });
    });

    it('takes someone without any role for someone who types a password', async () => {
      await expect(buttonFor([])).resolves.toMatchObject({ pc_url: inBrowser });
    });
  });
});
