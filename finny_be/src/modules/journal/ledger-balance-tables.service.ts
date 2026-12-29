import {
  ACCOUNTING_CURRENCY,
  ELedgerPartnerScope,
  ELedgerPartyKind,
  ILedgerParty,
  ILedgerRange,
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
import { composeBalanceUnits, IBalanceSums, IBalanceUnit } from './ledger-balance-units.rules';
import { ledgerErrors } from './ledger-books.errors';
import { LedgerScopeService } from './ledger-scope.service';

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

interface IBalanceScope {
  companyId: string;
  /** Left out: every account. */
  accountIds?: string[];
  range: ILedgerRange;
}

/** The units of a table, and the partners and employees among them by name. */
interface IPartyUnits {
  units: IBalanceUnit[];
  parties: ILedgerParty[];
}

/** The currency whose figures a table adds; dong is what every table is in already. */
const foreignCurrencyOf = (currencyCode: string | undefined): string | null =>
  currencyCode === undefined || currencyCode === ACCOUNTING_CURRENCY ? null : currencyCode;

/**
 * Routes 5.2 and 5.3 (UC 4.8): the trial balance, and the balances of one account by partner or by
 * employee. Both are added up from the balances kept for each period (QT-33: the opening figures are
 * those of the periods before, never stored) and from the same units, so that the total of the
 * second is the row of the first.
 */
@Injectable()
export class LedgerBalanceTablesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: JournalAccessService,
    private readonly scope: LedgerScopeService,
  ) {}

  readTrialBalance(user: IAuthUser, query: ITrialBalanceQuery): Promise<ITrialBalance> {
    const companyId = workingCompanyOf(user);
    const currencyCode = foreignCurrencyOf(query.currencyCode);
    return this.inSnapshot(async (tx) => {
      const range = await this.scope.readRange(tx, companyId, periodsOf(query));
      const chart = await this.scope.readChart(tx, companyId);
      const { units } = await this.readUnits(
        tx,
        { companyId, range },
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
    });
  }

  async readPartyBalances(user: IAuthUser, query: IPartyBalanceQuery): Promise<IPartyBalances> {
    const companyId = workingCompanyOf(user);
    const currencyCode = foreignCurrencyOf(query.currencyCode);
    const canSeePayroll = seesPayroll(await this.access.read(user.id, companyId));
    return this.inSnapshot(async (tx) => {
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
        { companyId, accountIds, range },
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
    });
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
    const from = toDateColumn(scope.range.from);
    const opening = await this.readSums(tx, scope, { startDate: { lt: from } });
    const period = await this.readSums(tx, scope, {
      startDate: { gte: from },
      endDate: { lte: toDateColumn(scope.range.to) },
    });
    const lines = [...opening.parties, ...period.parties];
    const partners = await tx.partner.findMany({
      where: { id: { in: distinct(lines.map(({ partnerId }) => partnerId)) } },
      select: {
        id: true,
        code: true,
        name: true,
        mergedInto: { select: { id: true, code: true, name: true } },
      },
    });
    const employees = await tx.employee.findMany({
      where: { id: { in: distinct(lines.map(({ employeeId }) => employeeId)) } },
      select: { id: true, code: true, fullName: true },
    });
    const keptOf = new Map(
      partners.map(({ mergedInto, ...partner }) => [
        partner.id,
        partnerScope === ELedgerPartnerScope.OriginalOnly ? partner : (mergedInto ?? partner),
      ]),
    );
    return {
      units: composeBalanceUnits(
        { opening, period },
        { currencyCode, keptPartnerOf: (id) => keptOf.get(id)?.id ?? id },
      ),
      parties: [
        ...[...keptOf.values()].map((partner) => ({ kind: ELedgerPartyKind.Partner, ...partner })),
        ...employees.map(({ id, code, fullName }) => ({
          kind: ELedgerPartyKind.Employee,
          id,
          code,
          name: fullName,
        })),
      ],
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

const periodsOf = ({ fromPeriodId, toPeriodId }: ITrialBalanceQuery) => ({
  fromPeriodId,
  toPeriodId,
});

const distinct = (ids: readonly (string | null)[]): string[] => [
  ...new Set(ids.filter((id) => id !== null)),
];
