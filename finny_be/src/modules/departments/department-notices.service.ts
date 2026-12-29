import { Injectable } from '@nestjs/common';
import { CompanyRole, Prisma } from '@prisma/client';
import { displayCompanyName } from '../../common/rules/company-name';
import { ControlRecipientsService } from '../notifications/control-recipients.service';
import { ENotificationKind } from '../notifications/notification-kinds';
import { NotificationsService } from '../notifications/notifications.service';
import { IWriter } from './department-store';

/** The head as it changes: `null` is nobody. */
export interface IHeadChange {
  departmentName: string;
  fromUserId: string | null;
  toUserId: string | null;
}

/** The mark "Là Bộ phận Nhân sự" as a save leaves it, and the head the department then has. */
export interface IHrFlagChange {
  departmentName: string;
  headUserId: string | null;
  from: boolean;
  to: boolean;
}

/**
 * The control notices of a department save (FIN-01 QT-17 e, h; Bảng 3.3a), written in the
 * transaction of the save and mailed once it is committed. Each answers the ids of its notices.
 */
@Injectable()
export class DepartmentNoticesService {
  constructor(
    private readonly notifications: NotificationsService,
    private readonly controlRecipients: ControlRecipientsService,
  ) {}

  /**
   * QT-17 e, Bảng 3.3a: a head set or changed, or removed, is reported to the director of the
   * company; never to the person it is about.
   */
  async recordHeadChange(
    tx: Prisma.TransactionClient,
    { companyId, actor }: IWriter,
    { departmentName, fromUserId, toUserId }: IHeadChange,
  ): Promise<string[]> {
    const subjectId = toUserId ?? fromUserId;
    if (subjectId === null || fromUserId === toUserId) {
      return [];
    }
    const company = await tx.company.findUniqueOrThrow({
      where: { id: companyId },
      select: { name: true, shortName: true },
    });
    const at = new Date().toISOString();
    const notice = { actor, departmentName, companyName: displayCompanyName(company), at };
    const recipients = await this.controlRecipients.findForCompanyChange(tx, companyId, [
      subjectId,
    ]);
    if (toUserId === null) {
      return this.notifications.recordForAll(tx, recipients, {
        kind: ENotificationKind.DepartmentHeadRemovedControl,
        payload: notice,
      });
    }
    const { name: headName } = await tx.user.findUniqueOrThrow({
      where: { id: toUserId },
      select: { name: true },
    });
    return this.notifications.recordForAll(tx, recipients, {
      kind: ENotificationKind.DepartmentHeadSetControl,
      payload: { ...notice, headName },
    });
  }

  /**
   * UC 4.7, 3e, Bảng 3.3c: a new head who does not hold the Manager role there is reported to the
   * administrators of the company, who may give it. By email until Lark is connected.
   */
  async recordHeadWithoutRole(
    tx: Prisma.TransactionClient,
    { companyId, actor }: IWriter,
    { departmentName, fromUserId, toUserId }: IHeadChange,
  ): Promise<string[]> {
    if (toUserId === null || fromUserId === toUserId) {
      return [];
    }
    const held = await tx.userCompanyRole.count({
      where: { userId: toUserId, companyId, role: CompanyRole.MANAGER },
    });
    if (held > 0) {
      return [];
    }
    const recipients = await this.controlRecipients.findRoleGivers(tx, companyId, toUserId);
    const company = await tx.company.findUniqueOrThrow({
      where: { id: companyId },
      select: { name: true, shortName: true },
    });
    const head = await tx.user.findUniqueOrThrow({
      where: { id: toUserId },
      select: { name: true },
    });
    return this.notifications.recordForAll(tx, recipients, {
      kind: ENotificationKind.DepartmentHeadWithoutRole,
      payload: {
        actor,
        headName: head.name,
        departmentName,
        companyName: displayCompanyName(company),
      },
    });
  }

  /**
   * QT-17 h, Bảng 3.3a: the mark set or taken off is reported at once to the director of the
   * company, since the head of that department confirms payroll account requests (QT-44.5). The
   * notice of a mark set names the head it now has, or says there is none; that person is not
   * told, like the head a notice is about.
   */
  async recordHrFlagChange(
    tx: Prisma.TransactionClient,
    { companyId, actor }: IWriter,
    change: IHrFlagChange,
  ): Promise<string[]> {
    if (change.from === change.to) {
      return [];
    }
    const company = await tx.company.findUniqueOrThrow({
      where: { id: companyId },
      select: { name: true, shortName: true },
    });
    const notice = {
      actor,
      departmentName: change.departmentName,
      companyName: displayCompanyName(company),
      at: new Date().toISOString(),
    };
    const recipients = await this.controlRecipients.findForCompanyChange(
      tx,
      companyId,
      change.headUserId === null ? [] : [change.headUserId],
    );
    if (!change.to) {
      return this.notifications.recordForAll(tx, recipients, {
        kind: ENotificationKind.DepartmentHrFlagRemovedControl,
        payload: notice,
      });
    }
    const head =
      change.headUserId === null
        ? null
        : await tx.user.findUniqueOrThrow({
            where: { id: change.headUserId },
            select: { name: true },
          });
    return this.notifications.recordForAll(tx, recipients, {
      kind: ENotificationKind.DepartmentHrFlagSetControl,
      payload: { ...notice, headName: head?.name ?? null },
    });
  }
}
