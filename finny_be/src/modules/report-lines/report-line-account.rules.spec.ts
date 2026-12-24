import {
  EApiErrorCode,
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
  ISaveFacts,
} from './report-line-account.rules';

const accountOf = (code: string, chain: string[] = [code]) => ({
  code,
  chain,
  companyName: null,
  isActive: true,
  isKept: false,
});

const VALID: ISaveFacts = {
  template: EReportTemplate.B01,
  account: accountOf('131'),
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
    ['131', EReportLineMethod.DebitBalance],
    ['131', EReportLineMethod.NetBalance],
    ['331', EReportLineMethod.OpeningCreditBalance],
    ['131', EReportLineMethod.DebitBalanceBySubAccount],
    ['333', EReportLineMethod.CreditBalance],
  ])('R04 to R08 5b refuses %s with %s', (code, method) => {
    expect(conflictOf({ account: accountOf(code), method, term: EReportTerm.None })).toEqual({
      code: EApiErrorCode.ReportLineAccountMethodNotAllowed,
      mentions: [code],
    });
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

  it('R16 a term the account does not take (issue #69 dòng 11)', () => {
    const cash = { account: accountOf('111'), method: EReportLineMethod.DebitBalance };
    expect(conflictOf(cash)).toEqual({
      code: EApiErrorCode.ReportLineAccountTermNotAllowed,
      mentions: ['111'],
    });
    expect(conflictOf({ term: EReportTerm.CashEquivalent })?.code).toBe(
      EApiErrorCode.ReportLineAccountCashEquivalent,
    );
    expect(conflictOf({ ...cash, term: EReportTerm.CashEquivalent })?.code).toBe(
      EApiErrorCode.ReportLineAccountCashEquivalent,
    );
  });

  it('E55 an account follows the one above it', () => {
    expect(
      conflictOf({
        account: accountOf('12811', ['12811', '1281', '128']),
        method: EReportLineMethod.DebitBalance,
        term: EReportTerm.CashEquivalent,
      }),
    ).toBeNull();
  });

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
