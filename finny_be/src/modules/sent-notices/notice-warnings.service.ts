import {
  ECompanyRole,
  ENoticeReason,
  ENoticeStatus,
  ILarkPauseWarning,
  INoticeWarning,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { LarkSendStateService } from '../notifications/queue/lark-send-state.service';
import { NoticeSettings } from '../notifications/queue/notice-settings';
import { ACTIVE_USER_WHERE } from '../users/active-user';
import { INoticeReach } from './notice-access.service';

/** The two warnings FIN-04 puts on a screen: neither is a notice, both are read when shown. */
@Injectable()
export class NoticeWarningsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly state: LarkSendStateService,
    private readonly settings: NoticeSettings,
  ) {}

  /**
   * "Cảnh báo: điều kiện và nơi hiện": the failed notices whose word to an administrator failed
   * too, among the ones the viewer sees. A notice that was sent since, or will be sent no more,
   * or whose recipient is no longer active, does not count; nor does a word to an administrator
   * who is no longer active. Shown only to someone who may send again.
   */
  async findFailedAlerts(reach: INoticeReach): Promise<INoticeWarning | null> {
    if (reach.resendableIds.size === 0) {
      return null;
    }
    const { _count: count, _min: oldest } = await this.prisma.notice.aggregate({
      where: {
        AND: [
          reach.where,
          {
            status: { notIn: [ENoticeStatus.Sent, ENoticeStatus.Stopped] },
            recipient: ACTIVE_USER_WHERE,
            alerts: { some: { status: ENoticeStatus.Failed, recipient: ACTIVE_USER_WHERE } },
          },
        ],
      },
      _count: true,
      _min: { createdAt: true },
    });
    return count > 0 && oldest.createdAt ? { count, since: oldest.createdAt.toISOString() } : null;
  }

  /**
   * "Tạm dừng gửi khi Lark lỗi chung", for the home page of someone who holds the administrator
   * role at any company. A pause because Lark is silent shows after 15 minutes, any other at
   * once. The number is that of the notices that wait because of it.
   */
  async findPause(userId: string, now: Date = new Date()): Promise<ILarkPauseWarning | null> {
    const { pausedSince, pauseReason } = await this.state.read();
    if (pausedSince === null || pauseReason === null) {
      return null;
    }
    const isShownYet =
      pauseReason !== ENoticeReason.LarkSilent ||
      now.getTime() - pausedSince.getTime() >= this.settings.pauseWarningMs;
    if (!isShownYet) {
      return null;
    }
    const isAdministrator =
      (await this.prisma.userCompanyRole.count({
        where: { userId, role: ECompanyRole.CompanyAdmin },
      })) > 0;
    if (!isAdministrator) {
      return null;
    }
    const waitingCount = await this.prisma.notice.count({
      where: {
        status: { in: [ENoticeStatus.Waiting, ENoticeStatus.Retrying] },
        heldSince: null,
      },
    });
    return { since: pausedSince.toISOString(), reason: pauseReason, waitingCount };
  }
}
