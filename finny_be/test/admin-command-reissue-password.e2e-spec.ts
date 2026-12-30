import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EAuditSource,
  ECompanyStatus,
} from '@finny/shared';
import { CompanyRole, OutboxStatus, SessionEndReason, User, UserStatus } from '@prisma/client';
import { LoginAttemptsService } from '../src/modules/auth/login-attempts.service';
import {
  createCompany,
  createUser,
  IGroup,
  ISession,
  openSession,
  setUpGroup,
  signIn,
} from './support/actors';
import {
  alreadyUsed,
  CONTROL_SUBJECT,
  LOCKED,
  RESIGNED,
  RUN_BY,
  stillHas,
  TEMP_PASSWORD_SUBJECT,
  useAdminCommand,
} from './support/admin-command';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { loginResultSchema } from './support/schemas';
import { TEMP_PASSWORD_TEXT } from './support/temporary-password-mail';

const HOUR = 3_600_000;
const NEXT_MONTH = new Date(Date.now() + 30 * 24 * HOUR);
const MAX_ATTEMPTS = Number(process.env.LOGIN_MAX_ATTEMPTS);
const USER_IP = '203.0.113.94';
const OTHER_IP = '203.0.113.95';
const noRoleAt = (companies: string): string =>
  `Người được giao không giữ vai trò Quản trị tại ${companies}. Hãy kiểm tra lại văn bản`;

/**
 * FIN-01 QT-48a c, Bảng 3.4, story US-18: the administration command gives a new temporary
 * password to an administrator who forgot theirs, while the account is not locked.
 */
describe('FIN-01 QT-48: the administration command, reissuing a temporary password (e2e)', () => {
  let app: ITestApp;
  let group: IGroup;
  /** QT, the only administrator of Hoàn Long and Mindra unless a test brings QT2. */
  let admin: User;
  /** QT2 once `bringSecond` made them an administrator. */
  let second: User;
  let ceo: User;
  let director: User;

  const command = useAdminCommand(
    () => app,
    () => ({
      job: 'reissue-password',
      runBy: RUN_BY,
      signedBy: ceo.name,
      documentNo: '12/2027',
      documentDate: '2027-01-04',
      email: admin.email,
      companies: ['MDR'],
    }),
  );
  const { run, expectStop, mailsTo, mailedPassword, forgetMails, reload, act } = command;
  const reissued = (name: string, companies = 'Mindra', documentNo = '12/2027') => ({
    lines: [`Đã cấp lại mật khẩu tạm cho ${name} tại ${companies} theo văn bản số ${documentNo}`],
    exitCode: 0,
  });
  /** QT2 becomes an administrator of both companies, signed in at Mindra. */
  const bringSecond = async (): Promise<ISession> => {
    await command.makeAdministrator(second, [group.hoanLong.id, group.mindra.id]);
    return openSession(app, second.email, { companyId: group.mindra.id });
  };
  /** QT locked by hand, and nobody left to do anything on screen. */
  const lockOnlyAdministrator = async (): Promise<void> => {
    expect((await act(await bringSecond(), admin, 'lock')).status).toBe(200);
    await app.prisma.userCompanyRole.deleteMany({
      where: { userId: second.id, role: CompanyRole.COMPANY_ADMIN },
    });
    await forgetMails();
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

  afterEach(() => command.settled());

  afterAll(() => app.close());

  describe('when the document and the account are in order', () => {
    it('H08 replaces the password by a temporary one, lifts the temporary lock and ends the sessions', async () => {
      await openSession(app, admin.email);
      for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
        await signIn(app, admin.email, { ip: USER_IP, password: 'Wrong-passw0rd' });
      }
      await forgetMails();
      const rolesOf = () =>
        app.prisma.userCompanyRole.findMany({
          where: { userId: admin.id },
          orderBy: [{ companyId: 'asc' }, { role: 'asc' }],
        });
      const roles = await rolesOf();

      expect(await run()).toEqual(reissued(admin.name));

      const stored = await reload(admin);
      expect(stored).toMatchObject({ status: UserStatus.ACTIVE, mustChangePassword: true });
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
      const sessions = await app.prisma.session.findMany({ where: { userId: admin.id } });
      expect(sessions.length).toBeGreaterThan(0);
      for (const session of sessions) {
        expect(session.endedAt).not.toBeNull();
        expect(session).toMatchObject({
          endReason: SessionEndReason.PASSWORD_RESET,
          endedById: null,
        });
      }
      expect((await signIn(app, admin.email, { ip: OTHER_IP })).code).toBe(
        EApiErrorCode.InvalidCredentials,
      );
      const login = await signIn(app, admin.email, {
        ip: USER_IP,
        password: mailedPassword(admin.email),
      });
      expect(loginResultSchema.parse(login.data).user.mustChangePassword).toBe(true);
      expect(await app.prisma.adminCommandRun.findMany()).toMatchObject([
        { documentNo: '12/2027', job: 'reissue-password', targetUserId: admin.id },
      ]);
    });

    it('H09 tells every active director, in the words of Bảng 3.3a', async () => {
      expect((await run()).exitCode).toBe(0);

      const notices = app.outbox.filter((mail) => mail.subject === CONTROL_SUBJECT);
      expect(notices.map((mail) => mail.to).sort()).toEqual([ceo.email, director.email].sort());
      expect(notices[0]?.text).toMatch(
        /^Đội phát triển, người chạy lệnh Kỹ sư trực, vừa cấp lại mật khẩu tạm cho Quản trị viên tại Mindra theo văn bản số 12\/2027 ngày 04\/01\/2027 lúc \d{2}:\d{2} \d{2}\/\d{2}\/\d{4}\. Hãy xem lại nếu việc này không theo chỉ đạo$/,
      );
    });

    it('H10 writes the line of the screen reissue, with who ran it and under which document', async () => {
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
        before: { tempPasswordUntil: null },
        after: {
          tempPasswordUntil: (await reload(admin)).tempPasswordUntil?.toISOString(),
          mustChangePassword: true,
        },
      });
      expect(added[0]?.relatedCompanyIds.sort()).toEqual(
        [group.hoanLong.id, group.mindra.id].sort(),
      );
      expect(JSON.stringify(added)).not.toContain(mailedPassword(admin.email));
    });

    it('H11 goes beside an active administrator when the document says why they cannot', async () => {
      await bringSecond();

      expect(await run({ adminsUnavailable: 'forgot-password' })).toEqual(reissued(admin.name));
      expect(await run({ adminsUnavailable: 'long-absence', documentNo: '13/2027' })).toEqual(
        reissued(admin.name, 'Mindra', '13/2027'),
      );
    });

    it('H12 names every company of the document, and works at an inactive one (QT-16.3 a)', async () => {
      expect(await run({ companies: ['HL', 'MDR'] })).toEqual(
        reissued(admin.name, 'Hoàn Long, Mindra'),
      );

      const x = await createCompany(app, {
        code: 'X',
        name: 'Công ty X',
        status: ECompanyStatus.Inactive,
      });
      const adminX = await createUser(app, { name: 'Quản trị viên X' });
      await command.makeAdministrator(adminX, [x.id]);
      expect(await run({ email: adminX.email, companies: ['X'], documentNo: '13/2027' })).toEqual(
        reissued('Quản trị viên X', 'Công ty X', '13/2027'),
      );
      expect((await app.prisma.company.findUniqueOrThrow({ where: { id: x.id } })).status).toBe(
        ECompanyStatus.Inactive,
      );
    });
  });

  describe('when a mail does not leave', () => {
    it('E04 says the temporary password did not reach the owner, and still tells the directors', async () => {
      app.refusedAddresses.add(admin.email);

      expect(await run()).toEqual({
        lines: [
          `Đã cấp lại mật khẩu tạm cho ${admin.name} tại Mindra theo văn bản số 12/2027. Chưa gửi được mật khẩu tạm tới ${admin.email}`,
        ],
        exitCode: 2,
      });

      expect(await app.prisma.adminCommandRun.count()).toBe(1);
      expect(
        await app.prisma.notificationOutbox.findMany({ where: { kind: 'TEMP_PASSWORD' } }),
      ).toMatchObject([{ status: OutboxStatus.FAILED, attempts: 1 }]);
      expect(mailsTo(ceo.email, CONTROL_SUBJECT)).toHaveLength(1);
      expect(mailsTo(director.email, CONTROL_SUBJECT)).toHaveLength(1);
      app.refusedAddresses.clear();
      await command.settled();
      await expectStop({}, [alreadyUsed('12/2027')]);
    });

    it('E05 gives the password an unlock could not mail, under a new document', async () => {
      await lockOnlyAdministrator();
      app.refusedAddresses.add(admin.email);
      expect((await run({ job: 'unlock' })).exitCode).toBe(2);
      app.refusedAddresses.clear();

      expect(await run({ documentNo: '13/2027' })).toEqual(
        reissued(admin.name, 'Mindra', '13/2027'),
      );

      const login = await signIn(app, admin.email, { password: mailedPassword(admin.email) });
      expect(loginResultSchema.parse(login.data).user.mustChangePassword).toBe(true);
    });
  });

  it('E06 never sets a password on an account a lock on screen reached first', async () => {
    const qt2 = await bringSecond();
    for (let round = 0; round < 3; round += 1) {
      await forgetMails();
      const documentNo = `R${round}/2027`;

      const [report, reply] = await Promise.all([
        run({ adminsUnavailable: 'long-absence', documentNo }),
        act(qt2, admin, 'lock'),
      ]);

      expect(reply.status).toBe(200);
      expect((await reload(admin)).status).toBe(UserStatus.LOCKED);
      const runs = await app.prisma.adminCommandRun.count({ where: { documentNo } });
      if (report.exitCode === 0) {
        expect(runs).toBe(1);
        expect(mailsTo(admin.email, TEMP_PASSWORD_SUBJECT)).toHaveLength(1);
      } else {
        expect(report.lines).toEqual([LOCKED]);
        expect(runs).toBe(0);
        expect(mailsTo(admin.email, TEMP_PASSWORD_SUBJECT)).toHaveLength(0);
      }
      expect((await act(qt2, admin, 'unlock')).status).toBe(200);
    }
  });

  describe('when it stops', () => {
    it('R07 refuses a locked account, emergency lock or not: that is the job unlock (3f)', async () => {
      await lockOnlyAdministrator();
      await expectStop({}, [LOCKED]);

      await app.prisma.user.update({ where: { id: admin.id }, data: { isEmergencyLocked: true } });
      await expectStop({}, [LOCKED]);
    });

    it('R08 leaves it to the other active administrator (3d)', async () => {
      await bringSecond();
      await forgetMails();

      await expectStop({}, [stillHas('MDR')]);
      await expectStop({ companies: ['MDR', 'HL'] }, [stillHas('MDR'), stillHas('HL')]);
    });

    it('R09 stops for someone who is no administrator of a named company (question 4)', async () => {
      await expectStop({ email: second.email }, [noRoleAt('Mindra')]);
    });

    it('R10 refuses someone whose last day at a named company is recorded (3f)', async () => {
      await app.prisma.employee.updateMany({
        where: { userId: admin.id, companyId: group.mindra.id },
        data: { resignationDate: NEXT_MONTH },
      });

      await expectStop({}, [RESIGNED]);
    });
  });
});
