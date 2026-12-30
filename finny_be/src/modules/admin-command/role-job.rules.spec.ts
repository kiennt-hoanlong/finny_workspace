import { ECompanyRole } from '@finny/shared';
import { UserStatus } from '@prisma/client';
import { IRecoveryAccount } from '../users/user-recovery.service';
import { INamedCompany } from './admin-command.rules';
import { decideReissue, decideRoleJob, IRoleJobFacts } from './role-job.rules';

const { Accountant, Ceo, ChiefAccountant, CompanyAdmin, Manager, ReportViewer } = ECompanyRole;
const MINDRA: INamedCompany = {
  id: 'mdr',
  code: 'MDR',
  name: 'Mindra',
  isActive: true,
  chiefAccountantId: 'qc',
};
const HOAN_LONG: INamedCompany = { ...MINDRA, id: 'hl', code: 'HL', name: 'Hoàn Long' };
const ACCOUNT: IRecoveryAccount = {
  id: 'qc',
  email: 'qc@mindra.vn',
  name: 'Trưởng bộ phận QC',
  status: UserStatus.ACTIVE,
  lockedAt: null,
  lockedById: null,
  isEmergencyLocked: false,
  hasResigned: false,
  resigningCompanyIds: [],
  roles: [],
};
const NAMES = new Map([
  [Accountant, 'Kế toán'],
  [ChiefAccountant, 'Kế toán trưởng'],
  [CompanyAdmin, 'Quản trị'],
  [Manager, 'Quản lý'],
  [ReportViewer, 'Xem báo cáo'],
]);
const RESIGNED =
  'Người được giao đã nghỉ việc hoặc đã ghi ngày nghỉ việc. Hãy kiểm tra lại văn bản';
const LOCKED = 'Tài khoản của người được giao đã bị khóa. Hãy kiểm tra lại văn bản';
const STILL_HAS =
  'Pháp nhân MDR vẫn còn quản trị viên đang hoạt động. Hãy nhờ quản trị viên đó làm trên màn hình';
const stillHolds = (roles: string): string =>
  `Trưởng bộ phận QC còn giữ vai trò ${roles}. Hãy bổ sung văn bản ghi các vai trò cần gỡ`;

describe('the rules of giving a role by document', () => {
  const decide = (
    { roles = [], ...over }: Partial<IRoleJobFacts> & Pick<Partial<IRecoveryAccount>, 'roles'>,
    account: Partial<IRecoveryAccount> = {},
  ): string[] =>
    decideRoleJob({
      given: CompanyAdmin,
      account: { ...ACCOUNT, roles, ...account },
      companies: [MINDRA],
      removals: [],
      lastHeld: [],
      otherAdministratorCompanyIds: [],
      areAdminsUnavailable: false,
      dualRoleCompanyIds: ['mdr'],
      roleNames: NAMES,
      ...over,
    });

  it('gives one group of reasons at a time: the account, the roles, 3d, 3e', () => {
    const roles = [{ companyId: 'mdr', role: ChiefAccountant }];
    const removals = [{ company: MINDRA, role: ChiefAccountant }];
    const otherAdministratorCompanyIds = ['mdr'];
    const all = { roles, removals, otherAdministratorCompanyIds };

    expect(decide(all, { hasResigned: true, status: UserStatus.LOCKED })).toEqual([RESIGNED]);
    expect(decide(all, { status: UserStatus.LOCKED })).toEqual([LOCKED]);
    expect(decide(all)).toEqual([expect.stringContaining('Không gỡ được vai trò Kế toán trưởng')]);
    expect(decide({ ...all, removals: [] })).toEqual([STILL_HAS]);
    expect(decide({ ...all, removals: [], areAdminsUnavailable: true })).toEqual([
      stillHolds('Kế toán trưởng'),
    ]);
  });

  it('looks at a recorded last day only at the companies of the document', () => {
    expect(decide({}, { resigningCompanyIds: ['mdr'] })).toEqual([RESIGNED]);
    expect(decide({}, { resigningCompanyIds: ['hl'] })).toEqual([]);
  });

  it('names once each role an administrator may not keep, at any company (QT-45.1)', () => {
    const roles = [
      { companyId: 'hl', role: Accountant },
      { companyId: 'mdr', role: Accountant },
      { companyId: 'mdr', role: Manager },
      { companyId: 'hl', role: Manager },
      { companyId: 'hl', role: CompanyAdmin },
    ];

    expect(decide({ roles })).toEqual([stillHolds('Kế toán, Quản lý')]);
    expect(decide({ roles: roles.slice(2), dualRoleCompanyIds: ['mdr', 'hl'] })).toEqual([]);
  });

  it('keeps a director from the accounting of the same company and any administration (QT-27)', () => {
    const given = Ceo;

    expect(decide({ given, roles: [{ companyId: 'hl', role: Accountant }] })).toEqual([]);
    expect(decide({ given, roles: [{ companyId: 'mdr', role: ReportViewer }] })).toEqual([]);
    expect(decide({ given, roles: [{ companyId: 'mdr', role: Accountant }] })).toEqual([
      stillHolds('Kế toán'),
    ]);
    expect(decide({ given, roles: [{ companyId: 'hl', role: CompanyAdmin }] })).toEqual([
      stillHolds('Quản trị'),
    ]);
  });

  it('lets the chief accountant role go where someone else stands as chief accountant', () => {
    const company = { ...HOAN_LONG, chiefAccountantId: 'other' };

    expect(
      decide({
        roles: [{ companyId: 'hl', role: ChiefAccountant }],
        removals: [{ company, role: ChiefAccountant }],
      }),
    ).toEqual([]);
  });

  it('names every company where the role is held already', () => {
    const roles = ['hl', 'mdr'].map((companyId) => ({ companyId, role: CompanyAdmin }));

    expect(decide({ roles, companies: [HOAN_LONG, MINDRA] })).toEqual([
      'Người được giao đã giữ vai trò này tại Hoàn Long, Mindra. Hãy kiểm tra lại văn bản',
    ]);
  });

  it('gives a new password only to an administrator nobody else can help', () => {
    const facts = {
      account: { ...ACCOUNT, roles: [{ companyId: 'mdr', role: CompanyAdmin }] },
      companies: [MINDRA],
      otherAdministratorCompanyIds: ['mdr'],
      areAdminsUnavailable: false,
    };

    expect(decideReissue(facts)).toEqual([STILL_HAS]);
    expect(decideReissue({ ...facts, areAdminsUnavailable: true })).toEqual([]);
    expect(decideReissue({ ...facts, companies: [HOAN_LONG, MINDRA] })).toEqual([
      'Người được giao không giữ vai trò Quản trị tại Hoàn Long. Hãy kiểm tra lại văn bản',
    ]);
  });
});
