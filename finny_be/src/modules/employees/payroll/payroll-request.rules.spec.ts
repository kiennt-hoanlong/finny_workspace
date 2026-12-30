import { EPayrollConfirmerRole, EPayrollRequestKind } from '@finny/shared';
import {
  canOpenDocument,
  checkPayrollRequestFields,
  chooseConfirmer,
  findRecentLinkChange,
  IConfirmerFacts,
  isMissingFile,
  isUsualConfirmer,
  resolveConfirmers,
} from './payroll-request.rules';

const HL = { id: 'hl', code: 'HL', parentId: null };
const MDR = { id: 'mdr', code: 'MDR', parentId: 'hl' };
const ABC = { id: 'abc', code: 'ABC', parentId: 'hl' };
const { HrHead, Ceo } = EPayrollConfirmerRole;

/** Hoàn Long has its HR head; Mindra has no marked department yet (QT-47.2). */
const facts = (overrides: Partial<IConfirmerFacts> = {}): IConfirmerFacts => ({
  recordCompanyId: MDR.id,
  senderId: 'qc',
  ownerIds: ['qc'],
  companies: [HL, MDR],
  parentIds: { [HL.id]: null, [MDR.id]: HL.id, [ABC.id]: HL.id },
  hrHeads: { [HL.id]: 'ns' },
  ceos: { [HL.id]: ['tgd-hl'], [MDR.id]: ['gd-mdr'] },
  ...overrides,
});

describe('chooseConfirmer (Bảng 3.2, QT-44.4, QT-44.5 a to f, h)', () => {
  it('gives a record to the HR head of its company (Bảng 3.2 row 1, H60, H72)', () => {
    expect(
      chooseConfirmer(facts({ recordCompanyId: HL.id, senderId: 'ktt', ownerIds: ['ktt'] })),
    ).toEqual({ role: HrHead, companyId: HL.id, userIds: ['ns'] });
    expect(chooseConfirmer(facts({ hrHeads: { [HL.id]: 'ns', [MDR.id]: 'x' } }))).toEqual({
      role: HrHead,
      companyId: MDR.id,
      userIds: ['x'],
    });
  });

  it("gives the HR head's own record to the director of its company (row 2, H61)", () => {
    expect(
      chooseConfirmer(facts({ recordCompanyId: HL.id, senderId: 'ns', ownerIds: ['ns'] })),
    ).toEqual({ role: Ceo, companyId: HL.id, userIds: ['tgd-hl'] });
  });

  it('goes to the HR head of the parent company when the company has none (QT-44.5 d i, H62)', () => {
    expect(chooseConfirmer(facts())).toEqual({ role: HrHead, companyId: HL.id, userIds: ['ns'] });
    expect(chooseConfirmer(facts({ senderId: 'gd-mdr', ownerIds: ['gd-mdr'] }))).toEqual({
      role: HrHead,
      companyId: HL.id,
      userIds: ['ns'],
    });
  });

  it('never lets the HR head of the parent confirm their own record there (example 3, H63)', () => {
    expect(chooseConfirmer(facts({ senderId: 'ns', ownerIds: ['ns'] }))).toEqual({
      role: Ceo,
      companyId: MDR.id,
      userIds: ['gd-mdr'],
    });
  });

  it('goes to the director of the company when no HR head is valid (QT-44.5 d, E41, E43)', () => {
    expect(chooseConfirmer(facts({ hrHeads: {} }))).toEqual({
      role: Ceo,
      companyId: MDR.id,
      userIds: ['gd-mdr'],
    });
    expect(
      chooseConfirmer(
        facts({ recordCompanyId: HL.id, senderId: 'ktt', ownerIds: ['ktt'], hrHeads: {} }),
      ),
    ).toEqual({ role: Ceo, companyId: HL.id, userIds: ['tgd-hl'] });
  });

  it('then to the director of the root company, then of another company by code (QT-44.5 d, E43)', () => {
    expect(chooseConfirmer(facts({ hrHeads: {}, ceos: { [HL.id]: ['tgd-hl'] } }))).toEqual({
      role: Ceo,
      companyId: HL.id,
      userIds: ['tgd-hl'],
    });
    expect(
      chooseConfirmer(
        facts({
          recordCompanyId: HL.id,
          senderId: 'tgd-hl',
          ownerIds: ['tgd-hl'],
          hrHeads: {},
          companies: [HL, MDR, ABC],
          ceos: { [HL.id]: ['tgd-hl'], [MDR.id]: ['gd-mdr'], [ABC.id]: ['gd-abc'] },
        }),
      ),
    ).toEqual({ role: Ceo, companyId: ABC.id, userIds: ['gd-abc'] });
  });

  it('counts a record of the same citizen id as the own record of its owner (QT-44.4)', () => {
    expect(
      chooseConfirmer(facts({ recordCompanyId: HL.id, senderId: 'x', ownerIds: ['x', 'ns'] })),
    ).toEqual({ role: Ceo, companyId: HL.id, userIds: ['tgd-hl'] });
  });

  it('keeps the usual role with nobody to hold it when the order runs out (QT-44.5 h, E42)', () => {
    expect(
      chooseConfirmer(
        facts({
          recordCompanyId: HL.id,
          senderId: 'tgd-hl',
          ownerIds: ['tgd-hl'],
          companies: [HL],
          hrHeads: {},
          ceos: { [HL.id]: ['tgd-hl'] },
        }),
      ),
    ).toEqual({ role: HrHead, companyId: HL.id, userIds: [] });
  });
});

describe('chooseConfirmer for a record at an inactive company (QT-44.5 d, TASK-1334 E30)', () => {
  /** Mindra stopped: the group's active companies leave it out, its people still hold their roles. */
  const stopped = (overrides: Partial<IConfirmerFacts> = {}): IConfirmerFacts =>
    facts({ companies: [HL], ...overrides });

  it('goes to the HR head of the parent company, as while the company was active', () => {
    expect(chooseConfirmer(stopped())).toEqual(chooseConfirmer(facts()));
    expect(chooseConfirmer(stopped())).toEqual({
      role: HrHead,
      companyId: HL.id,
      userIds: ['ns'],
    });
  });

  it('goes to the director of the company when the parent has no valid HR head', () => {
    expect(chooseConfirmer(stopped({ hrHeads: {} }))).toEqual({
      role: Ceo,
      companyId: MDR.id,
      userIds: ['gd-mdr'],
    });
  });

  it('never goes to the HR head of a parent that is inactive too', () => {
    expect(chooseConfirmer(stopped({ companies: [] }))).toEqual({
      role: Ceo,
      companyId: MDR.id,
      userIds: ['gd-mdr'],
    });
  });

  it('makes no candidate of the inactive company for the records of the others', () => {
    const ofDirector = {
      recordCompanyId: HL.id,
      senderId: 'tgd-hl',
      ownerIds: ['tgd-hl'],
      hrHeads: { [MDR.id]: 'ns-mdr' },
    };

    expect(chooseConfirmer(stopped(ofDirector)).userIds).toEqual([]);
    expect(chooseConfirmer(facts(ofDirector)).userIds).toEqual(['gd-mdr']);
  });
});

describe('isUsualConfirmer (Bảng 3.2, Bảng 3.3b)', () => {
  it('reads the HR head of the company, or its director for that HR head, as usual', () => {
    const atHl = facts({ recordCompanyId: HL.id });

    expect(isUsualConfirmer({ role: HrHead, companyId: HL.id }, atHl)).toBe(true);
    expect(isUsualConfirmer({ role: Ceo, companyId: HL.id }, atHl)).toBe(true);
  });

  it('reads the parent HR head and any director standing in as a substitute (QT-44.5 d)', () => {
    expect(isUsualConfirmer({ role: HrHead, companyId: HL.id }, facts())).toBe(false);
    expect(isUsualConfirmer({ role: Ceo, companyId: MDR.id }, facts())).toBe(false);
    expect(isUsualConfirmer({ role: Ceo, companyId: HL.id }, facts())).toBe(false);
  });
});

describe('resolveConfirmers (D1a, QT-44.5 e, QT-44.9 a to c)', () => {
  const sentByKtt = { recordCompanyId: HL.id, senderId: 'ktt', ownerIds: ['ktt'] };
  const fixedOnHrHead = { role: HrHead, companyId: HL.id };

  it('lets whoever holds the fixed role now decide, a new head included (QT-44.9 b, H79)', () => {
    expect(resolveConfirmers(fixedOnHrHead, facts(sentByKtt)).userIds).toEqual(['ns']);
    expect(
      resolveConfirmers(fixedOnHrHead, facts({ ...sentByKtt, hrHeads: { [HL.id]: 'y' } })).userIds,
    ).toEqual(['y']);
  });

  it('keeps the fixed role when the usual one is valid again (QT-44.5 e, E41)', () => {
    expect(resolveConfirmers({ role: Ceo, companyId: HL.id }, facts(sentByKtt))).toEqual({
      role: Ceo,
      companyId: HL.id,
      userIds: ['tgd-hl'],
    });
  });

  it('hands over to the substitute while nobody valid holds the fixed role (QT-44.9 c, E40)', () => {
    expect(resolveConfirmers(fixedOnHrHead, facts({ ...sentByKtt, hrHeads: {} }))).toEqual({
      role: Ceo,
      companyId: HL.id,
      userIds: ['tgd-hl'],
    });
  });

  it('never counts the sender or the owner as a holder of the fixed role (QT-44.5 b)', () => {
    expect(
      resolveConfirmers(
        { role: Ceo, companyId: HL.id },
        facts({ recordCompanyId: HL.id, senderId: 'tgd-hl', ownerIds: ['tgd-hl'] }),
      ),
    ).toEqual({ role: HrHead, companyId: HL.id, userIds: ['ns'] });
  });

  it('gives a request sent under the old rule to the substitute (E45)', () => {
    expect(resolveConfirmers({ role: null, companyId: MDR.id }, facts({ senderId: 'ns' }))).toEqual(
      { role: Ceo, companyId: MDR.id, userIds: ['gd-mdr'] },
    );
  });

  it('gives one sent under the old rule to the same substitute at an active company and an inactive one (E45, TASK-1334)', () => {
    const oldRule = { role: null, companyId: MDR.id };
    const parentHead = { role: HrHead, companyId: HL.id, userIds: ['ns'] };

    expect(resolveConfirmers(oldRule, facts())).toEqual(parentHead);
    expect(resolveConfirmers(oldRule, facts({ companies: [HL] }))).toEqual(parentHead);
  });

  it('leaves the fixed role to whoever holds it at an inactive company (QT-44.5 e, TASK-1334)', () => {
    const hrHeads = { [HL.id]: 'ns', [MDR.id]: 'ns-mdr' };

    expect(
      resolveConfirmers({ role: HrHead, companyId: MDR.id }, facts({ companies: [HL], hrHeads }))
        .userIds,
    ).toEqual(['ns-mdr']);
  });

  it('leaves nobody when the order runs out, and the HR head again once valid (QT-44.5 h, E42)', () => {
    const alone = {
      recordCompanyId: HL.id,
      senderId: 'tgd-hl',
      ownerIds: ['tgd-hl'],
      companies: [HL],
      ceos: { [HL.id]: ['tgd-hl'] },
    };

    expect(resolveConfirmers(fixedOnHrHead, facts({ ...alone, hrHeads: {} })).userIds).toEqual([]);
    expect(resolveConfirmers(fixedOnHrHead, facts(alone)).userIds).toEqual(['ns']);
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
          { ...change, bankId: null, accountNo: ' ', holder: null, reason: '' },
          current,
        ),
      ),
    ).toEqual([
      'bankId:FIELD_REQUIRED',
      'accountNo:FIELD_REQUIRED',
      'holder:FIELD_REQUIRED',
      'reason:FIELD_REQUIRED',
    ]);
  });

  it('reads a number of only spaces and dashes as missing, not as badly formed (R43, Đ2a)', () => {
    expect(codesOf(checkPayrollRequestFields({ ...change, accountNo: ' - -' }, current))).toEqual([
      'accountNo:FIELD_REQUIRED',
    ]);
  });

  it('asks only a reason of a removal', () => {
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
          },
          current,
        ),
      ),
    ).toEqual(['reason:FIELD_REQUIRED']);
  });

  it.each(['1903-4567 89012', '1', 'minhan6868', `MINHAN6868${'1'.repeat(24)}`])(
    'takes %s: letters without marks and digits, 34 at most once spaces and dashes go (TASK-1483, E130)',
    (accountNo) => {
      expect(checkPayrollRequestFields({ ...change, accountNo }, current)).toEqual([]);
    },
  );

  it.each([`MINHAN6868${'1'.repeat(25)}`, 'MINHÂN6868', '1234#5678', 'ſ123456', '１２３４５６'])(
    'refuses %s as an account number (TASK-1483, R130, Đ2b)',
    (accountNo) => {
      expect(codesOf(checkPayrollRequestFields({ ...change, accountNo }, current))).toEqual([
        'accountNo:BANK_ACCOUNT_NO_INVALID',
      ]);
    },
  );

  it('reads small letters as capitals when it compares with the account in use (TASK-1483, QT-44.1 d)', () => {
    const inUse = { ...current, accountNo: 'MINHAN6868' };

    expect(
      codesOf(
        checkPayrollRequestFields({ ...change, bankId: 'vcb', accountNo: 'minhan-6868' }, inUse),
      ),
    ).toEqual(['accountNo:PAYROLL_ACCOUNT_UNCHANGED']);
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
});

describe('canOpenDocument (QT-44.2 g)', () => {
  const nobody = { isSender: false, isConfirmer: false, isHr: false };

  it('lets the sender, the confirmer and HR of the company open it (H56, H64, H66)', () => {
    expect(canOpenDocument({ ...nobody, isSender: true })).toBe(true);
    expect(canOpenDocument({ ...nobody, isConfirmer: true })).toBe(true);
    expect(canOpenDocument({ ...nobody, isHr: true })).toBe(true);
  });

  it('refuses anyone else: a chief accountant or an accountant for one (R62)', () => {
    expect(canOpenDocument(nobody)).toBe(false);
  });
});

describe('isMissingFile (QT-44.2 f, TASK-1489)', () => {
  const kept = { personalDataErasedAt: null };

  it('marks a request sent without its bank document', () => {
    expect(isMissingFile({ documentId: null, employee: kept })).toBe(true);
    expect(isMissingFile({ documentId: 'doc-1', employee: kept })).toBe(false);
  });

  it('does not mark one whose document went with the personal data of the record (QT-21b d)', () => {
    const employee = { personalDataErasedAt: new Date('2038-01-01T00:00:00Z') };

    expect(isMissingFile({ documentId: null, employee })).toBe(false);
  });
});

describe('findRecentLinkChange (QT-44.7b f, TASK-1498)', () => {
  const now = new Date('2027-04-05T02:15:00Z');

  it('gives a change of the last 90 days, the first moment of them included', () => {
    const today = new Date('2027-04-05T02:00:00Z');
    const oldest = new Date('2027-01-05T02:15:00Z');

    expect(findRecentLinkChange(today, now)).toEqual(today);
    expect(findRecentLinkChange(oldest, now)).toEqual(oldest);
  });

  it('gives nothing for an older change, nor for a record whose account never changed', () => {
    expect(findRecentLinkChange(new Date('2027-01-05T02:14:59Z'), now)).toBeNull();
    expect(findRecentLinkChange(null, now)).toBeNull();
  });
});
