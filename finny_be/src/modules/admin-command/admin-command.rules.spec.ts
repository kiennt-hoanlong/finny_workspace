import {
  composeDocumentKey,
  decideUnlock,
  findPeopleClash,
  IUnlockFacts,
} from './admin-command.rules';

const MINDRA = { id: 'mdr', code: 'MDR', name: 'Mindra', isActive: true, chiefAccountantId: null };
const HOAN_LONG = {
  id: 'hl',
  code: 'HL',
  name: 'Hoàn Long',
  isActive: true,
  chiefAccountantId: null,
};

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
    const RESIGNED =
      'Người được giao đã nghỉ việc hoặc đã ghi ngày nghỉ việc. Hãy kiểm tra lại văn bản';
    const NOT_LOCKED = 'Tài khoản của người được giao không bị khóa. Hãy kiểm tra lại văn bản';
    const noRoleAt = (companies: string): string =>
      `Người được giao không giữ vai trò Quản trị tại ${companies}. Hãy kiểm tra lại văn bản`;
    const stillHas = (code: string): string =>
      `Pháp nhân ${code} vẫn còn quản trị viên đang hoạt động. Hãy nhờ quản trị viên đó làm trên màn hình`;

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
});
