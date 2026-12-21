import {
  EPayrollFileIssueCode,
  EPayrollImportColumn,
  EPayrollImportSkipReason,
  JOURNAL_AMOUNT_MAX,
} from '@finny/shared';
import readXlsxFile from 'read-excel-file/node';
import {
  checkPayrollRows,
  IPayrollCatalogues,
  IPayrollFileRow,
  isPayrollExpenseCode,
  PAYROLL_FILE_MAX_ROWS,
  readPayrollRows,
  sumPayrollColumns,
  TSheetCell,
} from './payroll-import-file.rules';
import { composePayrollTemplate, PAYROLL_TEMPLATE_COLUMNS } from './payroll-import-template';

const HEADER = PAYROLL_TEMPLATE_COLUMNS.map(({ header }) => header);

/** Row NV012 of P5-S1, in the order of the template. */
const NV012: TSheetCell[] = [
  'NV012',
  '07/2025',
  20_000_000,
  2_000_000,
  1_600_000,
  300_000,
  200_000,
  120_000,
  19_780_000,
  '6421',
  3_500_000,
  600_000,
  200_000,
  400_000,
  null,
  null,
  null,
];

/** The row above with some cells changed. */
const cellsOf = (over: Partial<Record<EPayrollImportColumn, TSheetCell>>): TSheetCell[] =>
  PAYROLL_TEMPLATE_COLUMNS.map(({ column }, index) =>
    column in over ? over[column] : NV012[index],
  );

const read = (...rows: TSheetCell[][]): IPayrollFileRow[] => {
  const found = readPayrollRows([{ data: [HEADER, ...rows] }]);
  if (found === null) throw new Error('the rows are those of the template');
  return found;
};

const employeeOf = (
  code: string,
  over: Partial<{ resignationDate: string; rehireDate: string }> = {},
) =>
  [
    code,
    {
      id: `id-${code}`,
      code,
      jobTitle: 'Kế toán',
      resignationDate: null,
      rehireDate: null,
      ...over,
    },
  ] as const;

const catalogues: IPayrollCatalogues = {
  employees: new Map([
    employeeOf('NV012'),
    employeeOf('NV015'),
    employeeOf('NV030', { resignationDate: '2025-06-30' }),
    employeeOf('NV031', { resignationDate: '2025-07-15' }),
    employeeOf('NV032', { resignationDate: '2025-05-31', rehireDate: '2025-07-20' }),
    employeeOf('NV033', { resignationDate: '2025-05-31', rehireDate: '2025-08-01' }),
  ]),
  expenseAccounts: new Map([
    ['6421', { id: 'id-6421', code: '6421', requiresDepartment: false }],
    ['6411', { id: 'id-6411', code: '6411', requiresDepartment: true }],
  ]),
  departmentIds: new Map([['KT', 'id-KT']]),
};

const check = (...rows: TSheetCell[][]) => checkPayrollRows(read(...rows), '2025-07', catalogues);

describe('payroll file: which files are the template (UC 4.16, 2a)', () => {
  const rowsOf = (header: TSheetCell[], ...rows: TSheetCell[][]) =>
    readPayrollRows([{ data: [header, ...rows] }]);

  it('reads the template Finny gives, which has no row', async () => {
    const sheets = await readXlsxFile(await composePayrollTemplate());
    expect(sheets).toHaveLength(1);
    expect(sheets[0]?.data[0]).toEqual([
      'Mã nhân viên*',
      'Tháng lương*',
      'Lương*',
      'Phụ cấp',
      'BHXH nhân viên',
      'BHYT nhân viên',
      'BHTN nhân viên',
      'Thuế TNCN',
      'Thực lĩnh*',
      'Tài khoản chi phí*',
      'BHXH công ty',
      'BHYT công ty',
      'BHTN công ty',
      'Kinh phí công đoàn',
      'Tạm ứng trừ lương',
      'Khoản trừ khác',
      'Phòng ban',
    ]);
    expect(readPayrollRows(sheets)).toEqual([]);
  });

  it('finds the columns by name, moved, with the accents of a Mac, among others', () => {
    const header = [...HEADER]
      .reverse()
      .map((name) => `  ${name.toUpperCase()} * `.normalize('NFD'));
    const rows = rowsOf(['Ghi chú', ...header], ['x', ...[...NV012].reverse()]);
    expect(rows).toEqual(read(NV012));
  });

  it.each([
    ['a required column is missing', HEADER.filter((name) => name !== 'Lương')],
    ['an optional column is missing', HEADER.filter((name) => name !== 'BHXH công ty')],
    ['a column is there twice', [...HEADER, 'Lương']],
    ['the first row is no header', NV012],
  ])('refuses the file when %s', (_case, header) => {
    expect(rowsOf(header, NV012)).toBeNull();
  });

  it('refuses a workbook without a sheet, without a row, or with two sheets', () => {
    const sheet = { data: [HEADER, NV012] };
    expect(readPayrollRows([])).toBeNull();
    expect(readPayrollRows([{ data: [] }])).toBeNull();
    expect(readPayrollRows([sheet, sheet])).toBeNull();
  });

  it('takes 5,000 rows, the blank ones not counted, and no more', () => {
    const rows = Array.from({ length: PAYROLL_FILE_MAX_ROWS }, () => NV012);
    expect(rowsOf(HEADER, [null, ' '], ...rows)).toHaveLength(PAYROLL_FILE_MAX_ROWS);
    expect(rowsOf(HEADER, ...rows, NV012)).toBeNull();
  });
});

describe('payroll file: the cells', () => {
  it('numbers the rows as Excel does, the blank ones left out', () => {
    expect(read(NV012, [], [null, '  '], NV012).map(({ lineNo }) => lineNo)).toEqual([2, 5]);
  });

  it.each([
    ['07/2025', '2025-07', '07/2025'],
    ['7/2025', '2025-07', '7/2025'],
    [new Date('2025-07-01T00:00:00Z'), '2025-07', '07/2025'],
    ['2025-07', null, '2025-07'],
    ['13/2025', null, '13/2025'],
    [null, null, ''],
  ])('reads the month %p as %p', (cell, month, text) => {
    const [row] = read(cellsOf({ salaryMonth: cell }));
    expect(row).toMatchObject({ salaryMonth: month, salaryMonthText: text });
  });

  it('reads codes Excel holds as numbers as text', () => {
    const [row] = read(cellsOf({ expenseAccount: 6421, employeeCode: 12 }));
    expect(row).toMatchObject({ expenseAccountCode: '6421', employeeCode: '12' });
  });

  it.each([
    [2_000_000, 2_000_000],
    ['2000000', 2_000_000],
    [1_600_000.0000000002, 1_600_000],
    [null, 0],
    ['', 0],
    [JOURNAL_AMOUNT_MAX, JOURNAL_AMOUNT_MAX],
  ])('takes the amount %p as %p', (cell, amount) => {
    const [row] = read(cellsOf({ allowance: cell }));
    expect(row).toMatchObject({ invalidColumns: [], amounts: { allowance: amount } });
  });

  it.each([[-1], [0.5], ['2.000.000'], ['x'], [true], [JOURNAL_AMOUNT_MAX + 1]])(
    'refuses the amount %p',
    (cell) => {
      expect(read(cellsOf({ allowance: cell }))[0]?.invalidColumns).toEqual(['allowance']);
    },
  );

  it('asks for a salary above 0 and a net pay, which may be 0', () => {
    expect(read(cellsOf({ salary: 0, netPay: null }))[0]?.invalidColumns).toEqual([
      'salary',
      'netPay',
    ]);
    expect(read(cellsOf({ netPay: 0 }))[0]?.invalidColumns).toEqual([]);
  });

  it.each(['154', '6421', '641', '622'])('takes %s as an expense account', (code) => {
    expect(isPayrollExpenseCode(code)).toBe(true);
  });

  it.each(['', '334', '627', '1331'])('does not take %p as an expense account', (code) => {
    expect(isPayrollExpenseCode(code)).toBe(false);
  });
});

describe('payroll file: the check of every row (QT-82 d)', () => {
  it('takes a good row in', () => {
    const { issues, skipped, taken } = check(cellsOf({ department: 'KT' }));
    expect({ issues, skipped }).toEqual({ issues: [], skipped: [] });
    expect(taken).toEqual([
      expect.objectContaining({
        employee: { id: 'id-NV012', code: 'NV012' },
        expenseAccount: { id: 'id-6421', code: '6421', requiresDepartment: false },
        departmentId: 'id-KT',
      }),
    ]);
  });

  it('names everything wrong at once, in the order of the file', () => {
    const { issues } = check(
      cellsOf({ salaryMonth: '06/2025', netPay: 19_000_000 }),
      cellsOf({ salary: -1, allowance: 'x', expenseAccount: '334' }),
      cellsOf({ employeeCode: 'NV015', expenseAccount: '6411' }),
      cellsOf({ employeeCode: 'NV031', department: 'XX' }),
    );
    expect(issues).toEqual([
      {
        code: EPayrollFileIssueCode.MonthMismatch,
        lineNo: 2,
        field: 'salaryMonth',
        params: { salaryMonth: '06/2025', selectedMonth: '2025-07' },
      },
      {
        code: EPayrollFileIssueCode.NetPayMismatch,
        lineNo: 2,
        field: 'netPay',
        params: { netPay: 19_000_000, expected: 19_780_000 },
      },
      {
        code: EPayrollFileIssueCode.EmployeeDuplicate,
        lineNo: 3,
        field: 'employeeCode',
        params: { employeeCode: 'NV012', firstLineNo: 2 },
      },
      // The net pay is not compared with amounts that cannot be read.
      {
        code: EPayrollFileIssueCode.AmountInvalid,
        lineNo: 3,
        field: 'salary',
        params: { columns: ['salary', 'allowance'] },
      },
      {
        code: EPayrollFileIssueCode.ExpenseAccountInvalid,
        lineNo: 3,
        field: 'expenseAccount',
        params: { accountCode: '334' },
      },
      {
        code: EPayrollFileIssueCode.DepartmentRequired,
        lineNo: 4,
        field: 'department',
        params: { accountCode: '6411' },
      },
      {
        code: EPayrollFileIssueCode.DepartmentInvalid,
        lineNo: 5,
        field: 'department',
        params: { departmentCode: 'XX' },
      },
    ]);
  });

  it('leaves out who has no record or was gone before the month, whatever their row says', () => {
    const { issues, skipped, taken } = check(
      cellsOf({}),
      cellsOf({ employeeCode: 'NV099', salary: 'x', expenseAccount: '1' }),
      cellsOf({ employeeCode: '' }),
      cellsOf({ employeeCode: 'NV030' }),
      cellsOf({ employeeCode: 'NV031' }),
      cellsOf({ employeeCode: 'NV032' }),
      cellsOf({ employeeCode: 'NV033' }),
    );
    const { EmployeeNotFound, EmployeeResigned } = EPayrollImportSkipReason;
    expect(issues).toEqual([]);
    expect(skipped).toEqual([
      { lineNo: 3, employeeCode: 'NV099', jobTitle: null, reason: EmployeeNotFound },
      { lineNo: 4, employeeCode: '', jobTitle: null, reason: EmployeeNotFound },
      { lineNo: 5, employeeCode: 'NV030', jobTitle: 'Kế toán', reason: EmployeeResigned },
      { lineNo: 8, employeeCode: 'NV033', jobTitle: 'Kế toán', reason: EmployeeResigned },
    ]);
    expect(taken.map(({ employee }) => employee.code)).toEqual(['NV012', 'NV031', 'NV032']);
  });

  it('finds the same code twice even when its employee is left out', () => {
    const twice = cellsOf({ employeeCode: 'NV099' });
    expect(check(twice, twice).issues).toEqual([
      expect.objectContaining({ code: EPayrollFileIssueCode.EmployeeDuplicate, lineNo: 3 }),
    ]);
  });

  it('refuses a file nobody of which is imported', () => {
    const nothing = [{ code: EPayrollFileIssueCode.NothingToImport }];
    expect(check().issues).toEqual(nothing);
    expect(check(cellsOf({ employeeCode: 'NV099' })).issues).toEqual(nothing);
  });

  it('adds up the columns of the rows taken in only', () => {
    const { taken } = check(
      cellsOf({}),
      cellsOf({ employeeCode: 'NV015' }),
      cellsOf({ employeeCode: 'NV099' }),
    );
    expect(sumPayrollColumns(taken)).toEqual({
      salary: 40_000_000,
      allowance: 4_000_000,
      employeeSocialInsurance: 3_200_000,
      employeeHealthInsurance: 600_000,
      employeeUnemploymentInsurance: 400_000,
      personalIncomeTax: 240_000,
      netPay: 39_560_000,
      companySocialInsurance: 7_000_000,
      companyHealthInsurance: 1_200_000,
      companyUnemploymentInsurance: 400_000,
      unionFee: 800_000,
      advanceDeduction: 0,
      otherDeduction: 0,
    });
  });
});
