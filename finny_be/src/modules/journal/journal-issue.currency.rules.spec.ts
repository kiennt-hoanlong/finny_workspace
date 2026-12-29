import {
  EExchangeRateType,
  EJournalIssueCode,
  EJournalIssueSeverity,
  EJournalLineDimension,
} from '@finny/shared';
import { findCurrencyIssues, ICurrencyIssueCheck } from './journal-issue.currency.rules';
import { TLineIssue } from './journal-issue.reference.rules';
import { composeDimensionIssue } from './journal-issue.requirement.rules';

const { Error: ERROR } = EJournalIssueSeverity;
const { Actual, Book, Advance, Contract } = EExchangeRateType;
const { ForeignAmount, RateType } = EJournalLineDimension;

type TAccount = ICurrencyIssueCheck['account'];
type TLine = ICurrencyIssueCheck['line'];

/** Kept in the currency: a bank account in dollars, a foreign supplier. */
const CASH: TAccount = { code: '1122', tracksForeignCurrency: true, requiresCashSource: true };
const PAYABLE: TAccount = { ...CASH, code: '331', requiresCashSource: false };
/** Kept in dong, though the chart was loaded with "Theo dõi nguyên tệ" on. */
const DONG_CASH: TAccount = { ...CASH, code: '1121' };
const EXPENSE: TAccount = {
  code: '6427',
  tracksForeignCurrency: false,
  requiresCashSource: false,
};
const REVALUATION: TAccount = { ...EXPENSE, code: '4131' };

const LINE: TLine = {
  debit: 25_400_000,
  credit: 0,
  foreignAmount: '1000.00',
  rateType: Actual,
};
const DONG_ONLY: Partial<TLine> = { foreignAmount: null, rateType: null };

interface ICase extends Partial<Omit<ICurrencyIssueCheck, 'line'>> {
  line?: Partial<TLine>;
}

const find = ({ line, ...check }: ICase = {}): TLineIssue[] =>
  findCurrencyIssues({
    entryCurrency: 'USD',
    account: CASH,
    contraAccountCodes: ['6427'],
    isReversal: false,
    ...check,
    line: { ...LINE, ...line },
  });

const noForeignAmount = composeDimensionIssue(ForeignAmount, 'foreignAmount', '1122');
const noRateType = composeDimensionIssue(RateType, 'rateType', '1122');

describe('a line kept in the currency of the entry', () => {
  it('is right with its foreign amount, its dong and its kind of rate', () => {
    expect(find()).toEqual([]);
  });

  it.each([null, '0', '0.00'])('is asked for its foreign amount when it says %j', (amount) => {
    expect(find({ line: { foreignAmount: amount } })).toEqual([noForeignAmount]);
  });

  it('takes the smallest foreign amount', () => {
    expect(find({ line: { foreignAmount: '0.01' } })).toEqual([]);
  });

  it('is asked for its kind of rate', () => {
    expect(find({ line: { rateType: null } })).toEqual([noRateType]);
  });

  it('refuses the draft without its dong: no rate can be worked out (UC 4.2, 5a)', () => {
    expect(find({ line: { debit: 0 } })).toEqual([
      {
        code: EJournalIssueCode.LineDongMissing,
        severity: ERROR,
        params: { accountCode: '1122', foreignAmount: '1000.00', currencyCode: 'USD' },
      },
    ]);
  });

  it('says nothing of the dong while the foreign amount is missing too', () => {
    expect(find({ line: { debit: 0, foreignAmount: '0' } })).toEqual([noForeignAmount]);
  });
});

describe('a line in dong of a foreign-currency entry', () => {
  it.each([
    ['an expense', EXPENSE],
    ['a bank account in dong', DONG_CASH],
  ])('is asked for nothing of the currency: %s', (_case, account) => {
    expect(find({ account, line: DONG_ONLY })).toEqual([]);
  });
});

describe('the kind of rate', () => {
  it.each(
    [Actual, Book, Advance, Contract].flatMap((rateType) =>
      [CASH, PAYABLE].flatMap((account) => [
        { rateType, account, code: account.code, side: 'debit' },
        { rateType, account, code: account.code, side: 'credit' },
      ]),
    ),
  )('$rateType is taken on the $side of $code', ({ rateType, account, side }) => {
    const amounts = side === 'debit' ? {} : { debit: 0, credit: 25_400_000 };

    expect(find({ account, line: { ...amounts, rateType } })).toEqual([]);
  });
});

describe('an entry in dong', () => {
  const inDong: ICase = { entryCurrency: 'VND', line: DONG_ONLY };

  it('takes no line of a foreign cash account (UC 4.2, 5d)', () => {
    expect(find(inDong)).toEqual([
      {
        code: EJournalIssueCode.LineForeignCashInDong,
        severity: ERROR,
        field: 'accountId',
        params: { accountCode: '1122' },
      },
    ]);
  });

  it.each([
    ['a debt that may be in another currency', PAYABLE],
    ['cash in dong', DONG_CASH],
    ['an expense', EXPENSE],
  ])('takes %s', (_case, account) => {
    expect(find({ ...inDong, account })).toEqual([]);
  });

  it('is still reversed when it was saved before the rule', () => {
    expect(find({ ...inDong, isReversal: true })).toEqual([]);
  });
});

describe('a year-end revaluation (QT-15 h)', () => {
  const revalued: ICase = {
    contraAccountCodes: ['4131'],
    line: { foreignAmount: '0', rateType: null },
  };

  it('takes a foreign amount of 0 against 4131, with no kind of rate', () => {
    expect(find(revalued)).toEqual([]);
  });

  it('asks nothing of the line of 4131 itself', () => {
    expect(find({ account: REVALUATION, contraAccountCodes: ['1122'], line: DONG_ONLY })).toEqual(
      [],
    );
  });

  it.each([
    ['any other account', ['4131', '515']],
    ['nothing', []],
  ])('reads a 0 against %s as an amount left out', (_case, contraAccountCodes) => {
    expect(find({ ...revalued, contraAccountCodes })).toEqual([noForeignAmount, noRateType]);
  });
});
