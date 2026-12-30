import { EJournalEntryStatus, IAccountingOverview, IAccountingOverviewPeriod } from '@finny/shared';
import { ForbiddenException, Injectable } from '@nestjs/common';
import { LockStatus } from '@prisma/client';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { calendarDateOf } from '../../common/rules/calendar';
import { fromDateColumn } from '../../database/date-column';
import { PrismaService } from '../../database/prisma.service';
import { composeCatchUpRange, pickCurrentPeriodId } from './accounting-overview.rules';
import { BalanceReconciliationReadService } from './balance-reconciliation-read.service';

/**
 * The figures of the "Kế toán" page (FIN-13 UC 4.7 bước 12), all of the working company.
 *
 * The periods are read from FIN-02 and the runs from "Đối soát số dư", counted as its tab
 * counts them.
 */
@Injectable()
export class AccountingOverviewService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reconciliation: BalanceReconciliationReadService,
  ) {}

  async read(user: IAuthUser, now = new Date()): Promise<IAccountingOverview> {
    if (user.activeCompanyId === null) {
      throw new ForbiddenException('No working company');
    }
    const companyId = user.activeCompanyId;
    const [
      periods,
      firstPeriodStart,
      draftCount,
      reconciliation,
      payrollImportCount,
      entryImportCount,
    ] = await Promise.all([
      this.findPeriods(companyId),
      this.findFirstPeriodStart(companyId),
      this.prisma.journalEntry.count({ where: { companyId, status: EJournalEntryStatus.Draft } }),
      this.reconciliation.readOverview(companyId),
      this.prisma.payrollImport.count({ where: { companyId } }),
      this.prisma.entryImport.count({ where: { companyId } }),
    ]);
    return {
      periods,
      currentPeriodId: pickCurrentPeriodId(periods, calendarDateOf(now)),
      draftCount,
      reconciliation,
      catchUp: composeCatchUpRange(firstPeriodStart),
      payrollImportCount,
      entryImportCount,
    };
  }

  /** Newest first. A period before the first one kept on Finny holds no entry, so it is left out. */
  private async findPeriods(companyId: string): Promise<IAccountingOverviewPeriod[]> {
    const rows = await this.prisma.accountingPeriod.findMany({
      where: { companyId, isPreLocked: false },
      orderBy: { startDate: 'desc' },
      select: {
        id: true,
        startDate: true,
        endDate: true,
        status: true,
        fiscalYear: { select: { year: true } },
      },
    });
    return rows.map(({ id, startDate, endDate, status, fiscalYear }) => ({
      id,
      fiscalYear: fiscalYear.year,
      startDate: fromDateColumn(startDate),
      endDate: fromDateColumn(endDate),
      isLocked: status === LockStatus.LOCKED,
    }));
  }

  private async findFirstPeriodStart(companyId: string): Promise<string | null> {
    const { firstPeriodStart } = await this.prisma.company.findUniqueOrThrow({
      where: { id: companyId },
      select: { firstPeriodStart: true },
    });
    return firstPeriodStart === null ? null : fromDateColumn(firstPeriodStart);
  }
}
