import {
  EReportLineMethod,
  EReportTemplate,
  EReportTerm,
  getReportLineMethods,
  getReportLineTitle,
  getReportTerms,
  takesContraAccount,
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

/** The rules both sides share (`@finny/shared`), which has no test runner of its own. */
describe('getReportLineMethods (QT-26, issue #73)', () => {
  it.each(['131', '331', '138', '338', '334', '141'])(
    'E08 gives %s the ten methods of QT-26 b',
    (code) => {
      expect(getReportLineMethods(code)).toEqual(QT_26_B);
    },
  );

  it('E08, E09 gives 333 the two methods per sub-account as well', () => {
    expect(new Set(getReportLineMethods('333'))).toEqual(
      new Set([
        ...QT_26_B,
        EReportLineMethod.DebitBalanceBySubAccount,
        EReportLineMethod.CreditBalanceBySubAccount,
      ]),
    );
  });

  it.each(['111', '3387', '1381', null])(
    'E08, E09 gives %s every method but the one of B03',
    (code) => {
      const methods = getReportLineMethods(code);
      expect(methods).toHaveLength(17);
      expect(methods).not.toContain(EReportLineMethod.CashFlowLine);
    },
  );
});

describe('getReportTerms (Bảng 4.5 dòng 6, issue #73)', () => {
  it.each([
    [['111'], [None]],
    [['131'], [Short, Long, None]],
    [
      ['3411', '341'],
      [Short, Long, None],
    ],
    [
      ['1281', '128'],
      [Short, Long, CashEquivalent, None],
    ],
    [
      ['12811', '1281', '128'],
      [Short, Long, CashEquivalent, None],
    ],
    [['128'], [None]],
  ])('E12, E55 gives the chain %j the terms %j', (chain, terms) => {
    expect(getReportTerms(chain)).toEqual(terms);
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
