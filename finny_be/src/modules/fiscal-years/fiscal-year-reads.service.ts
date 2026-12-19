import { ECompanyRole, IFiscalYearDefaults, IFiscalYearListFilter } from '@finny/shared';
import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { calendarDateOf } from '../../common/rules/calendar';
import { PrismaService } from '../../database/prisma.service';
import { PermissionsService } from '../access-control/permissions.service';
import { composeYearDefaults } from './fiscal-year.rules';
import {
  ACCOUNTING_PERIOD_SELECT,
  FISCAL_YEAR_SELECT,
  IAccountingPeriodViewRow,
  IFiscalYearViewRow,
  toAccountingPeriodView,
  toDay,
  toFiscalYearView,
} from './fiscal-year.view';

/** The years are always those of the working company (UC 4.3 bước 1), which a caller has. */
export const workingCompanyOf = (user: IAuthUser): string => {
  if (user.activeCompanyId === null) {
    throw new ForbiddenException('No working company');
  }
  return user.activeCompanyId;
};

/**
 * "Năm và kỳ" (FIN-02 UC 4.3 bước 1, 3, 7): the years of the working company and the periods of
 * one. A company has a handful of years: they are read whole, the first one found among them.
 */
@Injectable()
export class FiscalYearReadsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissions: PermissionsService,
  ) {}

  /** The newest year first. */
  async findAll(user: IAuthUser, { status }: IFiscalYearListFilter): Promise<IFiscalYearViewRow[]> {
    const years = await this.findYears(workingCompanyOf(user));
    return status === undefined ? years : years.filter((year) => year.status === status);
  }

  /** A year of another company is not found. */
  async findOne(user: IAuthUser, id: string): Promise<IFiscalYearViewRow> {
    const year = (await this.findYears(workingCompanyOf(user))).find((row) => row.id === id);
    if (!year) {
      throw new NotFoundException('Fiscal year not found');
    }
    return year;
  }

  async findPeriods(user: IAuthUser, id: string): Promise<IAccountingPeriodViewRow[]> {
    const year = await this.prisma.fiscalYear.findFirst({
      where: { id, companyId: workingCompanyOf(user) },
      select: { periods: { orderBy: { number: 'asc' }, select: ACCOUNTING_PERIOD_SELECT } },
    });
    if (!year) {
      throw new NotFoundException('Fiscal year not found');
    }
    return year.periods.map(toAccountingPeriodView);
  }

  /** Bước 3, 3a. "Today" is the day it is in Viet Nam. */
  async findDefaults(user: IAuthUser): Promise<IFiscalYearDefaults> {
    const companyId = workingCompanyOf(user);
    const years = await this.prisma.fiscalYear.findMany({
      where: { companyId },
      select: { year: true, startDate: true, endDate: true },
    });
    const spans = years.map((year) => ({
      year: year.year,
      startDate: toDay(year.startDate),
      endDate: toDay(year.endDate),
    }));
    return {
      ...composeYearDefaults(spans, calendarDateOf(new Date())),
      canChooseFirstPeriod: await this.permissions.holdsRole(
        user.id,
        companyId,
        ECompanyRole.ChiefAccountant,
      ),
    };
  }

  private async findYears(companyId: string): Promise<IFiscalYearViewRow[]> {
    const [company, years] = await Promise.all([
      this.prisma.company.findUnique({
        where: { id: companyId },
        select: { firstPeriodStart: true },
      }),
      this.prisma.fiscalYear.findMany({
        where: { companyId },
        orderBy: { startDate: 'desc' },
        select: FISCAL_YEAR_SELECT,
      }),
    ]);
    const first = {
      id: years.at(-1)?.id ?? null,
      firstPeriodStart: company?.firstPeriodStart ?? null,
    };
    return years.map((year) => toFiscalYearView(year, first));
  }
}
