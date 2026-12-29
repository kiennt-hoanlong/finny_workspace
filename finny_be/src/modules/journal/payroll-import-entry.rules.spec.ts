import { TPayrollColumnTotals } from '@finny/shared';
import { composeCycle } from './journal-numbering.rules';
import {
  composePayrollDescription,
  composePayrollDocumentNumbers,
  composePayrollEntry,
  PAYROLL_ACCOUNT_CODES,
} from './payroll-import-entry.rules';
import { IPayrollTakenRow } from './payroll-import-file.rules';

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

const rowOf = (over: Partial<TPayrollColumnTotals> = {}): IPayrollTakenRow => ({
  employee: { id: 'nv012', code: 'NV012' },
  expenseAccount: { id: 'tk-6421', code: '6421', requiresDepartment: false },
  departmentId: 'kt',
  amounts: { ...AMOUNTS, ...over },
});

const targets = {
  accountIds: new Map(PAYROLL_ACCOUNT_CODES.map((code) => [code, `tk-${code}`])),
  expenseItemId: 'luong',
};

/** `[account, debit, credit, contra accounts]` of each line. */
const linesOf = (row: IPayrollTakenRow) =>
  composePayrollEntry(row, targets).lines.map(
    ({ accountId, debit, credit, contraAccountText }) =>
      [accountId.slice(3), debit, credit, contraAccountText] as const,
  );

describe('the entry of an employee (Bảng 4.16b)', () => {
  it('P5-S1: writes the 13 lines of NV012, 28,920,000 in all', () => {
    const { lines, totalAmount } = composePayrollEntry(rowOf(), targets);
    expect(totalAmount.toFixed()).toBe('28920000');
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

  it('says whose pay of which month it is', () => {
    expect(composePayrollDescription('2025-07', 'NV012')).toBe('Lương tháng 07/2025 NV012');
  });
});

describe('the document numbers of an import (M-01)', () => {
  const cycle = composeCycle(null, '2025-07-31', {
    id: '2025',
    year: 2025,
    startDate: '2025-01-01',
    endDate: '2025-12-31',
  });

  it('go on from the last one, passing over those typed', () => {
    const typed = new Set(['PKT-2025-00004', 'PC-07']);
    expect(composePayrollDocumentNumbers(3, cycle, 2, typed)).toEqual([
      'PKT-2025-00003',
      'PKT-2025-00005',
      'PKT-2025-00006',
    ]);
    expect(composePayrollDocumentNumbers(0, cycle, 2, typed)).toEqual([]);
  });
});
