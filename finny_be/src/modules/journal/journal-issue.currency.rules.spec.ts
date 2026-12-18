import {
  EEntrySide,
  EExchangeRateType,
  EJournalIssueCode,
  EJournalIssueSeverity,
  EJournalLineDimension,
} from '@finny/shared';
import {
  findCurrencyIssues,
  ICurrencyIssueCheck,
  ICurrencyLine,
} from './journal-issue.currency.rules';
import { TLineIssue } from './journal-issue.reference.rules';
import { composeDimensionIssue } from './journal-issue.requirement.rules';

const { Error: ERROR } = EJournalIssueSeverity;
const { Actual, Book, Advance, Contract } = EExchangeRateType;
const { Debit, Credit } = EEntrySide;
const { ForeignAmount, LineRate, RateType } = EJournalLineDimension;

type TAccount = ICurrencyIssueCheck['account'];

/** Kept in the currency: a bank account in dollars, a foreign supplier. */
const CASH: TAccount = { code: '1122', tracksForeignCurrency: true };
const PAYABLE: TAccount = { code: '331', tracksForeignCurrency: true };
/** Typed in dong (QT-15 i). */
const EXPENSE: TAccount = { code: '6427', tracksForeignCurrency: false };
const FIXED_ASSET: TAccount = { code: '2112', tracksForeignCurrency: false };
const REVALUATION: TAccount = { code: '4131', tracksForeignCurrency: false };

const LINE: ICurrencyLine = {
  foreignAmount: '1000.00',
  lineExchangeRate: '25400',
  rateType: Actual,
  rateOverrideReason: null,
};

const NO_CURRENCY: ICurrencyLine = {
  foreignAmount: null,
  lineExchangeRate: null,
  rateType: null,
  rateOverrideReason: null,
};

interface ICase extends Partial<Omit<ICurrencyIssueCheck, 'line'>> {
  line?: Partial<ICurrencyLine>;
}

const find = ({ line, ...check }: ICase = {}): TLineIssue[] =>
  findCurrencyIssues({
    entryCurrency: 'USD',
    side: Debit,
    account: CASH,
    contraAccountCodes: ['6427'],
    ...check,
    line: { ...LINE, ...line },
  });

const noForeignAmount = composeDimensionIssue(ForeignAmount, 'foreignAmount', '1122');
const noRate = composeDimensionIssue(LineRate, 'lineExchangeRate', '1122', ERROR);
const noRateType = composeDimensionIssue(RateType, 'rateType', '1122');

describe('findCurrencyIssues (QT-15)', () => {
  it('finds nothing wrong with a line that says its amount, its rate and the kind of rate', () => {
    expect(find()).toEqual([]);
  });

  it('asks nothing of a line of an entry in dong, whatever its account follows', () => {
    expect(find({ entryCurrency: 'VND', line: NO_CURRENCY })).toEqual([]);
  });
});

describe('the foreign amount of a line (QT-15 b)', () => {
  it.each([null, '0', '0.00', 'abc'])('asks for it when the line says %j', (foreignAmount) => {
    expect(find({ line: { foreignAmount } })).toEqual([noForeignAmount]);
  });

  it('takes the smallest amount', () => {
    expect(find({ line: { foreignAmount: '0.01' } })).toEqual([]);
  });

  it('asks for none on an account typed in dong', () => {
    expect(find({ account: EXPENSE, line: { foreignAmount: null } })).toEqual([]);
  });
});

describe('the rate of a line (QT-15 b, i; M-06)', () => {
  it.each([null, '0', '-25400', 'abc'])('refuses the draft when the line says %j', (rate) => {
    expect(find({ line: { lineExchangeRate: rate } })).toEqual([noRate]);
  });

  it('takes any rate above zero', () => {
    expect(find({ line: { lineExchangeRate: '0.0001' } })).toEqual([]);
  });

  it('asks for none on an account typed in dong', () => {
    expect(
      find({ account: EXPENSE, line: { foreignAmount: null, lineExchangeRate: null } }),
    ).toEqual([]);
  });
});

describe('the kind of rate of a line (QT-15 d)', () => {
  it('asks for it on an account kept in the currency', () => {
    expect(find({ line: { rateType: null } })).toEqual([noRateType]);
  });

  it('asks for it on an account typed in dong too', () => {
    expect(find({ account: EXPENSE, line: NO_CURRENCY })).toEqual([
      composeDimensionIssue(RateType, 'rateType', '6427'),
    ]);
  });
});

describe('a year-end revaluation (QT-15 h)', () => {
  const revalued: ICase = {
    contraAccountCodes: ['4131'],
    line: { ...NO_CURRENCY, foreignAmount: '0' },
  };

  it('takes a foreign amount of 0 against 4131, with no rate and no kind of rate', () => {
    expect(find(revalued)).toEqual([]);
  });

  it('asks nothing of the line of 4131 itself', () => {
    expect(
      find({ account: REVALUATION, side: Credit, contraAccountCodes: ['1122'], line: NO_CURRENCY }),
    ).toEqual([]);
  });

  it('reads a 0 against any other account as an amount left out', () => {
    expect(find({ ...revalued, contraAccountCodes: ['4131', '515'] })).toEqual([
      noForeignAmount,
      noRate,
      noRateType,
    ]);
  });

  it('reads a 0 against nothing as an amount left out', () => {
    expect(find({ ...revalued, contraAccountCodes: [] })).toEqual([
      noForeignAmount,
      noRate,
      noRateType,
    ]);
  });
});

describe('the side a kind of rate is for (QT-15 j, UC 4.2 exception 9i)', () => {
  const wrongSide = (rateType: EExchangeRateType): TLineIssue => ({
    code: EJournalIssueCode.LineRateTypeWrongSide,
    severity: ERROR,
    field: 'rateType',
    params: { rateType },
  });

  it.each<[EExchangeRateType, TAccount, EEntrySide | null]>([
    // QT-15 f: where a balance in the currency goes down.
    [Book, CASH, Credit],
    [Book, PAYABLE, Debit],
    [Book, CASH, null],
    // QT-15 g: revenue, expenses, assets bought with money paid in advance.
    [Advance, EXPENSE, Debit],
    [Advance, FIXED_ASSET, Debit],
    [Actual, CASH, Debit],
    [Actual, EXPENSE, Credit],
    [Contract, CASH, Credit],
    [Contract, PAYABLE, Credit],
  ])('takes %s on %j, side %s', (rateType, account, side) => {
    const line = account.tracksForeignCurrency ? { rateType } : { ...NO_CURRENCY, rateType };

    expect(find({ account, side, line })).toEqual([]);
  });

  it.each<[EExchangeRateType, TAccount, EEntrySide]>([
    [Book, CASH, Debit],
    [Book, PAYABLE, Credit],
    [Book, EXPENSE, Debit],
    [Advance, CASH, Debit],
    [Advance, PAYABLE, Credit],
    [Advance, REVALUATION, Credit],
  ])('refuses %s on %j, side %s', (rateType, account, side) => {
    const line = account.tracksForeignCurrency ? { rateType } : { ...NO_CURRENCY, rateType };

    expect(find({ account, side, line })).toEqual([wrongSide(rateType)]);
  });
});

describe('a book rate typed over the suggested one (UC 4.2 step 5, ruling of 18/12)', () => {
  const overridden: ICase = {
    side: Credit,
    line: { rateType: Book, lineExchangeRate: '25400', suggestedBookRate: '25100' },
  };
  const noReason: TLineIssue = {
    code: EJournalIssueCode.BookRateReasonRequired,
    severity: ERROR,
    field: 'rateOverrideReason',
  };
  const withLine = (line: Partial<ICurrencyLine>): ICase => ({
    ...overridden,
    line: { ...overridden.line, ...line },
  });

  it.each([null, '', '   '])('asks why when the reason is %j', (rateOverrideReason) => {
    expect(find(withLine({ rateOverrideReason }))).toEqual([noReason]);
  });

  it('takes a reason', () => {
    expect(find(withLine({ rateOverrideReason: 'Theo sổ phụ ngân hàng' }))).toEqual([]);
  });

  it('asks nothing when the rate is the suggested one, however it is written', () => {
    expect(find(withLine({ lineExchangeRate: '25100.0000' }))).toEqual([]);
  });

  it.each([undefined, null])('asks nothing while the suggested rate is %s', (suggestedBookRate) => {
    expect(find(withLine({ suggestedBookRate }))).toEqual([]);
  });

  it('asks nothing of another kind of rate', () => {
    expect(find(withLine({ rateType: Actual }))).toEqual([]);
  });
});
