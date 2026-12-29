import { LarkError } from '../../../lark/lark-error';
import { LarkService } from '../../../lark/lark.service';
import { UsersService } from '../../users/users.service';
import { LarkNoticeChannel } from './lark-notice.channel';

const notice = {
  recipientUserId: 'user-1',
  fixedAddress: null,
  content: { subject: 'Finny: thông báo kiểm soát', text: 'Trưởng bộ phận QC vừa đổi liên kết' },
  idempotencyKey: 'notice/1',
};

describe('LarkNoticeChannel', () => {
  const lark = { sendText: jest.fn() };
  const users = { findEmail: jest.fn() };
  const channel = new LarkNoticeChannel(
    lark as unknown as LarkService,
    users as unknown as UsersService,
  );

  beforeEach(() => {
    jest.resetAllMocks();
    users.findEmail.mockResolvedValue('qc@mindra.vn');
    lark.sendText.mockResolvedValue({ messageId: 'om_8f2c41d7' });
  });

  it('sends the subject and the text to the Lark account of the login email, with the key as uuid', async () => {
    await expect(channel.send(notice)).resolves.toEqual({
      outcome: 'accepted',
      providerMessageId: 'om_8f2c41d7',
    });

    expect(lark.sendText).toHaveBeenCalledWith({
      receiveIdType: 'email',
      receiveId: 'qc@mindra.vn',
      text: 'Finny: thông báo kiểm soát\nTrưởng bộ phận QC vừa đổi liên kết',
      uuid: 'notice/1',
    });
  });

  it('puts the alert between the subject and the text', async () => {
    await channel.send({ ...notice, content: { ...notice.content, alert: 'LỆCH DANH TÍNH' } });

    expect(lark.sendText).toHaveBeenCalledWith(
      expect.objectContaining({
        text: 'Finny: thông báo kiểm soát\nLỆCH DANH TÍNH\nTrưởng bộ phận QC vừa đổi liên kết',
      }),
    );
  });

  it('never sends to an address the notice names for itself: that is an email address', async () => {
    await channel.send({ ...notice, fixedAddress: 'cu@mindra.vn' });

    expect(lark.sendText).toHaveBeenCalledWith(
      expect.objectContaining({ receiveId: 'qc@mindra.vn' }),
    );
  });

  it('fails for good when nobody is to receive it', async () => {
    users.findEmail.mockResolvedValue(null);

    await expect(channel.send(notice)).resolves.toEqual({
      outcome: 'permanent',
      reason: 'The notice has no recipient',
    });
    await expect(channel.send({ ...notice, recipientUserId: null })).resolves.toEqual({
      outcome: 'permanent',
      reason: 'The notice has no recipient',
    });
    expect(lark.sendText).not.toHaveBeenCalled();
  });

  it.each([
    [
      new LarkError('Lark 230013: Bot has NO availability to this user', false, 230013),
      'permanent',
    ],
    [new LarkError('Lark did not answer within 10000 ms', true), 'retryable'],
    [new Error('socket hang up'), 'retryable'],
  ])('answers what Lark says of a failure: %s', async (error, outcome) => {
    lark.sendText.mockRejectedValue(error);

    await expect(channel.send(notice)).resolves.toEqual({ outcome, reason: error.message });
  });
});
