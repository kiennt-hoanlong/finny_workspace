import {
  EAccountType,
  ECompanyStatus,
  ELockStatus,
  EPeriodLockAction,
  IUnclassifiedCash,
  IUnsettledAccount,
} from '@finny/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { CatalogueUsageService } from '../journal/catalogue-usage.service';
import { PeriodLockService as LedgerPeriodLockService } from '../journal/period-lock.service';
import { ILockConditionFacts } from './lock-conditions.rules';
import { ISeal, monthOf } from './period-lock.rules';
import { PERIOD_SELECT, TPeriodRow, toDayOf } from './period-lock.view';

type TClient = Prisma.TransactionClient;

/** Settled to nothing when a year ends (Thông tư 99, Phụ lục II). */
const SETTLED_AT_YEAR_END: readonly EAccountType[] = [
  EAccountType.Revenue,
  EAccountType.Expense,
  EAccountType.OtherIncome,
  EAccountType.OtherExpense,
  EAccountType.Result,
];

/** A company as UC 4.4 names it and checks it. */
export interface IPeriodCompany {
  id: string;
  name: string;
  isActive: boolean;
  /** "Kỳ đầu tiên dùng Finny", `YYYY-MM`. */
  firstPeriod: string | null;
  chiefAccountantId: string | null;
}

/**
 * What UC 4.4 reads about periods, through the caller's client so a transaction reads it in itself.
 * Locks nothing: the writes hold their rows first through `LedgerCatalogService`.
 */
@Injectable()
export class PeriodFactsService {
  constructor(
    private readonly ledgerLocks: LedgerPeriodLockService,
    private readonly catalogueUsage: CatalogueUsageService,
  ) {}

  /** A period of the company; one of another company is not found (R33). */
  async findOwn(client: TClient, companyId: string, id: string): Promise<TPeriodRow> {
    const period = await client.accountingPeriod.findFirst({
      where: { id, companyId },
      select: PERIOD_SELECT,
    });
    if (!period) {
      throw new NotFoundException('Accounting period not found');
    }
    return period;
  }

  async findCompany(client: TClient, companyId: string): Promise<IPeriodCompany> {
    const company = await client.company.findUniqueOrThrow({
      where: { id: companyId },
      select: {
        id: true,
        name: true,
        status: true,
        firstPeriodStart: true,
        chiefAccountantId: true,
      },
    });
    return {
      id: company.id,
      name: company.name,
      isActive: company.status === ECompanyStatus.Active,
      firstPeriod: company.firstPeriodStart && monthOf(toDayOf(company.firstPeriodStart)),
      chiefAccountantId: company.chiefAccountantId,
    };
  }

  /** The period right before or right after, across years; `null` at either end. */
  async findNeighbour(
    client: TClient,
    companyId: string,
    period: Pick<TPeriodRow, 'startDate'>,
    side: 'previous' | 'next',
  ): Promise<TPeriodRow | null> {
    return client.accountingPeriod.findFirst({
      where: {
        companyId,
        startDate: side === 'previous' ? { lt: period.startDate } : { gt: period.startDate },
      },
      orderBy: { startDate: side === 'previous' ? 'desc' : 'asc' },
      select: PERIOD_SELECT,
    });
  }

  /** Every hash stored on a period, the newest first, for `findSealAt`. No period: none. */
  async findSeals(client: TClient, periodId: string | undefined): Promise<ISeal[]> {
    return periodId === undefined
      ? []
      : client.periodLockEvent.findMany({
          where: { periodId, action: { not: EPeriodLockAction.Reopen } },
          orderBy: { occurredAt: 'desc' },
          select: { ledgerHash: true, occurredAt: true },
        });
  }

  /** QT-20.1 a: the period locked last by someone, `YYYY-MM`; `null` while none is. */
  async findLastLocked(client: TClient, companyId: string): Promise<string | null> {
    const last = await client.accountingPeriod.findFirst({
      where: { companyId, status: ELockStatus.Locked, isPreLocked: false },
      orderBy: { startDate: 'desc' },
      select: { startDate: true },
    });
    return last && monthOf(toDayOf(last.startDate));
  }

  /**
   * QT-66 a, b, d, f, h for the period: (b), (d), (h) as FIN-13 reads them. `runId` is the
   * reconciliation run made as the lock was asked; `null` reads no run (the weekly reminder), and
   * (d) is not judged then.
   */
  async findConditionFacts(
    client: TClient,
    company: IPeriodCompany,
    period: Pick<TPeriodRow, 'id' | 'startDate'>,
    runId: string | null,
  ): Promise<ILockConditionFacts> {
    const earliestOpen = await client.accountingPeriod.findFirst({
      where: {
        companyId: company.id,
        startDate: { lt: period.startDate },
        status: ELockStatus.Open,
      },
      orderBy: { startDate: 'asc' },
      select: { id: true, fiscalYearId: true, startDate: true },
    });
    const ledger = await this.ledgerLocks.readConditions(client, {
      companyId: company.id,
      periodId: period.id,
      runId,
    });
    return {
      period: monthOf(toDayOf(period.startDate)),
      earliestOpenBefore: earliestOpen && {
        periodId: earliestOpen.id,
        fiscalYearId: earliestOpen.fiscalYearId,
        period: monthOf(toDayOf(earliestOpen.startDate)),
      },
      draftCount: ledger.draftCount,
      companyName: company.name,
      hasChiefAccountant: company.chiefAccountantId !== null,
      reconciliation:
        runId === null
          ? null
          : { runId, isFinished: ledger.isReconciled, discrepancyCount: ledger.discrepancyCount },
      openIncidents: ledger.openIncidents,
    };
  }

  /** QT-92 b, d: the cash lines of the period still "Chưa phân loại", as FIN-13 adds them. */
  async findUnclassifiedCash(
    client: TClient,
    companyId: string,
    periodId: string,
  ): Promise<IUnclassifiedCash> {
    const { lineCount, amount } = await this.ledgerLocks.readUnclassifiedCash(
      client,
      companyId,
      periodId,
    );
    return { count: lineCount, total: amount };
  }

  /** Khóa, 4c: what the last period of a fiscal year leaves on the accounts to settle. */
  async findUnsettledAccounts(
    client: TClient,
    {
      companyId,
      fiscalYearId,
      endDate,
    }: Pick<TPeriodRow, 'companyId' | 'fiscalYearId' | 'endDate'>,
  ): Promise<IUnsettledAccount[]> {
    const year = await client.fiscalYear.findUniqueOrThrow({
      where: { id: fiscalYearId },
      select: { endDate: true },
    });
    const asOf = toDayOf(endDate);
    if (toDayOf(year.endDate) !== asOf) {
      return [];
    }
    const left = await this.catalogueUsage.findAccountBalances(client, {
      companyId,
      asOf,
      types: SETTLED_AT_YEAR_END,
    });
    return left.map(({ balance, ...account }) => ({ ...account, balance: Math.abs(balance) }));
  }
}
