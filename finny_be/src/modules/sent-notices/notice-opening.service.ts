import { composePermissionCode, ENoticeOpening, INoticeOpening } from '@finny/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { PermissionsService } from '../access-control/permissions.service';
import {
  INoticeTarget,
  INoticeTargetPlace,
  NoticeTargetsService,
} from '../notifications/notice-targets.service';
import { compareCompanyCodes } from '../notifications/queue/notice-recipients.rules';

/** `null`: no company gives the viewer the record. `undefined`: the working company does. */
type TCompanyChoice = string | null | undefined;

/**
 * FIN-04 "Mở bản ghi từ thông báo": the button "Mở trong Finny" of a Lark message. Receiving a
 * notice gives no right: the viewer opens the record only where a role of theirs lets them, and
 * Finny picks that company. The first time the recipient gets here, the notice is marked read,
 * also when what they get is one of the two refusals.
 */
@Injectable()
export class NoticeOpeningService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissions: PermissionsService,
    private readonly targets: NoticeTargetsService,
  ) {}

  async open(user: IAuthUser, noticeId: string, now: Date = new Date()): Promise<INoticeOpening> {
    const notice = await this.prisma.notice.findUnique({
      where: { id: noticeId },
      select: {
        id: true,
        recipientUserId: true,
        companyId: true,
        recordType: true,
        recordId: true,
        recordLabel: true,
      },
    });
    if (!notice?.recordType || !notice.recordId) {
      throw new NotFoundException('Notice not found');
    }
    const target = this.targets.find(notice.recordType);
    const place = target ? await target.locate(notice.recordId) : null;
    const opening = place
      ? await this.choose(user, place, notice.companyId, target, notice.recordId)
      : { result: ENoticeOpening.Gone, path: null, switchTo: null };
    if (notice.recipientUserId === user.id) {
      // Only the first time, and only for the person the notice was sent to.
      await this.prisma.notice.updateMany({
        where: { id: notice.id, readAt: null },
        data: { readAt: now },
      });
    }
    return {
      ...opening,
      recordLabel: opening.result === ENoticeOpening.Gone ? notice.recordLabel : null,
    };
  }

  private async choose(
    user: IAuthUser,
    place: INoticeTargetPlace,
    noticeCompanyId: string | null,
    target: INoticeTarget | null,
    recordId: string,
  ): Promise<Omit<INoticeOpening, 'recordLabel'>> {
    const opened = { result: ENoticeOpening.Open, path: place.path, switchTo: null };
    if (place.permission === null) {
      return opened;
    }
    const { module, action } = place.permission;
    const byUser = await this.permissions.findCompaniesWithCell(
      this.prisma,
      [user.id],
      composePermissionCode(module, action),
    );
    const allowed = byUser.get(user.id) ?? new Set<string>();
    const companyId = await this.chooseCompany(
      user.activeCompanyId,
      // The right is that of the company of the record; a notice of a company names the same one.
      place.companyId ?? noticeCompanyId,
      allowed,
    );
    if (companyId === undefined) {
      return opened;
    }
    if (companyId === null) {
      return (await target?.isOpenTo?.(user.id, recordId))
        ? opened
        : { result: ENoticeOpening.Forbidden, path: null, switchTo: null };
    }
    const company = await this.prisma.company.findUniqueOrThrow({
      where: { id: companyId },
      select: { id: true, name: true },
    });
    return { ...opened, switchTo: company };
  }

  /**
   * The rows of the table: the company of the notice when the viewer may see the record there; for
   * a notice of no company, the working company when it gives the right, else the company with
   * the lowest code that does.
   */
  private async chooseCompany(
    workingCompanyId: string | null,
    recordCompanyId: string | null,
    allowed: ReadonlySet<string>,
  ): Promise<TCompanyChoice> {
    if (recordCompanyId !== null) {
      if (!allowed.has(recordCompanyId)) {
        return null;
      }
      return recordCompanyId === workingCompanyId ? undefined : recordCompanyId;
    }
    if (workingCompanyId !== null && allowed.has(workingCompanyId)) {
      return undefined;
    }
    const companies = await this.prisma.company.findMany({
      where: { id: { in: [...allowed] } },
      select: { id: true, code: true },
    });
    const [first] = companies.sort((left, right) => compareCompanyCodes(left.code, right.code));
    return first?.id ?? null;
  }
}
