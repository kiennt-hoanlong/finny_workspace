import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditRejectionReason,
  ECompanyRole,
  ECompanyStatus,
  ELastHolderKind,
  EUserAccountStatus,
  EUserRole,
  EUserStandingKind,
} from '@finny/shared';
import { CompanyRole, EmployeeStatus, SessionEndReason, User, UserStatus } from '@prisma/client';
import { AppException } from '../src/common/exceptions/app.exception';
import { IAuthUser } from '../src/common/interfaces/auth-user.interface';
import { LoginAttemptsService } from '../src/modules/auth/login-attempts.service';
import { UserLocksService } from '../src/modules/users/user-locks.service';
import {
  createCompany,
  createEmployee,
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
import {
  temporaryPasswordIssueSchema,
  userDetailSchema,
  userListItemSchema,
  userLockResultSchema,
} from './support/schemas';
import { TEMP_PASSWORD_TEXT } from './support/temporary-password-mail';

const MAX_ATTEMPTS = Number(process.env.LOGIN_MAX_ATTEMPTS);
const ADMIN_IP = '203.0.113.70';
const USER_IP = '203.0.113.71';
const OTHER_IP = '203.0.113.72';
const WRONG = 'Wrong-passw0rd';
const TIME = String.raw`\d{2}:\d{2} \d{2}\/\d{2}\/\d{4}`;
const TEMP_PASSWORD_SUBJECT = 'Finny: mật khẩu tạm';
const CONTROL_SUBJECT = 'Finny: thông báo kiểm soát';
const LOCKED_SUBJECT = 'Finny: tài khoản đã khóa';
const NO_ACTIONS = {
  canEdit: false,
  canChangeEmail: false,
  canReissuePassword: false,
  canLock: false,
  canUnlock: false,
  isUnlockByDocumentOnly: false,
  canRemoveTempLock: false,
  canEmergencyLock: false,
  canEndSessions: false,
  canRemoveLarkLink: false,
};

describe('FIN-01 UC 4.5: locking and unlocking users', () => {
  let app: ITestApp;
  let group: IGroup;
  let admin: User;
  let qc: User;
  let hr: User;
  let ceo: User;
  let director: User;
  let strategy: User;
  /** The administrator, working in Mindra. */
  let qt: ISession;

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
  const detailOf = async (session: ISession, id: string) =>
    userDetailSchema.parse((await app.api.get(`/users/${id}`, { token: session.token })).data);
  const statusInList = async (session: ISession, user: User): Promise<string | undefined> => {
    const reply = await app.api.get(`/users?q=${encodeURIComponent(user.email)}`, {
      token: session.token,
    });
    return userListItemSchema.array().parse(reply.data)[0]?.status;
  };
  const lock = (session: ISession, id: string): Promise<IReply> =>
    app.api.post(`/users/${id}/lock`, { ...session, ip: ADMIN_IP });
  const unlock = (session: ISession, id: string, confirmPassword?: string): Promise<IReply> =>
    app.api.post(`/users/${id}/unlock`, { ...session, confirmPassword, ip: ADMIN_IP });
  const removeTemporaryLock = (session: ISession, id: string): Promise<IReply> =>
    app.api.delete(`/users/${id}/temporary-lock`, { ...session, ip: ADMIN_IP });
  const emergencyLock = (
    session: ISession,
    id: string,
    confirmPassword?: string,
  ): Promise<IReply> =>
    app.api.post(`/users/${id}/emergency-lock`, { ...session, confirmPassword, ip: ADMIN_IP });
  const isOpen = async (token: string): Promise<boolean> =>
    (await app.api.get('/auth/me', { token })).status === 200;
  const failLogins = async (email: string, ip: string): Promise<void> => {
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
      await signIn(app, email, { ip, password: WRONG });
    }
  };
  const countersOf = (email: string) =>
    app.prisma.loginFailureCounter.findMany({
      where: { emailHash: LoginAttemptsService.hashEmail(email) },
    });
  const auditOf = (objectId: string, action: EAuditAction = EAuditAction.Update) =>
    app.prisma.auditLog.findMany({ where: { objectId, action }, orderBy: { seq: 'asc' } });
  const rejections = () =>
    app.prisma.auditLog.findMany({
      where: { action: EAuditAction.Rejected },
      orderBy: { seq: 'asc' },
    });
  const reload = (user: User) => app.prisma.user.findUniqueOrThrow({ where: { id: user.id } });
  const setStatus = (user: User, status: UserStatus) =>
    app.prisma.user.update({ where: { id: user.id }, data: { status } });
  const resign = (user: User) =>
    app.prisma.employee.updateMany({
      where: { userId: user.id },
      data: { status: EmployeeStatus.RESIGNED },
    });
  const revoke = (user: User, companyId: string, role: CompanyRole) =>
    app.prisma.userCompanyRole.deleteMany({ where: { userId: user.id, companyId, role } });
  const controlMails = () => app.outbox.filter((mail) => mail.subject === CONTROL_SUBJECT);

  const start = async (): Promise<void> => {
    await resetDatabase(app.prisma);
    app.refusedAddresses.clear();
    group = await setUpGroup(app);
    ({
      administrator: admin,
      qcHead: qc,
      hrHead: hr,
      ceoHoanLong: ceo,
      directorMindra: director,
      strategyHead: strategy,
    } = group.people);
    qt = await openSession(app, admin.email, { ip: ADMIN_IP });
  };

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(start);

  afterEach(() => settled());

  afterAll(() => app.close());

  describe('the manual lock (sequence diagram 6)', () => {
    it('H12 locks the account, ends its sessions, clears its temporary lock, mails the owner and logs it', async () => {
      const sessions = [
        await openSession(app, qc.email, { ip: OTHER_IP }),
        await openSession(app, qc.email, { ip: OTHER_IP }),
      ];
      await failLogins(qc.email, USER_IP);
      const before = await detailOf(qt, qc.id);
      expect(before).toMatchObject({
        status: EUserAccountStatus.TempLocked,
        openSessionCount: 2,
        lockBlockers: [],
      });
      expect(before.actions.canLock).toBe(true);

      const reply = await lock(qt, qc.id);

      expect(reply.status).toBe(200);
      expect(userLockResultSchema.parse(reply.data).endedSessionCount).toBe(2);
      const stored = await reload(qc);
      expect(stored).toMatchObject({ status: UserStatus.LOCKED, lockedById: admin.id });
      expect(stored.lockedAt).not.toBeNull();
      expect(await isOpen(sessions[0]?.token ?? '')).toBe(false);
      expect(await isOpen(sessions[1]?.token ?? '')).toBe(false);
      const ended = await app.prisma.session.findMany({ where: { userId: qc.id } });
      expect(ended.map((session) => [session.endReason, session.endedById])).toEqual([
        [SessionEndReason.ACCOUNT_LOCKED, admin.id],
        [SessionEndReason.ACCOUNT_LOCKED, admin.id],
      ]);
      expect(await countersOf(qc.email)).toEqual([]);
      // The password is right, so the answer may say the account is locked; from the IP address
      // that was temporarily locked too.
      const login = await signIn(app, qc.email, { ip: USER_IP });
      expect(login.status).toBe(403);
      expect(login.code).toBe(EApiErrorCode.AccountLocked);

      await waitFor(() => mailsTo(qc.email, LOCKED_SUBJECT).length === 1);
      expect(mailsTo(qc.email, LOCKED_SUBJECT)[0]?.text).toMatch(
        new RegExp(
          `^Tài khoản Finny của bạn đã bị khóa lúc ${TIME}\\. Nếu bạn không biết lý do, hãy liên hệ quản trị viên$`,
        ),
      );
      const [line] = await auditOf(qc.id);
      expect(line).toMatchObject({
        actorId: admin.id,
        module: EAuditModule.Fin01,
        companyId: null,
        relatedCompanyIds: [group.mindra.id],
        before: { status: UserStatus.ACTIVE, lockedAt: null, lockedById: null },
        after: {
          status: UserStatus.LOCKED,
          lockedAt: stored.lockedAt?.toISOString(),
          lockedById: admin.id,
        },
      });
      // QC holds none of the seven watched roles.
      await settled();
      expect(controlMails()).toEqual([]);
    });

    it('H13 still shows the roles and the employee record of a locked account, with only edit and unlock (1c, C1a)', async () => {
      await app.prisma.employee.updateMany({
        where: { userId: qc.id },
        data: { jobTitle: 'Trưởng bộ phận' },
      });
      await failLogins(qc.email, USER_IP);
      await lock(qt, qc.id);
      // Wrong passwords typed after the lock do not make a locked account "temporarily locked".
      await failLogins(qc.email, OTHER_IP);

      const detail = await detailOf(qt, qc.id);

      expect(detail.status).toBe(EUserAccountStatus.Locked);
      expect(detail).toMatchObject({
        departmentName: 'Bộ phận QC',
        jobTitle: 'Trưởng bộ phận',
        temporaryLocks: [],
        resignations: [],
      });
      // No employee record at the caller's working company: no department there (QT-19 c).
      expect(await detailOf(qt, hr.id)).toMatchObject({ departmentName: null, jobTitle: null });
      expect(detail.lockedAt).not.toBeNull();
      expect(detail.roles.map((role) => `${role.roleName} tại ${role.companyName}`).sort()).toEqual(
        ['Người lập phiếu tại Mindra', 'Quản lý tại Mindra'],
      );
      expect(detail.actions).toEqual({
        ...NO_ACTIONS,
        canEdit: true,
        canChangeEmail: true,
        canUnlock: true,
        canEndSessions: true,
        canRemoveLarkLink: false,
      });
      expect(await statusInList(qt, qc)).toBe(EUserAccountStatus.Locked);
      const again = await lock(qt, qc.id);
      expect(again.status).toBe(409);
      expect(again.code).toBe(EApiErrorCode.UserLocked);
      expect(await auditOf(qc.id)).toHaveLength(1);
    });

    it('H14 locks a department head and names the department that still has them as its head (5a)', async () => {
      const department = await app.prisma.department.findFirstOrThrow({
        where: { companyId: group.mindra.id, name: 'Bộ phận QC' },
      });

      const result = userLockResultSchema.parse((await lock(qt, qc.id)).data);

      expect(result.standings).toEqual([
        {
          kind: EUserStandingKind.DepartmentHead,
          companyId: group.mindra.id,
          companyName: 'Mindra',
          departmentId: department.id,
          departmentName: 'Bộ phận QC',
          cashSourceId: null,
          cashSourceLabel: null,
        },
      ]);
      expect((await reload(qc)).status).toBe(UserStatus.LOCKED);
    });

    it('H15 locks the chief accountant of both companies, names both, and tells the directors', async () => {
      const chief = group.people.chiefAccountant;

      const reply = await lock(qt, chief.id);

      expect(reply.status).toBe(200);
      const { standings } = userLockResultSchema.parse(reply.data);
      expect(standings.map((standing) => [standing.kind, standing.companyName])).toEqual([
        [EUserStandingKind.ChiefAccountant, 'Hoàn Long'],
        [EUserStandingKind.ChiefAccountant, 'Mindra'],
        [EUserStandingKind.DepartmentHead, 'Hoàn Long'],
      ]);
      expect(standings[0]).toMatchObject({ companyId: group.hoanLong.id, departmentId: null });
      expect((await reload(chief)).status).toBe(UserStatus.LOCKED);
      await settled();
      for (const recipient of [ceo, director]) {
        expect(mailsTo(recipient.email, CONTROL_SUBJECT)).toHaveLength(1);
        expect(mailsTo(recipient.email, CONTROL_SUBJECT)[0]?.text).toMatch(
          new RegExp(
            `^Quản trị viên vừa khóa tài khoản của Kế toán trưởng lúc ${TIME}\\. Hãy xem lại nếu việc này không theo chỉ đạo$`,
          ),
        );
      }
      expect(mailsTo(chief.email, CONTROL_SUBJECT)).toEqual([]);
      expect(mailsTo(chief.email, LOCKED_SUBJECT)).toHaveLength(1);
    });

    it('H59, H60 marks a report viewer without an employee record, wherever the role is held', async () => {
      const auditor = await createUser(app, { name: 'Kiểm toán viên' });
      await grantRole(app, auditor.id, group.hoanLong.id, CompanyRole.REPORT_VIEWER);
      await grantRole(app, auditor.id, group.mindra.id, CompanyRole.REQUESTER);
      const isMarked = async (user: User): Promise<boolean> =>
        (await detailOf(qt, user.id)).isReportViewerWithoutEmployee;

      expect(await isMarked(auditor)).toBe(true);

      // The role stays with the locked account (QT-10 d), so the mark does too.
      expect((await lock(qt, auditor.id)).status).toBe(200);
      expect(await isMarked(auditor)).toBe(true);

      // A record of another company than the working one counts, even an ended one.
      await createEmployee(app, auditor.id, group.hoanLong.id, EmployeeStatus.RESIGNED);
      expect(await isMarked(auditor)).toBe(false);

      const outsider = await createUser(app, { name: 'Người ngoài' });
      await grantRole(app, outsider.id, group.mindra.id, CompanyRole.REQUESTER);
      expect(await isMarked(outsider)).toBe(false);
    });

    it('H15 names the company a legal representative still stands for', async () => {
      await grantRole(app, strategy.id, group.mindra.id, CompanyRole.CEO);

      const result = userLockResultSchema.parse((await lock(qt, director.id)).data);

      expect(result.standings).toEqual([
        {
          kind: EUserStandingKind.LegalRepresentative,
          companyId: group.mindra.id,
          companyName: 'Mindra',
          departmentId: null,
          departmentName: null,
          cashSourceId: null,
          cashSourceLabel: null,
        },
      ]);
      // About a director, the director of another company is told, not a second director of the
      // same one (Bảng 3.3a v2.39, the row about a director; QT-26.1c b).
      await settled();
      expect(controlMails().map((mail) => mail.to)).toEqual([ceo.email]);
    });

    it('H20 locks and unlocks someone of an inactive company, while its other writes stay refused (QT-16.3)', async () => {
      const inactive = await createCompany(app, { code: 'X', name: 'Công ty X' });
      const member = await createUser(app, { name: 'Người của X' });
      await grantRole(app, member.id, inactive.id, CompanyRole.REQUESTER);
      await grantRole(app, admin.id, inactive.id, CompanyRole.COMPANY_ADMIN);
      await grantRole(app, strategy.id, inactive.id, CompanyRole.COMPANY_ADMIN);
      await app.prisma.company.update({
        where: { id: inactive.id },
        data: { status: ECompanyStatus.Inactive },
      });
      const atX = await openSession(app, admin.email, { ip: ADMIN_IP, companyId: inactive.id });

      const locked = await lock(atX, member.id);
      const unlocked = await unlock(atX, member.id, PASSWORD);
      const created = await app.api.post('/users', {
        ...atX,
        body: { email: 'moi@example.vn', name: 'Mới', phone: null },
      });
      const cleared = await removeTemporaryLock(atX, member.id);

      expect(locked.status).toBe(200);
      expect(unlocked.status).toBe(200);
      expect((await reload(member)).status).toBe(UserStatus.ACTIVE);
      expect(created.code).toBe(EApiErrorCode.CompanyInactive);
      expect(cleared.code).toBe(EApiErrorCode.CompanyInactive);
      // Still a write of that company: it names the company it was prepared in.
      const elsewhere = await app.api.post(`/users/${member.id}/lock`, {
        token: atX.token,
        companyId: group.mindra.id,
      });
      expect(elsewhere.code).toBe(EApiErrorCode.WorkingCompanyChanged);
    });

    it('H20 reaches only those holding a role at the inactive company: an account without any role is not found from it (QT-16.3 b)', async () => {
      const inactive = await createCompany(app, { code: 'X', name: 'Công ty X' });
      const roleless = await createUser(app, { name: 'Chưa có vai trò' });
      await grantRole(app, admin.id, inactive.id, CompanyRole.COMPANY_ADMIN);
      await app.prisma.company.update({
        where: { id: inactive.id },
        data: { status: ECompanyStatus.Inactive },
      });
      const atX = await openSession(app, admin.email, { ip: ADMIN_IP, companyId: inactive.id });

      const detail = await detailOf(atX, roleless.id);
      const replies = [
        await lock(atX, roleless.id),
        await unlock(atX, roleless.id, PASSWORD),
        await app.api.post(`/users/${roleless.id}/temporary-password`, {
          ...atX,
          confirmPassword: PASSWORD,
        }),
        await app.api.patch(`/users/${roleless.id}`, {
          ...atX,
          confirmPassword: PASSWORD,
          body: {
            email: 'khac@example.vn',
            name: detail.name,
            phone: detail.phone,
            defaultCompanyId: null,
            updatedAt: detail.updatedAt,
          },
        }),
      ];

      // The page still opens, with nothing to press.
      expect(detail.actions).toEqual(NO_ACTIONS);
      expect(replies.map((reply) => reply.status)).toEqual([404, 404, 404, 404]);
      expect(await reload(roleless)).toMatchObject({
        status: UserStatus.ACTIVE,
        email: roleless.email,
        mustChangePassword: false,
      });
      // From an active company the same account is administered as before.
      expect((await lock(qt, roleless.id)).status).toBe(200);
    });

    it('R07 refuses to lock the own account, and shows no button for it (1a)', async () => {
      const mine = await detailOf(qt, admin.id);

      const reply = await lock(qt, admin.id);

      expect(mine.actions.canLock).toBe(false);
      expect(reply.status).toBe(409);
      expect(reply.code).toBe(EApiErrorCode.CannotActOnSelf);
      expect((await reload(admin)).status).toBe(UserStatus.ACTIVE);
      expect(await isOpen(qt.token)).toBe(true);
    });

    it('R08 refuses to lock the last active administrator of a company, names the company and logs it (2a)', async () => {
      // QC is the only administrator of Mindra; the administrator works from Hoàn Long.
      await revoke(admin, group.mindra.id, CompanyRole.COMPANY_ADMIN);
      await grantRole(app, qc.id, group.mindra.id, CompanyRole.COMPANY_ADMIN);
      await grantRole(app, qc.id, group.hoanLong.id, CompanyRole.REQUESTER);
      // Neither a locked administrator nor one who resigned everywhere counts as "another".
      await grantRole(app, strategy.id, group.mindra.id, CompanyRole.COMPANY_ADMIN);
      await setStatus(strategy, UserStatus.LOCKED);
      await grantRole(app, director.id, group.mindra.id, CompanyRole.COMPANY_ADMIN);
      await resign(director);
      const atHoanLong = await openSession(app, admin.email, {
        ip: ADMIN_IP,
        companyId: group.hoanLong.id,
      });
      const session = await openSession(app, qc.email, { ip: OTHER_IP });

      const detail = await detailOf(atHoanLong, qc.id);
      const reply = await lock(atHoanLong, qc.id);

      expect(detail.lockBlockers).toEqual([
        { kind: ELastHolderKind.Administrator, companyNames: ['Mindra'] },
      ]);
      expect(detail.lastAdministratorOf).toEqual(['Mindra']);
      expect(detail.actions.canLock).toBe(true);
      expect(reply.status).toBe(409);
      expect(reply.code).toBe(EApiErrorCode.LastHolder);
      expect((await reload(qc)).status).toBe(UserStatus.ACTIVE);
      expect(await isOpen(session.token)).toBe(true);
      expect(await auditOf(qc.id)).toEqual([]);
      const [refused] = await rejections();
      expect(refused).toMatchObject({ actorId: admin.id, objectId: qc.id });
      expect(refused?.after).toMatchObject({
        path: `/api/v1/users/${qc.id}/lock`,
        reason: EAuditRejectionReason.LastHolder,
      });
      await settled();
      expect(app.outbox).toEqual([]);

      // With another active administrator at Mindra the same lock goes through.
      await setStatus(strategy, UserStatus.ACTIVE);
      expect((await detailOf(atHoanLong, qc.id)).lockBlockers).toEqual([]);
      expect((await lock(atHoanLong, qc.id)).status).toBe(200);
    });

    it('R09 refuses to lock the last active director of a company (2b)', async () => {
      const detail = await detailOf(qt, director.id);

      const reply = await lock(qt, director.id);

      expect(detail.lockBlockers).toEqual([
        { kind: ELastHolderKind.Ceo, companyNames: ['Mindra'] },
      ]);
      expect(detail.lastAdministratorOf).toEqual([]);
      expect(reply.status).toBe(409);
      expect(reply.code).toBe(EApiErrorCode.LastHolder);
      expect((await reload(director)).status).toBe(UserStatus.ACTIVE);
      expect((await rejections())[0]?.after).toMatchObject({
        reason: EAuditRejectionReason.LastHolder,
      });
    });

    it('R08 R09 names every company and both reasons when the user is the last of both kinds', async () => {
      await grantRole(app, admin.id, group.hoanLong.id, CompanyRole.CEO);
      await setStatus(ceo, UserStatus.LOCKED);
      await grantRole(app, strategy.id, group.mindra.id, CompanyRole.COMPANY_ADMIN);
      const other = await openSession(app, strategy.email);

      const detail = await detailOf(other, admin.id);

      // Mindra has a second administrator; Hoàn Long has only this one, as administrator and as
      // director.
      expect(detail.lockBlockers).toEqual([
        { kind: ELastHolderKind.Administrator, companyNames: ['Hoàn Long'] },
        { kind: ELastHolderKind.Ceo, companyNames: ['Hoàn Long'] },
      ]);
      expect((await lock(other, admin.id)).code).toBe(EApiErrorCode.LastHolder);
    });

    it('E08 does not look at an inactive company when it counts the last administrator (QT-11 c)', async () => {
      const inactive = await createCompany(app, { code: 'X', name: 'Công ty X' });
      await grantRole(app, qc.id, inactive.id, CompanyRole.COMPANY_ADMIN);
      await grantRole(app, qc.id, group.mindra.id, CompanyRole.COMPANY_ADMIN);
      await app.prisma.company.update({
        where: { id: inactive.id },
        data: { status: ECompanyStatus.Inactive },
      });

      const detail = await detailOf(qt, qc.id);
      const reply = await lock(qt, qc.id);

      expect(detail.lockBlockers).toEqual([]);
      expect(reply.status).toBe(200);
      expect((await reload(qc)).status).toBe(UserStatus.LOCKED);
    });

    it('E01 lets exactly one of two administrators lock the other when both try at the same instant (QT-11a)', async () => {
      const locks = app.get(UserLocksService);
      const callerOf = (user: User, session: ISession): IAuthUser => ({
        id: user.id,
        email: user.email,
        role: EUserRole.User,
        mustChangePassword: false,
        hasResigned: false,
        activeCompanyId: session.companyId,
        sessionId: 'unused',
      });
      const audit = (actorId: string) => ({
        source: 'USER' as const,
        actorId,
        companyId: group.mindra.id,
        ip: ADMIN_IP,
        userAgent: null,
        traceId: `trace-${actorId}`,
        runBy: null,
      });
      // Several rounds: one lucky ordering must not be what makes this pass.
      for (let round = 0; round < 4; round += 1) {
        await settled();
        await start();
        // Mindra and Hoàn Long each have exactly two administrators: A and B.
        for (const company of [group.mindra, group.hoanLong]) {
          await grantRole(app, strategy.id, company.id, CompanyRole.COMPANY_ADMIN);
        }
        const [a, b] = [callerOf(admin, qt), callerOf(strategy, qt)];

        const outcomes = await Promise.allSettled([
          locks.lock(a, b.id, audit(a.id), '/lock'),
          locks.lock(b, a.id, audit(b.id), '/lock'),
        ]);

        expect(outcomes.map((outcome) => outcome.status).sort()).toEqual(['fulfilled', 'rejected']);
        const refused = outcomes.find((outcome) => outcome.status === 'rejected');
        // The loser was run again after the winner committed, and then met the rule.
        expect(refused?.reason).toBeInstanceOf(AppException);
        expect((refused?.reason as AppException).code).toBe(EApiErrorCode.LastHolder);
        const activeAdministrators = await app.prisma.userCompanyRole.count({
          where: {
            companyId: group.mindra.id,
            role: CompanyRole.COMPANY_ADMIN,
            user: { status: UserStatus.ACTIVE },
          },
        });
        expect(activeAdministrators).toBe(1);
        expect(await rejections()).toHaveLength(1);
      }
    });

    it('R10 has no route that deletes a user (1b, QT-09)', async () => {
      const reply = await app.api.delete(`/users/${qc.id}`, qt);

      expect(reply.status).toBe(404);
      expect(await app.prisma.user.count({ where: { id: qc.id } })).toBe(1);
    });
  });

  describe('unlocking (sequence diagram 6)', () => {
    it('H16 opens the account again with a new temporary password, keeps its roles and logs it', async () => {
      await lock(qt, qc.id);
      await failLogins(qc.email, USER_IP);
      const lockedAt = (await reload(qc)).lockedAt;
      const rolesBefore = (await detailOf(qt, qc.id)).roles;

      const reply = await unlock(qt, qc.id, PASSWORD);

      expect(reply.status).toBe(200);
      const stored = await reload(qc);
      expect(temporaryPasswordIssueSchema.parse(reply.data)).toEqual({
        email: qc.email,
        validUntil: stored.tempPasswordUntil?.toISOString(),
        isMailed: true,
      });
      expect(stored).toMatchObject({
        status: UserStatus.ACTIVE,
        lockedAt: null,
        lockedById: null,
        mustChangePassword: true,
      });
      expect(mailsTo(qc.email, TEMP_PASSWORD_SUBJECT)[0]?.text).toMatch(TEMP_PASSWORD_TEXT);
      const password = mailedPassword(qc.email);
      expect(JSON.stringify(reply.body)).not.toContain(password);
      expect(await countersOf(qc.email)).toEqual([]);
      // The password from before the lock is gone (QT-10 e).
      expect((await signIn(app, qc.email, { ip: OTHER_IP })).code).toBe(
        EApiErrorCode.InvalidCredentials,
      );
      expect((await signIn(app, qc.email, { ip: USER_IP, password })).status).toBe(200);
      const detail = await detailOf(qt, qc.id);
      expect(detail.status).toBe(EUserAccountStatus.Active);
      expect(detail.roles).toEqual(rolesBefore);
      const unlockLine = (await auditOf(qc.id)).at(-1);
      expect(unlockLine).toMatchObject({
        actorId: admin.id,
        relatedCompanyIds: [group.mindra.id],
        before: {
          status: UserStatus.LOCKED,
          lockedAt: lockedAt?.toISOString(),
          lockedById: admin.id,
        },
        after: {
          status: UserStatus.ACTIVE,
          lockedAt: null,
          lockedById: null,
          mustChangePassword: true,
          tempPasswordUntil: stored.tempPasswordUntil?.toISOString(),
        },
      });
      expect(JSON.stringify(await app.prisma.auditLog.findMany())).not.toContain(password);
      await settled();
      expect(controlMails()).toEqual([]);
    });

    it('H16 tells the directors when someone holding a watched role is unlocked', async () => {
      await setStatus(hr, UserStatus.LOCKED);

      await unlock(qt, hr.id, PASSWORD);
      await settled();

      for (const recipient of [ceo, director]) {
        expect(mailsTo(recipient.email, CONTROL_SUBJECT)).toHaveLength(1);
        expect(mailsTo(recipient.email, CONTROL_SUBJECT)[0]?.text).toMatch(
          new RegExp(
            `^Quản trị viên vừa mở khóa tài khoản của Trưởng bộ phận nhân sự lúc ${TIME}\\. Hãy xem lại nếu việc này không theo chỉ đạo$`,
          ),
        );
      }
    });

    it('R11 refuses to unlock someone who has resigned everywhere (M1a)', async () => {
      await lock(qt, qc.id);
      await resign(qc);
      await settled();
      app.outbox.length = 0;

      await app.prisma.employee.updateMany({
        where: { userId: qc.id },
        data: { resignationDate: new Date('2027-01-20') },
      });

      const reply = await unlock(qt, qc.id, PASSWORD);

      expect((await detailOf(qt, qc.id)).resignations).toEqual([
        { employeeCode: 'NV012', companyName: 'Mindra', resignationDate: '2027-01-20' },
      ]);
      expect(reply.status).toBe(409);
      expect(reply.code).toBe(EApiErrorCode.UserResigned);
      expect((await reload(qc)).status).toBe(UserStatus.LOCKED);
      expect(app.outbox).toEqual([]);
      expect(await auditOf(qc.id)).toHaveLength(1);
      // One record still running is enough to come back.
      const company = await createCompany(app, { code: 'Y', name: 'Công ty Y' });
      await createEmployee(app, qc.id, company.id);
      expect((await unlock(qt, qc.id, PASSWORD)).status).toBe(200);
    });

    it('R11 tells the loser of two unlocks at the same moment that the account is not locked', async () => {
      await grantRole(app, strategy.id, group.mindra.id, CompanyRole.COMPANY_ADMIN);
      const other = await openSession(app, strategy.email, { ip: OTHER_IP });
      await lock(qt, qc.id);

      const replies = await Promise.all([
        unlock(qt, qc.id, PASSWORD),
        app.api.post(`/users/${qc.id}/unlock`, {
          ...other,
          confirmPassword: PASSWORD,
          ip: OTHER_IP,
        }),
      ]);

      expect(replies.map((reply) => reply.status).sort()).toEqual([200, 409]);
      expect(replies.find((reply) => reply.status === 409)?.code).toBe(EApiErrorCode.UserNotLocked);
      expect(mailsTo(qc.email, TEMP_PASSWORD_SUBJECT)).toHaveLength(1);
    });

    it('R11 refuses to unlock an account that is not locked', async () => {
      const reply = await unlock(qt, qc.id, PASSWORD);

      expect(reply.status).toBe(409);
      expect(reply.code).toBe(EApiErrorCode.UserNotLocked);
      expect((await reload(qc)).mustChangePassword).toBe(false);
      expect(app.outbox).toEqual([]);
    });

    it('R05 asks for the right password before it unlocks', async () => {
      await lock(qt, qc.id);

      const missing = await unlock(qt, qc.id);
      const wrong = await unlock(qt, qc.id, WRONG);

      expect(missing.code).toBe(EApiErrorCode.PasswordConfirmationRequired);
      expect(wrong.code).toBe(EApiErrorCode.PasswordConfirmationWrong);
      expect((await reload(qc)).status).toBe(UserStatus.LOCKED);
      expect(await countersOf(admin.email)).toMatchObject([{ ip: ADMIN_IP, attempts: 1 }]);
      expect(mailsTo(qc.email, TEMP_PASSWORD_SUBJECT)).toEqual([]);
    });
  });

  describe('removing a temporary lock (sequence diagram 12)', () => {
    it('H17 removes the temporary locks of every IP address, so the owner signs in at once, and logs it', async () => {
      const session = await openSession(app, qc.email, { ip: '203.0.113.79' });
      await failLogins(qc.email, USER_IP);
      await failLogins(qc.email, OTHER_IP);
      await signIn(app, qc.email, { ip: '203.0.113.78', password: WRONG });
      expect(await statusInList(qt, qc)).toBe(EUserAccountStatus.TempLocked);
      const before = await detailOf(qt, qc.id);
      expect(before.status).toBe(EUserAccountStatus.TempLocked);
      expect(before.actions).toMatchObject({ canRemoveTempLock: true, canLock: true });
      // The two pairs that are locked, the one that ends first on top; not the pair still counting.
      expect(before.temporaryLocks.map((locked) => locked.ip)).toEqual([USER_IP, OTHER_IP]);
      // E09 (v2.39): the number in the message is the one the configuration locks at.
      expect(before.temporaryLocks.map((locked) => locked.failedAttempts)).toEqual([
        MAX_ATTEMPTS,
        MAX_ATTEMPTS,
      ]);
      const [first] = before.temporaryLocks;
      const lockMs = Number(process.env.LOGIN_LOCK_MINUTES) * 60_000;
      expect(Date.parse(first?.lockedUntil ?? '') - Date.parse(first?.lockedAt ?? '')).toBe(lockMs);
      expect(Date.parse(first?.lockedUntil ?? '')).toBeGreaterThan(Date.now());
      expect(Date.parse(first?.lockedAt ?? '')).toBeLessThanOrEqual(Date.now());

      const reply = await removeTemporaryLock(qt, qc.id);

      expect(reply.status).toBe(204);
      expect(await countersOf(qc.email)).toEqual([]);
      expect(await statusInList(qt, qc)).toBe(EUserAccountStatus.Active);
      const after = await detailOf(qt, qc.id);
      expect(after.status).toBe(EUserAccountStatus.Active);
      expect(after.actions.canRemoveTempLock).toBe(false);
      expect(after.temporaryLocks).toEqual([]);
      expect((await signIn(app, qc.email, { ip: USER_IP })).status).toBe(200);
      expect((await signIn(app, qc.email, { ip: OTHER_IP })).status).toBe(200);
      // A temporary lock, and its removal, leave the open sessions alone (QT-05 g).
      expect(await isOpen(session.token)).toBe(true);
      expect((await reload(qc)).mustChangePassword).toBe(false);
      const [line] = await auditOf(qc.id);
      expect(line).toMatchObject({ actorId: admin.id, relatedCompanyIds: [group.mindra.id] });
      const { temporaryLocks } = line?.before as { temporaryLocks: { ip: string }[] };
      expect(temporaryLocks.map((removed) => removed.ip).sort()).toEqual([USER_IP, OTHER_IP]);
      expect(line?.after).toEqual({ temporaryLocks: [] });
    });

    it('H17 tells the directors of the other companies when the temporary lock of a director is removed (Bảng 3.3a)', async () => {
      await failLogins(director.email, USER_IP);
      await failLogins(hr.email, USER_IP);

      expect((await removeTemporaryLock(qt, director.id)).status).toBe(204);
      expect((await removeTemporaryLock(qt, hr.id)).status).toBe(204);
      await settled();

      // About a director only; someone holding another watched role is not reported.
      expect(controlMails().map((mail) => mail.to)).toEqual([ceo.email]);
      expect(controlMails()[0]?.text).toMatch(
        new RegExp(
          `^Quản trị viên vừa gỡ khóa tạm trên tài khoản của Giám đốc Mindra lúc ${TIME}\\. Hãy xem lại nếu việc này không theo chỉ đạo$`,
        ),
      );
    });

    it('H16 tells one director only, in the order of QT-26.1c b, once there are three companies (TC-04)', async () => {
      // Made out of code order: the database, not the order of creation, decides who comes first.
      const zzz = await createCompany(app, { code: 'ZZZ', name: 'Công ty Z' });
      const aaa = await createCompany(app, { code: 'AAA', name: 'Công ty A' });
      const directorZ = await createUser(app, { name: 'Tổng giám đốc Z' });
      const directorA = await createUser(app, { name: 'Tổng giám đốc A' });
      await grantRole(app, directorZ.id, zzz.id, CompanyRole.CEO);
      await grantRole(app, directorA.id, aaa.id, CompanyRole.CEO);
      await failLogins(ceo.email, USER_IP);
      // The director of Hoàn Long holds roles there only: the administrator works in Hoàn Long.
      const atHoanLong = await openSession(app, admin.email, {
        ip: ADMIN_IP,
        companyId: group.hoanLong.id,
      });

      expect((await removeTemporaryLock(atHoanLong, ceo.id)).status).toBe(204);
      await settled();

      // About the director of Hoàn Long: the other company with the lowest code, not every director.
      expect(controlMails().map((mail) => mail.to)).toEqual([directorA.email]);
    });

    it('H17 refuses when the account is not temporarily locked, and leaves its counts alone', async () => {
      await signIn(app, qc.email, { ip: USER_IP, password: WRONG });

      const reply = await removeTemporaryLock(qt, qc.id);

      expect(reply.status).toBe(409);
      expect(reply.code).toBe(EApiErrorCode.UserNotTempLocked);
      expect(await countersOf(qc.email)).toMatchObject([{ attempts: 1 }]);
      expect(await auditOf(qc.id)).toEqual([]);
    });
  });

  describe('the emergency lock (QT-10a)', () => {
    it('H18 lets a director without the Delete cell lock the only administrator at once, and tells every director', async () => {
      const gd = await openSession(app, director.email, { ip: ADMIN_IP });
      const second = await openSession(app, admin.email, { ip: OTHER_IP });
      const detail = await detailOf(gd, admin.id);
      expect(detail).toMatchObject({
        openSessionCount: 2,
        lastAdministratorOf: ['Hoàn Long', 'Mindra'],
      });
      expect(detail.actions).toEqual({ ...NO_ACTIONS, canEmergencyLock: true });
      await failLogins(admin.email, USER_IP);

      const reply = await emergencyLock(gd, admin.id, PASSWORD);

      expect(reply.status).toBe(200);
      expect(userLockResultSchema.parse(reply.data).endedSessionCount).toBe(2);
      expect(await reload(admin)).toMatchObject({
        status: UserStatus.LOCKED,
        lockedById: director.id,
      });
      expect(await isOpen(qt.token)).toBe(false);
      expect(await isOpen(second.token)).toBe(false);
      expect(await countersOf(admin.email)).toEqual([]);

      await settled();
      expect(mailsTo(admin.email, LOCKED_SUBJECT).at(-1)?.text).toMatch(
        new RegExp(
          `^Tài khoản Finny của bạn đã bị Tổng giám đốc khóa khẩn lúc ${TIME}\\. Nếu bạn không biết lý do, hãy liên hệ quản trị viên$`,
        ),
      );
      for (const recipient of [ceo, director]) {
        expect(mailsTo(recipient.email, CONTROL_SUBJECT)).toHaveLength(1);
        expect(mailsTo(recipient.email, CONTROL_SUBJECT)[0]?.text).toMatch(
          new RegExp(
            `^Giám đốc Mindra vừa khóa khẩn tài khoản quản trị viên Quản trị viên lúc ${TIME}\\. Hoàn Long, Mindra không còn quản trị viên đang hoạt động\\. Hãy ký văn bản giao quyền quản trị nếu cần người thay$`,
          ),
        );
      }
      expect(controlMails()).toHaveLength(2);
      const [line] = await auditOf(admin.id, EAuditAction.EmergencyLock);
      expect(line).toMatchObject({
        actorId: director.id,
        module: EAuditModule.Fin01,
        relatedCompanyIds: expect.arrayContaining([group.hoanLong.id, group.mindra.id]) as string[],
        before: { status: UserStatus.ACTIVE, lockedAt: null, lockedById: null },
        after: { status: UserStatus.LOCKED, lockedById: director.id },
      });
      expect(await auditOf(admin.id, EAuditAction.Update)).toEqual([]);
    });

    it('H18 leaves the sentence about the last administrator out when others remain, and names the company that lost its last one', async () => {
      await grantRole(app, strategy.id, group.mindra.id, CompanyRole.COMPANY_ADMIN);
      const tgd = await openSession(app, ceo.email);

      expect((await emergencyLock(tgd, strategy.id, PASSWORD)).status).toBe(200);
      await settled();
      expect(mailsTo(director.email, CONTROL_SUBJECT)[0]?.text).toMatch(
        new RegExp(
          `^Tổng giám đốc Hoàn Long vừa khóa khẩn tài khoản quản trị viên Trưởng bộ phận chiến lược lúc ${TIME}\\. Hãy ký văn bản giao quyền quản trị nếu cần người thay$`,
        ),
      );
      // The director who pressed it is told like every other director.
      expect(mailsTo(ceo.email, CONTROL_SUBJECT)).toHaveLength(1);
    });

    it('R05 asks for the right password before an emergency lock', async () => {
      const gd = await openSession(app, director.email, { ip: ADMIN_IP });

      const missing = await emergencyLock(gd, admin.id);
      const wrong = await emergencyLock(gd, admin.id, WRONG);

      expect(missing.status).toBe(403);
      expect(missing.code).toBe(EApiErrorCode.PasswordConfirmationRequired);
      expect(wrong.code).toBe(EApiErrorCode.PasswordConfirmationWrong);
      expect((await reload(admin)).status).toBe(UserStatus.ACTIVE);
      expect(await isOpen(qt.token)).toBe(true);
      expect(await countersOf(director.email)).toMatchObject([{ ip: ADMIN_IP, attempts: 1 }]);
      expect(await auditOf(admin.id, EAuditAction.EmergencyLock)).toEqual([]);
      await settled();
      expect(app.outbox).toEqual([]);
    });

    it('R19 R22 is undone neither by another administrator nor by the locked one (M1b)', async () => {
      await grantRole(app, strategy.id, group.mindra.id, CompanyRole.COMPANY_ADMIN);
      const gd = await openSession(app, director.email);
      await emergencyLock(gd, admin.id, PASSWORD);

      const own = await unlock(qt, admin.id, PASSWORD);
      const other = await openSession(app, strategy.email, { ip: OTHER_IP });
      const detail = await detailOf(other, admin.id);
      const reply = await unlock(other, admin.id, PASSWORD);

      expect(own.status).toBe(401);
      expect(detail.actions).toMatchObject({
        canUnlock: false,
        isUnlockByDocumentOnly: true,
        canEmergencyLock: false,
      });
      expect(reply.status).toBe(409);
      expect(reply.code).toBe(EApiErrorCode.UserEmergencyLocked);
      expect((await reload(admin)).status).toBe(UserStatus.LOCKED);
      expect(mailsTo(admin.email, TEMP_PASSWORD_SUBJECT)).toEqual([]);
    });

    it('R13 refuses whoever is no active director, and any account that holds no administrator role (K1a)', async () => {
      await grantRole(app, strategy.id, group.mindra.id, CompanyRole.COMPANY_ADMIN);
      const tgd = await openSession(app, ceo.email);

      const byAdministrator = await emergencyLock(qt, strategy.id, PASSWORD);
      const onOrdinaryUser = await emergencyLock(tgd, hr.id, PASSWORD);
      const onMissingUser = await emergencyLock(
        tgd,
        '6f0c4b06-6f0e-4b53-9d0c-2f5b7a1f8f11',
        PASSWORD,
      );
      // The refusal comes before the password is looked at.
      const withoutPassword = await emergencyLock(qt, strategy.id);

      for (const reply of [byAdministrator, onOrdinaryUser, onMissingUser, withoutPassword]) {
        expect(reply.status).toBe(403);
        expect(reply.code).toBe(EApiErrorCode.EmergencyLockNotAllowed);
      }
      expect((await detailOf(qt, strategy.id)).actions.canEmergencyLock).toBe(false);
      expect((await detailOf(tgd, hr.id)).actions).toEqual(NO_ACTIONS);
      expect((await reload(strategy)).status).toBe(UserStatus.ACTIVE);
      expect((await reload(hr)).status).toBe(UserStatus.ACTIVE);
      const logged = await rejections();
      expect(logged).toHaveLength(4);
      expect(logged[0]).toMatchObject({ actorId: admin.id, objectId: strategy.id });
      expect(logged[0]?.after).toMatchObject({
        path: `/api/v1/users/${strategy.id}/emergency-lock`,
        attempted: 'emergency lock',
        reason: EAuditRejectionReason.MissingPermission,
      });
    });

    it('R13 refuses a director who has resigned everywhere, and one whose account is their own', async () => {
      const tgd = await openSession(app, ceo.email);
      await resign(ceo);
      await grantRole(app, director.id, group.mindra.id, CompanyRole.COMPANY_ADMIN);
      const gd = await openSession(app, director.email);

      const resigned = await emergencyLock(tgd, admin.id, PASSWORD);
      const own = await emergencyLock(gd, director.id, PASSWORD);

      // Turned away before the rule of the emergency lock is reached (QT-43.4 e).
      expect(resigned.code).toBe(EApiErrorCode.ResignedProfileOnly);
      expect(own.code).toBe(EApiErrorCode.EmergencyLockNotAllowed);
      expect((await detailOf(gd, director.id)).actions.canEmergencyLock).toBe(false);
      expect((await reload(admin)).status).toBe(UserStatus.ACTIVE);
      expect((await reload(director)).status).toBe(UserStatus.ACTIVE);
    });

    it('refuses an administrator who is locked already', async () => {
      await grantRole(app, strategy.id, group.mindra.id, CompanyRole.COMPANY_ADMIN);
      await setStatus(strategy, UserStatus.LOCKED);
      const gd = await openSession(app, director.email);

      const reply = await emergencyLock(gd, strategy.id, PASSWORD);

      expect(reply.status).toBe(409);
      expect(reply.code).toBe(EApiErrorCode.UserLocked);
      expect((await detailOf(gd, strategy.id)).actions.canEmergencyLock).toBe(false);
    });

    it('H18 rests on the matrix of the setup: a director holds only the View cell of FIN-01', async () => {
      const cells = await app.prisma.rolePermission.findMany({
        where: { role: CompanyRole.CEO, permissionCode: { startsWith: 'FIN-01.' } },
      });

      expect(cells.map((cell) => cell.permissionCode)).toEqual(['FIN-01.view']);
      expect((await detailOf(qt, admin.id)).roles.map((role) => role.role)).toContain(
        ECompanyRole.CompanyAdmin,
      );
    });
  });
});
