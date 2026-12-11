import { readFileSync } from 'node:fs';
import path from 'node:path';
import {
  composePermissionCode,
  DEFAULT_ROLE_PERMISSIONS,
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EAuditSource,
  ECompanyRole,
  EPermissionAction,
} from '@finny/shared';
import { CompanyRole, OutboxStatus } from '@prisma/client';
import {
  findBrokenAuditLine,
  IAuditLine,
  IJsonObject,
} from '../src/modules/audit-log/audit-log.rules';
import { InitialSetupService } from '../src/modules/setup/initial-setup.service';
import { TSetupData, SetupError } from '../src/modules/setup/setup-data.schema';
import { TemporaryPasswordService } from '../src/modules/users/temporary-password.service';
import { UserCredentialsService } from '../src/modules/users/user-credentials.service';
import { createUser, signIn } from './support/actors';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { loginResultSchema } from './support/schemas';

const SAMPLE: TSetupData = JSON.parse(
  readFileSync(path.resolve(__dirname, '../prisma/setup-data.example.json'), 'utf8'),
) as TSetupData;
const HOUR = 3_600_000;
const ADMIN_EMAIL = SAMPLE.people.administrator.email;
const QC_EMAIL = SAMPLE.people.qcHead.email;
const MAX_ATTEMPTS = Number(process.env.LOGIN_MAX_ATTEMPTS);
const IP = '203.0.113.40';

const waitFor = async (isDone: () => boolean | Promise<boolean>): Promise<void> => {
  for (let round = 0; round < 80; round += 1) {
    if (await isDone()) {
      return;
    }
    await new Promise((resolve) => {
      setTimeout(resolve, 100);
    });
  }
  throw new Error('Waited eight seconds for something that did not happen');
};

describe('FIN-01 QT-46 and QT-47: the initial setup and the notices it sends', () => {
  let app: ITestApp;
  let setup: InitialSetupService;

  const mailsTo = (email: string, subject: string) =>
    app.outbox.filter((mail) => mail.to === email && mail.subject === subject);
  /** The temporary password is nowhere but in the mail. */
  const mailedPassword = (email: string): string => {
    const mail = mailsTo(email, 'Finny: mật khẩu tạm').at(-1);
    const password = /Mật khẩu tạm của bạn là (\S+),/.exec(mail?.text ?? '')?.[1];
    if (!password) {
      throw new Error(`No temporary password was mailed to ${email}`);
    }
    return password;
  };
  const companyByCode = (code: string) => app.prisma.company.findUniqueOrThrow({ where: { code } });
  const userByEmail = (email: string) => app.prisma.user.findUniqueOrThrow({ where: { email } });
  const rolesOf = async (email: string): Promise<string[]> => {
    const roles = await app.prisma.userCompanyRole.findMany({
      where: { user: { email } },
      select: { role: true, company: { select: { code: true } } },
    });
    return roles.map(({ role, company }) => `${company.code}:${role}`).sort();
  };

  beforeAll(async () => {
    app = await startApp();
    setup = app.get(InitialSetupService);
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    app.outbox.length = 0;
    app.refusedAddresses.clear();
  });

  afterAll(() => app.close());

  describe('on an empty database', () => {
    beforeEach(() => setup.run(SAMPLE));

    it('H01 creates Hoàn Long and Mindra', async () => {
      const [hoanLong, mindra] = [await companyByCode('HL'), await companyByCode('MDR')];
      const [ceo, director, chief] = await Promise.all([
        userByEmail(SAMPLE.people.ceoHoanLong.email),
        userByEmail(SAMPLE.people.directorMindra.email),
        userByEmail(SAMPLE.people.chiefAccountant.email),
      ]);

      expect(hoanLong).toMatchObject({
        name: 'Hoàn Long',
        parentCompanyId: null,
        allowDualRoles: true,
        legalRepId: ceo.id,
        chiefAccountantId: chief.id,
      });
      expect(mindra).toMatchObject({
        name: 'Mindra',
        parentCompanyId: hoanLong.id,
        allowDualRoles: true,
        legalRepId: director.id,
        chiefAccountantId: chief.id,
      });
      expect(mindra.ownershipRatio?.toString()).toBe('0.92');
      expect(await app.prisma.company.count()).toBe(2);
    });

    it('H02 creates the eight departments with their heads', async () => {
      const departments = await app.prisma.department.findMany({
        orderBy: [{ company: { code: 'asc' } }, { code: 'asc' }],
        select: {
          code: true,
          name: true,
          company: { select: { code: true } },
          head: { select: { fullName: true } },
        },
      });

      expect(
        departments.map(({ company, code, name, head }) => [
          company.code,
          code,
          name,
          head?.fullName ?? null,
        ]),
      ).toEqual([
        ['HL', 'BTGD', 'Ban Tổng giám đốc', null],
        ['HL', 'KD', 'Bộ phận Kinh doanh', 'Trưởng bộ phận kinh doanh'],
        ['HL', 'KTT', 'Bộ phận Kế toán', 'Kế toán trưởng'],
        ['HL', 'NS', 'Bộ phận Nhân sự', 'Trưởng bộ phận nhân sự'],
        ['MDR', 'BGD', 'Ban Giám đốc', null],
        ['MDR', 'CL', 'Bộ phận Chiến lược', 'Trưởng bộ phận chiến lược'],
        ['MDR', 'PT', 'Bộ phận Phát triển', 'Quản trị viên'],
        ['MDR', 'QC', 'Bộ phận QC', 'Trưởng bộ phận QC'],
      ]);
    });

    it('H03 creates eight accounts, each with one employee record in its department', async () => {
      const employees = await app.prisma.employee.findMany({
        orderBy: [{ company: { code: 'asc' } }, { code: 'asc' }],
        select: {
          code: true,
          fullName: true,
          hireDate: true,
          citizenId: true,
          company: { select: { code: true } },
          department: { select: { code: true } },
          user: { select: { email: true, name: true, mustChangePassword: true } },
        },
      });

      expect(employees).toHaveLength(8);
      expect(await app.prisma.user.count()).toBe(8);
      expect(employees.find((employee) => employee.user?.email === QC_EMAIL)).toMatchObject({
        code: 'NV012',
        fullName: 'Trưởng bộ phận QC',
        citizenId: null,
        company: { code: 'MDR' },
        department: { code: 'QC' },
        hireDate: new Date('2026-01-01'),
        user: { name: 'Trưởng bộ phận QC', mustChangePassword: true },
      });
      expect(
        employees
          .filter((employee) => ['BTGD', 'BGD'].includes(employee.department.code))
          .map((employee) => employee.fullName),
      ).toEqual(['Tổng giám đốc Hoàn Long', 'Giám đốc Mindra']);
    });

    it('H04 gives everyone the roles of QT-47.4, and nobody the cashier role', async () => {
      const { people } = SAMPLE;

      expect(await rolesOf(people.ceoHoanLong.email)).toEqual(['HL:CEO']);
      expect(await rolesOf(people.directorMindra.email)).toEqual(['MDR:CEO']);
      expect(await rolesOf(people.chiefAccountant.email)).toEqual([
        'HL:ACCOUNTANT',
        'HL:CHIEF_ACCOUNTANT',
        'MDR:ACCOUNTANT',
        'MDR:CHIEF_ACCOUNTANT',
      ]);
      expect(await rolesOf(people.hrHead.email)).toEqual([
        'HL:HR',
        'HL:MANAGER',
        'HL:REQUESTER',
        'MDR:HR',
      ]);
      expect(await rolesOf(people.salesHead.email)).toEqual([
        'HL:MANAGER',
        'HL:REQUESTER',
        'MDR:REQUESTER',
      ]);
      expect(await rolesOf(people.administrator.email)).toEqual([
        'HL:COMPANY_ADMIN',
        'MDR:COMPANY_ADMIN',
        'MDR:MANAGER',
        'MDR:REQUESTER',
      ]);
      expect(await rolesOf(people.strategyHead.email)).toEqual(['MDR:MANAGER', 'MDR:REQUESTER']);
      expect(await rolesOf(people.qcHead.email)).toEqual(['MDR:MANAGER', 'MDR:REQUESTER']);
      expect(await app.prisma.userCompanyRole.count({ where: { role: CompanyRole.CASHIER } })).toBe(
        0,
      );
    });

    it('H05 switches on exactly the cells of Bảng 4.11c', async () => {
      const cells = await app.prisma.rolePermission.findMany({
        select: { role: true, permissionCode: true },
      });
      const stored = cells.map(({ role, permissionCode }) => `${role} ${permissionCode}`).sort();
      const expected = Object.entries(DEFAULT_ROLE_PERMISSIONS)
        .flatMap(([role, byModule]) =>
          Object.entries(byModule).flatMap(([module, actions]) =>
            actions.map((action) => `${role} ${module}.${action}`),
          ),
        )
        .sort();

      expect(stored).toEqual(expected);
      // Spot checks against the table itself, so a slip in the constant does not pass unseen.
      expect(stored).toContain('COMPANY_ADMIN FIN-01.delete');
      expect(stored).toContain('CHIEF_ACCOUNTANT FIN-21.export');
      expect(stored).toContain('CEO FIN-02.reopen');
      expect(stored).not.toContain('ACCOUNTANT FIN-02.reopen');
      expect(stored).not.toContain('COMPANY_ADMIN FIN-01-HR.create');
      expect(stored.filter((cell) => cell.startsWith('CASHIER'))).toEqual([]);
    });

    it('H06 logs one Create line per record, made by the setup, in an unbroken chain', async () => {
      const stored = await app.prisma.auditLog.findMany({ orderBy: { seq: 'asc' } });
      const lines: IAuditLine[] = stored.map((line) => ({
        ...line,
        action: line.action as EAuditAction,
        objectType: line.objectType as EAuditObjectType,
        before: line.before as IJsonObject | null,
        after: line.after as IJsonObject | null,
      }));
      const counts = await Promise.all([
        app.prisma.company.count(),
        app.prisma.department.count(),
        app.prisma.user.count(),
        app.prisma.employee.count(),
        app.prisma.userCompanyRole.count(),
        app.prisma.rolePermission.count(),
      ]);

      expect(lines).toHaveLength(counts.reduce((sum, count) => sum + count, 0));
      expect(
        lines.every(
          (line) =>
            line.action === EAuditAction.Create &&
            line.source === EAuditSource.Setup &&
            line.actorId === null,
        ),
      ).toBe(true);
      expect(JSON.stringify(lines)).not.toContain('passwordHash');
      expect(findBrokenAuditLine(lines, '')).toBeNull();
    });

    it('H07 E07 mails a temporary password to each of the eight, and keeps it nowhere else', async () => {
      const mails = app.outbox.filter((mail) => mail.subject === 'Finny: mật khẩu tạm');
      const emails = Object.values(SAMPLE.people).map((person) => person.email);

      expect(mails.map((mail) => mail.to).sort()).toEqual([...emails].sort());
      expect(mails[0]?.text).toMatch(
        /^Mật khẩu tạm của bạn là \S+, dùng được đến \d{2}:\d{2} \d{2}\/\d{2}\/\d{4}\. Hãy đăng nhập và đổi mật khẩu trước giờ đó$/,
      );
      const admin = await userByEmail(ADMIN_EMAIL);
      const hoursLeft = ((admin.tempPasswordUntil?.getTime() ?? 0) - Date.now()) / HOUR;
      expect(hoursLeft).toBeGreaterThan(23.9);
      expect(hoursLeft).toBeLessThanOrEqual(24);

      const notices = await app.prisma.notificationOutbox.findMany();
      expect(notices).toHaveLength(8);
      expect(notices.every((notice) => notice.status === OutboxStatus.SENT)).toBe(true);
      const password = mailedPassword(ADMIN_EMAIL);
      const everything = JSON.stringify([
        notices,
        await app.prisma.auditLog.findMany(),
        await app.prisma.user.findMany(),
      ]);
      expect(everything).not.toContain(password);
    });

    it('H08 H09 lets them in with it, forces a new password, and the roles then apply', async () => {
      const reply = await signIn(app, ADMIN_EMAIL, { password: mailedPassword(ADMIN_EMAIL) });

      const session = loginResultSchema.parse(reply.data);
      expect(session.user.mustChangePassword).toBe(true);
      expect(session.user.activeCompany?.code).toBe('HL');
      expect(session.user.permissions).toContain(
        composePermissionCode(EAuditModule.Fin01, EPermissionAction.Create),
      );
      const blocked = await app.api.get('/users', { token: session.accessToken });
      expect(blocked.code).toBe(EApiErrorCode.PasswordChangeRequired);

      // Changing the password is a later story: the flag is cleared here by hand.
      await app.prisma.user.updateMany({ data: { mustChangePassword: false } });
      const asAdmin = loginResultSchema.parse(
        (await signIn(app, ADMIN_EMAIL, { password: mailedPassword(ADMIN_EMAIL) })).data,
      );
      const asQc = loginResultSchema.parse(
        (await signIn(app, QC_EMAIL, { password: mailedPassword(QC_EMAIL) })).data,
      );
      expect((await app.api.get('/users', { token: asAdmin.accessToken })).status).toBe(200);
      expect((await app.api.get('/users', { token: asQc.accessToken })).code).toBe(
        EApiErrorCode.PermissionDenied,
      );
    });

    it('E01 changes and sends nothing when it is run again', async () => {
      const before = await Promise.all([
        app.prisma.auditLog.count(),
        app.prisma.user.findMany({ orderBy: { email: 'asc' } }),
        app.prisma.notificationOutbox.count(),
      ]);
      app.outbox.length = 0;

      await expect(setup.run(SAMPLE)).resolves.toEqual({ isAlreadySetUp: true, failedEmails: [] });

      expect(
        await Promise.all([
          app.prisma.auditLog.count(),
          app.prisma.user.findMany({ orderBy: { email: 'asc' } }),
          app.prisma.notificationOutbox.count(),
        ]),
      ).toEqual(before);
      expect(app.outbox).toHaveLength(0);
    });

    describe('sending the temporary password of an administrator again (QT-47.3 g)', () => {
      it('H10 issues a new one, logs who ran it and tells the general directors', async () => {
        const first = mailedPassword(ADMIN_EMAIL);
        const admin = await userByEmail(ADMIN_EMAIL);

        await setup.resendTemporaryPassword({ email: ADMIN_EMAIL, runBy: 'Kỹ sư trực' });

        const second = mailedPassword(ADMIN_EMAIL);
        expect(second).not.toBe(first);
        expect((await signIn(app, ADMIN_EMAIL, { password: first })).status).toBe(401);
        expect((await signIn(app, ADMIN_EMAIL, { password: second, ip: IP })).status).toBe(200);
        const line = await app.prisma.auditLog.findFirstOrThrow({
          where: { action: EAuditAction.Update, objectId: admin.id },
        });
        expect(line).toMatchObject({
          source: EAuditSource.Setup,
          runBy: 'Kỹ sư trực',
          actorId: null,
        });
        expect(JSON.stringify(line)).not.toContain(second);
        // The line shows the end of the old password and of the new one: it cannot be corrected later.
        expect(line.before).toEqual({ tempPasswordUntil: admin.tempPasswordUntil?.toISOString() });
        expect(line.after).toEqual({
          tempPasswordUntil: (await userByEmail(ADMIN_EMAIL)).tempPasswordUntil?.toISOString(),
          mustChangePassword: true,
        });

        const directors = [SAMPLE.people.ceoHoanLong.email, SAMPLE.people.directorMindra.email];
        await waitFor(() =>
          directors.every((email) => mailsTo(email, 'Finny: thông báo kiểm soát').length === 1),
        );
        expect(mailsTo(directors[0] ?? '', 'Finny: thông báo kiểm soát')[0]?.text).toMatch(
          /^Đội phát triển, người chạy lệnh Kỹ sư trực, vừa cấp lại mật khẩu tạm trên tài khoản của Quản trị viên lúc \d{2}:\d{2} \d{2}\/\d{2}\/\d{4}\. Hãy xem lại nếu việc này không theo chỉ đạo$/,
        );
        expect(mailsTo(ADMIN_EMAIL, 'Finny: thông báo kiểm soát')).toHaveLength(0);
      });

      it('H15 removes every temporary lock and count of the email, as a reissue does (QT-47.3 h, QT-05 h)', async () => {
        const otherIp = '203.0.113.41';
        for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
          await signIn(app, ADMIN_EMAIL, { password: 'Wrong-passw0rd', ip: IP });
        }
        for (let attempt = 0; attempt < 3; attempt += 1) {
          await signIn(app, ADMIN_EMAIL, { password: 'Wrong-passw0rd', ip: otherIp });
        }
        expect((await signIn(app, ADMIN_EMAIL, { ip: IP })).code).toBe(EApiErrorCode.LoginLocked);

        await setup.resendTemporaryPassword({ email: ADMIN_EMAIL, runBy: 'Kỹ sư trực' });

        expect(await app.prisma.loginFailureCounter.count()).toBe(0);
        const reply = await signIn(app, ADMIN_EMAIL, {
          password: mailedPassword(ADMIN_EMAIL),
          ip: IP,
        });
        expect(reply.status).toBe(200);
      });

      it('E14 runs as usual when the email has no temporary lock', async () => {
        await setup.resendTemporaryPassword({ email: ADMIN_EMAIL, runBy: 'Kỹ sư trực' });

        expect(await app.prisma.loginFailureCounter.count()).toBe(0);
        const reply = await signIn(app, ADMIN_EMAIL, {
          password: mailedPassword(ADMIN_EMAIL),
          ip: IP,
        });
        expect(reply.status).toBe(200);
      });

      it('E09 says so when the new password could not be mailed', async () => {
        app.refusedAddresses.add(ADMIN_EMAIL);

        await expect(
          setup.resendTemporaryPassword({ email: ADMIN_EMAIL, runBy: 'Kỹ sư trực' }),
        ).resolves.toEqual({ isMailed: false, failedNotices: 0 });

        const admin = await userByEmail(ADMIN_EMAIL);
        const failed = await app.prisma.notificationOutbox.findMany({
          where: { status: OutboxStatus.FAILED },
        });
        expect(failed).toMatchObject([{ kind: 'TEMP_PASSWORD', recipientUserIds: [admin.id] }]);
      });

      it('E09 counts the control notices that could not be mailed', async () => {
        app.refusedAddresses.add(SAMPLE.people.directorMindra.email);

        await expect(
          setup.resendTemporaryPassword({ email: ADMIN_EMAIL, runBy: 'Kỹ sư trực' }),
        ).resolves.toEqual({ isMailed: true, failedNotices: 1 });
      });

      it('E10 refuses the write itself once someone has signed in with the account', async () => {
        const credentials = app.get(UserCredentialsService);
        const fresh = await app.get(TemporaryPasswordService).create();
        await signIn(app, ADMIN_EMAIL, { password: mailedPassword(ADMIN_EMAIL) });
        const admin = await userByEmail(ADMIN_EMAIL);

        const isSet = await app.prisma.$transaction((tx) =>
          credentials.setFirstTemporaryPassword(tx, admin.id, fresh),
        );

        expect(isSet).toBeNull();
        expect((await userByEmail(ADMIN_EMAIL)).passwordHash).toBe(admin.passwordHash);
      });

      it('E10 never lets a sign-in with the old password and a reissue both go through', async () => {
        // Several rounds: one lucky ordering must not be what makes this pass.
        for (let round = 1; round <= 6; round += 1) {
          await resetDatabase(app.prisma);
          app.outbox.length = 0;
          await setup.run(SAMPLE);
          const admin = await userByEmail(ADMIN_EMAIL);

          const [reissue, login] = await Promise.allSettled([
            setup.resendTemporaryPassword({ email: ADMIN_EMAIL, runBy: 'Kỹ sư trực' }),
            signIn(app, ADMIN_EMAIL, { password: mailedPassword(ADMIN_EMAIL), ip: IP }),
          ]);

          const isReissued = reissue.status === 'fulfilled';
          const isSignedIn = login.status === 'fulfilled' && login.value.status === 200;
          expect([isReissued, isSignedIn]).not.toEqual([true, true]);
          const reissueLines = await app.prisma.auditLog.count({
            where: { action: EAuditAction.Update, objectId: admin.id },
          });
          const controlNotices = await app.prisma.notificationOutbox.count({
            where: { kind: 'CONTROL_TEMP_PASSWORD_REISSUED' },
          });
          // A refused reissue leaves no line and no notice behind.
          expect(reissueLines).toBe(isReissued ? 1 : 0);
          expect(controlNotices).toBe(isReissued ? 2 : 0);
        }
      }, 60_000);

      it('E11 logs each of two reissues with the end the password really had before it', async () => {
        await Promise.all([
          setup.resendTemporaryPassword({ email: ADMIN_EMAIL, runBy: 'Kỹ sư A' }),
          setup.resendTemporaryPassword({ email: ADMIN_EMAIL, runBy: 'Kỹ sư B' }),
        ]);

        const admin = await userByEmail(ADMIN_EMAIL);
        const [first, second] = await app.prisma.auditLog.findMany({
          where: { action: EAuditAction.Update, objectId: admin.id },
          orderBy: { seq: 'asc' },
        });
        expect((second?.before as { tempPasswordUntil: string }).tempPasswordUntil).toBe(
          (first?.after as { tempPasswordUntil: string }).tempPasswordUntil,
        );
      });

      it('R03 stops for an administrator who has signed in before', async () => {
        const admin = await userByEmail(ADMIN_EMAIL);
        await signIn(app, ADMIN_EMAIL, { password: mailedPassword(ADMIN_EMAIL) });

        await expect(
          setup.resendTemporaryPassword({ email: ADMIN_EMAIL, runBy: 'Kỹ sư trực' }),
        ).rejects.toBeInstanceOf(SetupError);
        expect((await userByEmail(ADMIN_EMAIL)).passwordHash).toBe(admin.passwordHash);
      });

      it.each([
        ['R04 an email no account has', 'nobody@mindra.vn', 'Kỹ sư trực'],
        ['R04 someone who is not an administrator', QC_EMAIL, 'Kỹ sư trực'],
        ['R05 a run without the name of who runs it', ADMIN_EMAIL, '  '],
      ])('stops for %s', async (_case, email, runBy) => {
        const before = await app.prisma.user.findMany({ orderBy: { email: 'asc' } });
        app.outbox.length = 0;

        await expect(setup.resendTemporaryPassword({ email, runBy })).rejects.toBeInstanceOf(
          SetupError,
        );
        expect(await app.prisma.user.findMany({ orderBy: { email: 'asc' } })).toEqual(before);
        expect(app.outbox).toHaveLength(0);
      });
    });
  });

  it('E02 leaves one set of data when two setups run at the same moment', async () => {
    const outcomes = await Promise.allSettled([setup.run(SAMPLE), setup.run(SAMPLE)]);

    expect(outcomes.filter((outcome) => outcome.status === 'fulfilled').length).toBeGreaterThan(0);
    expect(await app.prisma.company.count()).toBe(2);
    expect(await app.prisma.user.count()).toBe(8);
    expect(app.outbox.filter((mail) => mail.subject === 'Finny: mật khẩu tạm')).toHaveLength(8);
  });

  it('E08 saves the setup when the mail server refuses one address, and marks that mail failed', async () => {
    app.refusedAddresses.add(QC_EMAIL);

    await expect(setup.run(SAMPLE)).resolves.toEqual({
      isAlreadySetUp: false,
      failedEmails: [QC_EMAIL],
    });

    expect(await app.prisma.user.count()).toBe(8);
    expect(app.outbox.filter((mail) => mail.subject === 'Finny: mật khẩu tạm')).toHaveLength(7);
    const qc = await userByEmail(QC_EMAIL);
    const [failed] = await app.prisma.notificationOutbox.findMany({
      where: { status: OutboxStatus.FAILED },
    });
    expect(failed).toMatchObject({ recipientUserIds: [qc.id], attempts: 1 });
    expect(failed?.lastError).toContain('refused');
    // A temporary password is never sent again: nothing holds it any more.
    app.refusedAddresses.clear();
    await new Promise((resolve) => {
      setTimeout(resolve, 1500);
    });
    expect(mailsTo(QC_EMAIL, 'Finny: mật khẩu tạm')).toHaveLength(0);
  });

  describe('a broken data file', () => {
    const withPeople = (change: (people: TSetupData['people']) => void): TSetupData => {
      const data = structuredClone(SAMPLE);
      change(data.people);
      return data;
    };

    it.each([
      [
        'a person missing',
        withPeople((people) => {
          Reflect.deleteProperty(people, 'qcHead');
        }),
      ],
      [
        'an email used twice',
        withPeople((people) => {
          people.qcHead.email = people.administrator.email;
        }),
      ],
      [
        'something that is not an email',
        withPeople((people) => {
          people.qcHead.email = 'qc-at-mindra';
        }),
      ],
    ])('R01 stops for %s and saves nothing', async (_case, data) => {
      await expect(setup.run(data)).rejects.toBeInstanceOf(SetupError);

      expect(await app.prisma.company.count()).toBe(0);
      expect(await app.prisma.auditLog.count()).toBe(0);
      expect(app.outbox).toHaveLength(0);
    });

    it('R02 saves nothing, not even audit lines, when it fails half way', async () => {
      await createUser(app, { email: QC_EMAIL });

      await expect(setup.run(SAMPLE)).rejects.toBeInstanceOf(SetupError);

      expect(await app.prisma.company.count()).toBe(0);
      expect(await app.prisma.user.count()).toBe(1);
      expect(await app.prisma.auditLog.count()).toBe(0);
      expect(app.outbox).toHaveLength(0);
    });
  });

  describe('notices about a temporary lock', () => {
    const lockOut = async (email: string): Promise<void> => {
      for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
        await signIn(app, email, { password: 'Wrong-passw0rd', ip: IP });
      }
    };
    const noticeOf = (userId: string) =>
      app.prisma.notificationOutbox.findFirstOrThrow({
        where: { recipientUserIds: { has: userId } },
      });

    it('H11 mails the account owner when the pair is locked', async () => {
      const user = await createUser(app);

      await lockOut(user.email);

      await waitFor(() => mailsTo(user.email, 'Finny: tài khoản bị khóa tạm').length === 1);
      expect(mailsTo(user.email, 'Finny: tài khoản bị khóa tạm')[0]?.text).toMatch(
        new RegExp(
          `^Tài khoản của bạn bị khóa tạm từ \\d{2}:\\d{2} \\d{2}/\\d{2}/\\d{4} đến \\d{2}:\\d{2} với địa chỉ IP ${IP.replaceAll('.', '\\.')}, sau ${MAX_ATTEMPTS} lần nhập sai mật khẩu từ địa chỉ đó\\. Đăng nhập từ nơi khác và phiên đang mở không bị ảnh hưởng\\. Nếu không phải bạn nhập, hãy báo ngay Tổng giám đốc$`,
        ),
      );
      await waitFor(async () => (await noticeOf(user.id)).status === OutboxStatus.SENT);
      expect((await noticeOf(user.id)).sentAt).not.toBeNull();
    });

    it('E03 E04 answers the login as usual while the mail server is down, and sends the notice later', async () => {
      const user = await createUser(app);
      app.refusedAddresses.add(user.email);

      await lockOut(user.email);

      const reply = await signIn(app, user.email, { ip: IP });
      expect(reply.code).toBe(EApiErrorCode.LoginLocked);
      expect(await app.prisma.auditLog.count({ where: { action: EAuditAction.TempLock } })).toBe(1);
      await waitFor(async () => (await noticeOf(user.id)).status === OutboxStatus.FAILED);
      expect((await noticeOf(user.id)).lastError).toContain('refused');

      app.refusedAddresses.clear();
      await waitFor(async () => (await noticeOf(user.id)).status === OutboxStatus.SENT);
      expect(mailsTo(user.email, 'Finny: tài khoản bị khóa tạm')).toHaveLength(1);
      expect((await noticeOf(user.id)).attempts).toBeGreaterThan(1);
    });

    it('E05 gives up after three more tries, and still sends the notices of others', async () => {
      const [unreachable, other] = [await createUser(app), await createUser(app)];
      app.refusedAddresses.add(unreachable.email);

      await lockOut(unreachable.email);
      await waitFor(async () => (await noticeOf(unreachable.id)).attempts === 4);
      await new Promise((resolve) => {
        setTimeout(resolve, 1500);
      });

      expect(await noticeOf(unreachable.id)).toMatchObject({
        status: OutboxStatus.FAILED,
        attempts: 4,
      });
      await signIn(app, other.email, { password: 'Wrong-passw0rd', ip: '203.0.113.41' });
      for (let attempt = 1; attempt < MAX_ATTEMPTS; attempt += 1) {
        await signIn(app, other.email, { password: 'Wrong-passw0rd', ip: '203.0.113.41' });
      }
      await waitFor(() => mailsTo(other.email, 'Finny: tài khoản bị khóa tạm').length === 1);
    }, 30_000);
  });

  it('keeps the roles of the catalogue in step with the database', () => {
    expect(Object.values(ECompanyRole).sort()).toEqual(Object.values(CompanyRole).sort());
  });
});
