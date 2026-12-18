import { IAccountingOverview, IAccountingOverviewPeriod } from '@finny/shared';
import { ForbiddenException, Injectable } from '@nestjs/common';
import { LockStatus } from '@prisma/client';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { calendarDateOf } from '../../common/rules/calendar';
import { PrismaService } from '../../database/prisma.service';
import { composeCatchUpRange, pickCurrentPeriodId } from './accounting-overview.rules';

const toDateOnly = (date: Date): string => date.toISOString().slice(0, 10);

/**
 * The figures of the "Kế toán" page (FIN-13 UC 4.7 bước 12), all of the working company.
 *
 * The periods are read from FIN-02. The tables of entries, reconciliation runs and import runs
 * come with the first FIN-13 migration: until then a company has none of them and the four counts
 * are 0, which is what the page shows.
 */
@Injectable()
export class AccountingOverviewService {
  constructor(private readonly prisma: PrismaService) {}

  async read(user: IAuthUser, now = new Date()): Promise<IAccountingOverview> {
    if (user.activeCompanyId === null) {
      throw new ForbiddenException('No working company');
    }
    const [periods, firstPeriodStart] = await Promise.all([
      this.findPeriods(user.activeCompanyId),
      this.findFirstPeriodStart(user.activeCompanyId),
    ]);
    return {
      periods,
      currentPeriodId: pickCurrentPeriodId(periods, calendarDateOf(now)),
      draftCount: 0,
      reconciliation: { lastRun: null, openDiscrepancyCount: 0 },
      catchUp: composeCatchUpRange(firstPeriodStart),
      payrollImportCount: 0,
      entryImportCount: 0,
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
      startDate: toDateOnly(startDate),
      endDate: toDateOnly(endDate),
      isLocked: status === LockStatus.LOCKED,
    }));
  }

  private async findFirstPeriodStart(companyId: string): Promise<string | null> {
    const { firstPeriodStart } = await this.prisma.company.findUniqueOrThrow({
      where: { id: companyId },
      select: { firstPeriodStart: true },
    });
    return firstPeriodStart === null ? null : toDateOnly(firstPeriodStart);
  }
}
