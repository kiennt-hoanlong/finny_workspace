import {
  EPayrollFileIssueCode,
  EPayrollImportColumn,
  EPayrollImportSkipReason,
  IPayrollFileIssue,
  IPayrollImportSkippedEmployee,
  JOURNAL_AMOUNT_MAX,
  PAYROLL_IMPORT_AMOUNT_COLUMNS,
  TPayrollColumnTotals,
  TPayrollImportAmountColumn,
} from '@finny/shared';
import { firstOfMonth, lastOfMonth } from '../../common/rules/calendar';
import { PAYROLL_TEMPLATE_COLUMNS } from './payroll-import-template';

/** What a cell of an Excel sheet holds once read. A day is midnight UTC. */
export type TSheetCell = string | number | boolean | Date | null | undefined;
type TSheetRow = readonly TSheetCell[];

/** QT-82 c. */
export const PAYROLL_FILE_MAX_ROWS = 5_000;

/** Bảng 4.16a: the expense account is under one of these. */
const EXPENSE_ACCOUNT_ROOTS = ['154', '622', '641', '642'] as const;

export const isPayrollExpenseCode = (accountCode: string): boolean =>
  EXPENSE_ACCOUNT_ROOTS.some((root) => accountCode.startsWith(root));

/** A row of the file, its cells read but nothing looked up yet. */
export interface IPayrollFileRow {
  /** As Excel numbers it: the header is row 1. */
  lineNo: number;
  employeeCode: string;
  /** `YYYY-MM`, or `null` when the cell holds no month. */
  salaryMonth: string | null;
  /** The month as the user sees it in Excel. */
  salaryMonthText: string;
  /** 0 for an empty cell that may be empty, and for one of `invalidColumns`. */
  amounts: TPayrollColumnTotals;
  invalidColumns: TPayrollImportAmountColumn[];
  expenseAccountCode: string;
  /** Empty when the file gives none. */
  departmentCode: string;
}

export interface IPayrollEmployee {
  id: string;
  code: string;
  jobTitle: string | null;
  resignationDate: string | null;
  rehireDate: string | null;
}

export interface IPayrollExpenseAccount {
  id: string;
  code: string;
  requiresDepartment: boolean;
}

/** What the codes of the file name at the company, by code. */
export interface IPayrollCatalogues {
  employees: ReadonlyMap<string, IPayrollEmployee>;
  /** Only the ones a line may be written to. */
  expenseAccounts: ReadonlyMap<string, IPayrollExpenseAccount>;
  /** The ids of the departments in use. */
  departmentIds: ReadonlyMap<string, string>;
}

/** A row whose employee gets an entry. */
export interface IPayrollTakenRow {
  employee: Pick<IPayrollEmployee, 'id' | 'code'>;
  expenseAccount: IPayrollExpenseAccount;
  departmentId: string | null;
  amounts: TPayrollColumnTotals;
}

export interface IPayrollFileCheck {
  /** Any of them refuses the whole file. */
  issues: IPayrollFileIssue[];
  skipped: IPayrollImportSkippedEmployee[];
  taken: IPayrollTakenRow[];
}

/** Excel on a Mac may save accents apart from their letter; two spaces look like one. */
const tidy = (text: string): string => text.normalize('NFC').replace(/\s+/g, ' ').trim();

const toMonthText = (month: string): string => `${month.slice(5, 7)}/${month.slice(0, 4)}`;

const readText = (cell: TSheetCell): string => {
  if (cell === null || cell === undefined) return '';
  // Excel turns "07/2025" into the first day of the month.
  if (cell instanceof Date) return toMonthText(cell.toISOString());
  return tidy(String(cell));
};

const isBlankCell = (cell: TSheetCell): boolean => readText(cell) === '';

const MONTH_TEXT = /^(0?[1-9]|1[0-2])\/(\d{4})$/;

const readMonth = (cell: TSheetCell): string | null => {
  if (cell instanceof Date) return cell.toISOString().slice(0, 7);
  const [, month, year] = MONTH_TEXT.exec(readText(cell)) ?? [];
  return month === undefined || year === undefined ? null : `${year}-${month.padStart(2, '0')}`;
};

/** A formula such as `=C2*8%` may leave this much of a dong behind. */
const FLOAT_NOISE = 1e-6;

/** Whole dong, not negative; `null` for anything else. An empty cell is 0. */
const readAmount = (cell: TSheetCell): number | null => {
  if (isBlankCell(cell)) return 0;
  const value = typeof cell === 'string' && /^\d+$/.test(cell.trim()) ? Number(cell) : cell;
  if (typeof value !== 'number') return null;
  const dong = Math.round(value);
  return Math.abs(value - dong) < FLOAT_NOISE && dong >= 0 && dong <= JOURNAL_AMOUNT_MAX
    ? dong
    : null;
};

const normalizeHeader = (text: string): string =>
  tidy(text)
    .replace(/\s*\*$/, '')
    .toLocaleLowerCase('vi');

const COLUMN_BY_HEADER = new Map(
  PAYROLL_TEMPLATE_COLUMNS.map(({ column, header }) => [normalizeHeader(header), column]),
);

/**
 * Where each column stands, by its name: the user may move columns, or add their own. `null` when a
 * column of the template is missing, an optional one too (a renamed "BHXH công ty" would drop its
 * amounts without a word), or named twice.
 */
const placeColumns = (header: TSheetRow): Map<EPayrollImportColumn, number> | null => {
  const places = new Map<EPayrollImportColumn, number>();
  for (const [index, cell] of header.entries()) {
    const column = COLUMN_BY_HEADER.get(normalizeHeader(readText(cell)));
    if (column === undefined) continue;
    if (places.has(column)) return null;
    places.set(column, index);
  }
  return places.size === PAYROLL_TEMPLATE_COLUMNS.length ? places : null;
};

const mapAmounts = (
  read: (column: TPayrollImportAmountColumn) => number,
): TPayrollColumnTotals => ({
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

const readRow = (
  lineNo: number,
  cellOf: (column: EPayrollImportColumn) => TSheetCell,
): IPayrollFileRow => {
  const isInvalid = (column: TPayrollImportAmountColumn): boolean => {
    const amount = readAmount(cellOf(column));
    if (amount === null) return true;
    // The two amounts a row cannot do without. A net pay of 0 is one, an empty cell is not.
    if (column === EPayrollImportColumn.Salary) return amount === 0;
    return column === EPayrollImportColumn.NetPay && isBlankCell(cellOf(column));
  };
  return {
    lineNo,
    employeeCode: readText(cellOf(EPayrollImportColumn.EmployeeCode)),
    salaryMonth: readMonth(cellOf(EPayrollImportColumn.SalaryMonth)),
    salaryMonthText: readText(cellOf(EPayrollImportColumn.SalaryMonth)),
    amounts: mapAmounts((column) => readAmount(cellOf(column)) ?? 0),
    invalidColumns: PAYROLL_IMPORT_AMOUNT_COLUMNS.filter(isInvalid),
    expenseAccountCode: readText(cellOf(EPayrollImportColumn.ExpenseAccount)),
    departmentCode: readText(cellOf(EPayrollImportColumn.Department)),
  };
};

/**
 * The rows of a payroll file, rows without a value left out; `null` when it is not the template
 * (UC 4.16, 2a): not one sheet, too many rows, a column missing.
 */
export const readPayrollRows = (
  sheets: readonly { data: readonly TSheetRow[] }[],
): IPayrollFileRow[] | null => {
  const [sheet] = sheets;
  if (sheet === undefined || sheets.length !== 1) return null;
  const [header, ...body] = sheet.data;
  const places = header === undefined ? null : placeColumns(header);
  if (places === null) return null;
  const rows = body
    .map((cells, index) => ({ cells, lineNo: index + 2 }))
    .filter(({ cells }) => !cells.every(isBlankCell));
  if (rows.length > PAYROLL_FILE_MAX_ROWS) return null;
  return rows.map(({ cells, lineNo }) =>
    readRow(lineNo, (column) => cells[places.get(column) ?? -1]),
  );
};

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

/** Gone before the month began and not back by its end: nothing to pay them for. */
const isGoneBefore = (
  { resignationDate, rehireDate }: IPayrollEmployee,
  salaryMonth: string,
): boolean => {
  const firstDay = firstOfMonth(salaryMonth);
  const isBack = rehireDate !== null && rehireDate <= lastOfMonth(firstDay);
  return resignationDate !== null && resignationDate < firstDay && !isBack;
};

const findAmountIssues = (row: IPayrollFileRow): IPayrollFileIssue[] => {
  const { lineNo, invalidColumns, amounts } = row;
  const [field] = invalidColumns;
  if (field !== undefined) {
    return [
      {
        code: EPayrollFileIssueCode.AmountInvalid,
        lineNo,
        field,
        params: { columns: invalidColumns },
      },
    ];
  }
  const expected = expectedNetPay(amounts);
  return amounts.netPay === expected
    ? []
    : [
        {
          code: EPayrollFileIssueCode.NetPayMismatch,
          lineNo,
          field: EPayrollImportColumn.NetPay,
          params: { netPay: amounts.netPay, expected },
        },
      ];
};

const findAccountIssues = (
  { lineNo, expenseAccountCode, departmentCode }: IPayrollFileRow,
  { expenseAccounts, departmentIds }: IPayrollCatalogues,
): IPayrollFileIssue[] => {
  const account = expenseAccounts.get(expenseAccountCode);
  const issues: IPayrollFileIssue[] = [];
  if (account === undefined) {
    issues.push({
      code: EPayrollFileIssueCode.ExpenseAccountInvalid,
      lineNo,
      field: EPayrollImportColumn.ExpenseAccount,
      params: { accountCode: expenseAccountCode },
    });
  }
  if (departmentCode !== '' && !departmentIds.has(departmentCode)) {
    issues.push({
      code: EPayrollFileIssueCode.DepartmentInvalid,
      lineNo,
      field: EPayrollImportColumn.Department,
      params: { departmentCode },
    });
  }
  if (departmentCode === '' && account?.requiresDepartment === true) {
    issues.push({
      code: EPayrollFileIssueCode.DepartmentRequired,
      lineNo,
      field: EPayrollImportColumn.Department,
      params: { accountCode: expenseAccountCode },
    });
  }
  return issues;
};

/** The first row that has each code. */
const findFirstRows = (rows: readonly IPayrollFileRow[]): Map<string, number> => {
  const firstRows = new Map<string, number>();
  for (const { employeeCode, lineNo } of rows) {
    if (employeeCode !== '' && !firstRows.has(employeeCode)) firstRows.set(employeeCode, lineNo);
  }
  return firstRows;
};

/**
 * QT-82 d: every row checked, everything wrong answered at once, in the order of the file. A row
 * whose employee has no record at the company, or was gone before the month, is left out instead and
 * its other cells are not looked at (design 4.16 bước 4; the specification refuses the file, M-23).
 */
export const checkPayrollRows = (
  rows: readonly IPayrollFileRow[],
  salaryMonth: string,
  catalogues: IPayrollCatalogues,
): IPayrollFileCheck => {
  const firstRows = findFirstRows(rows);
  const check: IPayrollFileCheck = { issues: [], skipped: [], taken: [] };
  for (const row of rows) {
    const { lineNo, employeeCode, amounts } = row;
    const firstLineNo = firstRows.get(employeeCode);
    if (firstLineNo !== undefined && firstLineNo !== lineNo) {
      check.issues.push({
        code: EPayrollFileIssueCode.EmployeeDuplicate,
        lineNo,
        field: EPayrollImportColumn.EmployeeCode,
        params: { employeeCode, firstLineNo },
      });
    }
    const employee = catalogues.employees.get(employeeCode);
    if (employee === undefined || isGoneBefore(employee, salaryMonth)) {
      check.skipped.push({
        lineNo,
        employeeCode,
        jobTitle: employee?.jobTitle ?? null,
        reason:
          employee === undefined
            ? EPayrollImportSkipReason.EmployeeNotFound
            : EPayrollImportSkipReason.EmployeeResigned,
      });
      continue;
    }
    if (row.salaryMonth !== salaryMonth) {
      check.issues.push({
        code: EPayrollFileIssueCode.MonthMismatch,
        lineNo,
        field: EPayrollImportColumn.SalaryMonth,
        params: { salaryMonth: row.salaryMonthText, selectedMonth: salaryMonth },
      });
    }
    check.issues.push(...findAmountIssues(row), ...findAccountIssues(row, catalogues));
    const expenseAccount = catalogues.expenseAccounts.get(row.expenseAccountCode);
    if (expenseAccount !== undefined) {
      check.taken.push({
        employee: { id: employee.id, code: employee.code },
        expenseAccount,
        departmentId: catalogues.departmentIds.get(row.departmentCode) ?? null,
        amounts,
      });
    }
  }
  if (check.taken.length === 0 && check.issues.length === 0) {
    check.issues.push({ code: EPayrollFileIssueCode.NothingToImport });
  }
  return check;
};

/** "Tổng theo cột của tệp": over the employees taken in. */
export const sumPayrollColumns = (rows: readonly IPayrollTakenRow[]): TPayrollColumnTotals =>
  mapAmounts((column) => rows.reduce((sum, { amounts }) => sum + amounts[column], 0));
