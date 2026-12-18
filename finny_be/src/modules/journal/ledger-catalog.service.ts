import {
  EAccountPostingBlock,
  EDepartmentStatus,
  EManualEntryControl,
  EPartnerStatus,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import {
  BalanceNature,
  CashSourceStatus,
  CatalogStatus,
  EmployeeStatus,
  ExpenseItemStatus,
  LockStatus,
  Prisma,
  ProjectStatus,
} from '@prisma/client';
import { fromDateColumn, toDateColumn } from '../../database/date-column';
import { composePostableIds } from '../accounts/account.rules';
import { visibleAt } from '../accounts/account.view';
import {
  findAccountPostingBlock,
  isAttachmentRequired,
  PAYROLL_EXPENSE_ITEM_CODE,
  pickPostingPeriod,
  PROJECT_COST_EXPENSE_ITEM_CODE,
  TPeriodChoice,
} from './ledger-catalog.rules';

type TTx = Prisma.TransactionClient;

const PERIOD_SELECT = {
  id: true,
  startDate: true,
  endDate: true,
  status: true,
  isPreLocked: true,
  fiscalYear: {
    select: { id: true, year: true, status: true, fsIssuedOn: true },
  },
} satisfies Prisma.AccountingPeriodSelect;

type TPeriodRow = Prisma.AccountingPeriodGetPayload<{ select: typeof PERIOD_SELECT }>;

/** A period as posting sees it, with the year it belongs to. */
export interface IPostingPeriod {
  id: string;
  startDate: string;
  endDate: string;
  isOpen: boolean;
  fiscalYear: {
    id: string;
    year: number;
    isOpen: boolean;
    /** The day its financial statements were issued; entries of the year are then kept as is. */
    statementsIssuedOn: string | null;
  };
}

export type TPeriodLookup = TPeriodChoice<IPostingPeriod>;

const ACCOUNT_SELECT = {
  id: true,
  companyId: true,
  parentId: true,
  code: true,
  name: true,
  status: true,
  postingLocked: true,
  manualControlLevel: true,
  balanceNature: true,
  tracksPartner: true,
  tracksForeignCurrency: true,
  requiresEmployee: true,
  requiresDepartment: true,
  requiresProject: true,
  requiresExpenseItem: true,
  requiresCashSource: true,
  isForeignMonetaryItem: true,
} satisfies Prisma.AccountSelect;

/** An account as posting sees it at one company. The dimensions are those it asks for today. */
export interface IPostingAccount {
  id: string;
  code: string;
  name: string;
  /** Why no line may be written to it, or null. */
  block: EAccountPostingBlock | null;
  manualControl: EManualEntryControl;
  balanceNature: BalanceNature | null;
  tracksPartner: boolean;
  tracksForeignCurrency: boolean;
  requiresEmployee: boolean;
  requiresDepartment: boolean;
  requiresProject: boolean;
  requiresExpenseItem: boolean;
  requiresCashSource: boolean;
  isForeignMonetaryItem: boolean;
}

/** The ids the lines of one entry name, each list without repeats. */
export interface ILineReferenceIds {
  partnerIds: readonly string[];
  employeeIds: readonly string[];
  departmentIds: readonly string[];
  expenseItemIds: readonly string[];
  projectIds: readonly string[];
  projectSubItemIds: readonly string[];
  cashSourceIds: readonly string[];
}

export interface ILinePartner {
  id: string;
  code: string;
  status: EPartnerStatus;
}

export interface ILineEmployee {
  id: string;
  code: string;
  status: EmployeeStatus;
}

export interface ILineDepartment {
  id: string;
  code: string;
  status: EDepartmentStatus;
}

export interface ILineExpenseItem {
  id: string;
  code: string;
  status: ExpenseItemStatus;
  isDeductible: boolean;
  /** "Chi phí cho dự án": only its lines may name a project (QT-14a e). */
  isProjectCost: boolean;
  /** "Lương và các khoản trích theo lương": its lines are about pay (QT-59 d). */
  isPayrollItem: boolean;
}

export interface ILineProject {
  id: string;
  code: string;
  status: ProjectStatus;
}

export interface ILineProjectSubItem {
  id: string;
  projectId: string;
  code: string;
  status: CatalogStatus;
}

export interface ILineCashSource {
  id: string;
  code: string;
  accountId: string;
  currencyCode: string;
  status: CashSourceStatus;
}

/**
 * What the ids of the lines point to. A map misses an id that does not exist, and also an
 * employee, department, project or fund source of another company: a line names only those of
 * the company whose books it is in (QT-12 b, FIN-02 QT-57b).
 */
export interface ILineReferences {
  partners: ReadonlyMap<string, ILinePartner>;
  employees: ReadonlyMap<string, ILineEmployee>;
  departments: ReadonlyMap<string, ILineDepartment>;
  expenseItems: ReadonlyMap<string, ILineExpenseItem>;
  projects: ReadonlyMap<string, ILineProject>;
  projectSubItems: ReadonlyMap<string, ILineProjectSubItem>;
  cashSources: ReadonlyMap<string, ILineCashSource>;
}

export interface IPostingVoucherType {
  id: string;
  code: string;
  name: string;
  isActive: boolean;
  /** An entry of this type needs a file at the company (QT-11 e). */
  attachmentRequired: boolean;
}

const toPostingPeriod = ({ fiscalYear, ...period }: TPeriodRow): IPostingPeriod => ({
  id: period.id,
  startDate: fromDateColumn(period.startDate),
  endDate: fromDateColumn(period.endDate),
  isOpen: period.status === LockStatus.OPEN,
  fiscalYear: {
    id: fiscalYear.id,
    year: fiscalYear.year,
    isOpen: fiscalYear.status === LockStatus.OPEN,
    statementsIssuedOn:
      fiscalYear.fsIssuedOn === null ? null : fromDateColumn(fiscalYear.fsIssuedOn),
  },
});

const byId = <TRow extends { id: string }>(rows: readonly TRow[]): Map<string, TRow> =>
  new Map(rows.map((row) => [row.id, row]));

const idIn = (ids: readonly string[]): { id: { in: string[] } } => ({ id: { in: [...ids] } });

/**
 * What FIN-13 reads of the catalogues other modules own: periods and years, accounts, and what a
 * line may point to (D-20). FIN-13 asks here and nowhere else, so the rule of each catalogue is
 * written once: which account takes a line, which period a day falls in, whose project a line may
 * name. Nothing here writes.
 *
 * The `lock…` methods take FOR SHARE on the rows, so that nobody locks the period, stops the
 * account or closes the fund source until the transaction of the caller ends; they answer with the
 * rows as they are under the lock. Call them in the order `LedgerWriteService.run` gives: periods,
 * then accounts, then fund sources.
 */
@Injectable()
export class LedgerCatalogService {
  /** The period a posting date falls in, or why it has none. Locks nothing. */
  async findPeriodByDate(tx: TTx, companyId: string, date: string): Promise<TPeriodLookup> {
    const day = toDateColumn(date);
    const [row, company] = await Promise.all([
      tx.accountingPeriod.findFirst({
        where: { companyId, startDate: { lte: day }, endDate: { gte: day } },
        select: PERIOD_SELECT,
      }),
      tx.company.findUniqueOrThrow({
        where: { id: companyId },
        select: { firstPeriodStart: true },
      }),
    ]);
    const firstPeriodStart =
      company.firstPeriodStart === null ? null : fromDateColumn(company.firstPeriodStart);
    const choice = pickPostingPeriod({ period: row, date, firstPeriodStart });
    return choice.period === null
      ? choice
      : { period: toPostingPeriod(choice.period), issue: null };
  }

  /**
   * Holds periods of the company open or locked as they are, oldest first, and answers with them
   * read under the lock. A period of another company is not locked and not answered.
   */
  async lockPeriods(
    tx: TTx,
    companyId: string,
    periodIds: readonly string[],
  ): Promise<IPostingPeriod[]> {
    if (periodIds.length === 0) {
      return [];
    }
    await tx.$queryRaw`
      SELECT "id" FROM "accounting_periods"
      WHERE "companyId" = ${companyId} AND "id" IN (${Prisma.join([...periodIds])})
      ORDER BY "startDate"
      FOR SHARE`;
    const rows = await tx.accountingPeriod.findMany({
      where: { companyId, ...idIn(periodIds) },
      orderBy: { startDate: 'asc' },
      select: PERIOD_SELECT,
    });
    return rows.map(toPostingPeriod);
  }

  /**
   * The accounts asked for that the company sees, by id; one it does not see is missing from the
   * map. With `lock`, nobody changes them until the transaction ends.
   */
  async readAccounts(
    tx: TTx,
    companyId: string,
    accountIds: readonly string[],
    { lock }: { lock: boolean },
  ): Promise<Map<string, IPostingAccount>> {
    if (accountIds.length === 0) {
      return new Map();
    }
    if (lock) {
      await tx.$queryRaw`
        SELECT "id" FROM "accounts"
        WHERE "id" IN (${Prisma.join([...accountIds])})
          AND ("companyId" IS NULL OR "companyId" = ${companyId})
        ORDER BY "id"
        FOR SHARE`;
    }
    // The whole chart: whether an account takes a line depends on the children seen at the company.
    const chart = await tx.account.findMany({
      where: visibleAt(companyId),
      select: ACCOUNT_SELECT,
    });
    const postableIds = composePostableIds(chart, companyId);
    const asked = new Set(accountIds);
    return new Map(
      chart
        .filter((account) => asked.has(account.id))
        .map((account) => [
          account.id,
          {
            id: account.id,
            code: account.code,
            name: account.name,
            block: findAccountPostingBlock({
              isPostable: postableIds.has(account.id),
              status: account.status,
              postingLocked: account.postingLocked,
            }),
            manualControl: account.manualControlLevel,
            balanceNature: account.balanceNature,
            tracksPartner: account.tracksPartner,
            tracksForeignCurrency: account.tracksForeignCurrency,
            requiresEmployee: account.requiresEmployee,
            requiresDepartment: account.requiresDepartment,
            requiresProject: account.requiresProject,
            requiresExpenseItem: account.requiresExpenseItem,
            requiresCashSource: account.requiresCashSource,
            isForeignMonetaryItem: account.isForeignMonetaryItem,
          },
        ]),
    );
  }

  /** Holds fund sources of the company as they are, by id. Locks only; read them afterwards. */
  async lockCashSources(tx: TTx, companyId: string, ids: readonly string[]): Promise<void> {
    if (ids.length === 0) {
      return;
    }
    await tx.$queryRaw`
      SELECT "id" FROM "cash_sources"
      WHERE "companyId" = ${companyId} AND "id" IN (${Prisma.join([...ids])})
      ORDER BY "id"
      FOR SHARE`;
  }

  /** What the lines of an entry point to, as it is now. */
  async readLineReferences(
    tx: TTx,
    companyId: string,
    ids: ILineReferenceIds,
  ): Promise<ILineReferences> {
    const [partners, employees, departments, expenseItems, projects, projectSubItems, cashSources] =
      await Promise.all([
        tx.partner.findMany({
          where: idIn(ids.partnerIds),
          select: { id: true, code: true, status: true },
        }),
        tx.employee.findMany({
          where: { companyId, ...idIn(ids.employeeIds) },
          select: { id: true, code: true, status: true },
        }),
        tx.department.findMany({
          where: { companyId, ...idIn(ids.departmentIds) },
          select: { id: true, code: true, status: true },
        }),
        tx.expenseItem.findMany({
          where: idIn(ids.expenseItemIds),
          select: { id: true, code: true, status: true, isDeductible: true },
        }),
        tx.project.findMany({
          where: { companyId, ...idIn(ids.projectIds) },
          select: { id: true, code: true, status: true },
        }),
        tx.projectSubItem.findMany({
          where: { project: { companyId }, ...idIn(ids.projectSubItemIds) },
          select: { id: true, projectId: true, code: true, status: true },
        }),
        tx.cashSource.findMany({
          where: { companyId, ...idIn(ids.cashSourceIds) },
          select: { id: true, code: true, accountId: true, currencyCode: true, status: true },
        }),
      ]);
    return {
      partners: byId(partners),
      employees: byId(employees),
      departments: byId(departments),
      expenseItems: byId(
        expenseItems.map((item) => ({
          ...item,
          isProjectCost: item.code === PROJECT_COST_EXPENSE_ITEM_CODE,
          isPayrollItem: item.code === PAYROLL_EXPENSE_ITEM_CODE,
        })),
      ),
      projects: byId(projects),
      projectSubItems: byId(projectSubItems),
      cashSources: byId(cashSources),
    };
  }

  /** A voucher type with the attachment rule the company follows, or null when there is none. */
  async findVoucherType(
    tx: TTx,
    companyId: string,
    voucherTypeId: string,
  ): Promise<IPostingVoucherType | null> {
    const row = await tx.voucherType.findUnique({
      where: { id: voucherTypeId },
      select: {
        id: true,
        code: true,
        name: true,
        status: true,
        attachmentRules: {
          where: { OR: [{ companyId: null }, { companyId }] },
          select: { companyId: true, attachmentRequired: true },
        },
      },
    });
    if (row === null) {
      return null;
    }
    return {
      id: row.id,
      code: row.code,
      name: row.name,
      isActive: row.status === CatalogStatus.ACTIVE,
      attachmentRequired: isAttachmentRequired(row.attachmentRules),
    };
  }

  /** Whether entries may be written in a currency: it is in the catalogue and in use. */
  async isCurrencyActive(tx: TTx, code: string): Promise<boolean> {
    const row = await tx.currency.findUnique({ where: { code }, select: { status: true } });
    return row?.status === CatalogStatus.ACTIVE;
  }
}
