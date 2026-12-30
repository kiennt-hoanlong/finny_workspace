import {
  ELedgerPartyKind,
  IAccountLedger,
  IAccountLedgerFilter,
  ICodedRef,
  ILedgerParty,
  ILedgerVersionAsk,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { composeLedgerRows } from './account-ledger.rules';
import { CODED_REF_SELECT, toLedgerSourceLine } from './account-ledger.view';
import { EmployeePostingNameService } from './employee-posting-name.service';
import { JournalAccessService, seesPayroll } from './journal-access.service';
import { PAYABLE_TO_EMPLOYEES } from './journal-payroll.rules';
import { ledgerErrors } from './ledger-books.errors';
import { LedgerLinesService } from './ledger-lines.service';
import { TLedgerRangeAsk } from './ledger-range.rules';
import { LedgerScopeService } from './ledger-scope.service';
import {
  ICountedPartners,
  IPartnerMergeView,
  PartnerMergeScopeService,
} from './partner-merge-scope.service';

type TTx = Prisma.TransactionClient;

/** The query of a ledger as it arrives: `TAccountLedgerQuery` before its days are checked. */
export type TAccountLedgerAsk = TLedgerRangeAsk & IAccountLedgerFilter & ILedgerVersionAsk;

/** UC 4.7, 4a: a ledger by department, project or expense item only has movements. */
const hasBalances = ({ departmentId, projectId, expenseItemId }: IAccountLedgerFilter): boolean =>
  departmentId === undefined && projectId === undefined && expenseItemId === undefined;

/**
 * What narrows a ledger of 334 for a reader who may not see pay: every line of it is a pay line,
 * which these three never narrow (`LedgerLinesService`).
 */
const withoutPersonalFilters = (filter: IAccountLedgerFilter): IAccountLedgerFilter => ({
  ...filter,
  employeeId: undefined,
  departmentId: undefined,
  projectId: undefined,
});

/** Whether one of the filters that never narrow the pay lines a reader may not see is on. */
const isPersonal = ({ employeeId, departmentId, projectId }: IAccountLedgerFilter): boolean =>
  [employeeId, departmentId, projectId].some((id) => id !== undefined);

/** The partner a ledger is narrowed to, and every partner whose lines it then holds (QT-37). */
interface IChosenPartner extends Pick<ICountedPartners, 'countedOf'> {
  party: ILedgerParty;
  memberIds: string[];
}

export interface ILedgerBook {
  ledger: IAccountLedger;
  /** Those that applied: on 334, a reader who may not see pay cannot narrow it to a person. */
  filter: IAccountLedgerFilter;
  /** A period of its days is not locked: its figures may still change. */
  hasOpenPeriod: boolean;
}

/**
 * Route 5.1 (UC 4.7, 4.9): the ledger of an account, "Sổ cái", and "Sổ chi tiết" once a filter
 * narrows it. It is never stored: every line of the days is read from the entries of the version
 * of the books asked for.
 */
@Injectable()
export class AccountLedgerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: JournalAccessService,
    private readonly scope: LedgerScopeService,
    private readonly lines: LedgerLinesService,
    private readonly partners: PartnerMergeScopeService,
    private readonly postingNames: EmployeePostingNameService,
  ) {}

  /** The ledger as the screen shows it. */
  async read(user: IAuthUser, accountId: string, ask: TAccountLedgerAsk): Promise<IAccountLedger> {
    return (await this.readBook(user, accountId, ask)).ledger;
  }

  /** The ledger with the filters that narrowed it, as the head of its file or print names them. */
  async readBook(user: IAuthUser, accountId: string, ask: TAccountLedgerAsk): Promise<ILedgerBook> {
    const companyId = workingCompanyOf(user);
    const canSeePayroll = seesPayroll(await this.access.read(user.id, companyId));
    const { from, to, fromPeriodId, toPeriodId, version, ...asked } = ask;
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
        const linesAsk = {
          companyId,
          accountIds,
          version,
          filter,
          partnerIds: chosen?.memberIds,
          canSeePayroll,
        };
        const rows = await this.lines.read(tx, linesAsk, range);
        const openingNet = hasBalances(asked)
          ? await this.lines.readOpeningNet(tx, linesAsk, range.from)
          : null;
        const { countedOf } =
          chosen ??
          (await this.partners.read(
            tx,
            view,
            rows.flatMap(({ partner }) => partner?.id ?? []),
          ));
        const named = await this.postingNames.asPosted(tx, rows);
        // Its balances go back to the first line, so those before its days count too.
        const { from: firstDay, to: lastDay } = range;
        const days = openingNet === null ? { from: firstDay, to: lastDay } : { to: lastDay };
        const includesHiddenPay =
          !canSeePayroll && isPersonal(asked) && (await this.lines.holdsPay(tx, linesAsk, days));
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
          includesHiddenPay,
        };
        const hasOpenPeriod = await this.scope.hasOpenPeriod(tx, companyId, range);
        return { ledger, filter, hasOpenPeriod };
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
}
