import { TPayrollColumnTotals } from '@finny/shared';
import {
  composePayrollDescription,
  composePayrollEntry,
  IPayrollEntryTargets,
  readBookedAmounts,
  TPayrollAccount,
  TPayrollAccounts,
} from './payroll-import-entry.rules';
import { IPayrollTakenRow } from './payroll-import-row.rules';

/** Row NV012 of P5-S1. */
const AMOUNTS: TPayrollColumnTotals = {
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
};

const rowOf = (
  over: Partial<TPayrollColumnTotals> = {},
  expenseCode = '6421',
): IPayrollTakenRow => ({
  lineNo: 2,
  employee: { id: 'nv012', code: 'NV012' },
  expenseAccount: { id: `tk-${expenseCode}`, code: expenseCode, requiresDepartment: false },
  departmentId: 'kt',
  mark: null,
  amounts: { ...AMOUNTS, ...over },
});

/** An account as FIN-02 loads it, or with the boxes ticked on it changed since. */
const accountOf = (
  code: string,
  {
    requiresEmployee,
    tracksPartner,
  }: Pick<TPayrollAccount, 'requiresEmployee' | 'tracksPartner'> = {
    requiresEmployee: ['141', '3341'].includes(code),
    tracksPartner: code === '1388',
  },
): TPayrollAccount => ({ id: `tk-${code}`, code, requiresEmployee, tracksPartner });

/** The boxes as the form starts with them, but for the ones chosen. */
const targetsWith = (chosen: Partial<TPayrollAccounts> = {}): IPayrollEntryTargets => ({
  accounts: {
    payableAccountId: accountOf('3341'),
    socialInsuranceAccountId: accountOf('3383'),
    healthInsuranceAccountId: accountOf('3384'),
    unemploymentInsuranceAccountId: accountOf('3386'),
    unionFeeAccountId: accountOf('3382'),
    incomeTaxAccountId: accountOf('3335'),
    advanceAccountId: accountOf('141'),
    otherReceivableAccountId: accountOf('1388'),
    ...chosen,
  },
  expenseItemId: 'luong',
});

const targets = targetsWith();

/** `[account, debit, credit, contra accounts]` of each line. */
const linesOf = (row: IPayrollTakenRow, to = targets) =>
  composePayrollEntry(row, to).lines.map(
    ({ accountId, debit, credit, contraAccountText }) =>
      [accountId.slice(3), debit, credit, contraAccountText] as const,
  );

describe('the entry of an employee ("Sinh bút toán" of UC 4.16)', () => {
  it('P5-S1: writes the 13 lines of NV012, 28,920,000 in all', () => {
    const { lines, expenseLineNos, totalAmount } = composePayrollEntry(rowOf(), targets);
    expect(totalAmount.toFixed()).toBe('28920000');
    expect(expenseLineNos).toEqual([1, 9]);
    expect(lines.map(({ lineNo }) => lineNo)).toEqual(lines.map((_line, index) => index + 1));
    expect(linesOf(rowOf()).map(([account, debit, credit]) => [account, debit, credit])).toEqual([
      ['6421', 22_000_000, 0],
      ['3341', 0, 22_000_000],
      ['3341', 2_100_000, 0],
      ['3383', 0, 1_600_000],
      ['3384', 0, 300_000],
      ['3386', 0, 200_000],
      ['3341', 120_000, 0],
      ['3335', 0, 120_000],
      ['6421', 4_700_000, 0],
      ['3383', 0, 3_500_000],
      ['3384', 0, 600_000],
      ['3386', 0, 200_000],
      ['3382', 0, 400_000],
    ]);
  });

  it('puts the advance and the other deduction between the insurance and the tax', () => {
    const lines = linesOf(rowOf({ advanceDeduction: 1_000_000, otherDeduction: 200_000 }));
    expect(lines.slice(6, 12).map(([account, debit, credit]) => [account, debit, credit])).toEqual([
      ['3341', 1_000_000, 0],
      ['141', 0, 1_000_000],
      ['3341', 200_000, 0],
      ['1388', 0, 200_000],
      ['3341', 120_000, 0],
      ['3335', 0, 120_000],
    ]);
  });

  it('makes no line of an amount of 0', () => {
    const nothingHeld = {
      employeeSocialInsurance: 0,
      employeeHealthInsurance: 0,
      employeeUnemploymentInsurance: 0,
      personalIncomeTax: 0,
      companySocialInsurance: 0,
      companyHealthInsurance: 0,
      companyUnemploymentInsurance: 0,
      unionFee: 0,
    };
    expect(linesOf(rowOf(nothingHeld))).toEqual([
      ['6421', 22_000_000, 0, '3341'],
      ['3341', 0, 22_000_000, '6421'],
    ]);
    expect(linesOf(rowOf({ ...nothingHeld, employeeHealthInsurance: 1 }))).toHaveLength(4);
  });

  it('names the employee on 3341, 141 and 1388, the department and the item on the expense', () => {
    const { lines } = composePayrollEntry(
      rowOf({ advanceDeduction: 1, otherDeduction: 1 }),
      targets,
    );
    for (const { accountId, employeeId, departmentId, expenseItemId } of lines) {
      const isOwed = ['tk-3341', 'tk-141', 'tk-1388'].includes(accountId);
      const isExpense = accountId === 'tk-6421';
      expect({ accountId, employeeId, departmentId, expenseItemId }).toEqual({
        accountId,
        employeeId: isOwed ? 'nv012' : null,
        departmentId: isExpense ? 'kt' : null,
        expenseItemId: isExpense ? 'luong' : null,
      });
    }
  });

  it.each([
    ['nothing', { requiresEmployee: false, tracksPartner: false }, null],
    ['"Bắt buộc nhân viên"', { requiresEmployee: true, tracksPartner: false }, 'nv012'],
    ['"Theo dõi đối tượng công nợ"', { requiresEmployee: false, tracksPartner: true }, 'nv012'],
  ])(
    'BA-Q-093: with %s ticked on their accounts, the deductions name %s',
    (_ticked, flags, employeeId) => {
      const { lines } = composePayrollEntry(
        rowOf({ advanceDeduction: 1, otherDeduction: 1 }),
        targetsWith({
          advanceAccountId: accountOf('141', flags),
          otherReceivableAccountId: accountOf('1388', flags),
        }),
      );
      const named = lines.map((line) => [line.accountId, line.employeeId]);
      expect(named).toContainEqual(['tk-141', employeeId]);
      expect(named).toContainEqual(['tk-1388', employeeId]);
    },
  );

  it('names the employee on the account chosen for the pay as on any other of the eight', () => {
    const namedOn = (account: TPayrollAccount) =>
      composePayrollEntry(rowOf(), targetsWith({ payableAccountId: account }))
        .lines.filter(({ accountId }) => accountId === account.id)
        .map(({ employeeId }) => employeeId);
    expect(namedOn(accountOf('3341'))).toEqual(['nv012', 'nv012', 'nv012']);
    expect(namedOn(accountOf('3348', { requiresEmployee: false, tracksPartner: false }))).toEqual([
      null,
      null,
      null,
    ]);
  });

  it('writes to the accounts chosen, on lines of their own when two boxes hold the same one', () => {
    const insurance = accountOf('33831');
    const chosen = targetsWith({
      socialInsuranceAccountId: insurance,
      healthInsuranceAccountId: insurance,
      unemploymentInsuranceAccountId: insurance,
    });
    const lines = linesOf(rowOf(), chosen);
    expect(lines.slice(2, 6).map(([account, debit, credit]) => [account, debit, credit])).toEqual([
      ['3341', 2_100_000, 0],
      ['33831', 0, 1_600_000],
      ['33831', 0, 300_000],
      ['33831', 0, 200_000],
    ]);
    // Every account of the other side, each once (QT-16).
    expect(lines[0]?.[3]).toBe('3335, 3341, 3382, 33831');
  });

  it('tells the expense of the row from a box that holds the same account', () => {
    const row = rowOf({ advanceDeduction: 1_000_000 }, '141');
    const { lines, expenseLineNos } = composePayrollEntry(row, targets);
    expect(
      lines
        .filter(({ accountId }) => accountId === 'tk-141')
        .map(({ lineNo, debit, credit, employeeId, departmentId }) => [
          lineNo,
          debit,
          credit,
          employeeId,
          departmentId,
        ]),
    ).toEqual([
      [1, 22_000_000, 0, null, 'kt'],
      [8, 0, 1_000_000, 'nv012', null],
      [11, 4_700_000, 0, null, 'kt'],
    ]);
    expect(expenseLineNos).toEqual([1, 11]);
  });

  it('says the pay of which month it is, and not whose', () => {
    expect(composePayrollDescription('2025-07')).toBe('Lương tháng 07/2025');
  });
});

describe('readBookedAmounts: an import made before v0.4.0', () => {
  const bookedOf = (over: Partial<TPayrollColumnTotals>) =>
    readBookedAmounts(
      linesOf(rowOf(over)).map(([accountCode, debit, credit]) => ({ accountCode, debit, credit })),
    );

  it('works out of the lines what the file said, but for the salary and the allowance', () => {
    expect(bookedOf({})).toEqual({
      salary: null,
      allowance: null,
      employeeInsurance: 2_100_000,
      personalIncomeTax: 120_000,
      netPay: 19_780_000,
    });
  });

  it('keeps what the employee gives back out of the insurance', () => {
    expect(bookedOf({ advanceDeduction: 1_000_000, otherDeduction: 200_000 })).toMatchObject({
      employeeInsurance: 2_100_000,
      personalIncomeTax: 120_000,
      netPay: 18_580_000,
    });
  });
});
