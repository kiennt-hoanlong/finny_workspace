import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EAuditSource,
  ECompanyStatus,
} from '@finny/shared';
import { Logger } from '@nestjs/common';
import { ModulesContainer } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import {
  CompanyRole,
  EmployeeStatus,
  OutboxStatus,
  SessionEndReason,
  User,
  UserStatus,
} from '@prisma/client';
import { AdminCommandAppModule } from '../src/admin-command-app.module';
import { IAdminCommandArguments } from '../src/modules/admin-command/admin-command.input';
import {
  AdminCommandStop,
  composeAdminCommandReport,
  IAdminCommandReport,
} from '../src/modules/admin-command/admin-command.report';
import { runAdminCommand } from '../src/modules/admin-command/admin-command.runner';
import { AdminCommandService } from '../src/modules/admin-command/admin-command.service';
import {
  findBrokenAuditLine,
  IAuditLine,
  IJsonObject,
} from '../src/modules/audit-log/audit-log.rules';
import { AuditLogService } from '../src/modules/audit-log/audit-log.service';
import { LoginAttemptsService } from '../src/modules/auth/login-attempts.service';
import { ResignationJobService } from '../src/modules/scheduler/resignation-job.service';
import { TemporaryPasswordService } from '../src/modules/users/temporary-password.service';
import {
  createCompany,
  createUser,
  grantRole,
  IGroup,
  ISession,
  openSession,
  PASSWORD,
  setUpGroup,
  signIn,
  waitFor,
} from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { loginResultSchema, userDetailSchema } from './support/schemas';
import { TEMP_PASSWORD_TEXT } from './support/temporary-password-mail';

const HOUR = 3_600_000;
const YESTERDAY = new Date(Date.now() - 24 * HOUR);
const NEXT_MONTH = new Date(Date.now() + 30 * 24 * HOUR);
const MAX_ATTEMPTS = Number(process.env.LOGIN_MAX_ATTEMPTS);
const USER_IP = '203.0.113.91';
const OTHER_IP = '203.0.113.92';
const TEMP_PASSWORD_SUBJECT = 'Finny: mật khẩu tạm';
const CONTROL_SUBJECT = 'Finny: thông báo kiểm soát';
const RUN_BY = 'Kỹ sư trực';
const RESIGNED =
  'Người được giao đã nghỉ việc hoặc đã ghi ngày nghỉ việc. Hãy kiểm tra lại văn bản';
const RUNNER_IS_TARGET =
  'Người chạy lệnh không được là người được giao trong văn bản. Hãy nhờ người khác trong đội phát triển chạy lệnh';
const SIGNER_IS_TARGET =
  'Người ký văn bản không được là người được giao. Hãy nhờ Tổng giám đốc khác ký';
const NOT_LOCKED = 'Tài khoản của người được giao không bị khóa. Hãy kiểm tra lại văn bản';
const stillHas = (code: string): string =>
  `Pháp nhân ${code} vẫn còn quản trị viên đang hoạt động. Hãy nhờ quản trị viên đó làm trên màn hình`;
const alreadyUsed = (documentNo: string): string =>
  `Văn bản số ${documentNo} đã được dùng. Hãy kiểm tra lại văn bản`;

/**
 * FIN-01 QT-48, Bảng 3.4: the administration command that unlocks an administrator under a signed
 * document, called as `src/admin-command.ts` calls it.
 */
describe('FIN-01 QT-48: the administration command, unlocking (e2e)', () => {
  let app: ITestApp;
  let group: IGroup;
  /** QT, the only administrator of Hoàn Long and Mindra once locked; QT2 locks and leaves. */
  let admin: User;
  let second: User;
  let ceo: User;
  let director: User;

  const mailsTo = (email: string, subject: string) =>
    app.outbox.filter((mail) => mail.to === email && mail.subject === subject);
  const mailedPassword = (email: string): string => {
    const mail = mailsTo(email, TEMP_PASSWORD_SUBJECT).at(-1);
    const password = /Mật khẩu tạm của bạn là (\S+),/.exec(mail?.text ?? '')?.[1];
    if (!password) {
      throw new Error(`No temporary password was mailed to ${email}`);
    }
    return password;
  };
  const settled = (): Promise<void> =>
    waitFor(
      async () =>
        (await app.prisma.notificationOutbox.count({ where: { status: 'PENDING' } })) === 0,
    );
  const reload = (user: User) => app.prisma.user.findUniqueOrThrow({ where: { id: user.id } });

  /** What the terminal of the runner shows, and the exit code. */
  const run = async (over: Partial<IAdminCommandArguments> = {}): Promise<IAdminCommandReport> => {
    try {
      return composeAdminCommandReport(
        await app.get(AdminCommandService).run({
          job: 'unlock',
          runBy: RUN_BY,
          signedBy: ceo.name,
          documentNo: '12/2027',
          documentDate: '2027-01-04',
          email: admin.email,
          companies: ['MDR'],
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
  const done = (name: string, companies = 'Mindra', documentNo = '12/2027') => ({
    lines: [
      `Đã mở khóa tài khoản của ${name} tại ${companies} và gửi mật khẩu tạm mới theo văn bản số ${documentNo}`,
    ],
    exitCode: 0,
  });

  const act = (session: ISession, user: User, action: string): Promise<IReply> =>
    app.api.post(`/users/${user.id}/${action}`, { ...session, confirmPassword: PASSWORD });
  const makeAdministrator = async (user: User, companyIds: string[]): Promise<void> => {
    for (const companyId of companyIds) {
      await grantRole(app, user.id, companyId, CompanyRole.COMPANY_ADMIN);
    }
  };
  const dropAdministrator = (user: User) =>
    app.prisma.userCompanyRole.deleteMany({
      where: { userId: user.id, role: CompanyRole.COMPANY_ADMIN },
    });
  /** QT2 becomes an administrator of both companies, signed in at Mindra. */
  const bringSecond = async (): Promise<ISession> => {
    await makeAdministrator(second, [group.hoanLong.id, group.mindra.id]);
    return openSession(app, second.email, { companyId: group.mindra.id });
  };
  const lockByHand = async (session: ISession, user: User = admin): Promise<void> => {
    expect((await act(session, user, 'lock')).status).toBe(200);
  };
  const lockInEmergency = async (user: User = admin): Promise<void> => {
    const gd = await openSession(app, director.email);
    expect((await act(gd, user, 'emergency-lock')).status).toBe(200);
  };
  /** The mails and notices of the locks are not what a test looks at. */
  const forgetMails = async (): Promise<void> => {
    await settled();
    await app.prisma.notificationOutbox.deleteMany();
    app.outbox.length = 0;
  };
  /** QT locked by hand, and nobody left to unlock on screen. */
  const lockOnlyAdministrator = async (): Promise<void> => {
    await lockByHand(await bringSecond());
    await dropAdministrator(second);
    await forgetMails();
  };

  /** Everything a run may change, to show that one which stops changes nothing. */
  const readAll = async () => ({
    users: await app.prisma.user.findMany({ orderBy: { id: 'asc' } }),
    lines: await app.prisma.auditLog.count(),
    notices: await app.prisma.notificationOutbox.count(),
    runs: await app.prisma.adminCommandRun.count(),
    counters: await app.prisma.loginFailureCounter.findMany({ orderBy: { emailHash: 'asc' } }),
    mails: app.outbox.length,
  });
  const expectStop = async (
    over: Partial<IAdminCommandArguments>,
    lines: unknown[],
  ): Promise<void> => {
    const before = await readAll();
    expect(await run(over)).toEqual({ lines, exitCode: 1 });
    expect(await readAll()).toEqual(before);
  };

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    app.refusedAddresses.clear();
    group = await setUpGroup(app);
    ({
      administrator: admin,
      strategyHead: second,
      ceoHoanLong: ceo,
      directorMindra: director,
    } = group.people);
  });

  afterEach(() => settled());

  afterAll(() => app.close());

  it('starts without any background work, which would be cut off when the command ends', async () => {
    const command = await Test.createTestingModule({ imports: [AdminCommandAppModule] }).compile();

    const providers = [...command.get(ModulesContainer).values()].flatMap((module) => [
      ...module.providers.values(),
    ]);
    const names = new Set(providers.map(({ name }) => String(name)));
    const starters = providers
      .filter(({ instance }) => {
        const { onApplicationBootstrap } = (instance ?? {}) as { onApplicationBootstrap?: unknown };
        return typeof onApplicationBootstrap === 'function';
      })
      .map(({ name }) => String(name));
    await command.close();

    expect(names).toContain(AdminCommandService.name);
    // It fills the catalogue of permissions, and the start waits for it.
    expect(starters).toEqual(['PermissionSyncService']);
    for (const worker of [
      'SchedulerRegistry',
      'SchedulerCronService',
      'LedgerCheckJobService',
      'ScheduledJobsService',
      'PartnerImportRunner',
    ]) {
      expect(names).not.toContain(worker);
    }
  });

  describe('when the document and the account are in order', () => {
    it('H01 opens the account with a new temporary password and uses the document up', async () => {
      await openSession(app, admin.email);
      await lockOnlyAdministrator();
      for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
        await signIn(app, admin.email, { ip: USER_IP, password: 'Wrong-passw0rd' });
      }
      const rolesOf = () =>
        app.prisma.userCompanyRole.findMany({
          where: { userId: admin.id },
          orderBy: [{ companyId: 'asc' }, { role: 'asc' }],
        });
      const roles = await rolesOf();

      expect(await run()).toEqual(done(admin.name));

      const stored = await reload(admin);
      expect(stored).toMatchObject({
        status: UserStatus.ACTIVE,
        lockedAt: null,
        lockedById: null,
        isEmergencyLocked: false,
        mustChangePassword: true,
      });
      const hoursLeft = ((stored.tempPasswordUntil?.getTime() ?? 0) - Date.now()) / HOUR;
      expect(hoursLeft).toBeGreaterThan(23.9);
      expect(hoursLeft).toBeLessThanOrEqual(24);
      expect(await rolesOf()).toEqual(roles);
      expect(mailsTo(admin.email, TEMP_PASSWORD_SUBJECT)).toHaveLength(1);
      expect(mailsTo(admin.email, TEMP_PASSWORD_SUBJECT)[0]?.text).toMatch(TEMP_PASSWORD_TEXT);
      expect(
        await app.prisma.loginFailureCounter.count({
          where: { emailHash: LoginAttemptsService.hashEmail(admin.email) },
        }),
      ).toBe(0);
      expect(await app.prisma.session.count({ where: { userId: admin.id, endedAt: null } })).toBe(
        0,
      );
      expect((await signIn(app, admin.email, { ip: OTHER_IP })).code).toBe(
        EApiErrorCode.InvalidCredentials,
      );
      const login = await signIn(app, admin.email, {
        ip: USER_IP,
        password: mailedPassword(admin.email),
      });
      expect(loginResultSchema.parse(login.data).user.mustChangePassword).toBe(true);
      expect(await app.prisma.adminCommandRun.findMany()).toMatchObject([
        {
          documentNo: '12/2027',
          documentDate: new Date('2027-01-04T00:00:00.000Z'),
          signedBy: ceo.name,
          runBy: RUN_BY,
          job: 'unlock',
          targetUserId: admin.id,
          companyIds: [group.mindra.id],
        },
      ]);
    });

    it('H01 ends a session that was still open on the locked account (Bảng 3.4 step 4)', async () => {
      await lockOnlyAdministrator();
      // No lock leaves one open; it is written straight to the database.
      const { id } = await app.prisma.session.create({
        data: {
          userId: admin.id,
          refreshTokenHash: 'stray',
          expiresAt: new Date(Date.now() + HOUR),
        },
      });

      expect(await run()).toEqual(done(admin.name));

      const session = await app.prisma.session.findUniqueOrThrow({ where: { id } });
      expect(session.endedAt).not.toBeNull();
      expect(session).toMatchObject({
        endReason: SessionEndReason.PASSWORD_RESET,
        endedById: null,
      });
    });

    it('H02 opens an emergency lock while another administrator is active, and takes the mark away', async () => {
      const qt2 = await bringSecond();
      await lockInEmergency();
      await forgetMails();

      expect(await run()).toEqual(done(admin.name));

      expect(await reload(admin)).toMatchObject({
        status: UserStatus.ACTIVE,
        isEmergencyLocked: false,
      });
      await lockByHand(qt2);
      const detail = userDetailSchema.parse(
        (await app.api.get(`/users/${admin.id}`, { token: qt2.token })).data,
      );
      expect(detail.actions).toMatchObject({ canUnlock: true, isUnlockByDocumentOnly: false });
      expect((await act(qt2, admin, 'unlock')).status).toBe(200);
    });

    it('E12 opens an emergency lock whose owner lost the administrator role meanwhile', async () => {
      await bringSecond();
      await lockInEmergency();
      await dropAdministrator(admin);
      await forgetMails();

      expect(await run()).toEqual(done(admin.name));

      expect(await reload(admin)).toMatchObject({
        status: UserStatus.ACTIVE,
        isEmergencyLocked: false,
      });
      expect(mailsTo(admin.email, TEMP_PASSWORD_SUBJECT)).toHaveLength(1);
    });

    it('H03 tells every active director once, in the words of Bảng 3.3a', async () => {
      const lockedDirector = await createUser(app, { name: 'TGĐ đã khóa' });
      const resignedDirector = await createUser(app, { name: 'TGĐ đã nghỉ việc' });
      for (const user of [lockedDirector, resignedDirector, admin]) {
        await grantRole(app, user.id, group.hoanLong.id, CompanyRole.CEO);
      }
      // Someone who is a director of both companies is told once.
      await grantRole(app, ceo.id, group.mindra.id, CompanyRole.CEO);
      await app.prisma.user.update({
        where: { id: lockedDirector.id },
        data: { status: UserStatus.LOCKED },
      });
      const department = await app.prisma.department.findFirstOrThrow({
        where: { companyId: group.hoanLong.id },
      });
      await app.prisma.employee.create({
        data: {
          companyId: group.hoanLong.id,
          departmentId: department.id,
          userId: resignedDirector.id,
          code: 'NV090',
          fullName: resignedDirector.name,
          status: EmployeeStatus.RESIGNED,
          resignationDate: YESTERDAY,
        },
      });
      await lockOnlyAdministrator();

      expect((await run()).exitCode).toBe(0);

      const notices = app.outbox.filter((mail) => mail.subject === CONTROL_SUBJECT);
      expect(notices.map((mail) => mail.to).sort()).toEqual([ceo.email, director.email].sort());
      expect(notices[0]?.text).toMatch(
        /^Đội phát triển, người chạy lệnh Kỹ sư trực, vừa mở khóa tài khoản của Quản trị viên tại Mindra theo văn bản số 12\/2027 ngày 04\/01\/2027 lúc \d{2}:\d{2} \d{2}\/\d{2}\/\d{4}\. Hãy xem lại nếu việc này không theo chỉ đạo$/,
      );
    });

    it('H04 writes one line to the audit log, with who ran it and under which document', async () => {
      await lockOnlyAdministrator();
      const { lockedAt, lockedById } = await reload(admin);
      const { seq } = await app.prisma.auditLog.findFirstOrThrow({ orderBy: { seq: 'desc' } });

      await run();

      const added = await app.prisma.auditLog.findMany({ where: { seq: { gt: seq } } });
      expect(added).toHaveLength(1);
      expect(added[0]).toMatchObject({
        action: EAuditAction.Update,
        source: EAuditSource.AdminCommand,
        actorId: null,
        runBy: 'Kỹ sư trực, văn bản 12/2027 ngày 04/01/2027',
        module: EAuditModule.Fin01,
        objectType: EAuditObjectType.User,
        objectId: admin.id,
        before: {
          status: UserStatus.LOCKED,
          lockedAt: lockedAt?.toISOString(),
          lockedById,
          isEmergencyLocked: false,
        },
        after: {
          status: UserStatus.ACTIVE,
          lockedAt: null,
          lockedById: null,
          isEmergencyLocked: false,
          mustChangePassword: true,
          tempPasswordUntil: (await reload(admin)).tempPasswordUntil?.toISOString(),
        },
      });
      expect(added[0]?.relatedCompanyIds.sort()).toEqual(
        [group.hoanLong.id, group.mindra.id].sort(),
      );
      const lines = (await app.prisma.auditLog.findMany({ orderBy: { seq: 'asc' } })).map(
        (line): IAuditLine => ({
          ...line,
          action: line.action as EAuditAction,
          objectType: line.objectType as EAuditObjectType,
          before: line.before as IJsonObject | null,
          after: line.after as IJsonObject | null,
        }),
      );
      expect(findBrokenAuditLine(lines, '')).toBeNull();
    });

    it('H05 names every company of the document, and still mails each person once', async () => {
      await lockOnlyAdministrator();

      expect(await run({ companies: ['HL', 'MDR'] })).toEqual(
        done(admin.name, 'Hoàn Long, Mindra'),
      );

      expect(mailsTo(admin.email, TEMP_PASSWORD_SUBJECT)).toHaveLength(1);
      for (const recipient of [ceo, director]) {
        expect(mailsTo(recipient.email, CONTROL_SUBJECT)).toHaveLength(1);
        expect(mailsTo(recipient.email, CONTROL_SUBJECT)[0]?.text).toContain(
          'tại Hoàn Long, Mindra theo văn bản',
        );
      }
    });

    it('H06 opens it beside an active administrator when the document says why they cannot', async () => {
      const qt2 = await bringSecond();
      await lockByHand(qt2);
      const other = await createUser(app, { name: 'Quản trị viên khác' });
      await makeAdministrator(other, [group.mindra.id]);
      await lockByHand(qt2, other);

      expect(await run({ adminsUnavailable: 'forgot-password' })).toEqual(done(admin.name));
      expect(
        await run({
          adminsUnavailable: 'long-absence',
          email: other.email,
          documentNo: '13/2027',
        }),
      ).toEqual(done(other.name, 'Mindra', '13/2027'));
    });

    it('H07 opens the administrator of an inactive company, which stays inactive (QT-16.3 a)', async () => {
      const x = await createCompany(app, { code: 'X', name: 'Công ty X' });
      const adminX = await createUser(app, { name: 'Quản trị viên X' });
      await makeAdministrator(adminX, [x.id]);
      await makeAdministrator(second, [x.id]);
      await lockByHand(await openSession(app, second.email, { companyId: x.id }), adminX);
      await dropAdministrator(second);
      await app.prisma.company.update({
        where: { id: x.id },
        data: { status: ECompanyStatus.Inactive },
      });

      expect(await run({ email: adminX.email, companies: ['X'] })).toEqual(
        done(adminX.name, 'Công ty X'),
      );
      expect((await app.prisma.company.findUniqueOrThrow({ where: { id: x.id } })).status).toBe(
        ECompanyStatus.Inactive,
      );
    });

    it('E07 does not look at a resignation recorded at a company the document leaves out', async () => {
      await lockOnlyAdministrator();
      const department = await app.prisma.department.findFirstOrThrow({
        where: { companyId: group.hoanLong.id },
      });
      await app.prisma.employee.create({
        data: {
          companyId: group.hoanLong.id,
          departmentId: department.id,
          userId: admin.id,
          code: 'NV091',
          fullName: admin.name,
          resignationDate: NEXT_MONTH,
        },
      });

      expect(await run()).toEqual(done(admin.name));
    });

    it('E11 finds the account by an email typed in capitals with stray spaces', async () => {
      await lockOnlyAdministrator();

      expect(await run({ email: `  ${admin.email.toUpperCase()} ` })).toEqual(done(admin.name));
    });
  });

  describe('one document, one run (3c, QT-48b c)', () => {
    /** Two administrators of Mindra locked by hand, nobody active left there. */
    const lockTwo = async (): Promise<User> => {
      const qt2 = await bringSecond();
      const other = await createUser(app, { name: 'Quản trị viên khác' });
      await makeAdministrator(other, [group.mindra.id]);
      await lockByHand(qt2);
      await lockByHand(qt2, other);
      await dropAdministrator(second);
      await forgetMails();
      return other;
    };

    it('R04 E04 refuses a document used before, however its number is spelled', async () => {
      const other = await lockTwo();
      expect((await run({ documentNo: '05/2027/VB-HL' })).exitCode).toBe(0);

      const next = { email: other.email, adminsUnavailable: 'long-absence' };
      await expectStop({ ...next, documentNo: '05/2027/VB-HL' }, [alreadyUsed('05/2027/VB-HL')]);
      await expectStop({ ...next, documentNo: ' 05/2027/vb-hl ' }, [alreadyUsed('05/2027/vb-hl')]);
      expect((await reload(other)).status).toBe(UserStatus.LOCKED);
    });

    it('E01 lets one of two runs with one document through when they start together', async () => {
      for (let round = 0; round < 4; round += 1) {
        const documentNo = `${round}/2027`;
        const targets = [
          await createUser(app, { name: `Người thứ nhất ${round}` }),
          await createUser(app, { name: `Người thứ hai ${round}` }),
        ];
        for (const target of targets) {
          await makeAdministrator(target, [group.mindra.id]);
          await app.prisma.user.update({
            where: { id: target.id },
            data: { status: UserStatus.LOCKED, lockedAt: new Date() },
          });
        }

        const reports = await Promise.all(
          targets.map(({ email }) =>
            run({ email, documentNo, adminsUnavailable: 'forgot-password' }),
          ),
        );

        expect(reports.map(({ exitCode }) => exitCode).sort()).toEqual([0, 1]);
        expect(reports.find(({ exitCode }) => exitCode === 1)?.lines).toEqual([
          alreadyUsed(documentNo),
        ]);
        const statuses = (await Promise.all(targets.map(reload))).map(({ status }) => status);
        expect(statuses.sort()).toEqual([UserStatus.ACTIVE, UserStatus.LOCKED]);
        expect(targets.flatMap(({ email }) => mailsTo(email, TEMP_PASSWORD_SUBJECT))).toHaveLength(
          1,
        );
      }
    });

    it('E02 leaves the document usable after a run that stopped', async () => {
      const qt2 = await bringSecond();
      await lockByHand(qt2);

      expect(await run({ runBy: admin.name })).toEqual({ lines: [RUNNER_IS_TARGET], exitCode: 1 });
      expect(await run()).toEqual({ lines: [stillHas('MDR')], exitCode: 1 });
      expect((await run({ companies: ['ABC'] })).exitCode).toBe(1);

      expect(await run({ adminsUnavailable: 'long-absence' })).toEqual(done(admin.name));
    });

    it('E03 saves nothing when the save fails half-way, and runs again under the same document', async () => {
      await lockOnlyAdministrator();
      const before = await readAll();
      const failing = jest
        .spyOn(app.get(AuditLogService), 'record')
        .mockRejectedValueOnce(new Error('audit log unavailable'));

      await expect(run()).rejects.toThrow('audit log unavailable');
      failing.mockRestore();

      expect(await readAll()).toEqual(before);
      expect(await run()).toEqual(done(admin.name));
    });

    it('E05 opens an account once when two documents, or the screen, reach it together', async () => {
      const qt2 = await bringSecond();
      const open = { adminsUnavailable: 'long-absence' };
      for (let round = 0; round < 3; round += 1) {
        await lockByHand(qt2);
        await forgetMails();
        const numbers = [`A${round}/2027`, `B${round}/2027`];

        const reports = await Promise.all(
          numbers.map((documentNo) => run({ ...open, documentNo })),
        );

        expect(reports.map(({ exitCode }) => exitCode).sort()).toEqual([0, 1]);
        expect(mailsTo(admin.email, TEMP_PASSWORD_SUBJECT)).toHaveLength(1);
        const loser = numbers[reports.findIndex(({ exitCode }) => exitCode === 1)] ?? '';
        expect(await app.prisma.adminCommandRun.count({ where: { documentNo: loser } })).toBe(0);

        await lockByHand(qt2);
        await forgetMails();
        const documentNo = `C${round}/2027`;
        const [report, reply] = await Promise.all([
          run({ ...open, documentNo }),
          act(qt2, admin, 'unlock'),
        ]);

        expect((report.exitCode === 0) !== (reply.status === 200)).toBe(true);
        expect(mailsTo(admin.email, TEMP_PASSWORD_SUBJECT)).toHaveLength(1);
        expect(await app.prisma.adminCommandRun.count({ where: { documentNo } })).toBe(
          report.exitCode === 0 ? 1 : 0,
        );
        expect((await reload(admin)).status).toBe(UserStatus.ACTIVE);
      }
    });
  });

  describe('when a mail does not leave', () => {
    it('E08 says the temporary password did not reach the owner, and still tells the directors', async () => {
      await lockOnlyAdministrator();
      app.refusedAddresses.add(admin.email);

      const { lines, exitCode } = await run();

      expect(exitCode).toBe(2);
      expect(lines).toEqual([
        `Đã mở khóa tài khoản của ${admin.name} tại Mindra theo văn bản số 12/2027. Chưa gửi được mật khẩu tạm tới ${admin.email}`,
      ]);
      expect((await reload(admin)).status).toBe(UserStatus.ACTIVE);
      expect(await app.prisma.adminCommandRun.count()).toBe(1);
      expect(
        await app.prisma.notificationOutbox.findMany({ where: { kind: 'TEMP_PASSWORD' } }),
      ).toMatchObject([{ status: OutboxStatus.FAILED, attempts: 1 }]);
      expect(mailsTo(ceo.email, CONTROL_SUBJECT)).toHaveLength(1);
      expect(mailsTo(director.email, CONTROL_SUBJECT)).toHaveLength(1);
      // The document is used: running it again does not make another password.
      app.refusedAddresses.clear();
      await settled();
      await expectStop({}, [alreadyUsed('12/2027')]);
    });

    it('E09 counts the control notices that did not leave', async () => {
      await lockOnlyAdministrator();
      app.refusedAddresses.add(ceo.email);

      const { lines, exitCode } = await run();

      expect(exitCode).toBe(2);
      expect(lines).toEqual([
        ...done(admin.name).lines,
        expect.stringContaining('1 control notice(s)'),
      ]);
      expect(mailsTo(admin.email, TEMP_PASSWORD_SUBJECT)).toHaveLength(1);
      expect(
        await app.prisma.notificationOutbox.findMany({
          where: { recipientUserIds: { has: ceo.id } },
        }),
      ).toMatchObject([{ status: OutboxStatus.FAILED }]);
    });

    it.each([
      ['reaches its owner', false],
      ['is refused by the mail server (E08)', true],
    ])(
      'E10 shows the temporary password nowhere but in its mail, when that mail %s',
      async (_case, isRefused) => {
        await lockOnlyAdministrator();
        const issued = jest.spyOn(app.get(TemporaryPasswordService), 'create');
        const written: unknown[] = [];
        const keep = (...args: unknown[]): void => {
          written.push(...args);
        };
        const spies = [
          jest.spyOn(process.stdout, 'write').mockImplementation((text) => {
            keep(text);
            return true;
          }),
          jest.spyOn(process.stderr, 'write').mockImplementation((text) => {
            keep(text);
            return true;
          }),
          ...(['log', 'error', 'warn', 'debug', 'verbose', 'fatal'] as const).map((level) =>
            jest.spyOn(Logger.prototype, level).mockImplementation(keep),
          ),
        ];
        if (isRefused) {
          app.refusedAddresses.add(admin.email);
        }

        const argv = ['--job=unlock', `--run-by=${RUN_BY}`, `--signed-by=${ceo.name}`];
        argv.push('--document-no=12/2027', '--document-date=2027-01-04');
        argv.push(`--email=${admin.email}`, '--company=MDR');
        // The application of the suite stays open: `close` is the one thing left out.
        const exitCode = await runAdminCommand(argv, () =>
          Promise.resolve({
            get: () => app.get(AdminCommandService),
            close: () => Promise.resolve(),
          }),
        );
        spies.forEach((spy) => {
          spy.mockRestore();
        });

        const created = await (issued.mock.results[0]?.value as ReturnType<
          TemporaryPasswordService['create']
        >);
        issued.mockRestore();
        const { password } = created;
        expect(exitCode).toBe(isRefused ? 2 : 0);
        expect(password).toHaveLength(12);
        expect(written.map(String).join('')).toContain('Đã mở khóa tài khoản của');
        expect(mailsTo(admin.email, TEMP_PASSWORD_SUBJECT).map(({ text }) => text)).toEqual(
          isRefused ? [] : [expect.stringContaining(password)],
        );
        const notices = await app.prisma.notificationOutbox.findMany();
        const everything = [
          written.map((text) =>
            text instanceof Error ? (text.stack ?? '') : JSON.stringify(text),
          ),
          JSON.stringify([
            notices,
            await app.prisma.adminCommandRun.findMany(),
            await app.prisma.auditLog.findMany(),
            await app.prisma.user.findMany(),
          ]),
        ]
          .flat()
          .join('\n');
        expect(everything).not.toContain(password);
        expect(notices.find(({ kind }) => kind === 'TEMP_PASSWORD')?.payload).toEqual({
          note: 'Đã gửi mật khẩu tạm',
        });
      },
    );
  });

  describe('when it stops', () => {
    it('R01 R13 R14 stops on what is missing or badly written, before anything is read', async () => {
      await lockOnlyAdministrator();

      await expectStop({ signedBy: undefined, email: '  ' }, [
        'Thiếu họ tên người ký. Hãy nhập đủ theo văn bản',
        'Thiếu email người được giao. Hãy nhập đủ theo văn bản',
      ]);
      await expectStop({ companies: [] }, ['Thiếu pháp nhân. Hãy nhập đủ theo văn bản']);
      await expectStop({ documentDate: '2027-02-30' }, [
        expect.stringContaining('--document-date'),
        expect.stringContaining('Usage:'),
      ]);
      await expectStop({ job: 'change-email' }, [
        expect.stringContaining('--job'),
        expect.stringContaining('Usage:'),
      ]);
    });

    it('R02 R03 E06 refuses a runner or a signer who is the one the document is about', async () => {
      await lockOnlyAdministrator();

      await expectStop({ runBy: admin.name }, [RUNNER_IS_TARGET]);
      await expectStop({ runBy: `  ${admin.name.toUpperCase().replace(' ', '   ')} ` }, [
        RUNNER_IS_TARGET,
      ]);
      await expectStop({ signedBy: admin.name }, [SIGNER_IS_TARGET]);
    });

    it('R05 leaves it to the other active administrator, temporarily locked or not (3d)', async () => {
      await lockByHand(await bringSecond());
      await forgetMails();

      await expectStop({}, [stillHas('MDR')]);
      for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
        await signIn(app, second.email, { ip: USER_IP, password: 'Wrong-passw0rd' });
      }
      await forgetMails();
      await expectStop({}, [stillHas('MDR')]);
      await expectStop({ companies: ['MDR', 'HL'] }, [stillHas('MDR'), stillHas('HL')]);
    });

    it('R06 names the companies that do not exist (3f)', async () => {
      await lockOnlyAdministrator();

      await expectStop({ companies: ['MDR', 'ABC'] }, [
        'Pháp nhân ABC không có trong hệ thống. Hãy kiểm tra lại văn bản',
      ]);
    });

    it('R07 R08 refuses someone who has resigned everywhere, emergency lock or not (3f, QT-10 f)', async () => {
      await app.prisma.employee.updateMany({
        where: { userId: admin.id },
        data: { resignationDate: YESTERDAY },
      });
      await app.get(ResignationJobService).run(new Date());
      expect((await reload(admin)).status).toBe(UserStatus.LOCKED);
      await forgetMails();
      await expectStop({}, [RESIGNED]);

      await app.prisma.user.update({
        where: { id: admin.id },
        data: { isEmergencyLocked: true },
      });
      await expectStop({}, [RESIGNED]);
    });

    it('R09 refuses someone whose last day at a named company is recorded (3f, QT-43.7 b)', async () => {
      await lockOnlyAdministrator();
      await app.prisma.employee.updateMany({
        where: { userId: admin.id, companyId: group.mindra.id },
        data: { resignationDate: NEXT_MONTH },
      });

      await expectStop({}, [RESIGNED]);
    });

    it('R10 stops for an email without an account', async () => {
      await expectStop({ email: 'khong.co@mindra.vn' }, [
        'Không có tài khoản nào dùng email khong.co@mindra.vn. Hãy kiểm tra lại văn bản',
      ]);
    });

    it('R11 stops for an account that is not locked, temporarily locked or not', async () => {
      await expectStop({}, [NOT_LOCKED]);
      for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
        await signIn(app, admin.email, { ip: USER_IP, password: 'Wrong-passw0rd' });
      }
      await forgetMails();
      await expectStop({}, [NOT_LOCKED]);
      expect((await signIn(app, admin.email, { ip: OTHER_IP })).status).toBe(200);
    });

    it('R12 stops for someone who is no administrator of a named company', async () => {
      const qt2 = await bringSecond();
      const elsewhere = await createUser(app, { name: 'Chỉ quản trị Hoàn Long' });
      await makeAdministrator(elsewhere, [group.hoanLong.id]);
      await grantRole(app, elsewhere.id, group.mindra.id, CompanyRole.REQUESTER);
      const { qcHead } = group.people;
      for (const user of [elsewhere, qcHead]) {
        await lockByHand(qt2, user);
      }
      await forgetMails();

      for (const { email } of [elsewhere, qcHead]) {
        await expectStop({ email, adminsUnavailable: 'long-absence' }, [
          'Người được giao không giữ vai trò Quản trị tại Mindra. Hãy kiểm tra lại văn bản',
        ]);
      }
    });
  });
});
