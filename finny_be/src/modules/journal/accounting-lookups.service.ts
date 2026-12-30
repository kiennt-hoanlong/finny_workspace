import {
  EMPLOYEE_LOOKUP_LIMIT,
  IAccountingLookups,
  IBookFilterLookups,
  IBookFilterOption,
  ICashFlowIndicatorLookup,
  ICashSourceLookup,
  ICodedRef,
  ICurrencyLookup,
  IEmployeeLookup,
  IEmployeeLookupQuery,
  IExpenseItemLookup,
  IProjectLookup,
  RESIGNED_EMPLOYEE_NAME_SEARCH_MIN_LENGTH,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import {
  CashSourceStatus,
  CatalogStatus,
  EmployeeStatus,
  ExpenseItemStatus,
  ProjectStatus,
  ReportTemplate,
} from '@prisma/client';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { escapeLikePattern } from '../../database/prisma-filters';
import { PrismaService } from '../../database/prisma.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { toIndicatorRef } from './cash-flow-line.rules';

const CODED_REF = { id: true, code: true, name: true } as const;
const BY_CODE = { code: 'asc' } as const;
const FILTER_OPTION = { ...CODED_REF, status: true } as const;

/** The status of a row in use, whatever the catalogue. */
const IN_USE: ReadonlySet<string> = new Set([CatalogStatus.ACTIVE, ProjectStatus.IN_PROGRESS]);

const toFilterOption = ({
  id,
  code,
  name,
  status,
}: ICodedRef & { status: string }): IBookFilterOption => ({
  id,
  code,
  name,
  isInUse: IN_USE.has(status),
});

/**
 * The lists the entry form and the filters of the books choose from (FIN-13 UC 4.2, bảng 4.2a and
 * 4.2b). They are FIN-02 catalogues and FIN-01 employees, read here for whoever may see the books:
 * the screens of those modules ask for their own permission.
 *
 * A new line is offered only rows in use, a filter of the books the others too, and both only those
 * of the working company where a catalogue is per company (FIN-02 QT-57b).
 */
@Injectable()
export class AccountingLookupsService {
  constructor(private readonly prisma: PrismaService) {}

  async read(user: IAuthUser): Promise<IAccountingLookups> {
    const companyId = workingCompanyOf(user);
    const [documentTypes, currencies, cashSources, expenseItems, projects, cashFlowIndicators] =
      await Promise.all([
        this.findDocumentTypes(),
        this.findCurrencies(),
        this.findCashSources(companyId),
        this.findExpenseItems(),
        this.findProjects(companyId),
        this.findCashFlowIndicators(),
      ]);
    return { documentTypes, currencies, cashSources, expenseItems, projects, cashFlowIndicators };
  }

  /**
   * UC 4.7 bước 4 and 8. What was never in use is on no line: an expense item not activated, a cash
   * source not approved, an internal project (FIN-02 QT-40 b).
   */
  async readBookFilters(user: IAuthUser): Promise<IBookFilterLookups> {
    const companyId = workingCompanyOf(user);
    const [documentTypes, departments, expenseItems, projects, cashSources, authors] =
      await Promise.all([
        this.prisma.voucherType.findMany({ orderBy: BY_CODE, select: FILTER_OPTION }),
        this.prisma.department.findMany({
          where: { companyId },
          orderBy: BY_CODE,
          select: FILTER_OPTION,
        }),
        this.prisma.expenseItem.findMany({
          where: { status: { not: ExpenseItemStatus.NOT_ACTIVATED } },
          orderBy: BY_CODE,
          select: FILTER_OPTION,
        }),
        this.prisma.project.findMany({
          where: { companyId, customerPartnerId: { not: null } },
          orderBy: BY_CODE,
          select: FILTER_OPTION,
        }),
        this.prisma.cashSource.findMany({
          where: { companyId, status: { not: CashSourceStatus.PENDING } },
          orderBy: BY_CODE,
          select: FILTER_OPTION,
        }),
        this.prisma.user.findMany({
          where: { journalEntriesCreated: { some: { companyId } } },
          orderBy: [{ name: 'asc' }, { id: 'asc' }],
          select: { id: true, name: true },
        }),
      ]);
    return {
      documentTypes: documentTypes.map(toFilterOption),
      departments: departments.map(toFilterOption),
      expenseItems: expenseItems.map(toFilterOption),
      projects: projects.map(toFilterOption),
      cashSources: cashSources.map(toFilterOption),
      authors,
    };
  }

  /**
   * FIN-01 QT-26.1e: code, name and department, of the working company. A new line finds a resigned
   * employee only by the whole code or by three characters of the name (QT-43.1b); a filter of the
   * books finds them as the others (FIN-13 UC 4.7 bước 4).
   */
  async searchEmployees(
    user: IAuthUser,
    { q, includesResigned = false, id }: IEmployeeLookupQuery,
  ): Promise<IEmployeeLookup[]> {
    const companyId = workingCompanyOf(user);
    const ids =
      id === undefined ? await this.findEmployeeIds(companyId, q, includesResigned) : [id];
    const rows = await this.prisma.employee.findMany({
      where: { id: { in: ids }, companyId },
      orderBy: BY_CODE,
      select: {
        id: true,
        code: true,
        fullName: true,
        status: true,
        department: { select: CODED_REF },
      },
    });
    return rows.map(({ id, code, fullName, status, department }) => ({
      id,
      code,
      name: fullName,
      department,
      isResigned: status === EmployeeStatus.RESIGNED,
    }));
  }

  /** "anh" finds "Ánh": both sides lose their accents and case (extension `unaccent`). */
  private async findEmployeeIds(
    companyId: string,
    term: string,
    includesResigned: boolean,
  ): Promise<string[]> {
    const pattern = `%${escapeLikePattern(term)}%`;
    const namesResigned = [...term].length >= RESIGNED_EMPLOYEE_NAME_SEARCH_MIN_LENGTH;
    const rows = await this.prisma.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "employees"
      WHERE "companyId" = ${companyId}
        AND (
          (("status" = ${EmployeeStatus.ACTIVE}::"EmployeeStatus" OR ${includesResigned}::boolean)
            AND (unaccent(lower("code")) LIKE unaccent(lower(${pattern}))
                 OR unaccent(lower("fullName")) LIKE unaccent(lower(${pattern}))))
          OR ("status" = ${EmployeeStatus.RESIGNED}::"EmployeeStatus"
            AND (unaccent(lower("code")) = unaccent(lower(${term}))
                 OR (${namesResigned}
                     AND unaccent(lower("fullName")) LIKE unaccent(lower(${pattern}))))))
      ORDER BY "code"
      LIMIT ${EMPLOYEE_LOOKUP_LIMIT}`;
    return rows.map(({ id }) => id);
  }

  private findDocumentTypes(): Promise<ICodedRef[]> {
    return this.prisma.voucherType.findMany({
      where: { status: CatalogStatus.ACTIVE },
      orderBy: BY_CODE,
      select: CODED_REF,
    });
  }

  private findCurrencies(): Promise<ICurrencyLookup[]> {
    return this.prisma.currency.findMany({
      where: { status: CatalogStatus.ACTIVE },
      orderBy: BY_CODE,
      select: { code: true, name: true, decimals: true, isBase: true },
    });
  }

  private findCashSources(companyId: string): Promise<ICashSourceLookup[]> {
    return this.prisma.cashSource.findMany({
      where: { companyId, status: CashSourceStatus.ACTIVE },
      orderBy: BY_CODE,
      select: {
        ...CODED_REF,
        kind: true,
        currencyCode: true,
        account: { select: CODED_REF },
      },
    });
  }

  private findExpenseItems(): Promise<IExpenseItemLookup[]> {
    return this.prisma.expenseItem.findMany({
      where: { status: ExpenseItemStatus.ACTIVE },
      orderBy: BY_CODE,
      select: { ...CODED_REF, parentId: true, level: true, isDeductible: true },
    });
  }

  /**
   * The lines of B03 (FIN-02 QT-90 b), shared by the group and loaded by the system: the totals too,
   * so that a filter or a total met in a list still reads by its name (FIN-13 chốt 6b A6).
   */
  private async findCashFlowIndicators(): Promise<ICashFlowIndicatorLookup[]> {
    const lines = await this.prisma.reportLine.findMany({
      where: { template: ReportTemplate.B03 },
      orderBy: BY_CODE,
      select: { ...CODED_REF, isTotal: true },
    });
    return lines.map((line) => ({ ...toIndicatorRef(line), isTotal: line.isTotal }));
  }

  /**
   * FIN-02 QT-40 b, c, QT-57 b: projects in progress with a customer, each with its sub items in
   * use whose cost type is in use (4.15 1g).
   */
  private async findProjects(companyId: string): Promise<IProjectLookup[]> {
    const projects = await this.prisma.project.findMany({
      where: { companyId, status: ProjectStatus.IN_PROGRESS, customerPartnerId: { not: null } },
      orderBy: BY_CODE,
      select: {
        ...CODED_REF,
        subItems: {
          where: { status: CatalogStatus.ACTIVE, costType: { status: ExpenseItemStatus.ACTIVE } },
          orderBy: BY_CODE,
          select: { ...CODED_REF, costType: { select: { isDeductible: true } } },
        },
      },
    });
    return projects.map(({ subItems, ...project }) => ({
      ...project,
      subItems: subItems.map(({ costType, ...subItem }) => ({ ...subItem, ...costType })),
    }));
  }
}
