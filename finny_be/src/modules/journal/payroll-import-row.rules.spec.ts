import {
  EPayrollImportColumn,
  EPayrollImportMarkCode,
  EPayrollImportSkipReason,
  JOURNAL_AMOUNT_MAX_DIGITS,
} from '@finny/shared';
import { TSheetCell } from './payroll-import-cells';
import {
  checkPayrollRows,
  countSkippedEmployees,
  IPayrollCatalogues,
  readPayrollRow,
  sumPayrollColumns,
} from './payroll-import-row.rules';

/** Row NV012 of P5-S1. */
const NV012: Record<EPayrollImportColumn, TSheetCell> = {
  employeeCode: 'NV012',
  salaryMonth: '07/2025',
  salary: 20_000_000,
  allowance: 2_000_000,
  employeeSocialInsurance: 1_600_000,
  employeeHealthInsurance: 300_000,
  employeeUnemploymentInsurance: 200_000,
  personalIncomeTax: 120_000,
  netPay: 19_780_000,
  expenseAccount: '6421',
  companySocialInsurance: 3_500_000,
  companyHealthInsurance: 600_000,
  companyUnemploymentInsurance: 200_000,
  unionFee: 400_000,
  advanceDeduction: null,
  otherDeduction: null,
  department: null,
};

type TCells = Partial<Record<EPayrollImportColumn, TSheetCell>>;

const employeeOf = (code: string) =>
  [code, { id: `id-${code}`, code, jobTitle: 'Kế toán' }] as const;

const accountOf = (code: string, requiresDepartment: boolean) =>
  [code, { id: `id-${code}`, code, requiresDepartment }] as const;

const catalogues: IPayrollCatalogues = {
  employees: new Map(['NV012', 'NV015', 'NV031', 'NV032'].map(employeeOf)),
  paid: new Map([
    ['id-NV031', EPayrollImportSkipReason.EmployeeAlreadyPaid],
    ['id-NV032', EPayrollImportSkipReason.EntryReversed],
  ]),
  expenseAccounts: new Map([accountOf('6421', false), accountOf('6411', true)]),
  departmentIds: new Map([['KT', 'id-KT']]),
};

/** The rows of a file, each the one above with some cells changed. */
const check = (...rows: TCells[]) =>
  checkPayrollRows(
    rows.map((cells, index) =>
      readPayrollRow({
        lineNo: index + 2,
        cellOf: (column) => (column in cells ? cells[column] : NV012[column]),
      }),
    ),
    '2025-07',
    catalogues,
  );

const {
  EmployeeCodeMissing,
  EmployeeNotFound,
  EmployeeDuplicate,
  EmployeeAlreadyPaid,
  EntryReversed,
  MonthMissing,
  MonthInvalid,
  MonthMismatch,
  AmountInvalid,
  AmountTooLong,
  NetPayMismatch,
  ExpenseAccountMissing,
  ExpenseAccountInvalid,
} = EPayrollImportSkipReason;

describe('the rows of a payroll file (QT-82 d)', () => {
  it('takes a good row in, with the ids its codes name', () => {
    const { skipped, taken } = check({ department: 'KT' });
    expect(skipped).toEqual([]);
    expect(taken).toEqual([
      {
        lineNo: 2,
        employee: { id: 'id-NV012', code: 'NV012' },
        expenseAccount: { id: 'id-6421', code: '6421', requiresDepartment: false },
        departmentId: 'id-KT',
        mark: null,
        amounts: {
          salary: 20_000_000,
          allowance: 2_000_000,
          employeeSocialInsurance: 1_600_000,
          employeeHealthInsurance: 300_000,
          employeeUnemploymentInsurance: 200_000,
          personalIncomeTax: 120_000,
          netPay: 19_780_000,
          companySocialInsurance: 3_500_000,
          companyHealthInsurance: 600_000,
          companyUnemploymentInsurance: 200_000,
          unionFee: 400_000,
          advanceDeduction: 0,
          otherDeduction: 0,
        },
      },
    ]);
  });

  it('reads the codes Excel holds as numbers', () => {
    expect(check({ expenseAccount: 6421 }).taken).toHaveLength(1);
  });

  it.each([
    [
      'its employee code is empty',
      { employeeCode: ' ' },
      { code: EmployeeCodeMissing, field: 'employeeCode' },
    ],
    [
      'nobody has its code',
      { employeeCode: 'NV099' },
      { code: EmployeeNotFound, field: 'employeeCode' },
    ],
    [
      'its code is in other letters',
      { employeeCode: 'nv012' },
      { code: EmployeeNotFound, field: 'employeeCode' },
    ],
    [
      'its employee has pay of the month already (2i)',
      { employeeCode: 'NV031' },
      { code: EmployeeAlreadyPaid, field: 'employeeCode' },
    ],
    [
      'the entry of its employee was reversed (2i)',
      { employeeCode: 'NV032' },
      { code: EntryReversed, field: 'employeeCode' },
    ],
    ['its month is empty', { salaryMonth: null }, { code: MonthMissing, field: 'salaryMonth' }],
    [
      'its month is not written mm/yyyy',
      { salaryMonth: 'T7/2025' },
      { code: MonthInvalid, field: 'salaryMonth', params: { salaryMonth: 'T7/2025' } },
    ],
    [
      'its month is not the one chosen',
      { salaryMonth: '08/2025' },
      {
        code: MonthMismatch,
        field: 'salaryMonth',
        params: { salaryMonth: '2025-08', selectedMonth: '2025-07' },
      },
    ],
    ['its salary is empty', { salary: null }, { code: AmountInvalid, field: 'salary' }],
    ['its salary is 0', { salary: 0 }, { code: AmountInvalid, field: 'salary' }],
    ['an amount is negative', { allowance: -1 }, { code: AmountInvalid, field: 'allowance' }],
    [
      'an amount has too many digits',
      { unionFee: '1.000.000.000.000.000' },
      {
        code: AmountTooLong,
        field: 'unionFee',
        params: { digitCount: 16, maxDigits: JOURNAL_AMOUNT_MAX_DIGITS },
      },
    ],
    [
      'its net pay is not what the others come to',
      { netPay: 19_800_000 },
      {
        code: NetPayMismatch,
        field: 'netPay',
        params: { netPay: 19_800_000, expected: 19_780_000 },
      },
    ],
    [
      'its net pay is empty',
      { netPay: null },
      { code: NetPayMismatch, field: 'netPay', params: { netPay: 0, expected: 19_780_000 } },
    ],
    [
      'it has no expense account',
      { expenseAccount: '' },
      { code: ExpenseAccountMissing, field: 'expenseAccount' },
    ],
    [
      'its expense account cannot be used',
      { expenseAccount: '6429' },
      { code: ExpenseAccountInvalid, field: 'expenseAccount', params: { accountCode: '6429' } },
    ],
  ])('leaves a row out when %s, and takes the others in', (_case, cells: TCells, reason) => {
    const { skipped, taken } = check(cells, { employeeCode: 'NV015' });
    expect(skipped).toEqual([expect.objectContaining({ lineNo: 2, reasons: [reason] })]);
    expect(taken.map(({ employee }) => employee.code)).toEqual(['NV015']);
  });

  it('takes off the net pay what the employee gives back', () => {
    const over = { advanceDeduction: 1_000_000, otherDeduction: 200_000 };
    expect(check({ ...over, netPay: 18_580_000 }).skipped).toEqual([]);
    expect(check(over).skipped[0]?.reasons).toEqual([
      {
        code: NetPayMismatch,
        field: 'netPay',
        params: { netPay: 19_780_000, expected: 18_580_000 },
      },
    ]);
  });

  it('says everything wrong with a row at once, but no net pay from amounts it cannot read', () => {
    const { skipped } = check({
      employeeCode: 'NV099',
      salaryMonth: null,
      salary: 'x',
      allowance: -1,
      expenseAccount: '334',
    });
    expect(skipped).toEqual([
      {
        lineNo: 2,
        employeeCode: 'NV099',
        jobTitle: null,
        reasons: [
          { code: EmployeeNotFound, field: 'employeeCode' },
          { code: MonthMissing, field: 'salaryMonth' },
          { code: AmountInvalid, field: 'salary' },
          { code: AmountInvalid, field: 'allowance' },
          {
            code: ExpenseAccountInvalid,
            field: 'expenseAccount',
            params: { accountCode: '334' },
          },
        ],
      },
    ]);
  });
});

describe('rows of one employee code (2c)', () => {
  const twinsOf = (lineNos: string[], rowCount: number) => ({
    code: EmployeeDuplicate,
    field: 'employeeCode',
    params: { lineNos, rowCount },
  });

  it('are all left out, each naming the others', () => {
    const { skipped, taken } = check({}, { employeeCode: 'NV015' }, {}, {});
    expect(skipped).toEqual([
      { lineNo: 2, employeeCode: 'NV012', jobTitle: 'Kế toán', reasons: [twinsOf(['4', '5'], 3)] },
      { lineNo: 4, employeeCode: 'NV012', jobTitle: 'Kế toán', reasons: [twinsOf(['2', '5'], 3)] },
      { lineNo: 5, employeeCode: 'NV012', jobTitle: 'Kế toán', reasons: [twinsOf(['2', '4'], 3)] },
    ]);
    expect(taken.map(({ employee }) => employee.code)).toEqual(['NV015']);
  });

  it('are told so beside what else is wrong with them', () => {
    const twice = { employeeCode: 'NV099' };
    const { skipped } = check(twice, twice);
    expect(skipped.map(({ reasons }) => reasons.map(({ code }) => code))).toEqual([
      [EmployeeNotFound, EmployeeDuplicate],
      [EmployeeNotFound, EmployeeDuplicate],
    ]);
  });

  it('name ten others at most, however many there are', () => {
    const { skipped } = check(...Array.from({ length: 13 }, () => ({})));
    const firstTen = ['3', '4', '5', '6', '7', '8', '9', '10', '11', '12'];
    expect(skipped[0]?.reasons).toEqual([twinsOf(firstTen, 13)]);
    expect(skipped[12]?.reasons).toEqual([twinsOf(['2', ...firstTen.slice(0, 9)], 13)]);
  });

  it('are none when the code is empty', () => {
    const blank = { employeeCode: '' };
    const { skipped } = check(blank, blank);
    expect(skipped.flatMap(({ reasons }) => reasons.map(({ code }) => code))).toEqual([
      EmployeeCodeMissing,
      EmployeeCodeMissing,
    ]);
  });
});

describe('the department of a row (2j, 2k)', () => {
  it.each([
    [
      'none, on an account that asks for one',
      { expenseAccount: '6411' },
      'DepartmentRequired',
      { accountCode: '6411' },
    ],
    ['one not in use', { department: 'KTX' }, 'DepartmentInvalid', { departmentCode: 'KTX' }],
    [
      'one not in use, on an account that asks for one',
      { expenseAccount: '6411', department: 'KTX' },
      'DepartmentInvalid',
      { departmentCode: 'KTX' },
    ],
  ] as const)('marks the row and takes it in: %s', (_case, cells: TCells, code, params) => {
    const { skipped, taken } = check(cells);
    expect(skipped).toEqual([]);
    expect(taken).toEqual([
      expect.objectContaining({
        departmentId: null,
        mark: { code: EPayrollImportMarkCode[code], params },
      }),
    ]);
  });

  it('is not asked for by every account', () => {
    expect(check({}).taken).toEqual([expect.objectContaining({ departmentId: null, mark: null })]);
  });
});

describe('what an import counts', () => {
  it('counts the employees left out: rows of one code once, each row without a code once', () => {
    const codes = ['NV099', 'NV012', 'NV012', '', ''];
    expect(countSkippedEmployees(codes.map((employeeCode) => ({ employeeCode })))).toBe(4);
    expect(countSkippedEmployees([])).toBe(0);
  });

  it('adds up the columns of the rows taken in only', () => {
    const { taken } = check({}, { employeeCode: 'NV015' }, { employeeCode: 'NV099' });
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
