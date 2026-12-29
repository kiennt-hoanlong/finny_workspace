import { ENoticeGroup } from '@finny/shared';
import { ENotificationKind } from '../notification-kinds';
import { ENoticeChannel } from './notice-channel';
import {
  findChannelsOf,
  findLarkGroupOf,
  OUTBOX_CHANNEL,
  TEMPORARY_PASSWORD_CHANNEL,
} from './notice-routing';

const OWN_KINDS = [
  ENotificationKind.LarkLinkChangedControl,
  ENotificationKind.LarkLinkEnded,
  ENotificationKind.LarkLinkConfirmed,
  ENotificationKind.NoticeFailed,
];

describe('notice routing', () => {
  it('sends what FIN-04 sends itself through Lark only', () => {
    OWN_KINDS.forEach((kind) => {
      expect(findChannelsOf(kind)).toEqual([ENoticeChannel.Lark]);
    });
  });

  it('gives each of those kinds the group of "Tin do FIN-04 gửi"', () => {
    expect(OWN_KINDS.map(findLarkGroupOf)).toEqual([
      ENoticeGroup.Control,
      ENoticeGroup.Info,
      ENoticeGroup.Info,
      ENoticeGroup.Task,
    ]);
  });

  it('sends every kind somewhere', () => {
    Object.values(ENotificationKind).forEach((kind) => {
      expect(findChannelsOf(kind).length).toBeGreaterThan(0);
    });
  });

  it('sends a kind it does not know by mail', () => {
    expect(findChannelsOf('NOT_A_KIND')).toEqual([ENoticeChannel.Email]);
    expect(findLarkGroupOf('NOT_A_KIND')).toBeNull();
  });

  it('sends a temporary password and the notices of the outbox by mail', () => {
    expect(TEMPORARY_PASSWORD_CHANNEL).toBe(ENoticeChannel.Email);
    expect(OUTBOX_CHANNEL).toBe(ENoticeChannel.Email);
  });
});
