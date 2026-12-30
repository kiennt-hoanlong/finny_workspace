import {
  EPayrollImportColumn,
  EPayrollImportMarkCode,
  EPayrollImportSkipReason,
  IPayrollImportSkippedEmployee,
  IPayrollImportSkipReason,
  JOURNAL_AMOUNT_MAX_DIGITS,
  PAYROLL_IMPORT_AMOUNT_COLUMNS,
  TPayrollColumnTotals,
  TPayrollImportAmountColumn,
  TPayrollImportParams,
} from '@finny/shared';
import { readAmount, readMonth, readText, TSheetCell } from './payroll-import-cells';
import { IPayrollSheetRow } from './payroll-import-file.rules';
import { TPaidReason } from './payroll-import-paid.rules';

/** A row of the file, its cells read but nothing looked up yet. */
export interface IPayrollRow {
  lineNo: number;
  employeeCode: string;
  /** `YYYY-MM`, or `null` when the cell holds no month. */
  salaryMonth: string | null;
  /** The month as typed; empty when the cell is. */
  salaryMonthText: string;
  /** 0 for an empty cell, and for one of `amountFaults`. */
  amounts: TPayrollColumnTotals;
  amountFaults: IPayrollImportSkipReason[];
  /** Empty when the file gives none, as the next one. */
  expenseAccountCode: string;
  departmentCode: string;
}

export interface IPayrollEmployee {
  id: string;
  code: string;
  jobTitle: string | null;
}

export interface IPayrollExpenseAccount {
  id: string;
  code: string;
  requiresDepartment: boolean;
}

/** What the codes of the file name at the company, by code. */
export interface IPayrollCatalogues {
  employees: ReadonlyMap<string, IPayrollEmployee>;
  /** Who has pay of the month already, by employee id (2i). */
  paid: ReadonlyMap<string, TPaidReason>;
  /** Only the ones a line of expense may be written to. */
  expenseAccounts: ReadonlyMap<string, IPayrollExpenseAccount>;
  /** The ids of the departments in use. */
  departmentIds: ReadonlyMap<string, string>;
}

/** What the draft of a row lacks (2j, 2k). */
export interface IPayrollRowMark {
  code: EPayrollImportMarkCode;
  params: TPayrollImportParams;
}

/** A row whose employee gets an entry. */
export interface IPayrollTakenRow {
  lineNo: number;
  employee: Pick<IPayrollEmployee, 'id' | 'code'>;
  expenseAccount: IPayrollExpenseAccount;
  departmentId: string | null;
  mark: IPayrollRowMark | null;
  amounts: TPayrollColumnTotals;
}

export interface IPayrollRowCheck {
  skipped: IPayrollImportSkippedEmployee[];
  taken: IPayrollTakenRow[];
}

/** One value for each of the 13 columns that hold an amount. */
export const mapAmountColumns = <TValue>(
  read: (column: TPayrollImportAmountColumn) => TValue,
): Record<TPayrollImportAmountColumn, TValue> => ({
  salary: read(EPayrollImportColumn.Salary),
  allowance: read(EPayrollImportColumn.Allowance),
  employeeSocialInsurance: read(EPayrollImportColumn.EmployeeSocialInsurance),
  employeeHealthInsurance: read(EPayrollImportColumn.EmployeeHealthInsurance),
  employeeUnemploymentInsurance: read(EPayrollImportColumn.EmployeeUnemploymentInsurance),
  personalIncomeTax: read(EPayrollImportColumn.PersonalIncomeTax),
  netPay: read(EPayrollImportColumn.NetPay),
  companySocialInsurance: read(EPayrollImportColumn.CompanySocialInsurance),
  companyHealthInsurance: read(EPayrollImportColumn.CompanyHealthInsurance),
  companyUnemploymentInsurance: read(EPayrollImportColumn.CompanyUnemploymentInsurance),
  unionFee: read(EPayrollImportColumn.UnionFee),
  advanceDeduction: read(EPayrollImportColumn.AdvanceDeduction),
  otherDeduction: read(EPayrollImportColumn.OtherDeduction),
});

const findAmountFaults = (
  column: TPayrollImportAmountColumn,
  cell: TSheetCell,
): IPayrollImportSkipReason[] => {
  const reading = readAmount(cell);
  if (reading.dong === null && reading.digitCount !== null) {
    return [
      {
        code: EPayrollImportSkipReason.AmountTooLong,
        field: column,
        params: { digitCount: reading.digitCount, maxDigits: JOURNAL_AMOUNT_MAX_DIGITS },
      },
    ];
  }
  // The salary is the one amount a row cannot do without: an empty cell is one of 0.
  const isLacking = column === EPayrollImportColumn.Salary && reading.dong === 0;
  return reading.dong === null || isLacking
    ? [{ code: EPayrollImportSkipReason.AmountInvalid, field: column }]
    : [];
};

export const readPayrollRow = ({ lineNo, cellOf }: IPayrollSheetRow): IPayrollRow => ({
  lineNo,
  employeeCode: readText(cellOf(EPayrollImportColumn.EmployeeCode)),
  salaryMonth: readMonth(cellOf(EPayrollImportColumn.SalaryMonth)),
  salaryMonthText: readText(cellOf(EPayrollImportColumn.SalaryMonth)),
  amounts: mapAmountColumns((column) => readAmount(cellOf(column)).dong ?? 0),
  amountFaults: PAYROLL_IMPORT_AMOUNT_COLUMNS.flatMap((column) =>
    findAmountFaults(column, cellOf(column)),
  ),
  expenseAccountCode: readText(cellOf(EPayrollImportColumn.ExpenseAccount)),
  departmentCode: readText(cellOf(EPayrollImportColumn.Department)),
});

/** Bảng 4.16a row 9: what is left of the pay once everything is held back. */
const expectedNetPay = (amounts: TPayrollColumnTotals): number =>
  amounts.salary +
  amounts.allowance -
  amounts.employeeSocialInsurance -
  amounts.employeeHealthInsurance -
  amounts.employeeUnemploymentInsurance -
  amounts.personalIncomeTax -
  amounts.advanceDeduction -
  amounts.otherDeduction;

/**
 * How many other rows of its code a row names: were all 5,000 rows of a file of one code, naming
 * every other one would fill the memory.
 */
const NAMED_TWINS_MAX = 10;

/** `lineNosOfCode`: every row of the same code, this one too. */
const findEmployeeReasons = (
  { employeeCode, lineNo }: IPayrollRow,
  { employees, paid }: IPayrollCatalogues,
  lineNosOfCode: readonly number[],
): IPayrollImportSkipReason[] => {
  const field = EPayrollImportColumn.EmployeeCode;
  if (employeeCode === '') {
    return [{ code: EPayrollImportSkipReason.EmployeeCodeMissing, field }];
  }
  const reasons: IPayrollImportSkipReason[] = [];
  const employee = employees.get(employeeCode);
  if (employee === undefined) {
    reasons.push({ code: EPayrollImportSkipReason.EmployeeNotFound, field });
  }
  if (lineNosOfCode.length > 1) {
    const named = lineNosOfCode.slice(0, NAMED_TWINS_MAX + 1).filter((other) => other !== lineNo);
    reasons.push({
      code: EPayrollImportSkipReason.EmployeeDuplicate,
      field,
      params: {
        lineNos: named.slice(0, NAMED_TWINS_MAX).map(String),
        rowCount: lineNosOfCode.length,
      },
    });
  }
  const paidReason = employee === undefined ? undefined : paid.get(employee.id);
  if (paidReason !== undefined) {
    reasons.push({ code: paidReason, field });
  }
  return reasons;
};

const findMonthReasons = (
  { salaryMonth, salaryMonthText }: IPayrollRow,
  selectedMonth: string,
): IPayrollImportSkipReason[] => {
  const field = EPayrollImportColumn.SalaryMonth;
  if (salaryMonthText === '') {
    return [{ code: EPayrollImportSkipReason.MonthMissing, field }];
  }
  if (salaryMonth === null) {
    const params = { salaryMonth: salaryMonthText };
    return [{ code: EPayrollImportSkipReason.MonthInvalid, field, params }];
  }
  return salaryMonth === selectedMonth
    ? []
    : [
        {
          code: EPayrollImportSkipReason.MonthMismatch,
          field,
          params: { salaryMonth, selectedMonth },
        },
      ];
};

/** The net pay is not compared with amounts that cannot be read. */
const findAmountReasons = ({ amountFaults, amounts }: IPayrollRow): IPayrollImportSkipReason[] => {
  const expected = expectedNetPay(amounts);
  return amountFaults.length > 0 || amounts.netPay === expected
    ? amountFaults
    : [
        {
          code: EPayrollImportSkipReason.NetPayMismatch,
          field: EPayrollImportColumn.NetPay,
          params: { netPay: amounts.netPay, expected },
        },
      ];
};

const findAccountReasons = (
  { expenseAccountCode }: IPayrollRow,
  { expenseAccounts }: IPayrollCatalogues,
): IPayrollImportSkipReason[] => {
  const field = EPayrollImportColumn.ExpenseAccount;
  if (expenseAccountCode === '') {
    return [{ code: EPayrollImportSkipReason.ExpenseAccountMissing, field }];
  }
  return expenseAccounts.has(expenseAccountCode)
    ? []
    : [
        {
          code: EPayrollImportSkipReason.ExpenseAccountInvalid,
          field,
          params: { accountCode: expenseAccountCode },
        },
      ];
};

/** 2j, 2k: neither keeps the row out; its draft waits for the department before it is posted. */
const findMark = (
  { departmentCode }: IPayrollRow,
  departmentId: string | null,
  { code, requiresDepartment }: IPayrollExpenseAccount,
): IPayrollRowMark | null => {
  if (departmentId !== null) {
    return null;
  }
  if (departmentCode !== '') {
    return { code: EPayrollImportMarkCode.DepartmentInvalid, params: { departmentCode } };
  }
  return requiresDepartment
    ? { code: EPayrollImportMarkCode.DepartmentRequired, params: { accountCode: code } }
    : null;
};

const findLineNosByCode = (rows: readonly IPayrollRow[]): Map<string, number[]> => {
  const lineNos = new Map<string, number[]>();
  for (const { employeeCode, lineNo } of rows) {
    const found = lineNos.get(employeeCode);
    if (found === undefined) {
      lineNos.set(employeeCode, [lineNo]);
    } else {
      found.push(lineNo);
    }
  }
  return lineNos;
};

/**
 * QT-82 d: a row with anything wrong is left out, everything wrong with it said at once, and the
 * others are taken in. Two rows of one code are both left out: which one holds is not for Finny to
 * say (2c).
 */
export const checkPayrollRows = (
  rows: readonly IPayrollRow[],
  salaryMonth: string,
  catalogues: IPayrollCatalogues,
): IPayrollRowCheck => {
  const lineNosByCode = findLineNosByCode(rows);
  const check: IPayrollRowCheck = { skipped: [], taken: [] };
  for (const row of rows) {
    const { lineNo, employeeCode, amounts } = row;
    const reasons = [
      ...findEmployeeReasons(row, catalogues, lineNosByCode.get(employeeCode) ?? []),
      ...findMonthReasons(row, salaryMonth),
      ...findAmountReasons(row),
      ...findAccountReasons(row, catalogues),
    ];
    const employee = catalogues.employees.get(employeeCode);
    const expenseAccount = catalogues.expenseAccounts.get(row.expenseAccountCode);
    if (reasons.length > 0 || employee === undefined || expenseAccount === undefined) {
      const jobTitle = employee?.jobTitle ?? null;
      check.skipped.push({ lineNo, employeeCode, jobTitle, reasons });
      continue;
    }
    const departmentId = catalogues.departmentIds.get(row.departmentCode) ?? null;
    check.taken.push({
      lineNo,
      employee: { id: employee.id, code: employee.code },
      expenseAccount,
      departmentId,
      mark: findMark(row, departmentId, expenseAccount),
      amounts,
    });
  }
  return check;
};

/** Two rows of one code are one employee; a row without a code is one too. */
export const countSkippedEmployees = (
  skipped: readonly Pick<IPayrollImportSkippedEmployee, 'employeeCode'>[],
): number => {
  const codes = skipped.map(({ employeeCode }) => employeeCode).filter((code) => code !== '');
  return new Set(codes).size + skipped.length - codes.length;
};

/** "Tổng theo cột của tệp": over the employees taken in. */
export const sumPayrollColumns = (
  rows: readonly Pick<IPayrollTakenRow, 'amounts'>[],
): TPayrollColumnTotals =>
  mapAmountColumns((column) => rows.reduce((sum, { amounts }) => sum + amounts[column], 0));
