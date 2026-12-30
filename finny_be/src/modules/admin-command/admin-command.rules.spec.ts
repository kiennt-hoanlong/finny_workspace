import { ECompanyRole, IHeldRole, ROLE_ORIGINAL_NAMES } from '@finny/shared';
import {
  composeDocumentKey,
  decideCeoAssignment,
  decideReissue,
  decideUnlock,
  findPeopleClash,
  ICeoAssignmentFacts,
  IReissueFacts,
  IUnlockFacts,
} from './admin-command.rules';

const MINDRA = { id: 'mdr', code: 'MDR', name: 'Mindra' };
const HOAN_LONG = { id: 'hl', code: 'HL', name: 'Hoàn Long' };
const RESIGNED =
  'Người được giao đã nghỉ việc hoặc đã ghi ngày nghỉ việc. Hãy kiểm tra lại văn bản';
const LOCKED = 'Tài khoản của người được giao đã bị khóa. Hãy kiểm tra lại văn bản';
const noRoleAt = (companies: string): string =>
  `Người được giao không giữ vai trò Quản trị tại ${companies}. Hãy kiểm tra lại văn bản`;
const stillHas = (code: string): string =>
  `Pháp nhân ${code} vẫn còn quản trị viên đang hoạt động. Hãy nhờ quản trị viên đó làm trên màn hình`;

describe('the rules of the administration command', () => {
  it('takes two spellings of one document number for the same document (E04)', () => {
    expect(composeDocumentKey(' 05/2027/vb-hđ ')).toBe(composeDocumentKey('05/2027/VB-HĐ'));
    expect(composeDocumentKey('05/2027 VB')).toBe(composeDocumentKey('05/2027   vb'));
    expect(composeDocumentKey('05/2027/VB-HĐ'.normalize('NFD'))).toBe(
      composeDocumentKey('05/2027/VB-HĐ'),
    );
    expect(composeDocumentKey('5/2027')).not.toBe(composeDocumentKey('05/2027'));
  });

  describe('who runs it and who signed (3b)', () => {
    const RUNNER =
      'Người chạy lệnh không được là người được giao trong văn bản. Hãy nhờ người khác trong đội phát triển chạy lệnh';
    const SIGNER = 'Người ký văn bản không được là người được giao. Hãy nhờ Tổng giám đốc khác ký';

    it.each([
      ['two other people', 'Kỹ sư trực', 'Tổng giám đốc Hoàn Long', []],
      ['the runner', 'Trưởng bộ phận QC', 'Tổng giám đốc Hoàn Long', [RUNNER]],
      ['the runner, spelled another way (E06)', ' trưởng  bộ phận qc ', 'Khác', [RUNNER]],
      ['the signer', 'Kỹ sư trực', 'TRƯỞNG BỘ PHẬN QC', [SIGNER]],
      ['both', 'Trưởng bộ phận QC', 'Trưởng bộ phận QC', [RUNNER, SIGNER]],
    ])('answers for %s', (_who, runBy, signedBy, expected) => {
      expect(findPeopleClash({ runBy, signedBy }, 'Trưởng bộ phận QC')).toEqual(expected);
    });
  });

  describe('unlocking', () => {
    const facts = (over: Partial<IUnlockFacts>): IUnlockFacts => ({
      isLocked: true,
      isEmergencyLocked: false,
      hasResigned: false,
      companies: [MINDRA],
      administratorCompanyIds: [MINDRA.id],
      resigningCompanyIds: [],
      otherAdministratorCompanyIds: [],
      areAdminsUnavailable: false,
      ...over,
    });
    const NOT_LOCKED = 'Tài khoản của người được giao không bị khóa. Hãy kiểm tra lại văn bản';

    it('goes through for the only administrator of the company', () => {
      expect(decideUnlock(facts({}))).toEqual([]);
    });

    it('is for the screen while a company has another active administrator (3d, R05)', () => {
      expect(
        decideUnlock(
          facts({
            companies: [HOAN_LONG, MINDRA],
            administratorCompanyIds: [MINDRA.id, HOAN_LONG.id],
            otherAdministratorCompanyIds: [MINDRA.id, HOAN_LONG.id],
          }),
        ),
      ).toEqual([stillHas('HL'), stillHas('MDR')]);
    });

    it.each([
      ['the document says why they cannot do it (H06)', { areAdminsUnavailable: true }],
      ['the account was locked in an emergency (H02)', { isEmergencyLocked: true }],
      [
        'the other administrator is of a company not named',
        { otherAdministratorCompanyIds: ['x'] },
      ],
    ])('goes through all the same when %s', (_when, over) => {
      expect(decideUnlock(facts({ otherAdministratorCompanyIds: [MINDRA.id], ...over }))).toEqual(
        [],
      );
    });

    it.each([
      ['has resigned everywhere (R07)', { hasResigned: true }],
      ['is about to leave a named company (R09)', { resigningCompanyIds: [MINDRA.id] }],
      ['has resigned, emergency lock or not (R08)', { hasResigned: true, isEmergencyLocked: true }],
    ])('is refused to someone who %s (3f)', (_who, over) => {
      expect(decideUnlock(facts(over))).toEqual([RESIGNED]);
    });

    it('does not look at a resignation from a company not named (E07)', () => {
      expect(decideUnlock(facts({ resigningCompanyIds: [HOAN_LONG.id] }))).toEqual([]);
    });

    it('names a resignation first, then the lock, the role, and the other administrators', () => {
      const everything = facts({
        hasResigned: true,
        isLocked: false,
        administratorCompanyIds: [],
        otherAdministratorCompanyIds: [MINDRA.id],
      });

      expect(decideUnlock(everything)).toEqual([RESIGNED]);
      expect(decideUnlock({ ...everything, hasResigned: false })).toEqual([NOT_LOCKED]);
      expect(decideUnlock({ ...everything, hasResigned: false, isLocked: true })).toEqual([
        noRoleAt('Mindra'),
      ]);
    });

    it('needs the administrator role at every named company (R12)', () => {
      expect(decideUnlock(facts({ companies: [HOAN_LONG, MINDRA] }))).toEqual([
        noRoleAt('Hoàn Long'),
      ]);
    });

    it('names every company where the role is missing (R12)', () => {
      expect(
        decideUnlock(facts({ companies: [HOAN_LONG, MINDRA], administratorCompanyIds: [] })),
      ).toEqual([noRoleAt('Hoàn Long, Mindra')]);
    });

    it('does not ask an emergency lock for the role: nothing else opens it (E12)', () => {
      expect(decideUnlock(facts({ isEmergencyLocked: true, administratorCompanyIds: [] }))).toEqual(
        [],
      );
    });
  });

  describe('reissuing a temporary password (US-18)', () => {
    const facts = (over: Partial<IReissueFacts>): IReissueFacts => ({
      isLocked: false,
      hasResigned: false,
      companies: [MINDRA],
      administratorCompanyIds: [MINDRA.id],
      resigningCompanyIds: [],
      otherAdministratorCompanyIds: [],
      areAdminsUnavailable: false,
      ...over,
    });

    it('goes through for an active administrator nobody else can help (H08)', () => {
      expect(decideReissue(facts({}))).toEqual([]);
    });

    it('is refused to a locked account, which the job unlock opens (3f, R07)', () => {
      expect(decideReissue(facts({ isLocked: true }))).toEqual([LOCKED]);
    });

    it('is for the screen while a company has another active administrator (3d, R08)', () => {
      expect(
        decideReissue(
          facts({
            companies: [MINDRA, HOAN_LONG],
            administratorCompanyIds: [MINDRA.id, HOAN_LONG.id],
            otherAdministratorCompanyIds: [MINDRA.id, HOAN_LONG.id],
          }),
        ),
      ).toEqual([stillHas('MDR'), stillHas('HL')]);
    });

    it('goes beside another administrator when the document says why they cannot (H11)', () => {
      expect(
        decideReissue(
          facts({ otherAdministratorCompanyIds: [MINDRA.id], areAdminsUnavailable: true }),
        ),
      ).toEqual([]);
    });

    it('needs the administrator role at every named company (question 4, R09)', () => {
      expect(
        decideReissue(facts({ companies: [HOAN_LONG, MINDRA], administratorCompanyIds: [] })),
      ).toEqual([noRoleAt('Hoàn Long, Mindra')]);
    });

    it.each([
      ['has resigned everywhere', { hasResigned: true }],
      ['is about to leave a named company (R10)', { resigningCompanyIds: [MINDRA.id] }],
    ])('is refused to someone who %s (3f)', (_who, over) => {
      expect(decideReissue(facts(over))).toEqual([RESIGNED]);
    });

    it('names a resignation first, then the lock, the role, and the other administrators', () => {
      const everything = facts({
        hasResigned: true,
        isLocked: true,
        administratorCompanyIds: [],
        otherAdministratorCompanyIds: [MINDRA.id],
      });

      expect(decideReissue(everything)).toEqual([RESIGNED]);
      expect(decideReissue({ ...everything, hasResigned: false })).toEqual([LOCKED]);
      expect(decideReissue({ ...everything, hasResigned: false, isLocked: false })).toEqual([
        noRoleAt('Mindra'),
      ]);
      expect(
        decideReissue({
          ...everything,
          hasResigned: false,
          isLocked: false,
          administratorCompanyIds: [MINDRA.id],
        }),
      ).toEqual([stillHas('MDR')]);
    });
  });

  describe('giving the director role (US-18)', () => {
    const { Accountant, ChiefAccountant, Cashier, Ceo, CompanyAdmin, Manager, Requester } =
      ECompanyRole;
    const NAMES = new Map(
      Object.values(ECompanyRole).map((role) => [role, ROLE_ORIGINAL_NAMES[role]]),
    );
    const at = (company: { id: string }, ...roles: ECompanyRole[]): IHeldRole[] =>
      roles.map((role) => ({ companyId: company.id, role }));
    const facts = (over: Partial<ICeoAssignmentFacts>): ICeoAssignmentFacts => ({
      accountName: 'Trưởng bộ phận chiến lược',
      isLocked: false,
      hasResigned: false,
      companies: [MINDRA],
      resigningCompanyIds: [],
      held: at(MINDRA, Manager, Requester),
      roleNames: NAMES,
      ...over,
    });
    const holding = (roles: string): string =>
      `Trưởng bộ phận chiến lược còn giữ vai trò ${roles}. Hãy bổ sung văn bản ghi các vai trò cần gỡ`;
    const alreadyAt = (companies: string): string =>
      `Người được giao đã giữ vai trò này tại ${companies}. Hãy kiểm tra lại văn bản`;

    it('goes through for someone holding Manager and Requester (H01), or nothing at all (H05)', () => {
      expect(decideCeoAssignment(facts({}))).toEqual([]);
      expect(decideCeoAssignment(facts({ held: [] }))).toEqual([]);
    });

    it('lets an accounting role elsewhere and the cashier role here be (QT-27 c, E02)', () => {
      expect(
        decideCeoAssignment(
          facts({ held: [...at(HOAN_LONG, Accountant), ...at(MINDRA, Cashier)] }),
        ),
      ).toEqual([]);
    });

    it('does not mind the director role at a company the document leaves out', () => {
      expect(decideCeoAssignment(facts({ held: at(HOAN_LONG, Ceo) }))).toEqual([]);
    });

    it('is refused to a locked account (3f, R01)', () => {
      expect(decideCeoAssignment(facts({ isLocked: true }))).toEqual([LOCKED]);
    });

    it('names the companies where the role is already held (3f, question 3, R02)', () => {
      expect(decideCeoAssignment(facts({ held: at(MINDRA, Ceo) }))).toEqual([alreadyAt('Mindra')]);
      expect(
        decideCeoAssignment(
          facts({
            companies: [HOAN_LONG, MINDRA],
            held: [...at(HOAN_LONG, Ceo), ...at(MINDRA, Ceo)],
          }),
        ),
      ).toEqual([alreadyAt('Hoàn Long, Mindra')]);
    });

    it('names every accounting role held at a named company (3e, QT-27 c, R03)', () => {
      expect(
        decideCeoAssignment(facts({ held: at(MINDRA, ChiefAccountant, Accountant, Manager) })),
      ).toEqual([holding('Kế toán, Kế toán trưởng')]);
    });

    it('refuses an administrator of any company (3e, QT-45.1 b, R03)', () => {
      expect(decideCeoAssignment(facts({ held: at(HOAN_LONG, CompanyAdmin) }))).toEqual([
        holding('Quản trị'),
      ]);
    });

    it('names the roles by their display names (question 2)', () => {
      const renamed = new Map(NAMES).set(Accountant, 'Kế toán viên');

      expect(
        decideCeoAssignment(facts({ held: at(MINDRA, Accountant), roleNames: renamed })),
      ).toEqual([holding('Kế toán viên')]);
    });

    it.each([
      ['has resigned everywhere', { hasResigned: true }],
      ['is about to leave a named company (R04)', { resigningCompanyIds: [MINDRA.id] }],
    ])('is refused to someone who %s (3f)', (_who, over) => {
      expect(decideCeoAssignment(facts(over))).toEqual([RESIGNED]);
    });

    it('names a resignation first, then the lock, the role held, and the roles in the way', () => {
      const everything = facts({
        hasResigned: true,
        isLocked: true,
        held: [...at(MINDRA, Ceo, Accountant)],
      });

      expect(decideCeoAssignment(everything)).toEqual([RESIGNED]);
      expect(decideCeoAssignment({ ...everything, hasResigned: false })).toEqual([LOCKED]);
      expect(decideCeoAssignment({ ...everything, hasResigned: false, isLocked: false })).toEqual([
        alreadyAt('Mindra'),
      ]);
    });
  });
});
