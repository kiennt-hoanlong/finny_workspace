import { EDepartmentStatus, TPayrollColumnTotals } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import readXlsxFile from 'read-excel-file/node';
import { fromDateColumn } from '../../database/date-column';
import { PrismaService } from '../../database/prisma.service';
import { visibleAt } from '../accounts/account.view';
import { LedgerCatalogService } from './ledger-catalog.service';
import { PAYROLL_ACCOUNT_CODES, TPayrollAccount } from './payroll-import-entry.rules';
import {
  checkPayrollRows,
  IPayrollCatalogues,
  IPayrollEmployee,
  IPayrollExpenseAccount,
  IPayrollFileCheck,
  IPayrollFileRow,
  IPayrollTakenRow,
  isPayrollExpenseCode,
  readPayrollRows,
  sumPayrollColumns,
} from './payroll-import-file.rules';
import { payrollImportErrors } from './payroll-import.errors';

/** A payroll file that passed every check, ready to be saved. */
export interface IPayrollFileContent {
  rowCount: number;
  taken: IPayrollTakenRow[];
  skipped: IPayrollFileCheck['skipped'];
  columnTotals: TPayrollColumnTotals;
  /** By code: the accounts of Bảng 4.16b at the company. */
  accounts: ReadonlyMap<string, TPayrollAccount>;
}

const byCode = <TRow extends { code: string }>(rows: readonly TRow[]): Map<string, TRow> =>
  new Map(rows.map((row) => [row.code, row]));

const codesOf = (
  rows: readonly IPayrollFileRow[],
  read: (row: IPayrollFileRow) => string,
): string[] => [...new Set(rows.map(read))];

const toDay = (value: Date | null): string | null =>
  value === null ? null : fromDateColumn(value);

/**
 * Reads and checks a payroll file outside any transaction (data-design 5.8): nothing is saved, and
 * everything wrong with it is refused at once (QT-82 d). What may change before the save (the
 * period, the month taken by someone else) is checked again there; an account locked meanwhile is
 * found when the import is posted.
 */
@Injectable()
export class PayrollImportCheckService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catalog: LedgerCatalogService,
  ) {}

  async read(companyId: string, salaryMonth: string, bytes: Buffer): Promise<IPayrollFileContent> {
    const rows = await this.readRows(bytes);
    const accounts = await this.prisma.account.findMany({
      where: { AND: [visibleAt(companyId), this.accountsNamedBy(rows)] },
      select: { id: true, code: true, requiresEmployee: true, tracksPartner: true },
    });
    const check = checkPayrollRows(rows, salaryMonth, {
      employees: await this.findEmployees(companyId, rows),
      expenseAccounts: await this.findExpenseAccounts(companyId, accounts),
      departmentIds: await this.findDepartmentIds(companyId, rows),
    });
    if (check.issues.length > 0) {
      throw payrollImportErrors.fileInvalid(check.issues);
    }
    return {
      rowCount: rows.length,
      taken: check.taken,
      skipped: check.skipped,
      columnTotals: sumPayrollColumns(check.taken),
      accounts: this.pickFixedAccounts(accounts),
    };
  }

  /** 2a. The library throws in many ways on a file that is not a workbook: all mean the same here. */
  private async readRows(bytes: Buffer): Promise<IPayrollFileRow[]> {
    const sheets = await readXlsxFile(bytes).catch(() => null);
    const rows = sheets === null ? null : readPayrollRows(sheets);
    if (rows === null) {
      throw payrollImportErrors.templateMismatch();
    }
    return rows;
  }

  private accountsNamedBy(rows: readonly IPayrollFileRow[]): Prisma.AccountWhereInput {
    const named = codesOf(rows, ({ expenseAccountCode }) => expenseAccountCode);
    return { code: { in: [...PAYROLL_ACCOUNT_CODES, ...named] } };
  }

  private pickFixedAccounts(
    accounts: readonly (TPayrollAccount & { code: string })[],
  ): ReadonlyMap<string, TPayrollAccount> {
    const found = byCode(accounts);
    const missing = PAYROLL_ACCOUNT_CODES.filter((code) => !found.has(code));
    if (missing.length > 0) {
      throw payrollImportErrors.accountsMissing(missing);
    }
    return found;
  }

  private async findEmployees(
    companyId: string,
    rows: readonly IPayrollFileRow[],
  ): Promise<IPayrollCatalogues['employees']> {
    const employees = await this.prisma.employee.findMany({
      where: { companyId, code: { in: codesOf(rows, ({ employeeCode }) => employeeCode) } },
      select: {
        id: true,
        code: true,
        jobTitle: true,
        resignationDate: true,
        rehireDate: true,
      },
    });
    return byCode(
      employees.map((employee): IPayrollEmployee => ({
        ...employee,
        resignationDate: toDay(employee.resignationDate),
        rehireDate: toDay(employee.rehireDate),
      })),
    );
  }

  /** Bảng 4.16a row 10: accounts under 154, 622, 641, 642 that a line may be written to. */
  private async findExpenseAccounts(
    companyId: string,
    accounts: readonly { id: string; code: string }[],
  ): Promise<IPayrollCatalogues['expenseAccounts']> {
    const named = accounts.filter(({ code }) => isPayrollExpenseCode(code)).map(({ id }) => id);
    const found = await this.catalog.readAccounts(this.prisma, companyId, named, { lock: false });
    return byCode(
      [...found.values()]
        .filter(({ block }) => block === null)
        .map(({ id, code, requiresDepartment }): IPayrollExpenseAccount => ({
          id,
          code,
          requiresDepartment,
        })),
    );
  }

  private async findDepartmentIds(
    companyId: string,
    rows: readonly IPayrollFileRow[],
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
