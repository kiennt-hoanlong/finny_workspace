import { EApiErrorCode, EAuditAction, EAuditSource, ECompanyStatus } from '@finny/shared';
import { CompanyRole, EmployeeStatus, SessionEndReason, User, UserStatus } from '@prisma/client';
import { IAdminCommandArguments } from '../src/modules/admin-command/admin-command.input';
import {
  AdminCommandStop,
  composeAdminCommandReport,
  IAdminCommandReport,
} from '../src/modules/admin-command/admin-command.report';
import { AdminCommandService } from '../src/modules/admin-command/admin-command.service';
import { AuditLogService } from '../src/modules/audit-log/audit-log.service';
import {
  createCompany,
  createEmployee,
  createUser,
  grantRole,
  IGroup,
  openSession,
  setUpGroup,
  signIn,
  waitFor,
} from './support/actors';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';

const { ACCOUNTANT, CASHIER, CEO, CHIEF_ACCOUNTANT, COMPANY_ADMIN, MANAGER, REQUESTER } =
  CompanyRole;
const NEXT_MONTH = new Date(Date.now() + 30 * 24 * 3_600_000);
const TEMP_PASSWORD_SUBJECT = 'Finny: mật khẩu tạm';
const CONTROL_SUBJECT = 'Finny: thông báo kiểm soát';
const RUN_BY = 'Kỹ sư trực';
const CHECK = 'Hãy kiểm tra lại văn bản';
const stillHas = (code: string): string =>
  `Pháp nhân ${code} vẫn còn quản trị viên đang hoạt động. Hãy nhờ quản trị viên đó làm trên màn hình`;
const stillHolds = (name: string, roles: string): string =>
  `${name} còn giữ vai trò ${roles}. Hãy bổ sung văn bản ghi các vai trò cần gỡ`;
const notRemovable = (name: string, role: string): string =>
  `Không gỡ được vai trò ${role} của ${name} vì còn là người cuối cùng giữ vai trò này hoặc đang đứng tên kế toán trưởng. Hãy bổ sung văn bản`;

/**
 * FIN-01 QT-48, Bảng 3.4: the three jobs of the administration command that give rights back:
 * a new temporary password, the administrator role, the director role.
 */
describe('FIN-01 QT-48: the administration command, giving rights (e2e)', () => {
  let app: ITestApp;
  let group: IGroup;
  let admin: User;
  let ceo: User;
  let person: User;
  /** A company without any administrator. */
  let empty: { id: string };

  const mailsTo = (email: string, subject: string) =>
    app.outbox.filter((mail) => mail.to === email && mail.subject === subject);
  const settled = (): Promise<void> =>
    waitFor(
      async () =>
        (await app.prisma.notificationOutbox.count({ where: { status: 'PENDING' } })) === 0,
    );
  const reload = (user: User) => app.prisma.user.findUniqueOrThrow({ where: { id: user.id } });
  const rolesOf = async (userId: string): Promise<string[]> =>
    (
      await app.prisma.userCompanyRole.findMany({
        where: { userId },
        select: { role: true, company: { select: { code: true } } },
      })
    )
      .map(({ role, company }) => `${company.code}:${role}`)
      .sort();
  const run = async (over: Partial<IAdminCommandArguments>): Promise<IAdminCommandReport> => {
    try {
      return composeAdminCommandReport(
        await app.get(AdminCommandService).run({
          job: 'grant-admin',
          runBy: RUN_BY,
          signedBy: ceo.name,
          documentNo: '12/2027',
          documentDate: '2027-01-04',
          email: person.email,
          companies: ['E'],
          ...over,
        }),
      );
    } catch (error) {
      if (error instanceof AdminCommandStop) {
        return { lines: error.lines, exitCode: 1 };
      }
      throw error;
    }
  };
  const readAll = async () => ({
    users: await app.prisma.user.findMany({ orderBy: { id: 'asc' } }),
    roles: await app.prisma.userCompanyRole.findMany({
      orderBy: [{ userId: 'asc' }, { companyId: 'asc' }, { role: 'asc' }],
    }),
    openSessions: await app.prisma.session.count({ where: { endedAt: null } }),
    lines: await app.prisma.auditLog.count(),
    notices: await app.prisma.notificationOutbox.count(),
    runs: await app.prisma.adminCommandRun.count(),
    mails: app.outbox.length,
  });
  const expectStop = async (
    over: Partial<IAdminCommandArguments>,
    ...lines: string[]
  ): Promise<void> => {
    const before = await readAll();
    expect(await run(over)).toEqual({ lines, exitCode: 1 });
    expect(await readAll()).toEqual(before);
  };
  const expectDone = async (
    over: Partial<IAdminCommandArguments>,
    sentence: string,
  ): Promise<void> => {
    expect(await run(over)).toEqual({ lines: [sentence], exitCode: 0 });
  };
  const linesAfter = (seq: number) =>
    app.prisma.auditLog.findMany({ where: { seq: { gt: seq } }, orderBy: { seq: 'asc' } });
  const lastSeq = async () =>
    (await app.prisma.auditLog.findFirstOrThrow({ orderBy: { seq: 'desc' } })).seq;
  /** An administrator whose only employee record ended while the account stayed open. */
  const createFormerAdministrator = async (companyId: string): Promise<User> => {
    const former = await createUser(app, { name: 'Quản trị viên cũ' });
    await grantRole(app, former.id, companyId, COMPANY_ADMIN);
    await createEmployee(app, former.id, companyId, EmployeeStatus.RESIGNED);
    return former;
  };

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    app.refusedAddresses.clear();
    group = await setUpGroup(app);
    ({ administrator: admin, ceoHoanLong: ceo } = group.people);
    empty = await createCompany(app, { code: 'E', name: 'Công ty E' });
    person = await createUser(app, { name: 'Người được giao' });
  });

  afterEach(() => settled());

  afterAll(() => app.close());

  it('answers the twenty runs QA asks for, in their order (TC-569 to TC-1294)', async () => {
    const newUser = (name: string, over = {}) =>
      createUser(app, { name: `RunC Kiểm thử ${name}`, ...over });
    const a = await createCompany(app, { code: 'QT48A', name: 'Công ty Kiểm thử QT48A' });
    const b = await createCompany(app, { code: 'QT48B', name: 'Công ty Kiểm thử QT48B' });
    const r22 = await createCompany(app, { code: 'RUNB22', name: 'Công ty Kiểm thử RUNB22 sửa' });
    const r30 = await createCompany(app, { code: 'RUNB30', name: 'Công ty ABC' });
    const u: Record<number, User> = {};
    for (const n of [1, 3, 4, 5, 6, 7, 8, 9, 10, 11]) {
      u[n] = await newUser(`608-${n}`);
    }
    u[2] = await newUser('608-2', { status: UserStatus.LOCKED, lockedAt: new Date() });
    const of = (n: number): User => u[n] ?? person;
    const runner = await createUser(app, { name: RUN_BY });
    for (const [n, company] of [
      [1, b],
      [3, a],
    ] as const) {
      await grantRole(app, of(n).id, company.id, CHIEF_ACCOUNTANT);
      await app.prisma.company.update({
        where: { id: company.id },
        data: { chiefAccountantId: of(n).id },
      });
    }
    await grantRole(app, of(4).id, a.id, ACCOUNTANT);
    await createEmployee(app, of(5).id, a.id);
    await app.prisma.employee.updateMany({
      where: { userId: of(5).id },
      data: { resignationDate: NEXT_MONTH },
    });
    await grantRole(app, of(6).id, group.mindra.id, COMPANY_ADMIN);
    await app.prisma.company.update({
      where: { id: b.id },
      data: { status: ECompanyStatus.Inactive },
    });
    const absent = await createUser(app, { name: 'Quản trị viên vắng mặt' });
    await grantRole(app, absent.id, r30.id, COMPANY_ADMIN);
    const m12 = await createUser(app, {
      name: 'RunM Kiểm thử 12',
      status: UserStatus.LOCKED,
      lockedAt: new Date(),
      isEmergencyLocked: true,
    });
    await grantRole(app, m12.id, group.hoanLong.id, COMPANY_ADMIN);
    const m7 = await createFormerAdministrator(r22.id);
    const no = (n: string): string => `QA-${n}/2026`;
    const to = (n: number, documentNo: string, code: string) => ({
      email: of(n).email,
      documentNo: no(documentNo),
      companies: [code],
    });
    const ceoJob = { job: 'assign-ceo' };

    await expectStop(
      { ...to(9, '', 'QT48A'), documentNo: undefined },
      'Thiếu số văn bản. Hãy nhập đủ theo văn bản',
    );
    await expectStop(
      { ...to(9, '002', 'QT48A'), email: undefined },
      'Thiếu email người được giao. Hãy nhập đủ theo văn bản',
    );
    await expectStop(
      { ...to(9, '003', 'QT48A'), email: runner.email },
      'Người chạy lệnh không được là người được giao trong văn bản. Hãy nhờ người khác trong đội phát triển chạy lệnh',
    );
    await expectStop(
      { ...to(9, '004', 'QT48A'), email: ceo.email },
      'Người ký văn bản không được là người được giao. Hãy nhờ Tổng giám đốc khác ký',
    );
    await expectStop(to(9, '005', 'MDR'), stillHas('MDR'));
    await expectStop(to(4, '006', 'QT48A'), stillHolds(of(4).name, 'Kế toán'));
    await expectStop(
      to(9, '007', 'KHONGCO'),
      `Pháp nhân KHONGCO không có trong hệ thống. ${CHECK}`,
    );
    await expectStop(
      to(5, '008', 'QT48A'),
      `Người được giao đã nghỉ việc hoặc đã ghi ngày nghỉ việc. ${CHECK}`,
    );
    await expectStop(
      { ...to(2, '009', 'MDR'), adminsUnavailable: 'long-absence' },
      `Tài khoản của người được giao đã bị khóa. ${CHECK}`,
    );
    await expectStop(
      { ...to(3, '010', 'QT48A'), removeRoles: ['QT48A:CHIEF_ACCOUNTANT'] },
      notRemovable(of(3).name, 'Kế toán trưởng'),
    );
    await expectDone(
      { ...to(6, '011', 'MDR'), job: 'reissue-password', adminsUnavailable: 'forgot-password' },
      `Đã cấp lại mật khẩu tạm cho RunC Kiểm thử 608-6 tại Mindra theo văn bản số ${no('011')}`,
    );
    await expectStop(to(9, '011', 'QT48A'), `Văn bản số ${no('011')} đã được dùng. ${CHECK}`);
    await expectStop(
      { ...to(1, '012', 'QT48B'), removeRoles: ['QT48B:CHIEF_ACCOUNTANT'] },
      notRemovable(of(1).name, 'Kế toán trưởng'),
    );
    await expectDone(
      to(7, '002', 'QT48B'),
      `Đã giao quyền quản trị tại Công ty Kiểm thử QT48B cho RunC Kiểm thử 608-7 theo văn bản số ${no('002')}`,
    );
    await expectDone(
      { job: 'unlock', email: m12.email, documentNo: no('013'), companies: ['HL'] },
      `Đã mở khóa tài khoản của RunM Kiểm thử 12 tại Hoàn Long và gửi mật khẩu tạm mới theo văn bản số ${no('013')}`,
    );
    await expectDone(
      to(8, '014', 'RUNB22'),
      `Đã giao quyền quản trị tại Công ty Kiểm thử RUNB22 sửa cho RunC Kiểm thử 608-8 theo văn bản số ${no('014')}`,
    );
    expect((await reload(m7)).status).toBe(UserStatus.LOCKED);
    await expectDone(
      { ...to(9, '015', 'RUNB30'), adminsUnavailable: 'long-absence' },
      `Đã giao quyền quản trị tại Công ty ABC cho RunC Kiểm thử 608-9 theo văn bản số ${no('015')}`,
    );
    expect((await reload(absent)).status).toBe(UserStatus.ACTIVE);
    await expectDone(
      { ...to(10, '016', 'MDR'), ...ceoJob },
      `Đã gán vai trò Tổng giám đốc cho RunC Kiểm thử 608-10 tại Mindra theo văn bản số ${no('016')}`,
    );
    await expectDone(
      { ...to(11, '017', 'MDR'), ...ceoJob, companies: ['MDR', 'RUNB30'] },
      `Đã gán vai trò Tổng giám đốc cho RunC Kiểm thử 608-11 tại Mindra, Công ty ABC theo văn bản số ${no('017')}`,
    );
    await expectStop(
      { ...to(10, '018', 'MDR'), ...ceoJob },
      `Người được giao đã giữ vai trò này tại Mindra. ${CHECK}`,
    );
    expect((await app.prisma.company.findUniqueOrThrow({ where: { id: b.id } })).status).toBe(
      ECompanyStatus.Inactive,
    );
  });

  describe('a new temporary password', () => {
    const reissue = { job: 'reissue-password', companies: ['MDR'] };

    it('replaces the password, ends the sessions and tells the directors', async () => {
      await openSession(app, admin.email);
      const seq = await lastSeq();

      await expectDone(
        { ...reissue, email: admin.email },
        `Đã cấp lại mật khẩu tạm cho ${admin.name} tại Mindra theo văn bản số 12/2027`,
      );

      const mail = mailsTo(admin.email, TEMP_PASSWORD_SUBJECT);
      expect(mail).toHaveLength(1);
      expect(await app.prisma.session.findFirst({ where: { userId: admin.id } })).toMatchObject({
        endReason: SessionEndReason.PASSWORD_RESET,
      });
      expect((await signIn(app, admin.email)).code).toBe(EApiErrorCode.InvalidCredentials);
      const password = /Mật khẩu tạm của bạn là (\S+),/.exec(mail[0]?.text ?? '')?.[1];
      expect((await signIn(app, admin.email, { password })).status).toBe(200);
      expect(mailsTo(ceo.email, CONTROL_SUBJECT)[0]?.text).toContain(
        `vừa cấp lại mật khẩu tạm cho ${admin.name} tại Mindra theo văn bản số 12/2027`,
      );
      expect((await linesAfter(seq))[0]).toMatchObject({
        source: EAuditSource.AdminCommand,
        runBy: 'Kỹ sư trực, văn bản 12/2027 ngày 04/01/2027',
        objectId: admin.id,
        after: { mustChangePassword: true },
      });
    });

    it('is refused to who is no administrator there, has no account, is locked, or beside another', async () => {
      await expectStop(
        { ...reissue },
        `Người được giao không giữ vai trò Quản trị tại Mindra. ${CHECK}`,
      );
      await expectStop(
        { ...reissue, email: 'khong.co@mindra.vn' },
        `Không có tài khoản nào dùng email khong.co@mindra.vn. ${CHECK}`,
      );
      await grantRole(app, person.id, group.mindra.id, COMPANY_ADMIN);
      await expectStop({ ...reissue }, stillHas('MDR'));
      await app.prisma.user.update({
        where: { id: person.id },
        data: { status: UserStatus.LOCKED },
      });
      await expectStop({ ...reissue }, `Tài khoản của người được giao đã bị khóa. ${CHECK}`);
    });

    it('says when the password did not reach its owner', async () => {
      app.refusedAddresses.add(admin.email);

      expect(await run({ ...reissue, email: admin.email })).toEqual({
        lines: [
          `Đã cấp lại mật khẩu tạm cho ${admin.name} tại Mindra theo văn bản số 12/2027. Chưa gửi được mật khẩu tạm tới ${admin.email}`,
        ],
        exitCode: 2,
      });
    });
  });

  describe('the administrator role', () => {
    it('adds the account of someone new, who then signs in there', async () => {
      const email = 'nguoi.moi@mindra.vn';
      await expectStop({ email }, 'Thiếu họ tên người được giao. Hãy nhập đủ theo văn bản');
      await expectStop(
        { email, name: RUN_BY.toUpperCase() },
        'Người chạy lệnh không được là người được giao trong văn bản. Hãy nhờ người khác trong đội phát triển chạy lệnh',
      );
      await expectStop({ email, name: 'Người mới', companies: ['MDR'] }, stillHas('MDR'));
      await expectStop(
        { email, name: 'Người mới', removeRoles: ['E:ACCOUNTANT'] },
        `Người được giao không giữ vai trò Kế toán tại Công ty E. ${CHECK}`,
      );

      await expectDone(
        { email, name: 'Người mới' },
        'Đã giao quyền quản trị tại Công ty E cho Người mới theo văn bản số 12/2027',
      );

      const added = await app.prisma.user.findUniqueOrThrow({ where: { email } });
      expect(added).toMatchObject({ mustChangePassword: true, defaultCompanyId: empty.id });
      expect(await rolesOf(added.id)).toEqual(['E:COMPANY_ADMIN']);
      const text = mailsTo(email, TEMP_PASSWORD_SUBJECT)[0]?.text ?? '';
      const password = /Mật khẩu tạm của bạn là (\S+),/.exec(text)?.[1];
      expect((await signIn(app, email, { password })).status).toBe(200);
    });

    it('takes the named roles away, ends the sessions and writes a line for each change', async () => {
      await grantRole(app, person.id, group.mindra.id, ACCOUNTANT);
      await grantRole(app, person.id, empty.id, CASHIER);
      await grantRole(app, person.id, group.mindra.id, MANAGER);
      await openSession(app, person.email);
      await expectStop({ removeRoles: ['E:CASHIER'] }, stillHolds(person.name, 'Kế toán'));
      const seq = await lastSeq();

      await expectDone(
        { removeRoles: ['E:CASHIER', 'MDR:ACCOUNTANT'] },
        `Đã giao quyền quản trị tại Công ty E cho ${person.name} theo văn bản số 12/2027`,
      );

      // Mindra allows dual roles, so Manager stays there (QT-45.1 a).
      expect(await rolesOf(person.id)).toEqual(['E:COMPANY_ADMIN', 'MDR:MANAGER']);
      expect(await app.prisma.session.count({ where: { userId: person.id, endedAt: null } })).toBe(
        0,
      );
      expect(mailsTo(person.email, TEMP_PASSWORD_SUBJECT)).toHaveLength(0);
      expect(await linesAfter(seq)).toMatchObject([
        {
          action: EAuditAction.Delete,
          companyId: empty.id,
          before: { roles: ['CASHIER'], removedRoles: ['CASHIER'] },
        },
        {
          action: EAuditAction.Delete,
          companyId: group.mindra.id,
          before: { removedRoles: ['ACCOUNTANT'] },
        },
        {
          action: EAuditAction.Create,
          companyId: empty.id,
          after: { roles: ['COMPANY_ADMIN'], assignedRoles: ['COMPANY_ADMIN'] },
        },
      ]);
    });

    it('refuses an extra role at a company without the dual-role mark', async () => {
      await grantRole(app, person.id, empty.id, REQUESTER);

      await expectStop({}, stillHolds(person.name, 'Người lập phiếu'));
    });

    it('refuses a role the person does not hold, or who already is an administrator there', async () => {
      await expectStop(
        { removeRoles: ['MDR:ACCOUNTANT'] },
        `Người được giao không giữ vai trò Kế toán tại Mindra. ${CHECK}`,
      );
      await grantRole(app, person.id, empty.id, COMPANY_ADMIN);
      await expectStop({}, `Người được giao đã giữ vai trò này tại Công ty E. ${CHECK}`);
    });

    it('locks only the former administrators who resigned, there', async () => {
      const former = await createFormerAdministrator(empty.id);
      const elsewhere = await createFormerAdministrator(
        (await createCompany(app, { code: 'F' })).id,
      );
      const locked = await createUser(app, { name: 'Đã khóa', status: UserStatus.LOCKED });
      await grantRole(app, locked.id, empty.id, COMPANY_ADMIN);
      await app.prisma.session.create({
        data: { userId: former.id, refreshTokenHash: 'open', expiresAt: NEXT_MONTH },
      });
      const seq = await lastSeq();

      expect((await run({})).exitCode).toBe(0);

      expect(await reload(former)).toMatchObject({
        status: UserStatus.LOCKED,
        lockedById: null,
        isEmergencyLocked: false,
      });
      expect((await reload(elsewhere)).status).toBe(UserStatus.ACTIVE);
      expect((await reload(locked)).lockedAt).toBeNull();
      expect(await app.prisma.session.findFirst({ where: { userId: former.id } })).toMatchObject({
        endReason: SessionEndReason.ACCOUNT_LOCKED,
      });
      expect(app.outbox.filter(({ to }) => to === former.email)).toHaveLength(1);
      expect((await linesAfter(seq))[0]).toMatchObject({
        objectId: former.id,
        after: { status: UserStatus.LOCKED, reason: 'RESIGNED' },
      });
    });
  });

  describe('the director role', () => {
    const assign = { job: 'assign-ceo' };

    it('needs no condition about administrators, and replaces the roles named', async () => {
      await grantRole(app, person.id, group.mindra.id, CHIEF_ACCOUNTANT);
      await expectStop(
        { ...assign, companies: ['MDR'] },
        stillHolds(person.name, 'Kế toán trưởng'),
      );

      await expectDone(
        { ...assign, companies: ['MDR'], removeRoles: ['MDR:CHIEF_ACCOUNTANT'] },
        `Đã gán vai trò Tổng giám đốc cho ${person.name} tại Mindra theo văn bản số 12/2027`,
      );

      expect(await rolesOf(person.id)).toEqual(['MDR:CEO']);
    });

    it('is refused to an administrator anywhere, who cannot lose the last such role', async () => {
      await grantRole(app, person.id, empty.id, COMPANY_ADMIN);
      await expectStop({ ...assign, companies: ['MDR'] }, stillHolds(person.name, 'Quản trị'));
      await expectStop(
        { ...assign, companies: ['MDR'], removeRoles: ['E:COMPANY_ADMIN'] },
        notRemovable(person.name, 'Quản trị'),
      );
      // An inactive company may lose its last administrator (QT-11 c).
      await app.prisma.company.update({
        where: { id: empty.id },
        data: { status: ECompanyStatus.Inactive },
      });
      expect(
        (await run({ ...assign, companies: ['MDR'], removeRoles: ['E:COMPANY_ADMIN'] })).exitCode,
      ).toBe(0);
    });

    it('leaves an accountant of another company be', async () => {
      await grantRole(app, person.id, empty.id, ACCOUNTANT);

      expect((await run({ ...assign, companies: ['MDR'] })).exitCode).toBe(0);

      expect(await rolesOf(person.id)).toEqual([`E:${ACCOUNTANT}`, `MDR:${CEO}`]);
    });
  });

  describe('one run at a time', () => {
    it('gives the role once to two documents that start together', async () => {
      for (let round = 0; round < 4; round += 1) {
        const target = await createUser(app, { name: `Người ${round}` });
        const reports = await Promise.all(
          ['A', 'B'].map((letter) =>
            run({
              job: 'assign-ceo',
              email: target.email,
              companies: ['MDR'],
              documentNo: `${letter}${round}`,
            }),
          ),
        );

        expect(reports.map(({ exitCode }) => exitCode).sort()).toEqual([0, 1]);
        expect(reports.find(({ exitCode }) => exitCode === 1)?.lines).toEqual([
          `Người được giao đã giữ vai trò này tại Mindra. ${CHECK}`,
        ]);
      }
    });

    it('adds one account, and one administrator, when two documents name someone new', async () => {
      for (let round = 0; round < 4; round += 1) {
        const code = `N${round}`;
        await createCompany(app, { code, name: code });
        const reports = await Promise.all(
          ['A', 'B'].map((letter) =>
            run({
              email: `moi${round}@mindra.vn`,
              name: 'Người mới',
              companies: [code],
              documentNo: `${letter}${round}`,
            }),
          ),
        );

        expect(reports.map(({ exitCode }) => exitCode).sort()).toEqual([0, 1]);
        expect(reports.find(({ exitCode }) => exitCode === 1)?.lines).toEqual([
          `Người được giao đã giữ vai trò này tại ${code}. ${CHECK}`,
        ]);
        expect(mailsTo(`moi${round}@mindra.vn`, TEMP_PASSWORD_SUBJECT)).toHaveLength(1);
      }
    });

    it('saves nothing when the save fails half-way', async () => {
      const former = await createFormerAdministrator(empty.id);
      const before = await readAll();
      const failing = jest
        .spyOn(app.get(AuditLogService), 'record')
        .mockRejectedValueOnce(new Error('audit log unavailable'));

      await expect(run({ email: 'moi@mindra.vn', name: 'Người mới' })).rejects.toThrow(
        'audit log unavailable',
      );
      failing.mockRestore();
      expect(await readAll()).toEqual(before);
      expect((await reload(former)).status).toBe(UserStatus.ACTIVE);
    });
  });
});
