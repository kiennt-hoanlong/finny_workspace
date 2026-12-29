import { toAppliedCreditDays } from './partner-credit-days.rules';

describe('toAppliedCreditDays', () => {
  const partner = { receivableCreditDays: 15, payableCreditDays: 30 };

  it('takes each side from the company, else from the partner (QT-09 b)', () => {
    expect(
      toAppliedCreditDays({ receivableCreditDays: null, payableCreditDays: 45 }, partner),
    ).toEqual({ receivableCreditDays: 15, payableCreditDays: 45 });
    expect(toAppliedCreditDays(null, partner)).toEqual(partner);
  });

  it('keeps a term of 0 days, and `null` where neither has one', () => {
    expect(
      toAppliedCreditDays(
        { receivableCreditDays: 0, payableCreditDays: null },
        { receivableCreditDays: 15, payableCreditDays: null },
      ),
    ).toEqual({ receivableCreditDays: 0, payableCreditDays: null });
  });
});
