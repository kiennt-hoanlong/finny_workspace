import {
  computeBookDong,
  computeLineRate,
  EAccountDueDateSource,
  EExchangeRateType,
  isOverForeignBalance,
} from '@finny/shared';
import { IJournalLineContext, normalizeLine, TNormalizableLine } from './journal-line.rules';

const FULL_LINE: TNormalizableLine = {
  pairNo: null,
  accountId: 'account',
  debit: 0,
  credit: 25_000_000,
  partnerId: 'partner',
  employeeId: 'employee',
  departmentId: 'department',
  expenseItemId: 'item',
  projectId: 'project',
  projectItemId: 'project-item',
  fundSourceId: 'fund',
  dueDate: '2027-02-14',
  foreignAmount: '1000.00',
  rateType: EExchangeRateType.Book,
  description: '  Trả tiền hàng ',
};

const USD_BANK_ACCOUNT: IJournalLineContext = {
  entryCurrency: 'USD',
  tracksForeignCurrency: true,
  tracksFundSource: true,
  fundSourceCurrency: 'USD',
  isProjectCost: false,
  dueDateSource: null,
};

const EXPENSE_IN_DONG: IJournalLineContext = {
  entryCurrency: 'VND',
  tracksForeignCurrency: false,
  tracksFundSource: false,
  fundSourceCurrency: 'VND',
  isProjectCost: false,
  dueDateSource: null,
};

// `packages/shared` runs no tests of its own: what the form and the server both work out is tested
// here.
describe('computeLineRate ("Loại tiền và tỷ giá của dòng ngoại tệ")', () => {
  it.each([
    ['1000.00', 25_400_500, '25400.500000'],
    ['1000.00', 25_450_000, '25450.000000'],
    ['1000', 25_400_000, '25400.000000'],
    ['1000.5', 25_413_701, '25401.000500'],
    // Half up at the seventh decimal: 0.0000005 and 0.0000004999…
    ['2000000.00', 1, '0.000001'],
    ['2000000.01', 1, '0.000000'],
    ['3', 20, '6.666667'],
    // The largest amounts of a line, beyond what a JavaScript number holds.
    ['0.01', 9_999_999_999_999, '999999999999900.000000'],
    ['9999999999999999.99', 9_999_999_999_999, '0.001000'],
  ])('%s for %d dong is %s', (foreignAmount, dong, rate) => {
    expect(computeLineRate(foreignAmount, dong)).toBe(rate);
  });

  it.each([
    [null, 25_400_000],
    ['0', 25_400_000],
    ['0.00', 25_400_000],
    ['1000.00', 0],
  ])('has no rate for %s and %d dong', (foreignAmount, dong) => {
    expect(computeLineRate(foreignAmount, dong)).toBeNull();
  });
});

describe('computeBookDong (UC 4.2, field 11)', () => {
  it.each([
    ['600.00', '25400.000000', 15_240_000],
    ['500', '25500.000000', 12_750_000],
    ['1000.50', '25401', 25_413_701],
    // Half up to the dong: 12706850.25 goes down, 0.5 goes up.
    ['500.25', '25401', 12_706_850],
    ['0.01', '50.000000', 1],
    ['999999999999.99', '1.000001', 1_000_001_000_000],
  ])('%s at %s is %d dong', (foreignAmount, rate, dong) => {
    expect(computeBookDong(foreignAmount, rate)).toBe(dong);
  });
});

describe('isOverForeignBalance (UC 4.2, 5e)', () => {
  it.each([
    ['500.00', '200.00', true],
    ['200.01', '200.00', true],
    ['200', '200.00', false],
    ['0.01', '0.00', true],
    ['0.01', '-10.00', true],
  ])('%s out of %s: %s', (foreignAmount, foreignBalance, isOver) => {
    expect(isOverForeignBalance(foreignAmount, { foreignBalance })).toBe(isOver);
  });
});

describe('normalizeLine (UC 4.2 step 5)', () => {
  it('empties what an expense account in dong has no use for, and keeps who it is about', () => {
    expect(normalizeLine(FULL_LINE, EXPENSE_IN_DONG)).toEqual({
      ...FULL_LINE,
      projectId: null,
      projectItemId: null,
      fundSourceId: null,
      dueDate: null,
      foreignAmount: null,
      lineExchangeRate: null,
      rateType: null,
      description: 'Trả tiền hàng',
    });
  });

  it('keeps the dong as typed and works the rate out of them', () => {
    expect(normalizeLine(FULL_LINE, USD_BANK_ACCOUNT)).toMatchObject({
      debit: 0,
      credit: 25_000_000,
      foreignAmount: '1000.00',
      lineExchangeRate: '25000.000000',
      rateType: EExchangeRateType.Book,
      fundSourceId: 'fund',
    });
    expect(
      normalizeLine({ ...FULL_LINE, debit: 25_400_500, credit: 0 }, USD_BANK_ACCOUNT),
    ).toMatchObject({ debit: 25_400_500, credit: 0, lineExchangeRate: '25400.500000' });
  });

  it.each(['0', null])('has no rate for a foreign amount of %j, saved as 0', (foreignAmount) => {
    const line = { ...FULL_LINE, debit: 1_200_000, credit: 0, foreignAmount };

    expect(normalizeLine(line, USD_BANK_ACCOUNT)).toMatchObject({
      debit: 1_200_000,
      credit: 0,
      foreignAmount: '0',
      lineExchangeRate: null,
    });
  });

  it('leaves the dong of a line with both sides filled, for the check to refuse', () => {
    expect(normalizeLine({ ...FULL_LINE, debit: 1 }, USD_BANK_ACCOUNT)).toMatchObject({
      debit: 1,
      credit: 25_000_000,
    });
  });

  it('empties the currency of a line whose account does not follow it: only its dong count', () => {
    const expense = { ...USD_BANK_ACCOUNT, tracksForeignCurrency: false };

    expect(normalizeLine(FULL_LINE, expense)).toMatchObject({
      credit: 25_000_000,
      foreignAmount: null,
      lineExchangeRate: null,
      rateType: null,
    });
  });

  it.each([
    ['the currency of the entry', 'USD', 'fund'],
    ['dong', 'VND', 'fund'],
    ['another currency', 'EUR', null],
  ])('takes a fund source in %s', (_case, fundSourceCurrency, fundSourceId) => {
    expect(normalizeLine(FULL_LINE, { ...USD_BANK_ACCOUNT, fundSourceCurrency }).fundSourceId).toBe(
      fundSourceId,
    );
  });

  it('keeps the project only with the item "Chi phí cho dự án" (QT-14a e)', () => {
    const projectCost = { ...EXPENSE_IN_DONG, isProjectCost: true };

    expect(normalizeLine(FULL_LINE, projectCost)).toMatchObject({
      projectId: 'project',
      projectItemId: 'project-item',
    });
    expect(normalizeLine({ ...FULL_LINE, projectId: null }, projectCost).projectItemId).toBeNull();
  });

  it.each([
    [EAccountDueDateSource.PaymentTermReceivable, true],
    [EAccountDueDateSource.PaymentTermPayable, true],
    [EAccountDueDateSource.PaymentTermManual, true],
    [EAccountDueDateSource.AllocationSchedule, false],
    [EAccountDueDateSource.LoanRepaymentSchedule, false],
    [EAccountDueDateSource.TermDepositList, false],
    [null, false],
  ] as const)(
    'keeps the due date of an account whose source is %s: %s',
    (dueDateSource, isKept) => {
      expect(normalizeLine(FULL_LINE, { ...EXPENSE_IN_DONG, dueDateSource }).dueDate).toBe(
        isKept ? '2027-02-14' : null,
      );
    },
  );
});
