import {
  EAccountType,
  EDepartmentStatus,
  IPayrollImportSkippedEmployee,
  TPayrollColumnTotals,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { visibleAt } from '../accounts/account.view';
import { LedgerCatalogService } from './ledger-catalog.service';
import { IPayrollSheetRow } from './payroll-import-file.rules';
import { PayrollImportPaidService } from './payroll-import-paid.service';
import {
  checkPayrollRows,
  IPayrollCatalogues,
  IPayrollRow,
  IPayrollTakenRow,
  readPayrollRow,
  sumPayrollColumns,
} from './payroll-import-row.rules';

/** The rows of a payroll file once checked, ready to be saved. */
export interface IPayrollFileContent {
  rowCount: number;
  taken: IPayrollTakenRow[];
  skipped: IPayrollImportSkippedEmployee[];
  columnTotals: TPayrollColumnTotals;
}

/** "Loại tài khoản là Chi phí hoặc Tài sản". */
const EXPENSE_ACCOUNT_TYPES = [EAccountType.Expense, EAccountType.Asset];

const byCode = <TRow extends { code: string }>(rows: readonly TRow[]): Map<string, TRow> =>
  new Map(rows.map((row) => [row.code, row]));

const codesOf = (rows: readonly IPayrollRow[], read: (row: IPayrollRow) => string): string[] =>
  [...new Set(rows.map(read))].filter((code) => code !== '');

/**
 * Checks the rows of a payroll file outside any transaction (data-design 5.8): nothing is saved. What
 * may change before the save (the period, an employee paid by someone else's file) is found there;
 * an account locked meanwhile is found when the import is posted. Codes are matched as they are
 * written: "nv012" is not NV012.
 */
@Injectable()
export class PayrollImportCheckService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catalog: LedgerCatalogService,
    private readonly payments: PayrollImportPaidService,
  ) {}

  async check(
    companyId: string,
    salaryMonth: string,
    sheetRows: readonly IPayrollSheetRow[],
  ): Promise<IPayrollFileContent> {
    const rows = sheetRows.map(readPayrollRow);
    const [employees, paid, expenseAccounts, departmentIds] = await Promise.all([
      this.findEmployees(companyId, rows),
      this.payments.find(companyId, salaryMonth),
      this.findExpenseAccounts(companyId, rows),
      this.findDepartmentIds(companyId, rows),
    ]);
    const { taken, skipped } = checkPayrollRows(rows, salaryMonth, {
      employees,
      paid,
      expenseAccounts,
      departmentIds,
    });
    return {
      rowCount: rows.length,
      taken,
      skipped,
      columnTotals: sumPayrollColumns(taken),
    };
  }

  private async findEmployees(
    companyId: string,
    rows: readonly IPayrollRow[],
  ): Promise<IPayrollCatalogues['employees']> {
    const employees = await this.prisma.employee.findMany({
      where: { companyId, code: { in: codesOf(rows, ({ employeeCode }) => employeeCode) } },
      select: { id: true, code: true, jobTitle: true },
    });
    return byCode(employees);
  }

  /** 2f: of the kinds a cost goes to, and one a line may be written to. */
  private async findExpenseAccounts(
    companyId: string,
    rows: readonly IPayrollRow[],
  ): Promise<IPayrollCatalogues['expenseAccounts']> {
    const named = await this.prisma.account.findMany({
      where: {
        AND: [
          visibleAt(companyId),
          {
            code: { in: codesOf(rows, ({ expenseAccountCode }) => expenseAccountCode) },
            type: { in: EXPENSE_ACCOUNT_TYPES },
          },
        ],
      },
      select: { id: true },
    });
    const found = await this.catalog.readAccounts(
      this.prisma,
      companyId,
      named.map(({ id }) => id),
      { lock: false },
    );
    return byCode(
      [...found.values()]
        .filter(({ block }) => block === null)
        .map(({ id, code, requiresDepartment }) => ({ id, code, requiresDepartment })),
    );
  }

  private async findDepartmentIds(
    companyId: string,
    rows: readonly IPayrollRow[],
  ): Promise<IPayrollCatalogues['departmentIds']> {
    const departments = await this.prisma.department.findMany({
      where: {
        companyId,
        status: EDepartmentStatus.Active,
        code: { in: codesOf(rows, ({ departmentCode }) => departmentCode) },
      },
      select: { id: true, code: true },
    });
    return new Map(departments.map(({ code, id }) => [code, id]));
  }
}
