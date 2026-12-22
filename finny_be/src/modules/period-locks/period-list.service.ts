import {
  EApprovalTargetType,
  EAuditModule,
  ECompanyRole,
  ELockStatus,
  EPermissionAction,
  hasPermission,
  IAccountingPeriodListFilter,
} from '@finny/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { PermissionsService } from '../access-control/permissions.service';
import { ApprovalsService } from '../approvals/approvals.service';
import { PeriodFactsService } from './period-facts.service';
import { composePeriodRights, monthOf, needsReopenApproval } from './period-lock.rules';
import {
  IAccountingPeriodListRow,
  PERIOD_SELECT,
  TPeriodRow,
  toDayOf,
  toPeriodListRow,
} from './period-lock.view';

/** The working company of the session; a caller of these routes always has one. */
export const periodCompanyOf = (user: IAuthUser): string => {
  if (user.activeCompanyId === null) {
    throw new NotFoundException('No working company');
  }
  return user.activeCompanyId;
};

/**
 * The period list of a year (FIN-02 UC 4.4 bước 1): the status filter, the label of a waiting
 * reopen request and what the caller may do on each row (QT-67, kiểm thêm 3, 9, 12).
 */
@Injectable()
export class PeriodListService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly facts: PeriodFactsService,
    private readonly permissions: PermissionsService,
    private readonly approvals: ApprovalsService,
  ) {}

  /** By number; a year of another company is not found. */
  async findForYear(
    user: IAuthUser,
    yearId: string,
    { status }: IAccountingPeriodListFilter,
  ): Promise<IAccountingPeriodListRow[]> {
    const companyId = periodCompanyOf(user);
    const year = await this.prisma.fiscalYear.findFirst({
      where: { id: yearId, companyId },
      select: { id: true },
    });
    if (!year) {
      throw new NotFoundException('Fiscal year not found');
    }
    const periods = await this.prisma.accountingPeriod.findMany({
      where: { fiscalYearId: yearId, companyId, ...(status === undefined ? {} : { status }) },
      orderBy: { number: 'asc' },
      select: PERIOD_SELECT,
    });
    return this.toRows(user, companyId, periods);
  }

  async findOne(user: IAuthUser, periodId: string): Promise<IAccountingPeriodListRow> {
    const companyId = periodCompanyOf(user);
    const period = await this.facts.findOwn(this.prisma, companyId, periodId);
    const [row] = await this.toRows(user, companyId, [period]);
    if (!row) {
      throw new NotFoundException('Accounting period not found');
    }
    return row;
  }

  private async toRows(
    user: IAuthUser,
    companyId: string,
    periods: TPeriodRow[],
  ): Promise<IAccountingPeriodListRow[]> {
    const [company, held, isCeo, lastLocked, pending] = await Promise.all([
      this.facts.findCompany(this.prisma, companyId),
      this.permissions.findHeld(user.id, companyId),
      this.permissions.holdsRole(user.id, companyId, ECompanyRole.Ceo),
      this.facts.findLastLocked(this.prisma, companyId),
      this.approvals.findPending(
        this.prisma,
        EApprovalTargetType.AccountingPeriod,
        periods.map(({ id }) => id),
      ),
    ]);
    const mayLock = hasPermission(held, EAuditModule.Fin02, EPermissionAction.LockPeriod);
    const mayReopen = hasPermission(held, EAuditModule.Fin02, EPermissionAction.Reopen);
    return periods.map((period) => {
      const request = pending.find((row) => row.targetKey === period.id);
      const fsIssuedOn = period.fiscalYear.fsIssuedOn && toDayOf(period.fiscalYear.fsIssuedOn);
      return toPeriodListRow(
        period,
        request
          ? {
              requestId: request.id,
              requesterName: request.requesterName,
              canWithdraw: request.requesterId === user.id,
            }
          : null,
        composePeriodRights({
          status: period.status,
          isPreLocked: period.isPreLocked,
          isLastLocked:
            period.status === ELockStatus.Locked &&
            lastLocked === monthOf(toDayOf(period.startDate)),
          hasPendingReopen: request !== undefined,
          isCompanyActive: company.isActive,
          mayLock,
          mayReopen,
          reopenNeedsApproval: needsReopenApproval({ fsIssuedOn, isCeo }),
        }),
      );
    });
  }
}
