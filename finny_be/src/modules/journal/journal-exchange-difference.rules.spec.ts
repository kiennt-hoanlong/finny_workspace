import { TAccountCurrencyFields } from '@finny/shared';
import { Prisma } from '@prisma/client';
import {
  ICurrencyLine,
  isExchangeDifferenceAccount,
  isRevaluationEntry,
  movesDongAlone,
} from './journal-exchange-difference.rules';

const account = (
  code: string,
  flags: Partial<TAccountCurrencyFields> = {},
): TAccountCurrencyFields => ({
  code,
  tracksForeignCurrency: false,
  requiresCashSource: false,
  ...flags,
});

const DOLLARS = account('1122', { tracksForeignCurrency: true, requiresCashSource: true });
/** Kept in dong, though the chart was loaded with "Theo dõi nguyên tệ" on. */
const DONG_BANK = account('1121', { tracksForeignCurrency: true, requiresCashSource: true });
const PAYABLE = account('331', { tracksForeignCurrency: true });
const GAIN = account('515');
const LOSS = account('635');

const line = (
  of: TAccountCurrencyFields | undefined,
  foreignAmount: ICurrencyLine['foreignAmount'] = null,
): ICurrencyLine => ({ account: of, foreignAmount });

describe('isExchangeDifferenceAccount', () => {
  it.each(['515', '5151', '635', '6358'])('takes %s', (code) => {
    expect(isExchangeDifferenceAccount(code)).toBe(true);
  });

  it.each(['4131', '5111', '63', '1515', ''])('does not take "%s"', (code) => {
    expect(isExchangeDifferenceAccount(code)).toBe(false);
  });
});

describe('movesDongAlone', () => {
  it.each([null, '0', '0.00', new Prisma.Decimal(0)])(
    'tells a line in the currency with a foreign amount of %s',
    (foreignAmount) => {
      expect(movesDongAlone(line(DOLLARS, foreignAmount))).toBe(true);
      expect(movesDongAlone(line(PAYABLE, foreignAmount))).toBe(true);
    },
  );

  it.each(['0.01', new Prisma.Decimal('1000.00')])('is not one of %s', (foreignAmount) => {
    expect(movesDongAlone(line(DOLLARS, foreignAmount))).toBe(false);
  });

  it('has nothing to do with a line kept in dong', () => {
    expect(movesDongAlone(line(DONG_BANK))).toBe(false);
    expect(movesDongAlone(line(GAIN))).toBe(false);
    expect(movesDongAlone(line(undefined))).toBe(false);
  });
});

describe('isRevaluationEntry (QT-15 h)', () => {
  it.each([
    ['a gain at the end of the period', [line(DOLLARS, '0'), line(GAIN)]],
    ['the odd dong of a source that has run out', [line(LOSS), line(DOLLARS)]],
    ['a debt', [line(PAYABLE, '0.00'), line(GAIN)]],
    ['several balances at once', [line(DOLLARS), line(PAYABLE), line(LOSS), line(GAIN)]],
    ['an account under 515', [line(DOLLARS), line(account('5151'))]],
  ])('is one: %s', (_case, lines) => {
    expect(isRevaluationEntry('USD', lines)).toBe(true);
  });

  it.each([
    ['a line on another account', [line(DOLLARS), line(GAIN), line(account('5111'))]],
    ['a line that moves dollars', [line(DOLLARS, '0'), line(DOLLARS, '50.00'), line(GAIN)]],
    ['a bank account in dong', [line(DONG_BANK), line(GAIN)]],
    ['an account the company does not see', [line(DOLLARS), line(undefined), line(GAIN)]],
    ['no line of 515 or 635', [line(DOLLARS), line(PAYABLE)]],
    ['4131, which it went through before', [line(DOLLARS), line(account('4131'))]],
    ['no line at all', []],
  ])('is not one with %s', (_case, lines) => {
    expect(isRevaluationEntry('USD', lines)).toBe(false);
  });

  it('is never one in dong', () => {
    expect(isRevaluationEntry('VND', [line(DOLLARS), line(GAIN)])).toBe(false);
  });
});
