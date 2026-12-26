import {
  composePermissionCode,
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditRejectionReason,
  ECompanyStatus,
  EPermissionAction,
  IWorkingCompany,
  PERMISSION_CATALOGUE,
} from '@finny/shared';
import { CompanyRole, User } from '@prisma/client';
import * as argon2 from 'argon2';
import { z } from 'zod';
import { PermissionSyncService } from '../src/modules/access-control/permission-sync.service';
import { allow, createCompany, createUser, grantRole, PASSWORD, signIn } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { ProbeController } from './support/probe.controller';
import {
  loginLockErrorSchema,
  loginResultSchema,
  sessionUserSchema,
  workingCompanySchema,
} from './support/schemas';

const { Fin01, Fin03 } = EAuditModule;
const { View, Create, Update } = EPermissionAction;
const MAX_ATTEMPTS = Number(process.env.LOGIN_MAX_ATTEMPTS);
const IP = '203.0.113.30';
const WRONG = 'Wrong-passw0rd';
const NEW_USER = { email: 'new.user@mindra.vn', name: 'New User', phone: null };

describe('FIN-01: permissions at the working company, and switching it (UC 4.3)', () => {
  let app: ITestApp;
  let hoanLong: IWorkingCompany;
  let mindra: IWorkingCompany;

  /** A signed-in user holding `role` at Hoàn Long, which is also where the session opens. */
  const signInAt = async (role: CompanyRole, data: Parameters<typeof createUser>[1] = {}) => {
    const user = await createUser(app, { defaultCompanyId: hoanLong.id, ...data });
    await grantRole(app, user.id, hoanLong.id, role);
    const session = loginResultSchema.parse((await signIn(app, user.email, { ip: IP })).data);
    return { user, token: session.accessToken };
  };
  const listUsers = (token: string): Promise<IReply> => app.api.get('/users', { token });
  const createUserAs = (token: string, companyId = hoanLong.id): Promise<IReply> =>
    app.api.post('/users', { token, companyId, body: NEW_USER });
  const switchTo = (token: string, companyId: string): Promise<IReply> =>
    app.api.post('/auth/active-company', { token, body: { companyId } });
  const me = async (token: string) =>
    sessionUserSchema.parse((await app.api.get('/auth/me', { token })).data);
  const sensitive = (token: string, confirmPassword?: string): Promise<IReply> =>
    app.api.post('/probe/sensitive', { token, companyId: hoanLong.id, confirmPassword, ip: IP });
  const rejections = () =>
    app.prisma.auditLog.findMany({ where: { action: EAuditAction.Rejected } });

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    hoanLong = await createCompany(app, { code: 'HL', name: 'Hoàn Long' });
    mindra = await createCompany(app, { code: 'MDR', name: 'Mindra' });
    ProbeController.saves = 0;
  });

  afterAll(() => app.close());

  describe('the catalogue of permission cells', () => {
    it('H10 is synced into the database, and a second sync changes nothing', async () => {
      const sync = app.get(PermissionSyncService);
      const expected = Object.entries(PERMISSION_CATALOGUE)
        .flatMap(([module, actions]) => actions.map((action) => `${module}.${action}`))
        .sort();
      await app.prisma.permission.deleteMany();

      await sync.sync();
      const first = await app.prisma.permission.findMany({ orderBy: { code: 'asc' } });
      await sync.sync();
      const second = await app.prisma.permission.findMany({ orderBy: { code: 'asc' } });

      expect(first.map((permission) => permission.code)).toEqual(expected);
      expect(second).toEqual(first);
    });

    it('H10 keeps a cell this version does not know, with the matrix rows that use it', async () => {
      // What a newer release leaves behind when a deploy is rolled back to this one.
      const newer = { code: 'FIN-99.view', module: 'FIN-99', action: 'view', sortOrder: 0 };
      await app.prisma.permission.create({ data: newer });
      await app.prisma.rolePermission.create({
        data: { role: CompanyRole.ACCOUNTANT, permissionCode: newer.code },
      });
      await app.prisma.permission.update({
        where: { code: composePermissionCode(Fin01, View) },
        data: { sortOrder: 999 },
      });

      await app.get(PermissionSyncService).sync();

      expect(await app.prisma.rolePermission.count({ where: { permissionCode: newer.code } })).toBe(
        1,
      );
      const view = await app.prisma.permission.findUniqueOrThrow({
        where: { code: composePermissionCode(Fin01, View) },
      });
      expect(view.sortOrder).toBe(0);
      await app.prisma.permission.delete({ where: { code: newer.code } });
    });
  });

  describe('the order of the checks', () => {
    it('sends someone with a temporary password to change it before it looks at permissions', async () => {
      const { token } = await signInAt(CompanyRole.REQUESTER, {
        mustChangePassword: true,
        tempPasswordUntil: new Date(Date.now() + 3_600_000),
      });

      const reply = await listUsers(token);

      expect(reply.code).toBe(EApiErrorCode.PasswordChangeRequired);
      expect(await rejections()).toHaveLength(0);
    });
  });

  describe('what a request may do', () => {
    it('H01 R01 allows what a cell of the role allows, and logs what it refuses', async () => {
      await allow(app, CompanyRole.ACCOUNTANT, [[Fin01, View]]);
      const allowed = await signInAt(CompanyRole.ACCOUNTANT);
      const refused = await signInAt(CompanyRole.REQUESTER);

      expect((await listUsers(allowed.token)).status).toBe(200);
      const reply = await listUsers(refused.token);

      expect(reply.status).toBe(403);
      expect(reply.code).toBe(EApiErrorCode.PermissionDenied);
      expect(await rejections()).toMatchObject([
        {
          actorId: refused.user.id,
          companyId: hoanLong.id,
          module: Fin01,
          after: {
            path: '/api/v1/users',
            attempted: composePermissionCode(Fin01, View),
            reason: EAuditRejectionReason.MissingPermission,
          },
        },
      ]);
    });

    it('H02 adds up the cells of every role the user holds at the company', async () => {
      await allow(app, CompanyRole.ACCOUNTANT, [[Fin01, View]]);
      await allow(app, CompanyRole.HR, [[Fin01, Create]]);
      const { user, token } = await signInAt(CompanyRole.ACCOUNTANT);
      await grantRole(app, user.id, hoanLong.id, CompanyRole.HR);

      expect((await listUsers(token)).status).toBe(200);
      expect((await createUserAs(token)).status).toBe(201);
    });

    it('H03 E01 applies a change of the matrix from the next request on', async () => {
      await allow(app, CompanyRole.ACCOUNTANT, [[Fin01, View]]);
      const { token } = await signInAt(CompanyRole.ACCOUNTANT);
      expect((await createUserAs(token)).status).toBe(403);

      await allow(app, CompanyRole.ACCOUNTANT, [[Fin01, Create]]);
      expect((await createUserAs(token)).status).toBe(201);

      await app.prisma.rolePermission.deleteMany({ where: { role: CompanyRole.ACCOUNTANT } });
      expect((await listUsers(token)).status).toBe(403);
    });

    it('R02 needs the View cell of the module for any other action on it', async () => {
      await allow(app, CompanyRole.ACCOUNTANT, [[Fin01, Create]]);
      const { token } = await signInAt(CompanyRole.ACCOUNTANT);

      expect((await createUserAs(token)).code).toBe(EApiErrorCode.PermissionDenied);
    });

    it('E04 counts only the roles held at the working company', async () => {
      await allow(app, CompanyRole.ACCOUNTANT, [[Fin01, View]]);
      const { user, token } = await signInAt(CompanyRole.ACCOUNTANT);
      await grantRole(app, user.id, mindra.id, CompanyRole.REQUESTER);

      expect((await switchTo(token, mindra.id)).status).toBe(200);

      expect((await listUsers(token)).status).toBe(403);
      expect((await me(token)).permissions).toEqual([]);
    });

    it('R08 refuses a session that works in no company', async () => {
      await allow(app, CompanyRole.ACCOUNTANT, [[Fin01, View]]);
      const user = await createUser(app);
      const { accessToken } = loginResultSchema.parse((await signIn(app, user.email)).data);

      expect((await listUsers(accessToken)).code).toBe(EApiErrorCode.PermissionDenied);
    });

    it('R09 gives the old ADMIN role nothing on the user routes', async () => {
      const { token } = await signInAt(CompanyRole.REQUESTER, { role: 'ADMIN' });

      expect((await listUsers(token)).code).toBe(EApiErrorCode.PermissionDenied);
    });
  });

  describe('switching the working company', () => {
    const atBoth = async (): Promise<{ user: User; token: string }> => {
      await allow(app, CompanyRole.ACCOUNTANT, [
        [Fin01, View],
        [Fin03, View],
      ]);
      await allow(app, CompanyRole.HR, [[Fin01, View]]);
      const session = await signInAt(CompanyRole.ACCOUNTANT);
      await grantRole(app, session.user.id, mindra.id, CompanyRole.HR);
      return session;
    };

    it('H04 H05 puts the new company in the session and the permissions follow the roles there', async () => {
      const { user, token } = await atBoth();
      const fin03 = composePermissionCode(Fin03, View);
      expect((await me(token)).permissions).toContain(fin03);

      const reply = await switchTo(token, mindra.id);

      expect(reply.status).toBe(200);
      const switched = sessionUserSchema.parse(reply.data);
      expect(switched.activeCompany).toEqual(mindra);
      expect(switched.permissions).toEqual([composePermissionCode(Fin01, View)]);
      const session = await app.prisma.session.findFirstOrThrow({ where: { userId: user.id } });
      expect(session.activeCompanyId).toBe(mindra.id);

      await switchTo(token, hoanLong.id);
      expect((await me(token)).permissions).toContain(fin03);
    });

    it('H08 lists every company the user holds a role at, inactive ones included, and no other', async () => {
      const { user, token } = await atBoth();
      const closed = await createCompany(app, { code: 'OLD', status: ECompanyStatus.Inactive });
      await grantRole(app, user.id, closed.id);
      await createCompany(app, { code: 'ZZZ' });

      const reply = await app.api.get('/auth/companies', { token });

      expect(z.array(workingCompanySchema).parse(reply.data)).toEqual([hoanLong, mindra, closed]);
    });

    it('H07 R05 opens an inactive company to look at, and refuses every write there', async () => {
      await allow(app, CompanyRole.ACCOUNTANT, [
        [Fin01, View],
        [Fin01, Create],
      ]);
      const { user, token } = await signInAt(CompanyRole.ACCOUNTANT);
      const closed = await createCompany(app, { status: ECompanyStatus.Inactive });
      await grantRole(app, user.id, closed.id, CompanyRole.ACCOUNTANT);

      const reply = await switchTo(token, closed.id);

      expect(sessionUserSchema.parse(reply.data).activeCompany).toEqual(closed);
      expect((await listUsers(token)).status).toBe(200);
      const write = await createUserAs(token, closed.id);
      expect(write.status).toBe(403);
      expect(write.code).toBe(EApiErrorCode.CompanyInactive);
      expect(await app.prisma.user.count({ where: { email: NEW_USER.email } })).toBe(0);
    });

    it('R03 R04 refuses a company the user holds no role at, the same way as one that does not exist', async () => {
      const { user, token } = await atBoth();
      await app.prisma.userCompanyRole.deleteMany({
        where: { userId: user.id, companyId: mindra.id },
      });
      const other = await createCompany(app);

      const replies = await Promise.all([
        switchTo(token, mindra.id),
        switchTo(token, other.id),
        switchTo(token, '00000000-0000-4000-8000-000000000000'),
      ]);

      for (const reply of replies) {
        expect(reply.status).toBe(409);
        expect(reply.code).toBe(EApiErrorCode.NoRoleAtCompany);
      }
      expect((await me(token)).activeCompany).toEqual(hoanLong);
      const list = await app.api.get('/auth/companies', { token });
      expect(z.array(workingCompanySchema).parse(list.data)).toEqual([hoanLong]);
    });

    it('E02 saves nothing for a write prepared in the company the session has left', async () => {
      await allow(app, CompanyRole.ACCOUNTANT, [
        [Fin01, View],
        [Fin01, Create],
      ]);
      const { user, token } = await signInAt(CompanyRole.ACCOUNTANT);
      await grantRole(app, user.id, mindra.id, CompanyRole.ACCOUNTANT);
      await switchTo(token, mindra.id);

      const stale = await createUserAs(token, hoanLong.id);
      const withoutCompany = await app.api.post('/users', { token, body: NEW_USER });

      expect(stale.status).toBe(409);
      expect(stale.code).toBe(EApiErrorCode.WorkingCompanyChanged);
      expect(withoutCompany.code).toBe(EApiErrorCode.WorkingCompanyChanged);
      expect(await app.prisma.user.count({ where: { email: NEW_USER.email } })).toBe(0);
      expect((await createUserAs(token, mindra.id)).status).toBe(201);
    });
  });

  describe('asking for the password again before a sensitive action', () => {
    const allowed = async () => {
      await allow(app, CompanyRole.ACCOUNTANT, [
        [Fin01, View],
        [Fin01, Update],
      ]);
      return signInAt(CompanyRole.ACCOUNTANT);
    };

    it('H09 lets the action through with the right password', async () => {
      const { token } = await allowed();

      expect((await sensitive(token, PASSWORD)).status).toBe(204);
      expect(ProbeController.saves).toBe(1);
    });

    it('H09 accepts a password with characters a header cannot carry as they are', async () => {
      const password = 'Mật-khẩu-của-tôi-1';
      await allow(app, CompanyRole.ACCOUNTANT, [
        [Fin01, View],
        [Fin01, Update],
      ]);
      const user = await createUser(app, {
        defaultCompanyId: hoanLong.id,
        passwordHash: await argon2.hash(password),
      });
      await grantRole(app, user.id, hoanLong.id, CompanyRole.ACCOUNTANT);
      const reply = await signIn(app, user.email, { password, ip: IP });
      const { accessToken } = loginResultSchema.parse(reply.data);

      expect((await sensitive(accessToken, password)).status).toBe(204);
    });

    it('R07 refuses it without a password', async () => {
      const { token } = await allowed();

      const reply = await sensitive(token);

      expect(reply.status).toBe(403);
      expect(reply.code).toBe(EApiErrorCode.PasswordConfirmationRequired);
      expect(ProbeController.saves).toBe(0);
    });

    it('checks the permission before it looks at the password', async () => {
      const { token } = await signInAt(CompanyRole.REQUESTER);

      expect((await sensitive(token, WRONG)).code).toBe(EApiErrorCode.PermissionDenied);
      expect(await app.prisma.loginFailureCounter.count()).toBe(0);
    });

    it('R06 E06 counts wrong passwords like wrong logins, locks on the fifth and then checks nothing', async () => {
      const { token } = await allowed();

      const replies: IReply[] = [];
      for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
        replies.push(await sensitive(token, WRONG));
      }
      const whileLocked = await sensitive(token, PASSWORD);

      const last = replies.pop();
      expect(new Set(replies.map((reply) => reply.code))).toEqual(
        new Set([EApiErrorCode.PasswordConfirmationWrong]),
      );
      expect(last?.code).toBe(EApiErrorCode.LoginLockStarted);
      expect(loginLockErrorSchema.parse(last?.body).failedAttempts).toBe(MAX_ATTEMPTS);
      expect(whileLocked.status).toBe(429);
      expect(whileLocked.code).toBe(EApiErrorCode.LoginLocked);
      expect(ProbeController.saves).toBe(0);
      expect(await app.prisma.auditLog.count({ where: { action: EAuditAction.TempLock } })).toBe(1);
    });

    it('does not count a right password as a try', async () => {
      const { token } = await allowed();
      for (let attempt = 0; attempt < MAX_ATTEMPTS - 1; attempt += 1) {
        await sensitive(token, WRONG);
      }

      expect((await sensitive(token, PASSWORD)).status).toBe(204);
      expect((await sensitive(token, PASSWORD)).status).toBe(204);
      // Still one wrong try short of the lock.
      expect((await sensitive(token, WRONG)).code).toBe(EApiErrorCode.LoginLockStarted);
    });
  });
});
