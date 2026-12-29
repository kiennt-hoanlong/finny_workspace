import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EAuditRejectionReason,
  ECompanyRole,
  ECompanyStatus,
  ICompanyDetail,
} from '@finny/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, SessionEndReason } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { displayCompanyName } from '../../common/rules/company-name';
import { PrismaService } from '../../database/prisma.service';
import { matchStatusMove, RecordVersionsService } from '../access-control/record-versions.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { ControlRecipientsService } from '../notifications/control-recipients.service';
import { ENotificationKind } from '../notifications/notification-kinds';
import { NotificationsService } from '../notifications/notifications.service';
import { SessionsService } from '../sessions/sessions.service';
import { ACTIVE_USER_WHERE } from '../users/active-user';
import { UsersService } from '../users/users.service';
import { composeCompanyEntry, composeCompanyRecord } from './company-audit';
import { CompanyDirectoryService } from './company-directory.service';
import { companyRefusal } from './company.errors';

const COMPANY_SELECT = {
  id: true,
  code: true,
  updatedAt: true,
  name: true,
  shortName: true,
  status: true,
  parentCompanyId: true,
} as const satisfies Prisma.CompanySelect;

type TCompany = Prisma.CompanyGetPayload<{ select: typeof COMPANY_SELECT }>;

type TStatusNotice =
  | typeof ENotificationKind.CompanyDeactivatedControl
  | typeof ENotificationKind.CompanyReactivatedControl;

interface IStatusChange {
  company: TCompany;
  to: ECompanyStatus;
  kind: TStatusNotice;
  actor: string;
  audit: IAuditContext;
}

/**
 * Deactivating and reactivating a company (FIN-01 UC 4.6, sequence diagram 14; QT-16.1). A
 * company is never deleted (QT-16). Every condition is read in the serializable transaction that
 * changes the status (QT-11a), so two administrators acting at once cannot break one.
 */
@Injectable()
export class CompanyStatusService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UsersService,
    private readonly directory: CompanyDirectoryService,
    private readonly sessions: SessionsService,
    private readonly notifications: NotificationsService,
    private readonly controlRecipients: ControlRecipientsService,
    private readonly auditLog: AuditLogService,
    private readonly versions: RecordVersionsService,
  ) {}

  /**
   * N1b, N1a, N1c, then the status, the end of every session working there (QT-16.2 a, never the
   * caller's: N1a) and the control notice, together.
   */
  async deactivate(user: IAuthUser, id: string, audit: IAuditContext): Promise<ICompanyDetail> {
    const actor = (await this.users.findOne(user.id)).name;
    const noticeIds = await this.prisma.serializable(async (tx) => {
      const company = await this.findCompany(tx, id);
      if (company.parentCompanyId === null) {
        throw companyRefusal.isRoot();
      }
      if (company.status !== ECompanyStatus.Active) {
        return this.settleDone(tx, company, ECompanyStatus.Active, audit);
      }
      if (user.activeCompanyId === id) {
        throw companyRefusal.isWorkingCompany();
      }
      const subsidiaries = await tx.company.findMany({
        where: { parentCompanyId: id, status: ECompanyStatus.Active },
        orderBy: { code: 'asc' },
        select: { name: true, shortName: true },
      });
      if (subsidiaries.length > 0) {
        throw companyRefusal.hasActiveSubsidiaries(subsidiaries.map(displayCompanyName));
      }
      const change = {
        company,
        to: ECompanyStatus.Inactive,
        kind: ENotificationKind.CompanyDeactivatedControl,
        actor,
        audit,
      };
      return this.changeStatus(tx, change, async () => {
        await this.sessions.endAllAt(
          id,
          { reason: SessionEndReason.COMPANY_DEACTIVATED, endedById: user.id },
          tx,
        );
      });
    });
    this.notifications.dispatchAll(noticeIds);
    return this.directory.findOne(user, id);
  }

  /** N3a, then N3b (logged when refused: QT-34 h), then the status and the control notice. */
  async reactivate(
    user: IAuthUser,
    id: string,
    { audit, path }: { audit: IAuditContext; path: string },
  ): Promise<ICompanyDetail> {
    const actor = (await this.users.findOne(user.id)).name;
    try {
      const noticeIds = await this.prisma.serializable(async (tx) => {
        const company = await this.findCompany(tx, id);
        if (company.status !== ECompanyStatus.Inactive) {
          return this.settleDone(tx, company, ECompanyStatus.Inactive, audit);
        }
        const parent =
          company.parentCompanyId === null
            ? null
            : await tx.company.findUnique({
                where: { id: company.parentCompanyId },
                select: { code: true, status: true },
              });
        if (parent?.status === ECompanyStatus.Inactive) {
          throw companyRefusal.parentInactive(parent.code);
        }
        const administrators = await tx.userCompanyRole.count({
          where: { companyId: id, role: ECompanyRole.CompanyAdmin, user: ACTIVE_USER_WHERE },
        });
        if (administrators === 0) {
          throw companyRefusal.noActiveAdministrator();
        }
        const change = {
          company,
          to: ECompanyStatus.Active,
          kind: ENotificationKind.CompanyReactivatedControl,
          actor,
          audit,
        };
        return this.changeStatus(tx, change);
      });
      this.notifications.dispatchAll(noticeIds);
    } catch (error) {
      if (
        error instanceof AppException &&
        error.code === EApiErrorCode.CompanyHasNoActiveAdministrator
      ) {
        await this.auditLog.recordRejection(audit, {
          path,
          attempted: 'reactivate a company without an active administrator',
          reason: EAuditRejectionReason.LastHolder,
          module: EAuditModule.Fin01,
          objectType: EAuditObjectType.Company,
          objectId: id,
          companyId: id,
        });
      }
      throw error;
    }
    return this.directory.findOne(user, id);
  }

  /** FIN-01 mục 6 dòng 12: nothing is done twice; whoever did it is told it is done. */
  private async settleDone(
    tx: Prisma.TransactionClient,
    company: TCompany,
    from: ECompanyStatus,
    audit: IAuditContext,
  ): Promise<string[]> {
    await this.versions.settleDone(
      tx,
      { ...composeCompanyRecord(company), actions: [EAuditAction.Update] },
      audit,
      {
        match: matchStatusMove(from, company.status),
        alreadyDone: companyRefusal.statusChanged,
      },
    );
    return [];
  }

  private async findCompany(tx: Prisma.TransactionClient, id: string): Promise<TCompany> {
    const company = await tx.company.findUnique({ where: { id }, select: COMPANY_SELECT });
    if (!company) {
      throw new NotFoundException('Company not found');
    }
    return company;
  }

  /**
   * One statement that only matches while the company still has the status it was read with, so
   * the same action sent twice changes it once (E06). `alongside` runs before the notices and the
   * audit line, which is written last.
   */
  private async changeStatus(
    tx: Prisma.TransactionClient,
    { company, to, kind, actor, audit }: IStatusChange,
    alongside: () => Promise<void> = () => Promise.resolve(),
  ): Promise<string[]> {
    const { count } = await tx.company.updateMany({
      where: { id: company.id, status: company.status },
      data: { status: to },
    });
    if (count === 0) {
      // Not reached by two presses at once: the serializable transaction of the later runs again.
      throw new Error('The company changed inside the transaction that read it');
    }
    await alongside();
    const recipients = await this.controlRecipients.findForCompanyStatus(tx, company.id);
    const noticeIds = await this.notifications.recordForAll(tx, recipients, {
      kind,
      payload: { actor, companyName: displayCompanyName(company), at: new Date().toISOString() },
    });
    await this.auditLog.record(
      tx,
      audit,
      composeCompanyEntry(EAuditAction.Update, company.id, {
        before: { status: company.status },
        after: { status: to },
      }),
    );
    return noticeIds;
  }
}
