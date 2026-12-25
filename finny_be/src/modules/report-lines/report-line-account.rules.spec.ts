import {
  BY_SUB_ACCOUNT_MENTION,
  EAccountTermSplit,
  EApiErrorCode,
  EBalanceNature,
  EReportLineMethod,
  EReportSign,
  EReportTemplate,
  EReportTerm,
} from '@finny/shared';
import {
  findDeleteConflict,
  findLineConflict,
  findMissingFields,
  findSaveConflict,
  IAccountFacts,
  ISaveFacts,
} from './report-line-account.rules';

const accountOf = (code: string, attributes: Partial<IAccountFacts> = {}): IAccountFacts => ({
  code,
  balanceNature: EBalanceNature.Debit,
  termSplit: EAccountTermSplit.None,
  balanceBySubAccount: false,
  companyName: null,
  isActive: true,
  isKept: false,
  ...attributes,
});
const { Split, SplitWithCashEquivalent } = EAccountTermSplit;
const RECEIVABLE = accountOf('131', { balanceNature: EBalanceNature.Both, termSplit: Split });
const TAX = accountOf('333', { balanceNature: EBalanceNature.Both, balanceBySubAccount: true });

const VALID: ISaveFacts = {
  template: EReportTemplate.B01,
  account: RECEIVABLE,
  method: EReportLineMethod.DebitBalanceByPartner,
  contraAccount: null,
  term: EReportTerm.Short,
  isTaken: false,
};

const conflictOf = (overrides: Partial<ISaveFacts>) => findSaveConflict({ ...VALID, ...overrides });

describe('findLineConflict (QT-24 a, QT-93 h)', () => {
  it('R19, R20 locks a total line and every line of B03', () => {
    const code = EApiErrorCode.ReportLineLocked;
    expect(findLineConflict({ template: 'B01', isTotal: true })?.code).toBe(code);
    expect(findLineConflict({ template: 'B03', isTotal: false })?.code).toBe(code);
    expect(findLineConflict({ template: 'B02', isTotal: false })).toBeNull();
  });
});

describe('findMissingFields (5c, issue #69 dòng 16)', () => {
  it('R56 names every empty field in the order of the form', () => {
    const empty = { accountId: null, method: null, contraAccountId: null, sign: null, term: null };
    expect(findMissingFields(empty)).toEqual({
      code: EApiErrorCode.ReportLineAccountFieldRequired,
      mentions: ['accountId', 'method', 'sign', 'term'],
    });
    expect(
      findMissingFields({
        ...empty,
        accountId: 'a',
        method: EReportLineMethod.DebitBalance,
        sign: EReportSign.Plus,
        term: EReportTerm.None,
      }),
    ).toBeNull();
  });
});

describe('findSaveConflict (4.5 bước 5, the diagram)', () => {
  it('lets a valid row through', () => {
    expect(conflictOf({})).toBeNull();
  });

  it('R12 5a comes first', () => {
    expect(conflictOf({ isTaken: true, method: EReportLineMethod.DebitBalance })?.code).toBe(
      EApiErrorCode.ReportLineAccountTaken,
    );
  });

  it.each([
    [RECEIVABLE, EReportLineMethod.DebitBalance],
    [RECEIVABLE, EReportLineMethod.NetBalance],
    [RECEIVABLE, EReportLineMethod.OpeningCreditBalance],
    [RECEIVABLE, EReportLineMethod.DebitBalanceBySubAccount],
    [
      accountOf('1311', { balanceNature: EBalanceNature.Both, termSplit: Split }),
      EReportLineMethod.NetBalance,
    ],
  ])('US-13 R01, R03, R04 5b refuses %j with %s, naming the account', (account, method) => {
    expect(conflictOf({ account, method, term: EReportTerm.None })).toEqual({
      code: EApiErrorCode.ReportLineAccountMethodNotAllowed,
      mentions: [account.code],
    });
  });

  it('US-13 R02 5b says so of an account that may be read per sub-account', () => {
    const none = { account: TAX, term: EReportTerm.None };

    expect(conflictOf({ ...none, method: EReportLineMethod.CreditBalance })).toEqual({
      code: EApiErrorCode.ReportLineAccountMethodNotAllowed,
      mentions: ['333', BY_SUB_ACCOUNT_MENTION],
    });
    expect(conflictOf({ ...none, method: EReportLineMethod.CreditBalanceBySubAccount })).toBeNull();
  });

  it('US-13 E17 lets every method through once the account holds one balance', () => {
    expect(
      conflictOf({
        account: accountOf('1381'),
        method: EReportLineMethod.NetBalance,
        term: EReportTerm.None,
      }),
    ).toBeNull();
  });

  it('R10 5d a contra account without a turnover, before B01 is looked at', () => {
    expect(conflictOf({ contraAccount: accountOf('911') })?.code).toBe(
      EApiErrorCode.ReportLineAccountContraNotTurnover,
    );
  });

  it('R11 a contra account on B01', () => {
    expect(
      conflictOf({ method: EReportLineMethod.DebitTurnover, contraAccount: accountOf('911') })
        ?.code,
    ).toBe(EApiErrorCode.ReportLineAccountContraOnB01);
  });

  it.each([EReportTerm.Short, EReportTerm.Long, EReportTerm.CashEquivalent])(
    'US-13 R05 5e refuses %s on an account that is not split',
    (term) => {
      const facts = { account: accountOf('11211'), method: EReportLineMethod.DebitBalance, term };

      expect(conflictOf(facts)).toEqual({
        code: EApiErrorCode.ReportLineAccountTermNotAllowed,
        mentions: ['11211'],
      });
    },
  );

  it.each([RECEIVABLE, accountOf('1282', { termSplit: Split })])(
    'US-13 R06, R07 5e refuses cash equivalents on an account split without them: %j',
    (account) => {
      expect(conflictOf({ account, term: EReportTerm.CashEquivalent })).toEqual({
        code: EApiErrorCode.ReportLineAccountCashEquivalent,
        mentions: [account.code],
      });
    },
  );

  it.each([EReportTerm.Short, EReportTerm.CashEquivalent, EReportTerm.None])(
    'US-13 H08 lets %s through on an account split with cash equivalents',
    (term) => {
      const account = accountOf('12811', { termSplit: SplitWithCashEquivalent });

      expect(conflictOf({ account, method: EReportLineMethod.DebitBalance, term })).toBeNull();
    },
  );

  it('R14 names the company of its own account, either side (issue #69 dòng 17)', () => {
    const own = { ...accountOf('64171'), companyName: 'Hoàn Long' };
    const refusalOn = (field: string) => ({
      code: EApiErrorCode.ReportLineAccountPrivate,
      mentions: ['64171', 'Hoàn Long', field],
    });
    const base = {
      template: EReportTemplate.B02,
      method: EReportLineMethod.DebitTurnover,
      term: EReportTerm.None,
    };
    expect(conflictOf({ ...base, account: own })).toEqual(refusalOn('accountId'));
    expect(conflictOf({ ...base, contraAccount: own })).toEqual(refusalOn('contraAccountId'));
  });

  it('R15, R57, E53 a stopped account is refused only when chosen anew', () => {
    const stopped = { ...accountOf('1368'), isActive: false };
    const base = { method: EReportLineMethod.DebitBalance, term: EReportTerm.None };
    expect(conflictOf({ ...base, account: stopped })).toEqual({
      code: EApiErrorCode.ReportLineAccountInactive,
      mentions: ['1368', 'accountId'],
    });
    expect(conflictOf({ ...base, account: { ...stopped, isKept: true } })).toBeNull();
    expect(
      conflictOf({
        template: EReportTemplate.B02,
        method: EReportLineMethod.DebitTurnover,
        term: EReportTerm.None,
        contraAccount: stopped,
      })?.mentions,
    ).toEqual(['1368', 'contraAccountId']);
  });

  it('R18 the method of B03 on B01, B02 (issue #69 dòng 20)', () => {
    expect(
      conflictOf({
        account: accountOf('111'),
        method: EReportLineMethod.CashFlowLine,
        term: EReportTerm.None,
      })?.code,
    ).toBe(EApiErrorCode.ReportLineAccountCashFlowMethod);
  });
});

describe('findDeleteConflict (6a)', () => {
  it('R22 a preloaded row is not deleted', () => {
    expect(findDeleteConflict({ isSeeded: true })?.code).toBe(
      EApiErrorCode.ReportLineAccountSeeded,
    );
    expect(findDeleteConflict({ isSeeded: false })).toBeNull();
  });
});
