import {
  EJournalEntryOrigin,
  ELedgerPartyKind,
  IAccountLedger,
  IAccountLedgerFilter,
  ICodedRef,
  ILedgerParty,
  LEDGER_LINES_MAX,
  ON_BOOK_ENTRY_STATUSES,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { toDateColumn } from '../../database/date-column';
import { PrismaService } from '../../database/prisma.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { composeLedgerRows } from './account-ledger.rules';
import { CODED_REF_SELECT, LEDGER_LINE_SELECT, toLedgerSourceLine } from './account-ledger.view';
import { EmployeePostingNameService } from './employee-posting-name.service';
import { JournalAccessService, seesPayroll } from './journal-access.service';
import { PAYABLE_TO_EMPLOYEES } from './journal-payroll.rules';
import { ledgerErrors } from './ledger-books.errors';
import { PAYROLL_EXPENSE_ITEM_CODE } from './ledger-catalog.rules';
import { TLedgerRangeAsk } from './ledger-range.rules';
import { LedgerScopeService } from './ledger-scope.service';
import {
  ICountedPartners,
  IPartnerMergeView,
  PartnerMergeScopeService,
} from './partner-merge-scope.service';

type TTx = Prisma.TransactionClient;
type TLineWhere = Prisma.JournalEntryLineWhereInput;

/** The query of a ledger as it arrives: `TAccountLedgerQuery` before its days are checked. */
export type TAccountLedgerAsk = TLedgerRangeAsk & IAccountLedgerFilter;

/** `isPayrollLine` as a condition (QT-59 d). */
const PAYROLL_LINES: TLineWhere = {
  OR: [
    { journalEntry: { origin: EJournalEntryOrigin.PayrollImport } },
    { account: { code: { startsWith: PAYABLE_TO_EMPLOYEES } } },
    { expenseItem: { code: PAYROLL_EXPENSE_ITEM_CODE } },
  ],
};

/** UC 4.7, 4a: a ledger by department, project or expense item only has movements. */
const hasBalances = ({ departmentId, projectId, expenseItemId }: IAccountLedgerFilter): boolean =>
  departmentId === undefined && projectId === undefined && expenseItemId === undefined;

/** Whether a ledger with balances is of all that its account holds. */
const isWholeAccount = ({ partnerId, employeeId, fundSourceId }: IAccountLedgerFilter): boolean =>
  partnerId === undefined && employeeId === undefined && fundSourceId === undefined;

/**
 * What narrows a ledger of 334 for a reader who may not see pay: every line of it is a pay line,
 * which these three never narrow (`composeFilters`).
 */
const withoutPersonalFilters = (filter: IAccountLedgerFilter): IAccountLedgerFilter => ({
  ...filter,
  employeeId: undefined,
  departmentId: undefined,
  projectId: undefined,
});

/** The partner a ledger is narrowed to, and every partner whose lines it then holds (QT-37). */
interface IChosenPartner extends Pick<ICountedPartners, 'countedOf'> {
  party: ILedgerParty;
  memberIds: string[];
}

export interface ILedgerBook {
  ledger: IAccountLedger;
  /** Those that applied: on 334, a reader who may not see pay cannot narrow it to a person. */
  filter: IAccountLedgerFilter;
}

/**
 * Route 5.1 (UC 4.7, 4.9): the ledger of an account, "Sổ cái", and "Sổ chi tiết" once a filter
 * narrows it. It is never stored: every line of the days is read from the entries in the books.
 */
@Injectable()
export class AccountLedgerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: JournalAccessService,
    private readonly scope: LedgerScopeService,
    private readonly partners: PartnerMergeScopeService,
    private readonly postingNames: EmployeePostingNameService,
  ) {}

  /** The ledger as the screen shows it. */
  async read(user: IAuthUser, accountId: string, ask: TAccountLedgerAsk): Promise<IAccountLedger> {
    return (await this.readBook(user, accountId, ask)).ledger;
  }

  /** The ledger with the filters that narrowed it, as the head of its file names them. */
  async readBook(user: IAuthUser, accountId: string, ask: TAccountLedgerAsk): Promise<ILedgerBook> {
    const companyId = workingCompanyOf(user);
    const canSeePayroll = seesPayroll(await this.access.read(user.id, companyId));
    const { from, to, fromPeriodId, toPeriodId, ...asked } = ask;
    // One snapshot: the opening balance and the lines are of the same moment.
    return this.prisma.$transaction(
      async (tx) => {
        const range = await this.scope.readRange(tx, companyId, {
          from,
          to,
          fromPeriodId,
          toPeriodId,
        });
        const { account, accountIds } = await this.scope.readAccount(tx, companyId, accountId);
        const isAllPay = account.code.startsWith(PAYABLE_TO_EMPLOYEES);
        const filter = isAllPay && !canSeePayroll ? withoutPersonalFilters(asked) : asked;
        const view = {
          companyId,
          from: range.from,
          to: range.to,
          partnerScope: filter.partnerScope,
        };
        const chosen = await this.findPartner(tx, view, filter);
        const employee = await this.findEmployee(tx, companyId, filter);
        const fundSource = await this.findFundSource(tx, companyId, filter);
        const where: TLineWhere = {
          companyId,
          accountId: { in: accountIds },
          journalEntry: { status: { in: [...ON_BOOK_ENTRY_STATUSES] } },
          AND: composeFilters(filter, chosen?.memberIds, canSeePayroll),
        };
        const rows = await tx.journalEntryLine.findMany({
          where: {
            ...where,
            postingDate: { gte: toDateColumn(range.from), lte: toDateColumn(range.to) },
          },
          orderBy: [
            { postingDate: 'asc' },
            { journalEntry: { entryNumberSeq: 'asc' } },
            { lineNo: 'asc' },
          ],
          take: LEDGER_LINES_MAX + 1,
          select: LEDGER_LINE_SELECT,
        });
        if (rows.length > LEDGER_LINES_MAX) {
          throw ledgerErrors.rangeTooWide();
        }
        const openingNet = hasBalances(asked)
          ? await this.readOpeningNet(tx, {
              companyId,
              accountIds,
              from: range.from,
              isWholeAccount: isWholeAccount(filter),
              where,
            })
          : null;
        const { countedOf } =
          chosen ??
          (await this.partners.read(
            tx,
            view,
            rows.flatMap(({ partner }) => partner?.id ?? []),
          ));
        const named = await this.postingNames.asPosted(tx, rows);
        const ledger = {
          account,
          party: chosen?.party ?? employee,
          fundSource,
          range,
          ...composeLedgerRows({
            lines: named.map((row) => toLedgerSourceLine(row, countedOf)),
            canSeePayroll,
            openingNet,
            q: filter.q,
          }),
        };
        return { ledger, filter };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }

  /** The partner of the filter, or the one its postings stand under on these days. */
  private async findPartner(
    tx: TTx,
    view: IPartnerMergeView,
    { partnerId }: IAccountLedgerFilter,
  ): Promise<IChosenPartner | null> {
    if (partnerId === undefined) {
      return null;
    }
    const partners = await this.partners.read(tx, view, [partnerId]);
    const counted = partners.countedOf(partnerId);
    if (counted === null) {
      throw ledgerErrors.notFound('partner');
    }
    return {
      party: { kind: ELedgerPartyKind.Partner, ...counted },
      memberIds: partners.membersOf(counted.id),
      countedOf: partners.countedOf,
    };
  }

  private async findEmployee(
    tx: TTx,
    companyId: string,
    { employeeId }: IAccountLedgerFilter,
  ): Promise<ILedgerParty | null> {
    if (employeeId === undefined) {
      return null;
    }
    const employee = await tx.employee.findFirst({
      where: { id: employeeId, companyId },
      select: { id: true, code: true, fullName: true },
    });
    if (employee === null) {
      throw ledgerErrors.notFound('employee');
    }
    const { id, code, fullName } = employee;
    return { kind: ELedgerPartyKind.Employee, id, code, name: fullName };
  }

  /** One out of use too: its ledger is still read (FIN-02 UC 4.16 bước 1). */
  private async findFundSource(
    tx: TTx,
    companyId: string,
    { fundSourceId }: IAccountLedgerFilter,
  ): Promise<ICodedRef | null> {
    if (fundSourceId === undefined) {
      return null;
    }
    const fundSource = await tx.cashSource.findFirst({
      where: { id: fundSourceId, companyId },
      select: CODED_REF_SELECT,
    });
    if (fundSource === null) {
      throw ledgerErrors.notFound('fund source');
    }
    return fundSource;
  }

  /**
   * QT-33: no opening balance is stored; what was posted before `from` adds up to it. Of the whole
   * account, the periods that ended before are read from the balances kept for them, and only the
   * days since then from the lines; under a filter, everything is read from the lines.
   */
  private async readOpeningNet(
    tx: TTx,
    ask: {
      companyId: string;
      accountIds: string[];
      from: string;
      isWholeAccount: boolean;
      where: TLineWhere;
    },
  ): Promise<number> {
    const { companyId, accountIds, where } = ask;
    const from = toDateColumn(ask.from);
    const lastWhole = ask.isWholeAccount
      ? await tx.accountingPeriod.findFirst({
          where: { companyId, endDate: { lt: from } },
          orderBy: { endDate: 'desc' },
          select: { endDate: true },
        })
      : null;
    const kept =
      lastWhole === null
        ? null
        : await tx.accountBalance.aggregate({
            where: {
              companyId,
              accountId: { in: accountIds },
              period: { endDate: { lte: lastWhole.endDate } },
            },
            _sum: { debit: true, credit: true },
          });
    const lines = await tx.journalEntryLine.aggregate({
      where: {
        ...where,
        postingDate: { lt: from, ...(lastWhole === null ? {} : { gt: lastWhole.endDate }) },
      },
      _sum: { debit: true, credit: true },
    });
    return netOf(kept?._sum) + netOf(lines._sum);
  }
}

const netOf = (
  sum: { debit: Prisma.Decimal | null; credit: Prisma.Decimal | null } | undefined,
): number => (sum?.debit?.toNumber() ?? 0) - (sum?.credit?.toNumber() ?? 0);

/**
 * The filters as conditions. Employee, department and project do not narrow the pay lines a reader
 * may not see: person by person, or one team of one person after the other, the totals left would
 * tell what each is paid (QT-59 d).
 */
const composeFilters = (
  filter: IAccountLedgerFilter,
  partnerIds: string[] | undefined,
  canSeePayroll: boolean,
): TLineWhere[] => {
  const { employeeId, departmentId, projectId, expenseItemId, fundSourceId } = filter;
  const conditions: TLineWhere[] = [
    { expenseItemId, fundSourceId, partnerId: partnerIds && { in: partnerIds } },
  ];
  const isNarrowed = [employeeId, departmentId, projectId].some((id) => id !== undefined);
  if (isNarrowed) {
    const narrowed: TLineWhere = { employeeId, departmentId, projectId };
    conditions.push(canSeePayroll ? narrowed : { OR: [narrowed, PAYROLL_LINES] });
  }
  return conditions;
};
