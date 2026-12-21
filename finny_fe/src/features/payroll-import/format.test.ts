import { EPayrollFileIssueCode, EPayrollImportColumn } from '@finny/shared';

import {
  composeFileIssueParams,
  formatSalaryMonth,
  isCatchUpMonth,
  listFaultyColumns,
  parseSalaryMonth,
} from './format';

describe('formatSalaryMonth', () => {
  it('writes a salary month as the books write the month of a period', () => {
    expect(formatSalaryMonth('2026-09')).toBe('09/2026');
    expect(formatSalaryMonth('2025-12')).toBe('12/2025');
  });
});

describe('parseSalaryMonth', () => {
  it('reads a month typed with or without its leading zero', () => {
    expect(parseSalaryMonth('09/2026')).toBe('2026-09');
    expect(parseSalaryMonth(' 9/2026 ')).toBe('2026-09');
    expect(parseSalaryMonth('12/2026')).toBe('2026-12');
  });

  it.each(['', '13/2026', '00/2026', '09/26', '2026-09', '09/2026/1', 'chín/2026'])(
    'takes "%s" for no month',
    (text) => {
      expect(parseSalaryMonth(text)).toBeNull();
    },
  );
});

describe('isCatchUpMonth', () => {
  const range = { from: '2025-07-01', to: '2026-12-31' };

  it('holds the first and the last month of the range', () => {
    expect(isCatchUpMonth('2025-07', range)).toBe(true);
    expect(isCatchUpMonth('2026-12', range)).toBe(true);
  });

  it('leaves out the months before and after it', () => {
    expect(isCatchUpMonth('2025-06', range)).toBe(false);
    expect(isCatchUpMonth('2027-01', range)).toBe(false);
  });
});

describe('listFaultyColumns', () => {
  const { Allowance, NetPay, Salary } = EPayrollImportColumn;

  it('gives the column an issue names', () => {
    expect(
      listFaultyColumns({ code: EPayrollFileIssueCode.NetPayMismatch, field: NetPay }),
    ).toEqual([NetPay]);
  });

  it('gives every column at fault where the backend lists them, the ones it knows', () => {
    expect(
      listFaultyColumns({
        code: EPayrollFileIssueCode.AmountInvalid,
        field: Salary,
        params: { columns: [Salary, Allowance, 'bonus'] },
      }),
    ).toEqual([Salary, Allowance]);
  });

  it('gives none for an issue of the whole file', () => {
    expect(listFaultyColumns({ code: EPayrollFileIssueCode.TemplateMismatch })).toEqual([]);
  });
});

describe('composeFileIssueParams', () => {
  it('quotes the row, the amounts as the books write them and the chosen month', () => {
    expect(
      composeFileIssueParams({
        code: EPayrollFileIssueCode.NetPayMismatch,
        lineNo: 1234,
        params: { netPay: 19_800_000, expected: 19_780_000 },
      }),
    ).toMatchObject({ line: '1234', netPay: '19.800.000', expected: '19.780.000' });
    expect(
      composeFileIssueParams({
        code: EPayrollFileIssueCode.MonthMismatch,
        lineNo: 3,
        params: { salaryMonth: '08/2026', selectedMonth: '2026-09' },
      }),
    ).toMatchObject({ line: '3', salaryMonth: '08/2026', selectedMonth: '09/2026' });
    expect(
      composeFileIssueParams({
        code: EPayrollFileIssueCode.EmployeeDuplicate,
        lineNo: 5,
        params: { employeeCode: 'NV-0001', firstLineNo: 2 },
      }),
    ).toMatchObject({ line: '5', employeeCode: 'NV-0001', firstLine: '2' });
  });

  it('quotes nothing for an issue of the whole file', () => {
    expect(composeFileIssueParams({ code: EPayrollFileIssueCode.TemplateMismatch })).toMatchObject({
      line: '',
      employeeCode: '',
    });
  });
});
