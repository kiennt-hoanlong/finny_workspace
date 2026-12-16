import { EExchangeRateType } from '@finny/shared';
import {
  IJournalLineContext,
  normalizeLine,
  TNormalizableLine,
  toDong,
} from './journal-line.rules';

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
  lineExchangeRate: '25400',
  rateType: EExchangeRateType.Book,
  rateBankId: 'bank',
  exchangeRateId: 'rate',
  rateOverrideReason: 'Theo sổ phụ ngân hàng',
  description: '  Trả tiền hàng ',
};

const USD_BANK_ACCOUNT: IJournalLineContext = {
  entryCurrency: 'USD',
  accountCode: '1122',
  tracksForeignCurrency: true,
  tracksFundSource: true,
  fundSourceCurrency: 'USD',
  isProjectCost: false,
};

const EXPENSE_IN_DONG: IJournalLineContext = {
  entryCurrency: 'VND',
  accountCode: '6427',
  tracksForeignCurrency: false,
  tracksFundSource: false,
  fundSourceCurrency: 'VND',
  isProjectCost: false,
};

describe('toDong (QT-15 i, QT-03 e)', () => {
  it.each([
    ['1000.00', '25400', 25_400_000],
    ['1000.50', '25401', 25_413_701],
    ['500.25', '25401', 12_706_850],
    ['999999999999.99', '1.000001', 1_000_001_000_000],
  ])('%s at %s is %d dong', (amount, rate, dong) => {
    expect(toDong(amount, rate)).toBe(dong);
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
      rateBankId: null,
      exchangeRateId: null,
      rateOverrideReason: null,
      description: 'Trả tiền hàng',
    });
  });

  it('works the dong of a foreign line out again, on the side it is on', () => {
    expect(normalizeLine(FULL_LINE, USD_BANK_ACCOUNT)).toMatchObject({
      debit: 0,
      credit: 25_400_000,
      foreignAmount: '1000.00',
      fundSourceId: 'fund',
    });
  });

  it('keeps the dong typed for a revaluation, whose foreign amount is 0 (QT-15 h)', () => {
    const line = { ...FULL_LINE, debit: 1_200_000, credit: 0, foreignAmount: '0' };

    expect(normalizeLine(line, USD_BANK_ACCOUNT)).toMatchObject({ debit: 1_200_000, credit: 0 });
  });

  it('leaves a line with both sides filled as it is, for the check to refuse', () => {
    expect(normalizeLine({ ...FULL_LINE, debit: 1 }, USD_BANK_ACCOUNT)).toMatchObject({
      debit: 1,
      credit: 25_000_000,
    });
  });

  it('keeps the kind of rate on a line whose account does not follow the currency (QT-15 g)', () => {
    const line = { ...FULL_LINE, rateType: EExchangeRateType.Advance };
    const revenue = { ...USD_BANK_ACCOUNT, accountCode: '5111', tracksForeignCurrency: false };

    expect(normalizeLine(line, revenue)).toMatchObject({
      foreignAmount: null,
      rateType: EExchangeRateType.Advance,
      lineExchangeRate: '25400',
      credit: 25_000_000,
      rateOverrideReason: null,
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
    ['131', true],
    ['3311', true],
    ['1388', true],
    ['13881', true],
    ['244', true],
    ['3388', true],
    ['1381', false],
    ['3383', false],
    ['1121', false],
  ])('account %s has a due date: %s', (accountCode, isKept) => {
    expect(normalizeLine(FULL_LINE, { ...EXPENSE_IN_DONG, accountCode }).dueDate).toBe(
      isKept ? '2027-02-14' : null,
    );
  });
});
