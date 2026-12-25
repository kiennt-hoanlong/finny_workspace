import {
  EAccountTermSplit,
  EBalanceNature,
  EReportLineMethod,
  EReportTemplate,
  EReportTerm,
  getReportLineMethods,
  getReportLineTitle,
  getReportTerms,
  takesContraAccount,
  TReportAccount,
} from '@finny/shared';

const { Short, Long, CashEquivalent, None } = EReportTerm;

const QT_26_B: EReportLineMethod[] = [
  EReportLineMethod.DebitTurnover,
  EReportLineMethod.CreditTurnover,
  EReportLineMethod.DebitBalanceByPartner,
  EReportLineMethod.CreditBalanceByPartner,
  EReportLineMethod.DebitBalanceByObject,
  EReportLineMethod.CreditBalanceByObject,
  EReportLineMethod.OpeningDebitBalanceByPartner,
  EReportLineMethod.OpeningCreditBalanceByPartner,
  EReportLineMethod.DebitTurnoverExclClosing,
  EReportLineMethod.CreditTurnoverExclClosing,
];

const accountOf = (
  balanceNature: EBalanceNature | null,
  attributes: Partial<TReportAccount> = {},
): TReportAccount => ({
  balanceNature,
  termSplit: EAccountTermSplit.None,
  balanceBySubAccount: false,
  ...attributes,
});

/** The rules both sides share (`@finny/shared`), which has no test runner of its own. */
describe('getReportLineMethods (QT-26)', () => {
  it('H05, E19 gives an account of both balances the ten methods of QT-26 b', () => {
    expect(getReportLineMethods(accountOf(EBalanceNature.Both))).toEqual(QT_26_B);
  });

  it('H06, E20 gives it the two methods per sub-account when it may read them', () => {
    const account = accountOf(EBalanceNature.Both, { balanceBySubAccount: true });

    expect(new Set(getReportLineMethods(account))).toEqual(
      new Set([
        ...QT_26_B,
        EReportLineMethod.DebitBalanceBySubAccount,
        EReportLineMethod.CreditBalanceBySubAccount,
      ]),
    );
  });

  it.each([
    accountOf(EBalanceNature.Debit),
    accountOf(EBalanceNature.Credit),
    accountOf(EBalanceNature.Credit, { balanceBySubAccount: true }),
    accountOf(null),
    null,
  ])('E17 gives %j every method but the one of B03', (account) => {
    const methods = getReportLineMethods(account);

    expect(methods).toHaveLength(17);
    expect(methods).not.toContain(EReportLineMethod.CashFlowLine);
  });
});

describe('getReportTerms (Bảng 4.5 trường 6)', () => {
  it.each([
    [EAccountTermSplit.None, [None]],
    [EAccountTermSplit.Split, [Short, Long, None]],
    [EAccountTermSplit.SplitWithCashEquivalent, [Short, Long, CashEquivalent, None]],
  ])('H07 gives an account %s the terms %j', (termSplit, terms) => {
    expect(getReportTerms(accountOf(EBalanceNature.Debit, { termSplit }))).toEqual(terms);
  });

  it('gives no choice before an account is chosen', () => {
    expect(getReportTerms(null)).toEqual([None]);
  });
});

describe('takesContraAccount (Bảng 4.5 dòng 4)', () => {
  it('E11 goes with a turnover method outside B01', () => {
    expect(takesContraAccount(EReportTemplate.B02, EReportLineMethod.CreditTurnover)).toBe(true);
    expect(takesContraAccount(EReportTemplate.B02, EReportLineMethod.CreditBalance)).toBe(false);
    expect(takesContraAccount(EReportTemplate.B01, EReportLineMethod.DebitTurnover)).toBe(false);
    expect(takesContraAccount(EReportTemplate.B02, null)).toBe(false);
  });
});

describe('getReportLineTitle', () => {
  it.each([
    ['2. Tiền chi trả cho người lao động', 'Tiền chi trả cho người lao động'],
    ['11. Cổ phiếu ưu đãi', 'Cổ phiếu ưu đãi'],
    ['Tiền và tương đương tiền đầu kỳ', 'Tiền và tương đương tiền đầu kỳ'],
    ['- Nguyên giá', '- Nguyên giá'],
  ])('names %j as %j beside its code', (name, title) => {
    expect(getReportLineTitle(name)).toBe(title);
  });
});
