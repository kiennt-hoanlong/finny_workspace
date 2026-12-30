import { ILedgerAccount, ILedgerDayRange, ILedgerRange, takesForeignAmount } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { LockStatus, Prisma } from '@prisma/client';
import { collectSubtree } from '../../common/rules/tree';
import { fromDateColumn, toDateColumn } from '../../database/date-column';
import { visibleAt } from '../accounts/account.view';
import { journalEntryErrors } from './journal-entry.errors';
import { partyDimensionOf } from './ledger-balance.rules';
import { ledgerErrors } from './ledger-books.errors';
import { chooseLedgerDays, composeLedgerRange, TLedgerRangeAsk } from './ledger-range.rules';

type TTx = Prisma.TransactionClient;

const CHART_SELECT = {
  id: true,
  code: true,
  name: true,
  parentId: true,
  status: true,
  tracksPartner: true,
  tracksForeignCurrency: true,
  requiresEmployee: true,
  requiresCashSource: true,
  balanceNature: true,
} satisfies Prisma.AccountSelect;

export type TChartAccount = Prisma.AccountGetPayload<{ select: typeof CHART_SELECT }>;

/** An account of a ledger with every account whose lines it holds: itself and those below it. */
export interface ILedgerAccountScope {
  account: ILedgerAccount;
  accountIds: string[];
  /** The rows of `accountIds`, by code. */
  accounts: TChartAccount[];
}

/** What the ledger and the balance tables share: their days, and the accounts they are about. */
@Injectable()
export class LedgerScopeService {
  /**
   * The days asked for, with what lies before them. A period from before the first one of the
   * company is only there to fill its year (`isPreLocked`): nothing is ever posted to it, so it
   * counts as none.
   */
  async readRange(tx: TTx, companyId: string, ask: TLedgerRangeAsk): Promise<ILedgerRange> {
    const rows = await tx.accountingPeriod.findMany({
      where: { companyId, isPreLocked: false },
      orderBy: { startDate: 'asc' },
      select: { id: true, startDate: true, endDate: true },
    });
    const periods = rows.map(({ id, startDate, endDate }) => ({
      id,
      startDate: fromDateColumn(startDate),
      endDate: fromDateColumn(endDate),
    }));
    const choice = chooseLedgerDays(ask, periods);
    if (choice.kind === 'invalid') {
      throw journalEntryErrors.rejected(choice.reason);
    }
    return composeLedgerRange(choice.days, periods);
  }

  /**
   * Whether a period of these days is not locked: their figures may still change. Read in the
   * snapshot of the figures: read apart, a period locked since would pass them for final.
   */
  async hasOpenPeriod(tx: TTx, companyId: string, { from, to }: ILedgerDayRange): Promise<boolean> {
    const openPeriod = await tx.accountingPeriod.findFirst({
      where: {
        companyId,
        status: LockStatus.OPEN,
        startDate: { lte: toDateColumn(to) },
        endDate: { gte: toDateColumn(from) },
      },
      select: { id: true },
    });
    return openPeriod !== null;
  }

  /** Every account the company sees, by code, whatever its status: a stopped one keeps its lines. */
  readChart(tx: TTx, companyId: string): Promise<TChartAccount[]> {
    return tx.account.findMany({
      where: visibleAt(companyId),
      orderBy: { code: 'asc' },
      select: CHART_SELECT,
    });
  }

  /**
   * QT-34: a parent account holds the lines of all its children and its own: those of 4111, and
   * those posted to an account before it had children.
   */
  async readAccount(tx: TTx, companyId: string, accountId: string): Promise<ILedgerAccountScope> {
    const chart = await this.readChart(tx, companyId);
    const account = chart.find(({ id }) => id === accountId);
    if (account === undefined) {
      throw ledgerErrors.notFound('account');
    }
    const parentOf = new Map(chart.map(({ id, parentId }) => [id, parentId]));
    const subtree = collectSubtree(accountId, parentOf);
    const accounts = chart.filter(({ id }) => subtree.has(id));
    return {
      account: {
        id: account.id,
        code: account.code,
        name: account.name,
        tracksParty: partyDimensionOf(account) !== null,
        tracksForeignCurrency: accounts.some(takesForeignAmount),
      },
      accountIds: accounts.map(({ id }) => id),
      accounts,
    };
  }
}
