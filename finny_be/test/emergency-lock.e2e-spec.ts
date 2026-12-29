import { readFileSync } from 'node:fs';
import path from 'node:path';
import {
  EApiErrorCode,
  EAuditAction,
  EAuditRejectionReason,
  ECompanyRole,
  EUserAccountStatus,
} from '@finny/shared';
import { CompanyRole, EmployeeStatus, User, UserStatus } from '@prisma/client';
import { LoginAttemptsService } from '../src/modules/auth/login-attempts.service';
import { ResignationJobService } from '../src/modules/scheduler/resignation-job.service';
import { InitialSetupService } from '../src/modules/setup/initial-setup.service';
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
import { removeRoleUrl } from './support/roles';
import { userDetailSchema } from './support/schemas';
import { versionOf } from './support/versions';

const ADMIN_IP = '203.0.113.80';
const USER_IP = '203.0.113.81';
const WRONG = 'Wrong-passw0rd';
const TEMP_PASSWORD_SUBJECT = 'Finny: mật khẩu tạm';
const LOCKED_SUBJECT = 'Finny: tài khoản đã khóa';
const YESTERDAY = new Date(Date.now() - 24 * 3_600_000);

/** The statement of docs/operations.md mục 5, as an operator runs it. */
const readRecomputeStatement = (): string => {
  const document = readFileSync(path.resolve(__dirname, '../../docs/operations.md'), 'utf8');
  const statement = [...document.matchAll(/```sql\n([\s\S]*?)```/g)]
    .map(([, sql]) => sql ?? '')
    .find((sql) => sql.includes('"isEmergencyLocked"'));
  if (!statement) {
    throw new Error('docs/operations.md has no statement about "isEmergencyLocked"');
  }
  return statement;
};

describe('FIN-01 QT-10a e, UC 4.5 M1b: an account locked in an emergency (TASK-1360)', () => {
  let app: ITestApp;
  let group: IGroup;
  /** QT, the administrator who gets locked, and QT2, another administrator of Mindra. */
  let admin: User;
  let second: User;
  let qc: User;
  let ceo: User;
  let director: User;
  let qt: ISession;
  let qt2: ISession;
  let gd: ISession;

  const settled = (): Promise<void> =>
    waitFor(
      async () =>
        (await app.prisma.notificationOutbox.count({ where: { status: 'PENDING' } })) === 0,
    );
  const mailsTo = (email: string, subject: string) =>
    app.outbox.filter((mail) => mail.to === email && mail.subject === subject);
  const reload = (user: User) => app.prisma.user.findUniqueOrThrow({ where: { id: user.id } });
  const detailOf = async (session: ISession, id: string) =>
    userDetailSchema.parse((await app.api.get(`/users/${id}`, { token: session.token })).data);
  const act = (session: ISession, user: User, action: string): Promise<IReply> =>
    app.api.post(`/users/${user.id}/${action}`, {
      ...session,
      confirmPassword: PASSWORD,
      ip: ADMIN_IP,
    });
  const lock = (session: ISession, user: User) => act(session, user, 'lock');
  const unlock = (session: ISession, user: User) => act(session, user, 'unlock');
  const emergencyLock = async (user: User = admin): Promise<void> => {
    const reply = await act(gd, user, 'emergency-lock');
    if (reply.status !== 200) {
      throw new Error(`the emergency lock answered ${reply.status} ${reply.code}`);
    }
  };
  const runMidnight = () => app.get(ResignationJobService).run(new Date());
  const resignOn = (user: User, date: Date) =>
    app.prisma.employee.updateMany({ where: { userId: user.id }, data: { resignationDate: date } });
  /** HR records the return to work of the only record of `user`. */
  const bringBack = async (user: User): Promise<void> => {
    const record = await app.prisma.employee.findFirstOrThrow({ where: { userId: user.id } });
    const hr = await openSession(app, group.people.hrHead.email, { companyId: record.companyId });
    const reply = await app.api.post(`/employees/${record.id}/rehire`, {
      ...hr,
      body: {
        date: null,
        isResignationMistaken: true,
        citizenId: null,
        updatedAt: await versionOf(app, 'employee', record.id),
      },
    });
    expect(reply.status).toBe(200);
  };
  /** Still locked in an emergency for whoever tries: the page says so and the route refuses. */
  const expectStillBarred = async (user: User): Promise<void> => {
    expect((await reload(user)).status).toBe(UserStatus.LOCKED);
    expect((await detailOf(qt2, user.id)).actions).toMatchObject({
      canUnlock: false,
      isUnlockByDocumentOnly: true,
    });
    expect((await unlock(qt2, user)).code).toBe(EApiErrorCode.UserEmergencyLocked);
    expect(mailsTo(user.email, TEMP_PASSWORD_SUBJECT)).toEqual([]);
  };

  const start = async (): Promise<void> => {
    await resetDatabase(app.prisma);
    group = await setUpGroup(app);
    ({
      administrator: admin,
      strategyHead: second,
      qcHead: qc,
      ceoHoanLong: ceo,
      directorMindra: director,
    } = group.people);
    await grantRole(app, second.id, group.mindra.id, CompanyRole.COMPANY_ADMIN);
    await grantRole(app, second.id, group.hoanLong.id, CompanyRole.COMPANY_ADMIN);
    qt = await openSession(app, admin.email);
    qt2 = await openSession(app, second.email, { companyId: group.mindra.id });
    gd = await openSession(app, director.email);
  };

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(start);

  afterEach(() => settled());

  afterAll(() => app.close());

  it('H29 shows another administrator a locked account without "unlock", the document in its place', async () => {
    await emergencyLock();

    const detail = await detailOf(qt2, admin.id);

    expect(detail.status).toBe(EUserAccountStatus.Locked);
    expect(detail.actions).toEqual({
      canEdit: true,
      canChangeEmail: true,
      canReissuePassword: false,
      canLock: false,
      canUnlock: false,
      isUnlockByDocumentOnly: true,
      canRemoveTempLock: false,
      canEmergencyLock: false,
      canEndSessions: true,
    });
  });

  it('writes the kind of lock into its audit line', async () => {
    await lock(qt2, qc);
    await emergencyLock();

    const markOf = async (user: User, action: EAuditAction) =>
      (await app.prisma.auditLog.findFirstOrThrow({ where: { objectId: user.id, action } })).after;
    expect(await markOf(admin, EAuditAction.EmergencyLock)).toMatchObject({
      isEmergencyLocked: true,
    });
    expect(await markOf(qc, EAuditAction.Update)).toMatchObject({ isEmergencyLocked: false });
  });

  it('H30 still unlocks an administrator who was locked by hand', async () => {
    await lock(qt2, admin);
    const detail = await detailOf(qt2, admin.id);

    const reply = await unlock(qt2, admin);

    expect(detail.actions).toMatchObject({ canUnlock: true, isUnlockByDocumentOnly: false });
    expect(reply.status).toBe(200);
    expect((await reload(admin)).status).toBe(UserStatus.ACTIVE);
    expect(mailsTo(admin.email, TEMP_PASSWORD_SUBJECT)).toHaveLength(1);
  });

  it('E13 says nothing of the document to someone who could not unlock anyway', async () => {
    // An administrator of Mindra and of company X: the locked account has no role at X.
    const x = await createCompany(app, { code: 'X', name: 'Công ty X' });
    await grantRole(app, second.id, x.id, CompanyRole.COMPANY_ADMIN);
    await emergencyLock();
    const atX = await openSession(app, second.email, { companyId: x.id });
    const tgd = await openSession(app, ceo.email);

    for (const viewer of [gd, tgd, atX]) {
      const detail = await detailOf(viewer, admin.id);
      expect(detail.status).toBe(EUserAccountStatus.Locked);
      expect(detail.actions).toMatchObject({ canUnlock: false, isUnlockByDocumentOnly: false });
    }
  });

  it('R19 refuses the call of another administrator and changes, sends and logs nothing', async () => {
    await emergencyLock();
    await signIn(app, admin.email, { ip: USER_IP, password: WRONG });
    await settled();
    const read = async () => ({
      account: await reload(admin),
      notices: await app.prisma.notificationOutbox.count(),
      lines: await app.prisma.auditLog.count(),
      counters: await app.prisma.loginFailureCounter.findMany({
        where: { emailHash: LoginAttemptsService.hashEmail(admin.email) },
      }),
      mails: app.outbox.length,
    });
    const before = await read();

    const reply = await unlock(qt2, admin);
    await settled();

    expect(reply.status).toBe(409);
    expect(reply.code).toBe(EApiErrorCode.UserEmergencyLocked);
    expect(before.counters).toHaveLength(1);
    expect(await read()).toEqual(before);
    expect((await signIn(app, admin.email, { ip: ADMIN_IP })).code).toBe(
      EApiErrorCode.AccountLockedAdministrator,
    );
  });

  it('R20 names the emergency lock, not the resignation, when both hold', async () => {
    await emergencyLock();
    await app.prisma.employee.updateMany({
      where: { userId: admin.id },
      data: { status: EmployeeStatus.RESIGNED, resignationDate: YESTERDAY },
    });

    await expectStillBarred(admin);
  });

  it('R21 refuses every other way in, as for any locked account', async () => {
    await emergencyLock();
    await settled();
    const sent = app.outbox.length;
    const tgd = await openSession(app, ceo.email);

    const replies = [
      await act(qt2, admin, 'temporary-password'),
      await lock(qt2, admin),
      await act(tgd, admin, 'emergency-lock'),
      await app.api.delete(`/users/${admin.id}/temporary-lock`, qt2),
    ];
    const setup = app
      .get(InitialSetupService)
      .resendTemporaryPassword({ email: admin.email, runBy: 'Kỹ sư trực' });

    await expect(setup).rejects.toThrow('is locked');
    expect(replies.map(({ code }) => code)).toEqual([
      EApiErrorCode.UserLocked,
      EApiErrorCode.UserLocked,
      EApiErrorCode.UserLocked,
      EApiErrorCode.UserNotTempLocked,
    ]);
    // Whoever locked it hears it is locked, and nobody is told twice (FIN-01 mục 6 dòng 12).
    expect((await act(gd, admin, 'emergency-lock')).status).toBe(200);
    await settled();
    expect(app.outbox).toHaveLength(sent);
    await expectStillBarred(admin);
  });

  it('R22 refuses a director who only views, and logs it, and the session from before the lock', async () => {
    await emergencyLock();
    const tgd = await openSession(app, ceo.email);

    const byViewer = await unlock(tgd, admin);
    const byOwner = await unlock(qt, admin);

    expect(byViewer.code).toBe(EApiErrorCode.PermissionDenied);
    expect(byOwner.status).toBe(401);
    const [refused] = await app.prisma.auditLog.findMany({
      where: { action: EAuditAction.Rejected },
    });
    expect(refused?.actorId).toBe(ceo.id);
    expect(refused?.after).toMatchObject({ reason: EAuditRejectionReason.MissingPermission });
    expect((await reload(admin)).status).toBe(UserStatus.LOCKED);
  });

  it('E15 lets no unlock that arrives with the emergency lock leave the account open', async () => {
    let emergencyLocks = 0;
    // Several rounds, each on an account of its own: one lucky order must not make this pass.
    for (let round = 0; round < 6; round += 1) {
      const target = await createUser(app, { name: `Quản trị viên ${round}` });
      await grantRole(app, target.id, group.mindra.id, CompanyRole.COMPANY_ADMIN);
      await lock(qt2, target);

      const unlocks = Promise.all([unlock(qt2, target), unlock(qt, target)]);
      let areUnlocksDone = false;
      void unlocks.then(() => {
        areUnlocksDone = true;
      });
      // Pressed again while it finds the account locked by hand, to land between the two unlocks.
      let emergency = await act(gd, target, 'emergency-lock');
      while (emergency.status !== 200 && !areUnlocksDone) {
        emergency = await act(gd, target, 'emergency-lock');
      }
      const [first, other] = await unlocks;
      await settled();

      const opened = [first, other].filter(({ status }) => status === 200);
      expect(opened.length).toBeLessThanOrEqual(1);
      expect(mailsTo(target.email, TEMP_PASSWORD_SUBJECT)).toHaveLength(opened.length);
      const stored = await reload(target);
      if (emergency.status === 200) {
        emergencyLocks += 1;
        expect(stored).toMatchObject({ status: UserStatus.LOCKED, isEmergencyLocked: true });
        expect((await unlock(qt2, target)).code).toBe(EApiErrorCode.UserEmergencyLocked);
      } else {
        expect(emergency.code).toBe(EApiErrorCode.UserLocked);
        expect(stored.isEmergencyLocked).toBe(false);
      }
    }
    expect(emergencyLocks).toBeGreaterThan(0);
  });

  it('E18 forgets a mark left behind at the next lock, by hand or by the 00:00 job', async () => {
    // As the previous backend leaves them: it unlocks without knowing the mark.
    await app.prisma.user.updateMany({
      where: { id: { in: [admin.id, qc.id] } },
      data: { isEmergencyLocked: true },
    });
    expect((await detailOf(qt2, admin.id)).actions).toMatchObject({
      canLock: true,
      isUnlockByDocumentOnly: false,
    });

    await lock(qt2, admin);
    await resignOn(qc, YESTERDAY);
    await runMidnight();
    expect((await reload(qc)).status).toBe(UserStatus.LOCKED);
    await bringBack(qc);

    for (const user of [admin, qc]) {
      expect((await detailOf(qt2, user.id)).actions).toMatchObject({
        canUnlock: true,
        isUnlockByDocumentOnly: false,
      });
      expect((await unlock(qt2, user)).status).toBe(200);
    }
  });

  it('E19 puts the marks right after a rollback with the statement of docs/operations.md', async () => {
    const statement = readRecomputeStatement();
    await emergencyLock();
    await lock(qt2, qc);
    // The previous backend locked in an emergency without a mark, and by hand over an old one.
    await app.prisma
      .$executeRaw`UPDATE "users" SET "isEmergencyLocked" = false WHERE "id" = ${admin.id}`;
    await app.prisma
      .$executeRaw`UPDATE "users" SET "isEmergencyLocked" = true WHERE "id" = ${qc.id}`;
    const updatedAt = (await reload(admin)).updatedAt;

    const first = await app.prisma.$executeRawUnsafe(statement);
    const again = await app.prisma.$executeRawUnsafe(statement);

    expect([first, again]).toEqual([2, 0]);
    expect((await reload(admin)).updatedAt).toEqual(updatedAt);
    await expectStillBarred(admin);
    expect((await unlock(qt2, qc)).status).toBe(200);
  });

  it('E22 keeps the account barred through a change of email, a lost role, a resignation and a return', async () => {
    await emergencyLock();
    const detail = await detailOf(qt2, admin.id);

    const edited = await app.api.patch(`/users/${admin.id}`, {
      ...qt2,
      confirmPassword: PASSWORD,
      body: {
        email: 'quantri.moi@mindra.vn',
        name: detail.name,
        phone: detail.phone,
        defaultCompanyId: detail.defaultCompanyId,
        updatedAt: detail.updatedAt,
      },
    });
    expect(edited.status).toBe(200);
    admin = await reload(admin);
    await expectStillBarred(admin);

    const removed = await app.api.delete(
      await removeRoleUrl(app, admin.id, group.mindra.id, ECompanyRole.CompanyAdmin),
      { ...qt2, confirmPassword: PASSWORD },
    );
    expect(removed.status).toBe(204);
    await expectStillBarred(admin);

    await settled();
    const lockMails = mailsTo(admin.email, LOCKED_SUBJECT).length;
    await resignOn(admin, YESTERDAY);
    await runMidnight();
    await settled();
    expect(await app.prisma.employee.findFirst({ where: { userId: admin.id } })).toMatchObject({
      status: EmployeeStatus.RESIGNED,
    });
    expect(mailsTo(admin.email, LOCKED_SUBJECT)).toHaveLength(lockMails);
    expect(
      await app.prisma.notificationOutbox.count({
        where: { kind: 'ACCOUNT_LOCKED', recipientUserIds: { has: admin.id } },
      }),
    ).toBe(1);

    await bringBack(admin);
    await expectStillBarred(admin);
  });
});
