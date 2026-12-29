import { ENotificationKind } from '../notification-kinds';
import { ENoticeChannel } from './notice-channel';
import { findChannelOf, TEMPORARY_PASSWORD_CHANNEL } from './notice-routing';

describe('notice routing', () => {
  it('sends every kind of today by mail', () => {
    const channels = new Set(Object.values(ENotificationKind).map(findChannelOf));

    expect([...channels]).toEqual([ENoticeChannel.Email]);
  });

  it('sends a kind it does not know by mail too', () => {
    expect(findChannelOf('NOT_A_KIND')).toBe(ENoticeChannel.Email);
  });

  it('sends a temporary password by mail', () => {
    expect(TEMPORARY_PASSWORD_CHANNEL).toBe(ENoticeChannel.Email);
  });
});
