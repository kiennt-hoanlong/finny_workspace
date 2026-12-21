import {
  composePermissionCode,
  EAuditModule,
  ECompanyRole,
  EPermissionAction,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { CashSourceStatus, Prisma, UserStatus } from '@prisma/client';
import { isEligibleCustodian } from '../cash-sources/cash-source.rules';
import { ControlRecipientsService } from '../notifications/control-recipients.service';
import { ENotificationKind } from '../notifications/notification-kinds';
import { NotificationsService } from '../notifications/notifications.service';

type TClient = Prisma.TransactionClient;

const FIN02_UPDATE = composePermissionCode(EAuditModule.Fin02, EPermissionAction.Update);

/** A cash source someone keeps, as the notices name it. */
export interface IKeptSource {
  id: string;
  code: string;
  name: string;
  companyId: string;
}

/**
 * FIN-01 QT-37.3: a custodian who stops being eligible, by losing a role, being locked or
 * resigning, keeps the cash sources until someone changes them; the people who may are told.
 * Only sources in use count: an inactive one or one still waiting to be created does not (issue
 * #20). Every read goes through the caller's transaction.
 */
@Injectable()
export class CustodianNoticesService {
  constructor(
    private readonly notifications: NotificationsService,
    private readonly recipients: ControlRecipientsService,
  ) {}

  /** The active sources the user keeps, at one company or at all, by code. */
  async findKept(tx: TClient, userId: string, companyId?: string): Promise<IKeptSource[]> {
    return tx.cashSource.findMany({
      where: { custodianUserId: userId, status: CashSourceStatus.ACTIVE, companyId },
      select: { id: true, code: true, name: true, companyId: true },
      orderBy: [{ company: { code: 'asc' } }, { code: 'asc' }],
    });
  }

  /** FIN-01 QT-37.2 a, QT-43.7 b: active, not resigned there, and holding a role that allows it. */
  async isEligible(tx: TClient, userId: string, companyId: string): Promise<boolean> {
    const user = await tx.user.findUniqueOrThrow({
      where: { id: userId },
      select: {
        status: true,
        companyRoles: { where: { companyId }, select: { role: true } },
        employees: { where: { companyId, resignationDate: { not: null } }, select: { id: true } },
      },
    });
    const company = await tx.company.findUniqueOrThrow({
      where: { id: companyId },
      select: { allowDualRoles: true },
    });
    return (
      user.status === UserStatus.ACTIVE &&
      user.employees.length === 0 &&
      isEligibleCustodian(
        user.companyRoles.map(({ role }) => role),
        company.allowDualRoles,
      )
    );
  }

  /**
   * QT-37.3 d, Bảng 3.3c dòng 4: for each company where the user keeps sources and is no longer
   * eligible, the holders of Update on FIN-02 there are told, never the user; with nobody left,
   * the CEO is, with the other sentence.
   */
  async recordIneligible(tx: TClient, userId: string, companyIds?: string[]): Promise<string[]> {
    const kept = (await this.findKept(tx, userId)).filter(
      (source) => !companyIds || companyIds.includes(source.companyId),
    );
    const person = await tx.user.findUniqueOrThrow({
      where: { id: userId },
      select: { name: true },
    });
    const noticeIds: string[] = [];
    // One after the other: a transaction has a single connection.
    for (const companyId of [...new Set(kept.map((source) => source.companyId))]) {
      if (!(await this.isEligible(tx, userId, companyId))) {
        const sources = kept.filter((source) => source.companyId === companyId);
        const editors = await this.findEditors(tx, companyId, userId);
        const isNobodyLeft = editors.length === 0;
        const told = isNobodyLeft
          ? await this.recipients.findForCatalogueChange(tx, companyId, userId)
          : editors;
        noticeIds.push(
          ...(await this.notifications.recordForAll(tx, told, {
            kind: ENotificationKind.CustodianIneligible,
            payload: {
              person: person.name,
              sources: sources.map((source) => `${source.code} ${source.name}`),
              isNobodyLeft,
            },
          })),
        );
      }
    }
    return noticeIds;
  }

  /**
   * FIN-01 4.9 G3b, QT-37.3 b: a role taken away left the user unable to keep the sources of the
   * company: its administrators are told (dòng 3), and those who may change them (dòng 4).
   */
  async recordRoleRemoved(
    tx: TClient,
    userId: string,
    companyId: string,
    roleName: string,
  ): Promise<string[]> {
    const kept = await this.findKept(tx, userId, companyId);
    if (kept.length === 0 || (await this.isEligible(tx, userId, companyId))) {
      return [];
    }
    const person = await tx.user.findUniqueOrThrow({
      where: { id: userId },
      select: { name: true },
    });
    const administrators = await tx.userCompanyRole.findMany({
      where: {
        companyId,
        role: ECompanyRole.CompanyAdmin,
        userId: { not: userId },
        user: { status: UserStatus.ACTIVE },
      },
      select: { userId: true },
    });
    const told = await this.notifications.recordForAll(
      tx,
      administrators.map((holder) => holder.userId),
      {
        kind: ENotificationKind.CustodianRoleRemoved,
        payload: { person: person.name, roleName, sources: kept.map((source) => source.name) },
      },
    );
    return [...told, ...(await this.recordIneligible(tx, userId, [companyId]))];
  }

  /** The active holders of Update on FIN-02 at the company, other than the user. */
  private async findEditors(tx: TClient, companyId: string, userId: string): Promise<string[]> {
    const holders = await tx.userCompanyRole.findMany({
      where: {
        companyId,
        userId: { not: userId },
        user: { status: UserStatus.ACTIVE },
        roleDefinition: { permissions: { some: { permissionCode: FIN02_UPDATE } } },
      },
      select: { userId: true },
    });
    return [...new Set(holders.map((holder) => holder.userId))];
  }
}
