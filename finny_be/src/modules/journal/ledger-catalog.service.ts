import {
  EAccountDueDateSource,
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
  ReportTemplate,
} from '@prisma/client';
import { collectAncestors } from '../../common/rules/tree';
import { fromDateColumn, toDateColumn } from '../../database/date-column';
import { findSubstituteCode } from '../accounts/account-usability.rules';
import { composePostableIds, findAccountPostingBlock } from '../accounts/account.rules';
import { visibleAt } from '../accounts/account.view';
import { CashFlowMappingLookupService } from '../cash-flow-mappings/cash-flow-mapping-lookup.service';
import { ICashFlowMappingTable } from '../cash-flow-mappings/cash-flow-mapping.rules';
import {
  INumberingLookup,
  INumberingRuleRow,
  INumberingYear,
  pickDocumentRule,
  pickEntryRule,
} from './journal-numbering.rules';
import {
  IAttachmentRule,
  toAttachmentRule,
  PAYROLL_EXPENSE_ITEM_CODE,
  pickPostingPeriod,
  PROJECT_COST_EXPENSE_ITEM_CODE,
  TPeriodChoice,
} from './ledger-catalog.rules';

type TTx = Prisma.TransactionClient;

/** A line of B03 an author may put a cash line under (QT-79). */
export interface ICashFlowIndicator {
  id: string;
  code: string;
  name: string;
  /** A line that adds up others takes no cash line of its own (4.14 ngoại lệ 4c). */
  isTotal: boolean;
}

const PERIOD_SELECT = {
  id: true,
  startDate: true,
  endDate: true,
  status: true,
  isPreLocked: true,
  fiscalYear: {
    select: { id: true, year: true, endDate: true, status: true, fsIssuedOn: true },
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
    endDate: string;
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
  dueDateSource: true,
} satisfies Prisma.AccountSelect;

type TAccountRow = Prisma.AccountGetPayload<{ select: typeof ACCOUNT_SELECT }>;

/** An account as posting sees it at one company. The dimensions are those it asks for today. */
export interface IPostingAccount {
  id: string;
  code: string;
  name: string;
  /** The accounts above it, its parent first: a fund source of one of them is its own too. */
  parentIds: readonly string[];
  /** Why no line may be written to it, or null. */
  block: EAccountPostingBlock | null;
  /** Blocked: the account below it to choose instead, own accounts of the company included. */
  substituteCode: string | null;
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
  dueDateSource: EAccountDueDateSource | null;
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
  /** Null: an internal project, never named on a line (FIN-02 QT-40 b). */
  customerPartnerId: string | null;
}

export interface ILineProjectSubItem {
  id: string;
  projectId: string;
  code: string;
  status: CatalogStatus;
  /** Its cost type stopped: not named anew until it has another (FIN-02 4.15 1g). */
  costTypeStatus: ExpenseItemStatus;
  /** Of its cost type. */
  isDeductible: boolean;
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
  /** The attachment rules of the type at the company: its own and the shared one (QT-11 e). */
  attachmentRules: IAttachmentRule[];
}

/** What is numbered: the documents of a voucher type, or the entries (`voucherTypeId: null`). */
export interface INumberingAsk {
  voucherTypeId: string | null;
  /** The document date, or the posting date for an entry number. */
  date: string;
}

const NUMBERING_RULE_SELECT = {
  id: true,
  voucherTypeId: true,
  prefix: true,
  pattern: true,
  seqLength: true,
  resetCycle: true,
  startNumber: true,
  effectiveFrom: true,
  effectiveTo: true,
  lockedAt: true,
} satisfies Prisma.NumberingRuleSelect;

type TNumberingRuleRow = Prisma.NumberingRuleGetPayload<{ select: typeof NUMBERING_RULE_SELECT }>;

const toNumberingRuleRow = (row: TNumberingRuleRow): INumberingRuleRow => ({
  ...row,
  effectiveFrom: fromDateColumn(row.effectiveFrom),
  effectiveTo: row.effectiveTo === null ? null : fromDateColumn(row.effectiveTo),
});

const toPostingPeriod = ({ fiscalYear, ...period }: TPeriodRow): IPostingPeriod => ({
  id: period.id,
  startDate: fromDateColumn(period.startDate),
  endDate: fromDateColumn(period.endDate),
  isOpen: period.status === LockStatus.OPEN,
  fiscalYear: {
    id: fiscalYear.id,
    year: fiscalYear.year,
    endDate: fromDateColumn(fiscalYear.endDate),
    isOpen: fiscalYear.status === LockStatus.OPEN,
    statementsIssuedOn:
      fiscalYear.fsIssuedOn === null ? null : fromDateColumn(fiscalYear.fsIssuedOn),
  },
});

const byId = <TRow extends { id: string }>(rows: readonly TRow[]): Map<string, TRow> =>
  new Map(rows.map((row) => [row.id, row]));

const idIn = (ids: readonly string[]): { id: { in: string[] } } => ({ id: { in: [...ids] } });

/**
 * What FIN-13 reads of the catalogues other modules own: periods and years, accounts, numbering
 * rules, and what a line may point to (D-20). FIN-13 asks here and nowhere else, so the rule of
 * each catalogue is written once: which account takes a line, which period a day falls in, whose
 * project a line may name, which rule numbers a document. The one write is the mark FIN-02 leaves
 * to FIN-13: `numbering_rules.lockedAt` at the first number a rule gives (P0-T09 2.3).
 *
 * The `lock…` methods, and those given `lock`, take FOR SHARE on the rows, so that nobody locks the
 * period, stops the account, closes the fund source or edits the rule until the transaction of the
 * caller ends; they answer with the rows as they are under the lock. Call them in the order
 * `LedgerWriteService.run` gives: periods, then accounts, then fund sources, then numbering rules.
 */
@Injectable()
export class LedgerCatalogService {
  constructor(private readonly cashFlowMappings: CashFlowMappingLookupService) {}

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
   * FIN-02 lock and reopen: holds periods of the company FOR UPDATE, oldest first, so that no
   * posting, draft or other lock reads them half changed. Answers nothing: read them afterwards.
   */
  async lockPeriodsForChange(
    tx: TTx,
    companyId: string,
    periodIds: readonly string[],
  ): Promise<void> {
    if (periodIds.length === 0) {
      return;
    }
    await tx.$queryRaw`
      SELECT "id" FROM "accounting_periods"
      WHERE "companyId" = ${companyId} AND "id" IN (${Prisma.join([...periodIds])})
      ORDER BY "startDate"
      FOR UPDATE`;
  }

  /**
   * Every period of one fiscal year of the company, oldest first, as they are now. Locks nothing:
   * the dates a correction may take are offered from it (route 3.1), and the write that follows
   * locks the period it picks.
   */
  async readYearPeriods(
    tx: TTx,
    companyId: string,
    fiscalYearId: string,
  ): Promise<IPostingPeriod[]> {
    const rows = await tx.accountingPeriod.findMany({
      where: { companyId, fiscalYearId },
      orderBy: { startDate: 'asc' },
      select: PERIOD_SELECT,
    });
    return rows.map(toPostingPeriod);
  }

  /** Every period of the company, oldest first, read as `readYearPeriods` reads those of a year. */
  async readCompanyPeriods(tx: TTx, companyId: string): Promise<IPostingPeriod[]> {
    const rows = await tx.accountingPeriod.findMany({
      where: { companyId },
      orderBy: { startDate: 'asc' },
      select: PERIOD_SELECT,
    });
    return rows.map(toPostingPeriod);
  }

  /**
   * Whether the financial statements of a year of the company are still to be issued. Those of a
   * year before the first one it keeps in Finny were issued outside it: there is no year to fill
   * their date in. Needs no lock: a date filled in is never cleared (FIN-02 QT-87).
   */
  async isAwaitingStatements(tx: TTx, companyId: string, year: number): Promise<boolean> {
    const nearest = await tx.fiscalYear.findFirst({
      where: { companyId, year: { lte: year } },
      orderBy: { year: 'desc' },
      select: { year: true, fsIssuedOn: true },
    });
    return nearest !== null && (nearest.year < year || nearest.fsIssuedOn === null);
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
    const parentOf = new Map(chart.map((account) => [account.id, account.parentId]));
    const blockOf = (account: TAccountRow): EAccountPostingBlock | null =>
      findAccountPostingBlock({
        isPostable: postableIds.has(account.id),
        status: account.status,
        postingLocked: account.postingLocked,
      });
    const asked = new Set(accountIds);
    return new Map(
      chart
        .filter((account) => asked.has(account.id))
        .map((account) => ({ account, block: blockOf(account) }))
        .map(({ account, block }) => [
          account.id,
          {
            id: account.id,
            code: account.code,
            name: account.name,
            parentIds: collectAncestors(account.id, parentOf),
            block,
            substituteCode:
              block === null
                ? null
                : findSubstituteCode(chart, account.id, (below) => blockOf(below) === null),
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
            dueDateSource: account.dueDateSource,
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
          // Deleted (FIN-03 UC 4.8): the row only holds its code, whatever its status says.
          where: { ...idIn(ids.partnerIds), deletedAt: null },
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
          select: { id: true, code: true, status: true, customerPartnerId: true },
        }),
        tx.projectSubItem.findMany({
          where: { project: { companyId }, ...idIn(ids.projectSubItemIds) },
          select: {
            id: true,
            projectId: true,
            code: true,
            status: true,
            costType: { select: { status: true, isDeductible: true } },
          },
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
      projectSubItems: byId(
        projectSubItems.map(({ costType, ...subItem }) => ({
          ...subItem,
          costTypeStatus: costType.status,
          isDeductible: costType.isDeductible,
        })),
      ),
      cashSources: byId(cashSources),
    };
  }

  /**
   * The partner each of a list is by now: itself, or the one it was merged into since, whose is all
   * that names it (FIN-03).
   */
  async readKeptPartnerIds(tx: TTx, ids: readonly string[]): Promise<ReadonlyMap<string, string>> {
    if (ids.length === 0) {
      return new Map();
    }
    const partners = await tx.partner.findMany({
      where: { id: { in: [...ids] } },
      select: { id: true, mergedIntoId: true },
    });
    return new Map(partners.map(({ id, mergedIntoId }) => [id, mergedIntoId ?? id]));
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
          select: { companyId: true, attachmentRequired: true, requiredSince: true },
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
      attachmentRules: row.attachmentRules.map(toAttachmentRule),
    };
  }

  /** Whether entries may be written in a currency: it is in the catalogue and in use. */
  async isCurrencyActive(tx: TTx, code: string): Promise<boolean> {
    const row = await tx.currency.findUnique({ where: { code }, select: { status: true } });
    return row?.status === CatalogStatus.ACTIVE;
  }

  /**
   * How the company numbers each thing asked for on its day (QT-08 e, QT-10, FIN-02 QT-73 f), in
   * the order asked. With `lock`, the rules of the types asked for are held FOR SHARE, by id, in
   * one statement: FIN-02 changes none of them until the transaction ends, and the answer is read
   * under that lock.
   */
  async resolveNumberingRules(
    tx: TTx,
    companyId: string,
    asks: readonly INumberingAsk[],
    { lock }: { lock: boolean },
  ): Promise<INumberingLookup[]> {
    if (asks.length === 0) {
      return [];
    }
    const typeIds = [
      ...new Set(
        asks.flatMap(({ voucherTypeId }) => (voucherTypeId === null ? [] : voucherTypeId)),
      ),
    ];
    const asksEntries = asks.some(({ voucherTypeId }) => voucherTypeId === null);
    const ruleWhere = {
      companyId,
      OR: [{ voucherTypeId: { in: typeIds } }, ...(asksEntries ? [{ voucherTypeId: null }] : [])],
    } satisfies Prisma.NumberingRuleWhereInput;
    if (lock) {
      // The suggestions of the types too: FIN-02 changes one only under FOR UPDATE, after it kept
      // the old one for every company that numbered by it (4.10 3e).
      await tx.$queryRaw`
        SELECT "id" FROM "voucher_types" WHERE "id" = ANY(${typeIds}::text[]) ORDER BY "id" FOR SHARE`;
      await tx.$queryRaw`
        SELECT "id" FROM "numbering_rules"
        WHERE "companyId" = ${companyId}
          AND ("voucherTypeId" = ANY(${typeIds}::text[]) OR ("voucherTypeId" IS NULL AND ${asksEntries}))
        ORDER BY "id"
        FOR SHARE`;
    }
    const [rules, types, years] = await Promise.all([
      tx.numberingRule.findMany({ where: ruleWhere, select: NUMBERING_RULE_SELECT }),
      tx.voucherType.findMany({
        where: idIn(typeIds),
        select: {
          id: true,
          name: true,
          defaultPrefix: true,
          defaultResetCycle: true,
          suggestedPattern: true,
          suggestedSeqLength: true,
        },
      }),
      tx.fiscalYear.findMany({
        where: { companyId },
        select: { id: true, year: true, startDate: true, endDate: true },
      }),
    ]);
    const typesById = byId(types);
    const fiscalYears: INumberingYear[] = years.map((year) => ({
      id: year.id,
      year: year.year,
      startDate: fromDateColumn(year.startDate),
      endDate: fromDateColumn(year.endDate),
    }));
    return asks.map(({ voucherTypeId, date }) => {
      const rows = rules
        .filter((rule) => rule.voucherTypeId === voucherTypeId)
        .map(toNumberingRuleRow);
      const fiscalYear =
        fiscalYears.find(({ startDate, endDate }) => startDate <= date && date <= endDate) ?? null;
      if (voucherTypeId === null) {
        return { rule: pickEntryRule(rows, date), fiscalYear, voucherTypeName: null };
      }
      const type = typesById.get(voucherTypeId);
      return {
        rule: type === undefined ? null : pickDocumentRule(rows, type, date),
        fiscalYear,
        voucherTypeName: type?.name ?? null,
      };
    });
  }

  /**
   * FIN-02 QT-73 a: a rule that gave a number is locked for good. Run by the transaction that
   * gives the first number, which already holds the rule FOR SHARE (`resolveNumberingRules`).
   */
  async markNumberingRuleUsed(tx: TTx, ruleId: string, at: Date): Promise<void> {
    await tx.numberingRule.updateMany({
      where: { id: ruleId, lockedAt: null },
      data: { lockedAt: at },
    });
  }

  /** The month of a period of the company, `YYYY-MM`, as the notices name it; `null` for none. */
  async findPeriodMonth(tx: TTx, companyId: string, periodId: string): Promise<string | null> {
    const period = await tx.accountingPeriod.findFirst({
      where: { id: periodId, companyId },
      select: { startDate: true },
    });
    return period === null ? null : fromDateColumn(period.startDate).slice(0, 7);
  }

  /**
   * FIN-02 QT-90: the rows of the mapping of cash lines that may apply to these contra accounts.
   * Locks nothing: FIN-13 keeps what a row said with the cash line, since the row itself may go.
   */
  async readCashFlowMappings(
    tx: TTx,
    companyId: string,
    contraAccountIds: readonly string[],
  ): Promise<ICashFlowMappingTable> {
    return this.cashFlowMappings.readTable(tx, companyId, contraAccountIds);
  }

  /** The lines of B03 asked for, by id; an id that is no line of B03 is missing from the map. */
  async readCashFlowIndicators(
    tx: TTx,
    ids: readonly string[],
  ): Promise<Map<string, ICashFlowIndicator>> {
    if (ids.length === 0) {
      return new Map();
    }
    const rows = await tx.reportLine.findMany({
      where: { template: ReportTemplate.B03, ...idIn(ids) },
      select: { id: true, code: true, name: true, isTotal: true },
    });
    return byId(rows);
  }
}
