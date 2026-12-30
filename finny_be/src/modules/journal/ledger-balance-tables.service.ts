import {
  ACCOUNTING_CURRENCY,
  EBooksVersion,
  ELedgerPartnerScope,
  ELedgerPartyKind,
  ILedgerParty,
  ILedgerRange,
  ILedgerVersionAsk,
  IPartyBalanceQuery,
  IPartyBalances,
  ITrialBalance,
  ITrialBalanceQuery,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { CatalogStatus, Prisma } from '@prisma/client';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { toDateColumn } from '../../database/date-column';
import { PrismaService } from '../../database/prisma.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { JournalAccessService, seesPayroll } from './journal-access.service';
import { composePartyBalances, composeTrialBalance } from './ledger-balance-tables.rules';
import {
  composeBalanceUnits,
  IBalanceSums,
  IBalanceUnit,
  IMovements,
} from './ledger-balance-units.rules';
import { ledgerErrors } from './ledger-books.errors';
import { LedgerScopeService, TChartAccount } from './ledger-scope.service';
import { composeBalanceChanges } from './misa-balance-changes.rules';
import { readMisaBalanceChanges } from './misa-balance-changes.sql';
import { PartnerMergeScopeService } from './partner-merge-scope.service';

type TTx = Prisma.TransactionClient;

const AMOUNTS = {
  debit: true,
  credit: true,
  foreignDebit: true,
  foreignCredit: true,
} as const;

const ZERO = new Prisma.Decimal(0);

/** Every row of a group has its four amounts; the type of an aggregate cannot say so. */
const toAmounts = (sum: Record<keyof typeof AMOUNTS, Prisma.Decimal | null>) => ({
  debit: sum.debit ?? ZERO,
  credit: sum.credit ?? ZERO,
  foreignDebit: sum.foreignDebit ?? ZERO,
  foreignCredit: sum.foreignCredit ?? ZERO,
});

interface IBalanceScope extends ILedgerVersionAsk {
  companyId: string;
  /** Left out: every account. */
  accountIds?: string[];
  /** The accounts of the table: the whole chart, or those of `accountIds`. */
  accounts: readonly TChartAccount[];
  range: ILedgerRange;
}

/** The balances before the periods of a table, and in them. */
type TTableSums = Record<keyof IMovements, IBalanceSums>;

/** The units of a table, and the partners and employees among them by name. */
interface IPartyUnits {
  units: IBalanceUnit[];
  parties: ILedgerParty[];
}

/** A table of balances as its print holds it (UC 4.8 bước 7). */
export interface ITableToPrint<TTable> {
  table: TTable;
  /** A period of its days is not locked: its figures may still change. */
  hasOpenPeriod: boolean;
}

/** The currency whose figures a table adds; dong is what every table is in already. */
const foreignCurrencyOf = (currencyCode: string | undefined): string | null =>
  currencyCode === undefined || currencyCode === ACCOUNTING_CURRENCY ? null : currencyCode;

/**
 * Routes 5.2 and 5.3 (UC 4.8): the trial balance, and the balances of one account by partner or by
 * employee, in either version of the books. Both are added up from the balances kept for each period
 * (QT-33: the opening figures are those of the periods before, never stored) and from the same
 * units, so that the total of the second is the row of the first.
 */
@Injectable()
export class LedgerBalanceTablesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: JournalAccessService,
    private readonly scope: LedgerScopeService,
    private readonly partners: PartnerMergeScopeService,
  ) {}

  readTrialBalance(user: IAuthUser, query: ITrialBalanceQuery): Promise<ITrialBalance> {
    const companyId = workingCompanyOf(user);
    return this.inSnapshot((tx) => this.composeTrialTable(tx, companyId, query));
  }

  async readPartyBalances(user: IAuthUser, query: IPartyBalanceQuery): Promise<IPartyBalances> {
    const companyId = workingCompanyOf(user);
    const canSeePayroll = seesPayroll(await this.access.read(user.id, companyId));
    return this.inSnapshot((tx) => this.composePartyTable(tx, companyId, query, canSeePayroll));
  }

  readTrialBalanceToPrint(
    user: IAuthUser,
    query: ITrialBalanceQuery,
  ): Promise<ITableToPrint<ITrialBalance>> {
    const companyId = workingCompanyOf(user);
    return this.inSnapshot(async (tx) =>
      this.toPrint(tx, companyId, await this.composeTrialTable(tx, companyId, query)),
    );
  }

  async readPartyBalancesToPrint(
    user: IAuthUser,
    query: IPartyBalanceQuery,
  ): Promise<ITableToPrint<IPartyBalances>> {
    const companyId = workingCompanyOf(user);
    const canSeePayroll = seesPayroll(await this.access.read(user.id, companyId));
    return this.inSnapshot(async (tx) =>
      this.toPrint(
        tx,
        companyId,
        await this.composePartyTable(tx, companyId, query, canSeePayroll),
      ),
    );
  }

  private async toPrint<TTable extends { range: ILedgerRange }>(
    tx: TTx,
    companyId: string,
    table: TTable,
  ): Promise<ITableToPrint<TTable>> {
    return { table, hasOpenPeriod: await this.scope.hasOpenPeriod(tx, companyId, table.range) };
  }

  private async composeTrialTable(
    tx: TTx,
    companyId: string,
    query: ITrialBalanceQuery,
  ): Promise<ITrialBalance> {
    const currencyCode = foreignCurrencyOf(query.currencyCode);
    const range = await this.scope.readRange(tx, companyId, periodsOf(query));
    const chart = await this.scope.readChart(tx, companyId);
    const { units } = await this.readUnits(
      tx,
      { companyId, accounts: chart, range, version: query.version },
      ELedgerPartnerScope.MergedIntoKept,
      currencyCode,
    );
    const accounts = chart.map(({ status, ...account }) => ({
      ...account,
      isActive: status === CatalogStatus.ACTIVE,
    }));
    return {
      range,
      ...composeTrialBalance(accounts, units, {
        showsForeign: currencyCode !== null,
        includeZero: query.includeZero === true,
      }),
    };
  }

  private async composePartyTable(
    tx: TTx,
    companyId: string,
    query: IPartyBalanceQuery,
    canSeePayroll: boolean,
  ): Promise<IPartyBalances> {
    const currencyCode = foreignCurrencyOf(query.currencyCode);
    const range = await this.scope.readRange(tx, companyId, periodsOf(query));
    const { account, accountIds, accounts } = await this.scope.readAccount(
      tx,
      companyId,
      query.accountId,
    );
    if (!account.tracksParty) {
      throw ledgerErrors.notPartyTracked(account.code);
    }
    const { units, parties } = await this.readUnits(
      tx,
      { companyId, accountIds, accounts, range, version: query.version },
      query.partnerScope ?? ELedgerPartnerScope.MergedIntoKept,
      currencyCode,
    );
    return {
      account,
      range,
      ...composePartyBalances(
        { accounts, units, parties },
        {
          showsForeign: currencyCode !== null,
          includeZero: query.includeZero === true,
          hidesEmployees: !canSeePayroll,
          partyKind: query.partyKind,
        },
      ),
    };
  }

  /** The balances by account and those by party are read at the same moment. */
  private inSnapshot<TResult>(read: (tx: TTx) => Promise<TResult>): Promise<TResult> {
    return this.prisma.$transaction(read, {
      isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
    });
  }

  private async readUnits(
    tx: TTx,
    scope: IBalanceScope,
    partnerScope: ELedgerPartnerScope,
    currencyCode: string | null,
  ): Promise<IPartyUnits> {
    const sums = await this.readTableSums(tx, scope);
    const lines = [...sums.opening.parties, ...sums.period.parties];
    const partnerIds = distinct(lines.map(({ partnerId }) => partnerId));
    const { from: firstDay, to: lastDay } = scope.range;
    const { countedOf } = await this.partners.read(
      tx,
      { companyId: scope.companyId, from: firstDay, to: lastDay, partnerScope },
      partnerIds,
    );
    const employees = await tx.employee.findMany({
      where: { id: { in: distinct(lines.map(({ employeeId }) => employeeId)) } },
      select: { id: true, code: true, fullName: true },
    });
    return {
      units: composeBalanceUnits(sums, {
        currencyCode,
        countedPartnerOf: (id) => countedOf(id)?.id ?? id,
      }),
      parties: [
        ...partnerIds
          .flatMap((id) => countedOf(id) ?? [])
          .map((partner) => ({ kind: ELedgerPartyKind.Partner, ...partner })),
        ...employees.map(({ id, code, fullName }) => ({
          kind: ELedgerPartyKind.Employee,
          id,
          code,
          name: fullName,
        })),
      ],
    };
  }

  /** Balances are only kept for the original books: the MISA version tells what differs in it. */
  private async readTableSums(tx: TTx, scope: IBalanceScope): Promise<TTableSums> {
    const { companyId, accounts, range, version } = scope;
    const from = toDateColumn(range.from);
    const opening = await this.readSums(tx, scope, { startDate: { lt: from } });
    const period = await this.readSums(tx, scope, {
      startDate: { gte: from },
      endDate: { lte: toDateColumn(range.to) },
    });
    if (version !== EBooksVersion.Misa) {
      return { opening, period };
    }
    const accountIds = accounts.map(({ id }) => id);
    const changes = await readMisaBalanceChanges(tx, { companyId, accountIds, range });
    return {
      opening: addSums(opening, composeBalanceChanges(changes.opening, accounts)),
      period: addSums(period, composeBalanceChanges(changes.period, accounts)),
    };
  }

  private async readSums(
    tx: TTx,
    { companyId, accountIds }: IBalanceScope,
    period: Prisma.AccountingPeriodWhereInput,
  ): Promise<IBalanceSums> {
    const where = { companyId, accountId: accountIds && { in: accountIds }, period };
    const accounts = await tx.accountBalance.groupBy({
      by: ['accountId', 'currencyCode'],
      where,
      _sum: AMOUNTS,
    });
    const parties = await tx.accountPartyBalance.groupBy({
      by: ['accountId', 'currencyCode', 'partnerId', 'employeeId'],
      where,
      _sum: AMOUNTS,
    });
    return {
      accounts: accounts.map(({ _sum, ...key }) => ({ ...key, ...toAmounts(_sum) })),
      parties: parties.map(({ _sum, ...key }) => ({ ...key, ...toAmounts(_sum) })),
    };
  }
}

/** Of the same accounts and parties: `composeBalanceUnits` adds their rows up. */
const addSums = (sums: IBalanceSums, changes: IBalanceSums): IBalanceSums => ({
  accounts: [...sums.accounts, ...changes.accounts],
  parties: [...sums.parties, ...changes.parties],
});

const periodsOf = ({ fromPeriodId, toPeriodId }: ITrialBalanceQuery) => ({
  fromPeriodId,
  toPeriodId,
});

const distinct = (ids: readonly (string | null)[]): string[] => [
  ...new Set(ids.filter((id) => id !== null)),
];
