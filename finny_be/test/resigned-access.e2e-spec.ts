import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditRejectionReason,
  ECompanyRole,
  ELoginNotice,
  EPermissionAction,
  IWorkingCompany,
} from '@finny/shared';
import { CompanyRole, LoginResult, SessionEndReason, User, UserStatus } from '@prisma/client';
import { z } from 'zod';
import { PiiCipherService } from '../src/common/crypto/pii-cipher.service';
import {
  allow,
  createCompany,
  createEmployee,
  createUser,
  grantRole,
  PASSWORD,
  signIn,
} from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { allowPartnerDirectory } from './support/partners';
import { ProbeController } from './support/probe.controller';
import {
  answerOf,
  createEmployed,
  deactivate,
  IAppRoute,
  IOpenedSession,
  listDeclaredHandlers,
  listRoutes,
  openSessionOf,
  PROFILE_ONLY,
  rehire,
  resign,
} from './support/resigned';
import { loginResultSchema, sessionUserSchema, tokenPairSchema } from './support/schemas';

const { Fin01, Fin03 } = EAuditModule;
const { View, Create, Update } = EPermissionAction;
const IP = '203.0.113.60';
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const WRONG = 'Wrong-passw0rd';
const NEW_PASSWORD = 'N3w-passw0rd';
const SOME_ID = '6f1c1e0e-58a5-4c8f-9a43-0f6f1a2b3c4d';

/** What this suite reads of "my profile"; the whole shape is checked in profile.e2e-spec.ts. */
const profileSchema = z.looseObject({
  email: z.string(),
  phone: z.string().nullable(),
  defaultCompanyId: z.string().nullable(),
  employments: z.array(z.looseObject({ companyId: z.string(), resignationDate: z.string() })),
  personalData: z.array(z.looseObject({ companyId: z.string(), citizenId: z.string().nullable() })),
  roles: z.array(z.looseObject({ companyId: z.string(), role: z.enum(ECompanyRole) })),
  sessions: z.array(z.looseObject({ id: z.string(), isCurrent: z.boolean() })),
});

describe('FIN-01 QT-43.4 e: someone who resigned everywhere, with the account still open', () => {
  let app: ITestApp;
  let hoanLong: IWorkingCompany;
  let mindra: IWorkingCompany;
  /** N of the test cases: holds the administrator role, with the FIN-01 cells. */
  let n: User;

  const getAs = (token: string, path: string): Promise<IReply> => app.api.get(path, { token });
  const me = async (token: string) =>
    sessionUserSchema.parse((await getAs(token, '/auth/me')).data);
  const saveProfile = (token: string, body: object): Promise<IReply> =>
    app.api.patch('/me/profile', { token, body });
  const switchTo = (token: string, { id }: IWorkingCompany): Promise<IReply> =>
    app.api.post('/auth/active-company', { token, body: { companyId: id } });
  const sessionRow = (id: string) => app.prisma.session.findUniqueOrThrow({ where: { id } });
  const rejections = () =>
    app.prisma.auditLog.findMany({
      where: { action: EAuditAction.Rejected },
      orderBy: { seq: 'asc' },
    });

  const open = (user: User = n): Promise<IOpenedSession> => openSessionOf(app, user, IP);
  /** A session opened while N still worked, and left open when N resigned. */
  const openThenResign = async (): Promise<IOpenedSession> => {
    const session = await open();
    expect((await getAs(session.token, '/users')).status).toBe(200);
    await resign(app, n.id);
    return session;
  };
  const resignThenOpen = async (): Promise<IOpenedSession> => {
    await resign(app, n.id);
    return open();
  };

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    app.outbox.length = 0;
    ProbeController.saves = 0;
    hoanLong = await createCompany(app, { code: 'HL', name: 'Hoàn Long' });
    mindra = await createCompany(app, { code: 'MDR', name: 'Mindra' });
    await allow(app, CompanyRole.COMPANY_ADMIN, [
      [Fin01, View],
      [Fin01, Create],
      [Fin01, Update],
    ]);
    n = await createEmployed(app, hoanLong, CompanyRole.COMPANY_ADMIN, { phone: '0900000001' });
  });

  afterAll(() => app.close());

  describe('what stays open', () => {
    it('H41 signs in to a session without a company and without a cell, whatever the roles', async () => {
      await resign(app, n.id);

      const reply = await signIn(app, n.email, { ip: IP });

      expect(reply.status).toBe(200);
      const { user, notice, accessToken } = loginResultSchema.parse(reply.data);
      const expected = {
        hasResigned: true,
        activeCompany: null,
        permissions: [],
        rootPermissions: [],
      };
      expect(user).toMatchObject({ ...expected, isAdministrator: true });
      expect(notice).toEqual({ code: ELoginNotice.Resigned, defaultCompanyName: null });
      expect(await me(accessToken)).toMatchObject(expected);
      expect(await app.prisma.session.findMany({ where: { userId: n.id } })).toMatchObject([
        { activeCompanyId: null, endedAt: null },
      ]);
      expect(
        await app.prisma.loginAttempt.findMany({ where: { emailInput: n.email } }),
      ).toMatchObject([{ userId: n.id, result: LoginResult.SUCCESS, failureReason: null }]);
      expect(
        await app.prisma.auditLog.count({ where: { action: EAuditAction.Login, actorId: n.id } }),
      ).toBe(1);
    });

    it('H42 shows every block of "my profile" to a session opened after resigning', async () => {
      await app.prisma.employee.updateMany({
        where: { userId: n.id },
        data: { citizenId: app.get(PiiCipherService).encrypt('001099012345') },
      });
      const { id, token } = await resignThenOpen();

      const reply = await getAs(token, '/me/profile');

      expect((await getAs(token, '/auth/me')).status).toBe(200);
      expect(reply.status).toBe(200);
      const profile = profileSchema.parse(reply.data);
      expect(profile).toMatchObject({
        email: n.email,
        phone: '0900000001',
        employments: [{ companyId: hoanLong.id, resignationDate: '2026-12-24' }],
        roles: [{ companyId: hoanLong.id, role: ECompanyRole.CompanyAdmin }],
        sessions: [{ id, isCurrent: true }],
      });
      expect(profile.personalData).toHaveLength(1);
      expect(profile.personalData[0]?.citizenId).toMatch(/2345$/);
      expect(JSON.stringify(reply.data)).not.toContain('001099012345');
    });

    it('H43 logs out of a session, new or old, and leaves the other one open', async () => {
      const old = await openThenResign();
      const [recent, other] = [await open(), await open()];

      for (const session of [recent, old]) {
        const reply = await app.api.post('/auth/logout', { token: session.token });

        expect(reply.status).toBe(204);
        expect(await sessionRow(session.id)).toMatchObject({
          endedAt: expect.any(Date) as unknown,
          endReason: SessionEndReason.LOGOUT,
          endedById: n.id,
        });
        expect(answerOf(await getAs(session.token, '/me/profile'))).toEqual([
          401,
          EApiErrorCode.Unauthenticated,
        ]);
      }
      expect((await sessionRow(other.id)).endedAt).toBeNull();
      expect((await getAs(other.token, '/me/profile')).status).toBe(200);
    });

    it('H44 keeps an older session open, now without its company and its cells', async () => {
      const { id, token } = await openThenResign();
      const lines = await app.prisma.auditLog.count();

      expect(await me(token)).toMatchObject({
        hasResigned: true,
        activeCompany: null,
        permissions: [],
        rootPermissions: [],
      });
      expect((await getAs(token, '/me/profile')).status).toBe(200);
      // Only what the session answers changed: the row still knows where it was working.
      expect(await sessionRow(id)).toMatchObject({
        endedAt: null,
        endReason: null,
        activeCompanyId: hoanLong.id,
      });
      expect(await app.prisma.auditLog.count()).toBe(lines);
    });

    it('H45 refreshes the token of an older session; the new one opens no more', async () => {
      const { id, refreshToken } = await openThenResign();

      const reply = await app.api.post('/auth/refresh', { body: { refreshToken } });

      expect(reply.status).toBe(200);
      const { accessToken } = tokenPairSchema.parse(reply.data);
      expect((await sessionRow(id)).endedAt).toBeNull();
      expect((await getAs(accessToken, '/auth/me')).status).toBe(200);
      expect((await getAs(accessToken, '/me/profile')).status).toBe(200);
      expect(answerOf(await getAs(accessToken, '/users'))).toEqual(PROFILE_ONLY);
      expect((await app.api.post('/auth/logout', { token: accessToken })).status).toBe(204);
    });

    it('E66 lets someone with a temporary password read the profile, not change the password', async () => {
      const temporary = {
        mustChangePassword: true,
        tempPasswordUntil: new Date(Date.now() + DAY),
      };
      await app.prisma.user.update({ where: { id: n.id }, data: temporary });
      const { token } = await resignThenOpen();

      expect((await getAs(token, '/me/profile')).status).toBe(200);
      const change = await app.api.post('/auth/change-password', {
        token,
        body: { currentPassword: PASSWORD, newPassword: NEW_PASSWORD },
      });

      expect(answerOf(change)).toEqual(PROFILE_ONLY);
      expect(await app.prisma.user.findUniqueOrThrow({ where: { id: n.id } })).toMatchObject({
        ...temporary,
        passwordHash: n.passwordHash,
      });
    });

    it('E109 ends a session twelve hours after the login like any other', async () => {
      const { id, token } = await resignThenOpen();
      await app.prisma.session.update({
        where: { id },
        data: {
          createdAt: new Date(Date.now() - 12 * 60 * MINUTE - MINUTE),
          expiresAt: new Date(Date.now() - MINUTE),
        },
      });

      expect(answerOf(await getAs(token, '/me/profile'))).toEqual([
        401,
        EApiErrorCode.Unauthenticated,
      ]);
    });

    it('R52 refuses the login once the account is locked, as before', async () => {
      await resign(app, n.id);
      await app.prisma.user.update({ where: { id: n.id }, data: { status: UserStatus.LOCKED } });

      const reply = await signIn(app, n.email, { ip: IP });

      expect(answerOf(reply)).toEqual([403, EApiErrorCode.AccountLockedResigned]);
      expect(
        await app.prisma.loginAttempt.findMany({ where: { emailInput: n.email } }),
      ).toMatchObject([{ result: LoginResult.FAILED }]);
      expect(await app.prisma.session.count()).toBe(0);
    });
  });

  describe('who counts as resigned', () => {
    /** Reads, a write of their own and a change of company, all as before. */
    const expectUnlimited = async (user: User): Promise<void> => {
      const { token } = await open(user);

      expect((await me(token)).hasResigned).toBe(false);
      expect((await getAs(token, '/users')).status).toBe(200);
      expect(
        (await saveProfile(token, { phone: '0900000002', defaultCompanyId: hoanLong.id })).status,
      ).toBe(200);
      expect((await switchTo(token, mindra)).status).toBe(200);
      expect((await me(token)).activeCompany?.id).toBe(mindra.id);
    };

    it('H46 takes an older session back as it was when a record works again', async () => {
      const { token } = await openThenResign();
      expect(answerOf(await getAs(token, '/users'))).toEqual(PROFILE_ONLY);

      await rehire(app, n.id, hoanLong);

      expect((await getAs(token, '/users')).status).toBe(200);
      const session = await me(token);
      expect(session).toMatchObject({ hasResigned: false, activeCompany: { id: hoanLong.id } });
      expect(session.permissions).toContain('FIN-01.view');
    });

    it('H47 does not limit someone without an employee record', async () => {
      const user = await createUser(app, { defaultCompanyId: hoanLong.id });
      await grantRole(app, user.id, hoanLong.id, CompanyRole.COMPANY_ADMIN);
      await grantRole(app, user.id, mindra.id, CompanyRole.COMPANY_ADMIN);

      await expectUnlimited(user);
    });

    it('H48 does not limit someone whose only working record is at an inactive company', async () => {
      const closed = await createCompany(app, { code: 'OLD' });
      await createEmployee(app, n.id, closed.id);
      await resign(app, n.id, { companyId: hoanLong.id });
      await deactivate(app, closed);
      await grantRole(app, n.id, mindra.id, CompanyRole.COMPANY_ADMIN);

      await expectUnlimited(n);
    });

    it('E61 does not limit someone whose last day is today', async () => {
      const { token } = await open();
      await app.prisma.employee.updateMany({
        where: { userId: n.id },
        data: { resignationDate: new Date() },
      });

      expect((await getAs(token, '/users')).status).toBe(200);
    });

    it('E62 still limits someone who works again from tomorrow', async () => {
      const { token } = await openThenResign();
      await app.prisma.employee.updateMany({
        where: { userId: n.id },
        data: { rehireDate: new Date(Date.now() + DAY) },
      });

      expect(answerOf(await getAs(token, '/users'))).toEqual(PROFILE_ONLY);
    });

    it('E63 limits a session only once the last of two records has ended', async () => {
      await createEmployee(app, n.id, mindra.id);
      await resign(app, n.id, { companyId: mindra.id });
      const { token } = await open();
      expect((await getAs(token, '/users')).status).toBe(200);

      await resign(app, n.id, { companyId: hoanLong.id });

      expect(answerOf(await getAs(token, '/users'))).toEqual(PROFILE_ONLY);
    });

    it('E64 answers a burst sent while the record ends, then refuses every later request', async () => {
      const { id, token } = await open();
      const list = (count: number): Promise<IReply>[] =>
        Array.from({ length: count }, () => getAs(token, '/users'));
      const seen = new Set<string>();

      // Several rounds, the change starting at another point of the burst in each.
      for (let round = 0; round < 10; round += 1) {
        const before = list(round * 2);
        const change = resign(app, n.id);
        const after = list(20 - round * 2);
        const replies = await Promise.all([...before, ...after]);
        await change;
        replies.forEach((reply) => seen.add(JSON.stringify(answerOf(reply))));

        const later = await Promise.all(list(5));

        expect(later.map(answerOf)).toEqual(later.map(() => PROFILE_ONLY));
        expect((await sessionRow(id)).endedAt).toBeNull();
        await rehire(app, n.id, hoanLong);
      }

      const either = [JSON.stringify([200, undefined]), JSON.stringify(PROFILE_ONLY)];
      expect([...seen].filter((answer) => !either.includes(answer))).toEqual([]);
    });

    it('E65 limits every open session at once; logging one out leaves the other', async () => {
      const first = await open();
      const second = await openThenResign();

      for (const { token } of [first, second]) {
        expect(answerOf(await getAs(token, '/users'))).toEqual(PROFILE_ONLY);
      }
      await app.api.post('/auth/logout', { token: first.token });

      expect((await sessionRow(second.id)).endedAt).toBeNull();
      expect((await getAs(second.token, '/me/profile')).status).toBe(200);
    });
  });

  describe('what is refused', () => {
    it('R41 changes nothing of the profile', async () => {
      const { token } = await resignThenOpen();
      const lines = await app.prisma.auditLog.count();

      const reply = await saveProfile(token, { phone: '0900000099', defaultCompanyId: null });

      expect(answerOf(reply)).toEqual(PROFILE_ONLY);
      expect(await app.prisma.user.findUniqueOrThrow({ where: { id: n.id } })).toMatchObject({
        phone: '0900000001',
        defaultCompanyId: hoanLong.id,
      });
      expect(await app.prisma.auditLog.count()).toBe(lines);
    });

    it('R42 opens no company again, even one the person still holds a role at', async () => {
      const { id, token } = await resignThenOpen();

      expect(answerOf(await switchTo(token, hoanLong))).toEqual(PROFILE_ONLY);
      expect(answerOf(await getAs(token, '/users'))).toEqual(PROFILE_ONLY);
      expect((await sessionRow(id)).activeCompanyId).toBeNull();
    });

    it('R43 lists no company', async () => {
      const { token } = await resignThenOpen();

      const reply = await getAs(token, '/auth/companies');

      expect(answerOf(reply)).toEqual(PROFILE_ONLY);
      expect(reply.data).toBeUndefined();
    });

    it('R44 refuses an older session the pages its roles still allow', async () => {
      await allowPartnerDirectory(app);
      const accountant = await createEmployed(app, hoanLong, CompanyRole.ACCOUNTANT);
      const theirs = await open(accountant);
      expect((await getAs(theirs.token, '/partners')).status).toBe(200);
      await resign(app, accountant.id);
      const { token } = await openThenResign();
      const body = { email: 'new.user@mindra.vn', name: 'New User', phone: null };

      const replies = [
        await getAs(token, '/users'),
        await app.api.post('/users', { token, companyId: hoanLong.id, body }),
        await getAs(theirs.token, '/partners'),
      ];

      expect(replies.map(answerOf)).toEqual([PROFILE_ONLY, PROFILE_ONLY, PROFILE_ONLY]);
      expect(await app.prisma.user.count({ where: { email: body.email } })).toBe(0);
    });

    it('R45 keeps the password, the sessions and the mail box as they were', async () => {
      const [first, second] = [await openThenResign(), await open()];

      const reply = await app.api.post('/auth/change-password', {
        token: first.token,
        ip: IP,
        body: { currentPassword: PASSWORD, newPassword: NEW_PASSWORD },
      });

      expect(answerOf(reply)).toEqual(PROFILE_ONLY);
      const stored = await app.prisma.user.findUniqueOrThrow({ where: { id: n.id } });
      expect(stored.passwordHash).toBe(n.passwordHash);
      for (const { id } of [first, second]) {
        expect((await sessionRow(id)).endedAt).toBeNull();
      }
      expect(await app.prisma.notificationOutbox.count()).toBe(0);
      expect(app.outbox).toEqual([]);
    });

    it('R46 does not end another session of the same person', async () => {
      const [first, second] = [await openThenResign(), await open()];
      const lines = await app.prisma.auditLog.count();

      const reply = await app.api.delete(`/me/sessions/${second.id}`, { token: first.token });

      expect(answerOf(reply)).toEqual(PROFILE_ONLY);
      expect((await sessionRow(second.id)).endedAt).toBeNull();
      expect(await app.prisma.auditLog.count()).toBe(lines);
    });

    it('E68 logs one refusal for a route that needs a cell and for a page, none for the rest', async () => {
      const { token } = await openThenResign();

      const replies = [
        await getAs(token, '/users?q=an'),
        await getAs(token, `/users/${n.id}`),
        await saveProfile(token, { phone: null, defaultCompanyId: null }),
        await app.api.post('/access/screen-checks', {
          token,
          body: { module: Fin03, action: View, path: '/catalogs/partners' },
        }),
      ];

      expect(replies.map(answerOf)).toEqual([
        PROFILE_ONLY,
        PROFILE_ONLY,
        PROFILE_ONLY,
        [403, EApiErrorCode.PermissionDenied],
      ]);
      const reason = EAuditRejectionReason.MissingPermission;
      const by = { actorId: n.id, companyId: null, relatedCompanyIds: [hoanLong.id] };
      expect(await rejections()).toMatchObject([
        {
          ...by,
          module: Fin01,
          after: { path: '/api/v1/users', attempted: 'FIN-01.view', reason },
        },
        {
          ...by,
          module: Fin01,
          after: { path: `/api/v1/users/${n.id}`, attempted: 'FIN-01.view', reason },
        },
        {
          ...by,
          module: Fin03,
          after: { path: '/catalogs/partners', attempted: 'FIN-03.view', reason },
        },
      ]);
    });

    it('R51 never looks at a password typed again, so five wrong ones lock nothing', async () => {
      const { token } = await openThenResign();

      for (let attempt = 0; attempt < 5; attempt += 1) {
        const reply = await app.api.post('/probe/sensitive', {
          token,
          ip: IP,
          companyId: hoanLong.id,
          confirmPassword: WRONG,
        });
        expect(answerOf(reply)).toEqual(PROFILE_ONLY);
      }

      expect(ProbeController.saves).toBe(0);
      expect(await app.prisma.loginFailureCounter.count({ where: { attempts: { gt: 0 } } })).toBe(
        0,
      );
      expect((await signIn(app, n.email, { ip: IP })).status).toBe(200);
    });
  });

  it('R50 refuses every route of the application but the allowed and the public ones', async () => {
    const allowed = [
      'GET /api/v1/auth/me',
      'GET /api/v1/me/profile',
      // Lets nothing through: it only logs the refusal of a page (see screen-access.e2e-spec.ts).
      'POST /api/v1/access/screen-checks',
      'POST /api/v1/auth/logout',
      // The payroll account requests of their own record (owner decision of TASK-1353).
      'GET /api/v1/banks',
      'POST /api/v1/me/payroll-documents',
      'POST /api/v1/me/payroll-requests/checks',
      'POST /api/v1/me/payroll-requests',
      'GET /api/v1/me/payroll-requests',
      'POST /api/v1/me/payroll-requests/:id/withdraw',
      'GET /api/v1/payroll-requests/:id/document',
    ];
    const publicRoutes = [
      'GET /api/health',
      // FIN-04: a page opened inside Lark; whoever it names still signs in as above.
      'GET /api/v1/auth/lark/app',
      'POST /api/v1/auth/lark/open',
      'POST /api/v1/auth/login',
      'POST /api/v1/auth/refresh',
    ];
    const nameOf = ({ method, path }: IAppRoute): string => `${method.toUpperCase()} ${path}`;
    const isLogout = (route: IAppRoute): boolean => route.path.endsWith('/auth/logout');
    const routes = listRoutes(app);
    const handlers = listDeclaredHandlers(app);

    // The list is whole: as many routes as the controllers declare, the suite's own included.
    expect(routes.length).toBeGreaterThan(200);
    expect(routes.map(({ method }) => method).sort()).toEqual(
      handlers.map(({ method }) => method).sort(),
    );
    expect(new Set(routes.map(nameOf)).size).toBe(routes.length);
    expect(routes.map(nameOf)).toEqual(
      expect.arrayContaining([...allowed, ...publicRoutes, 'POST /api/v1/probe/sensitive']),
    );

    // Logging out last: it ends the session the other calls are made with.
    const inOrder = [...routes.filter((route) => !isLogout(route)), ...routes.filter(isLogout)];
    const old = await openThenResign();
    for (const { token } of [await open(), old]) {
      const loggedBefore = (await rejections()).length;
      const answered: string[] = [];
      for (const route of inOrder) {
        const path = route.path.replace(/:\w+/g, SOME_ID);
        const reply = await app.root[route.method](path, { token, ip: IP });
        if (JSON.stringify(answerOf(reply)) !== JSON.stringify(PROFILE_ONLY)) {
          answered.push(nameOf(route));
        }
      }

      expect(answered.sort()).toEqual([...allowed, ...publicRoutes].sort());
      // QT-34 h: every refused route that needs a cell left its line, and no other route did.
      expect((await rejections()).length - loggedBefore).toBe(
        handlers.filter(({ needsPermission }) => needsPermission).length,
      );
    }
  }, 180_000);
});
