import { EApiErrorCode, ECompanyRole, EPayrollRequestKind } from '@finny/shared';
import {
  canOpenDocument,
  checkPayrollRequestFields,
  chooseApprover,
  IApproverFacts,
  isValidApprover,
} from './payroll-request.rules';

const HL = { id: 'hl', code: 'HL', isRoot: true };
const MDR = { id: 'mdr', code: 'MDR', isRoot: false };

const facts = (overrides: Partial<IApproverFacts> = {}): IApproverFacts => ({
  recordCompanyId: MDR.id,
  senderId: 'hr',
  ownerIds: ['qc'],
  companies: [HL, MDR],
  // Active holders of each role, by company.
  holders: {
    [ECompanyRole.ChiefAccountant]: { [HL.id]: ['ktt'], [MDR.id]: ['ktt'] },
    [ECompanyRole.Ceo]: { [HL.id]: ['tgd-hl'], [MDR.id]: ['gd-mdr'] },
  },
  ...overrides,
});

describe('chooseApprover (Bảng 3.2, QT-44.4, QT-44.5)', () => {
  it('gives an ordinary record to the chief accountant of its company', () => {
    expect(chooseApprover(facts())).toEqual({
      role: ECompanyRole.ChiefAccountant,
      companyId: MDR.id,
      isFallback: false,
    });
  });

  it('gives the record of a chief accountant to the director of its company (H13)', () => {
    expect(chooseApprover(facts({ ownerIds: ['ktt'] }))).toEqual({
      role: ECompanyRole.Ceo,
      companyId: MDR.id,
      isFallback: false,
    });
  });

  it('falls back to the director when no chief accountant may approve, and says so (Đ2d, H14)', () => {
    const locked = facts({
      recordCompanyId: HL.id,
      senderId: 'hr',
      ownerIds: ['hr'],
      holders: {
        [ECompanyRole.ChiefAccountant]: { [HL.id]: [] },
        [ECompanyRole.Ceo]: { [HL.id]: ['tgd-hl'], [MDR.id]: ['gd-mdr'] },
      },
    });

    expect(chooseApprover(locked)).toEqual({
      role: ECompanyRole.Ceo,
      companyId: HL.id,
      isFallback: true,
    });
  });

  it('never lets the sender approve: a chief accountant who sends goes to the director', () => {
    expect(chooseApprover(facts({ senderId: 'ktt' }))).toMatchObject({
      role: ECompanyRole.Ceo,
      companyId: MDR.id,
      isFallback: true,
    });
  });

  it('goes to the director of the root company when the company has none (QT-44.5 d)', () => {
    const noDirector = facts({
      ownerIds: ['ktt'],
      holders: {
        [ECompanyRole.ChiefAccountant]: { [MDR.id]: ['ktt'] },
        [ECompanyRole.Ceo]: { [HL.id]: ['tgd-hl'], [MDR.id]: [] },
      },
    });

    expect(chooseApprover(noDirector)).toEqual({
      role: ECompanyRole.Ceo,
      companyId: HL.id,
      isFallback: true,
    });
  });

  it('goes to the director of another company when the root one is the owner (QT-44.5 d)', () => {
    const own = facts({
      recordCompanyId: HL.id,
      ownerIds: ['tgd-hl', 'ktt'],
      holders: {
        [ECompanyRole.ChiefAccountant]: { [HL.id]: ['ktt'] },
        [ECompanyRole.Ceo]: { [HL.id]: ['tgd-hl'], [MDR.id]: ['gd-mdr'] },
      },
    });

    expect(chooseApprover(own)).toEqual({
      role: ECompanyRole.Ceo,
      companyId: MDR.id,
      isFallback: true,
    });
  });

  it('is never blocked: with nobody at all it still names the director of the company (QT-44.5 f)', () => {
    const nobody = facts({
      holders: { [ECompanyRole.ChiefAccountant]: {}, [ECompanyRole.Ceo]: {} },
    });

    expect(chooseApprover(nobody)).toEqual({
      role: ECompanyRole.Ceo,
      companyId: MDR.id,
      isFallback: true,
    });
  });
});

describe('isValidApprover (D1a, QT-44.5 b c, QT-44.7 g)', () => {
  const request = { senderId: 'hr', ownerIds: ['qc'] };

  it('lets an active holder of the fixed role approve', () => {
    expect(isValidApprover('ktt', ['ktt'], request)).toBe(true);
  });

  it('refuses the sender, the owner, and anyone not holding the role (R17)', () => {
    expect(isValidApprover('hr', ['hr', 'ktt'], request)).toBe(false);
    expect(isValidApprover('qc', ['qc', 'ktt'], request)).toBe(false);
    expect(isValidApprover('tgd-hl', ['ktt'], request)).toBe(false);
  });
});

describe('checkPayrollRequestFields (Đ2a, Đ2b, Đ2c, Đ2h)', () => {
  const current = { bankId: 'vcb', accountNo: '0011009876543', holder: 'PHAM THI LAN' };
  const change = {
    kind: EPayrollRequestKind.Change,
    bankId: 'tcb',
    accountNo: '1903456789012',
    holder: 'PHAM THI LAN',
    reason: 'Đổi sang ngân hàng gần nhà',
    documentId: 'doc-1',
  };
  const codesOf = (errors: { field: string; code: string }[]): string[] =>
    errors.map(({ field, code }) => `${field}:${code}`);

  it('accepts a complete change', () => {
    expect(checkPayrollRequestFields(change, current)).toEqual([]);
  });

  it('reports every missing piece at once (R13)', () => {
    expect(
      codesOf(
        checkPayrollRequestFields(
          { ...change, bankId: null, accountNo: ' ', holder: null, reason: '', documentId: null },
          current,
        ),
      ),
    ).toEqual([
      'bankId:FIELD_REQUIRED',
      'accountNo:FIELD_REQUIRED',
      'holder:FIELD_REQUIRED',
      'reason:FIELD_REQUIRED',
      'documentId:BANK_DOCUMENT_REQUIRED',
    ]);
  });

  it('asks only a reason and the document of a removal', () => {
    expect(
      checkPayrollRequestFields(
        {
          ...change,
          kind: EPayrollRequestKind.Remove,
          bankId: null,
          accountNo: null,
          holder: null,
        },
        current,
      ),
    ).toEqual([]);
    expect(
      codesOf(
        checkPayrollRequestFields(
          {
            kind: EPayrollRequestKind.Remove,
            bankId: null,
            accountNo: null,
            holder: null,
            reason: ' ',
            documentId: 'd',
          },
          current,
        ),
      ),
    ).toEqual(['reason:FIELD_REQUIRED']);
  });

  it('refuses a number of fewer than 6 or more than 20 digits once spaces and dashes go (R08, E12)', () => {
    expect(codesOf(checkPayrollRequestFields({ ...change, accountNo: '12-345' }, current))).toEqual(
      ['accountNo:BANK_ACCOUNT_NO_INVALID'],
    );
    expect(checkPayrollRequestFields({ ...change, accountNo: '1903-4567 89012' }, current)).toEqual(
      [],
    );
  });

  it('refuses the account in use; only the holder changing is a change (E13)', () => {
    const same = { ...change, bankId: 'vcb', accountNo: '0011-0098-76543', holder: 'PHAM THI LAN' };

    expect(codesOf(checkPayrollRequestFields(same, current))).toEqual([
      'accountNo:PAYROLL_ACCOUNT_UNCHANGED',
    ]);
    expect(checkPayrollRequestFields({ ...same, holder: 'DANG THU TRANG' }, current)).toEqual([]);
  });

  it('wants no new account when there is none yet only for a removal', () => {
    expect(checkPayrollRequestFields({ ...change, kind: EPayrollRequestKind.Add }, null)).toEqual(
      [],
    );
  });

  it('names the error code of a missing document as the one of Đ2h', () => {
    expect(checkPayrollRequestFields({ ...change, documentId: null }, current)[0]?.code).toBe(
      EApiErrorCode.BankDocumentRequired,
    );
  });
});

describe('canOpenDocument (QT-44.2 g)', () => {
  it('lets the sender, the approver, HR and the chief accountant of the company open it', () => {
    expect(
      canOpenDocument({ isSender: true, isApprover: false, isHrOrChiefAccountant: false }),
    ).toBe(true);
    expect(
      canOpenDocument({ isSender: false, isApprover: true, isHrOrChiefAccountant: false }),
    ).toBe(true);
    expect(
      canOpenDocument({ isSender: false, isApprover: false, isHrOrChiefAccountant: true }),
    ).toBe(true);
  });

  it('refuses anyone else, an accountant for one (R22)', () => {
    expect(
      canOpenDocument({ isSender: false, isApprover: false, isHrOrChiefAccountant: false }),
    ).toBe(false);
  });
});

describe('checkPayrollRequestFields of a new record (UC 4.8 step 4)', () => {
  it('needs no reason: the add form has none', () => {
    expect(
      checkPayrollRequestFields(
        {
          kind: EPayrollRequestKind.Add,
          bankId: 'vcb',
          accountNo: '0011009876543',
          holder: 'NGUYEN VAN A',
          reason: '',
          documentId: 'doc-1',
        },
        null,
        { isReasonRequired: false },
      ),
    ).toEqual([]);
  });
});
