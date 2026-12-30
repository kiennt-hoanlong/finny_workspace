import { ECompanyRole, EJournalEntryOrigin } from '@finny/shared';
import {
  canSeePayroll,
  IMaskableLine,
  isPayrollLine,
  maskEntryDescription,
  maskPayrollLines,
  payOriginOf,
} from './journal-payroll.rules';

const { Manual, PayrollImport, SourceDocument } = EJournalEntryOrigin;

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

describe('payOriginOf (QT-59 d)', () => {
  it.each([
    ['an entry made by hand', Manual, null, Manual],
    ['an entry of a payroll import', PayrollImport, null, PayrollImport],
    ['the reversal of an entry made by hand', Manual, Manual, Manual],
    ['the reversal of an entry of a payroll import', Manual, PayrollImport, PayrollImport],
    ['the reversal of an entry of another module', Manual, SourceDocument, SourceDocument],
  ])('%s', (_case, origin, reversed, expected) => {
    const reversesEntry = reversed === null ? null : { origin: reversed };

    expect(payOriginOf({ origin, reversesEntry })).toBe(expected);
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
