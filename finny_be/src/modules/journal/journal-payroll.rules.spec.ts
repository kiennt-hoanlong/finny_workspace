import { ECompanyRole, EJournalEntryOrigin } from '@finny/shared';
import {
  canSeePayroll,
  hidesPay,
  IMaskableLine,
  isPayrollLine,
  maskDescriptionOf,
  maskEntryDescription,
  maskPayrollLines,
  payMonthOf,
  payOriginOf,
} from './journal-payroll.rules';

const { Manual, PayrollImport } = EJournalEntryOrigin;

/** The salary months of two payroll imports. */
const JULY = new Date('2025-07-01T00:00:00.000Z');
const AUGUST = new Date('2025-08-01T00:00:00.000Z');

interface ITestLine extends IMaskableLine {
  foreignAmount: string | null;
  description: string | null;
}

const compose = (overrides: Partial<ITestLine> & { code: string }): ITestLine => {
  const { code, ...rest } = overrides;
  return {
    entryId: 'entry-1',
    entryOrigin: Manual,
    lineNo: 1,
    account: { id: `account-${code}`, code, name: `Tài khoản ${code}` },
    isPayrollItem: false,
    debit: 0,
    credit: 0,
    employeeId: null,
    contraAccountText: '',
    foreignAmount: null,
    description: null,
    ...rest,
  };
};

/** Two people paid on one entry, and an expense that has nothing to do with it. */
const PAYROLL_EXPENSE = compose({
  code: '6421',
  lineNo: 1,
  debit: 50,
  isPayrollItem: true,
  contraAccountText: '334',
});
const OTHER_EXPENSE = compose({
  code: '6427',
  lineNo: 2,
  debit: 7,
  employeeId: 'an',
  contraAccountText: '334',
});
const PAY_OF_AN = compose({
  code: '3341',
  lineNo: 3,
  credit: 30,
  employeeId: 'an',
  contraAccountText: '6421, 6427',
  foreignAmount: '12.00',
  description: 'Lương của An',
});
const PAY_OF_BINH = compose({
  code: '3341',
  lineNo: 4,
  credit: 27,
  employeeId: 'binh',
  contraAccountText: '6421',
});
const LINES = [PAYROLL_EXPENSE, OTHER_EXPENSE, PAY_OF_AN, PAY_OF_BINH];

describe('canSeePayroll (QT-59 d)', () => {
  it.each([
    [ECompanyRole.Accountant, true],
    [ECompanyRole.ChiefAccountant, true],
    [ECompanyRole.Ceo, true],
    [ECompanyRole.Hr, true],
    [ECompanyRole.ReportViewer, false],
    [ECompanyRole.Manager, false],
  ])('%s: %s', (role, expected) => {
    expect(canSeePayroll([role])).toBe(expected);
  });

  it('takes one such role among several', () => {
    expect(canSeePayroll([ECompanyRole.ReportViewer, ECompanyRole.Accountant])).toBe(true);
    expect(canSeePayroll([])).toBe(false);
  });
});

describe('payOriginOf, hidesPay (QT-59 d)', () => {
  it.each([
    ['an entry made by hand', Manual, null, false],
    ['an entry of a payroll import', PayrollImport, null, true],
    ['an entry made from one of a payroll import', Manual, JULY, true],
  ])('%s', (_case, origin, payrollSourceMonth, isAboutPay) => {
    const entry = { origin, payrollSourceMonth };

    expect(payOriginOf(entry)).toBe(isAboutPay ? PayrollImport : Manual);
    expect(hidesPay(entry, { canSeePayroll: false })).toBe(isAboutPay);
    expect(hidesPay(entry, { canSeePayroll: true })).toBe(false);
  });
});

describe('payMonthOf (QT-59 d)', () => {
  it.each([
    ['the month of its import', null, { salaryMonth: JULY }, JULY],
    ['the month of what it was made from', AUGUST, null, AUGUST],
    ['none when it is about no pay', null, null, null],
  ])('%s', (_case, payrollSourceMonth, payrollImport, expected) => {
    expect(payMonthOf({ payrollSourceMonth, payrollImport })).toBe(expected);
  });
});

describe('isPayrollLine (QT-59 d)', () => {
  it.each([
    ['an account of 334', Manual, '3341', false, true],
    ['the payroll item on any account', Manual, '6421', true, true],
    ['an advance taken back on a payroll import', PayrollImport, '141', false, true],
    ['an advance on an entry made by hand', Manual, '141', false, false],
    ['another payable', Manual, '3383', false, false],
  ])('%s', (_case, entryOrigin, accountCode, isPayrollItem, expected) => {
    expect(isPayrollLine({ entryOrigin, accountCode, isPayrollItem })).toBe(expected);
  });
});

describe('maskPayrollLines (QT-59 d, D-13)', () => {
  const hidden = { canSeePayroll: false };

  it('leaves the lines alone for who may see pay', () => {
    expect(maskPayrollLines(LINES, { canSeePayroll: true })).toEqual(
      LINES.map((line) => ({ isPayrollTotal: false, line })),
    );
  });

  it('gives one total per account, without a name, a description or a foreign amount', () => {
    expect(maskPayrollLines(LINES, hidden)).toEqual([
      {
        isPayrollTotal: true,
        total: {
          entryId: 'entry-1',
          lineNo: 1,
          account: PAYROLL_EXPENSE.account,
          debit: 50,
          credit: 0,
          contraAccountText: '334',
        },
      },
      { isPayrollTotal: false, line: OTHER_EXPENSE },
      {
        isPayrollTotal: true,
        total: {
          entryId: 'entry-1',
          lineNo: 3,
          account: PAY_OF_AN.account,
          debit: 0,
          credit: 57,
          contraAccountText: '6421, 6427',
        },
      },
    ]);
  });

  it('keeps the totals whole under an employee filter, and filters the other lines', () => {
    const filtered = maskPayrollLines(LINES, { ...hidden, employeeId: 'binh' });

    expect(filtered).toEqual(
      maskPayrollLines(LINES, hidden).filter(({ isPayrollTotal }) => isPayrollTotal),
    );
  });

  it('applies the employee filter to every line for who may see pay', () => {
    expect(maskPayrollLines(LINES, { canSeePayroll: true, employeeId: 'binh' })).toEqual([
      { isPayrollTotal: false, line: PAY_OF_BINH },
    ]);
  });

  it('keeps entries, and the two sides of an account, apart', () => {
    const rows = maskPayrollLines(
      [
        compose({ code: '3341', lineNo: 1, credit: 10 }),
        compose({ code: '3341', lineNo: 2, debit: 4 }),
        compose({ code: '3341', lineNo: 1, credit: 10, entryId: 'entry-2' }),
      ],
      hidden,
    );

    expect(rows.map((row) => row.isPayrollTotal && [row.total.debit, row.total.credit])).toEqual([
      [0, 10],
      [4, 0],
      [0, 10],
    ]);
  });
});

describe('maskEntryDescription', () => {
  it.each(['Lương tháng 07/2025 NV012', 'Lương tháng 07/2025 của Nguyễn Thị Hoa'])(
    'hides one of a payroll import that may name its employee: %s',
    (description) => {
      const entry = { origin: PayrollImport, description };

      expect(maskEntryDescription(entry, { canSeePayroll: false })).toBeNull();
      expect(maskEntryDescription(entry, { canSeePayroll: true })).toBe(description);
      expect(maskEntryDescription({ ...entry, origin: Manual }, { canSeePayroll: false })).toBe(
        description,
      );
    },
  );

  it('shows everyone the one the import writes, which names nobody', () => {
    const entry = { origin: PayrollImport, description: 'Lương tháng 07/2025' };

    expect(maskEntryDescription(entry, { canSeePayroll: false })).toBe(entry.description);
  });
});

describe('maskDescriptionOf', () => {
  const ofJuly = { origin: Manual, payrollSourceMonth: JULY };

  it.each([
    ['Trả lại lương cho chị Hoa', 'Lương tháng 07/2025'],
    ['Trả lại chị Hoa: Lương tháng 08/2025', 'Lương tháng 07/2025'],
    ['Lương tháng 13/2025 NV012', 'Lương tháng 07/2025'],
    // A copy that pays the month after says so, and still names nobody.
    ['Lương tháng 08/2025 NV012', 'Lương tháng 08/2025'],
    ['Lương tháng 08/2025: chị Hoa', 'Lương tháng 08/2025'],
    // And so does the reversal of that copy, whose description starts with "Đảo".
    ['Đảo BT-2025-00007: Lương tháng 08/2025 NV012', 'Lương tháng 08/2025'],
    ['Đảo BT-2025-00001: Trả lương cho chị Hoa', 'Lương tháng 07/2025'],
  ])('reads as the import writes it on what is made from a payroll entry: %s', (typed, shown) => {
    const entry = { ...ofJuly, description: typed };

    expect(maskDescriptionOf(entry, { canSeePayroll: false })).toBe(shown);
    expect(maskDescriptionOf(entry, { canSeePayroll: true })).toBe(typed);
  });

  it('leaves one that names nobody as it was typed', () => {
    const entry = { ...ofJuly, description: 'Lương tháng 08/2025' };

    expect(maskDescriptionOf(entry, { canSeePayroll: false })).toBe('Lương tháng 08/2025');
  });

  it('does with any other entry as `maskEntryDescription` does', () => {
    const named = { payrollSourceMonth: null, description: 'Lương tháng 07/2025 NV012' };

    expect(
      [PayrollImport, Manual].map((origin) =>
        maskDescriptionOf({ ...named, origin }, { canSeePayroll: false }),
      ),
    ).toEqual([null, named.description]);
  });
});
