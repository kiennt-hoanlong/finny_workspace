import { randomUUID } from 'node:crypto';
import {
  composePermissionCode,
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  ECompanyRole,
  EPermissionAction,
  EUserAccountStatus,
} from '@finny/shared';
import { JwtService } from '@nestjs/jwt';
import { CompanyRole, SessionEndReason, User } from '@prisma/client';
import { addDays, calendarDateOf } from '../src/common/rules/calendar';
import { ResignationJobService } from '../src/modules/scheduler/resignation-job.service';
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
} from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { answerOf, IOpenedSession, openSessionOf, PROFILE_ONLY, resign } from './support/resigned';
import { readRoles, removeRoleUrl } from './support/roles';
import {
  plainErrorSchema,
  sessionAccessSchema,
  sessionUserSchema,
  tokenPairSchema,
  userDetailSchema,
} from './support/schemas';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const CHECK_PATH = '/auth/session';
const ACCESS_PATH = '/auth/access';
/** The person and the administrator each come from an address of their own. */
const USER_IP = '203.0.113.71';
const ADMIN_IP = '203.0.113.72';

const UNAUTHENTICATED = [401, EApiErrorCode.Unauthenticated];
const REFRESH_REFUSED = [401, EApiErrorCode.InvalidRefreshToken];
const ROLE_CHANGED = [401, EApiErrorCode.SessionEndedByRoleChange];

const ago = (ms: number): Date => new Date(Date.now() - ms);

describe('FIN-01 UC 4.1 6a: asking whether the session still stands', () => {
  let app: ITestApp;
  let group: IGroup;
  /** The person the session is of. */
  let qc: User;
  /** The administrator, working in Mindra. */
  let qt: ISession;

  const check = (token?: string, ip = USER_IP): Promise<IReply> =>
    app.api.get(CHECK_PATH, { token, ip });
  const refresh = (refreshToken: string): Promise<IReply> =>
    app.api.post('/auth/refresh', { body: { refreshToken }, ip: USER_IP });
  const open = (user: Pick<User, 'email'> = qc): Promise<IOpenedSession> =>
    openSessionOf(app, user, USER_IP);
  const rowOf = (id: string) => app.prisma.session.findUniqueOrThrow({ where: { id } });
  /** Moves a session in time, instead of waiting. */
  const moveSession = (
    id: string,
    data: { createdAt?: Date; lastActivityAt: Date; expiresAt: Date },
  ) => app.prisma.session.update({ where: { id }, data });
  const rejectionCount = (): Promise<number> =>
    app.prisma.auditLog.count({ where: { action: EAuditAction.Rejected } });
  const sign = (payload: object, secret: string, expiresIn: `${number}m` = '15m'): string =>
    new JwtService().sign(payload, { secret, expiresIn });
  const accessSecret = process.env.JWT_ACCESS_SECRET ?? '';
  const refreshSecret = process.env.JWT_REFRESH_SECRET ?? '';

  const asAdmin = (confirmPassword?: string) => ({ ...qt, confirmPassword, ip: ADMIN_IP });
  const assignRole = async (): Promise<void> => {
    const reply = await app.api.post(`/users/${qc.id}/company-roles/${group.mindra.id}`, {
      ...asAdmin(PASSWORD),
      body: {
        roles: [ECompanyRole.ReportViewer],
        expectedRoles: await readRoles(app, qc.id, group.mindra.id),
      },
    });
    expect(reply.status).toBe(204);
  };
  const removeRole = async (): Promise<void> => {
    const reply = await app.api.delete(
      await removeRoleUrl(app, qc.id, group.mindra.id, ECompanyRole.Requester),
      asAdmin(),
    );
    expect(reply.status).toBe(204);
  };

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    group = await setUpGroup(app);
    qc = group.people.qcHead;
    qt = await openSession(app, group.people.administrator.email, { ip: ADMIN_IP });
  });

  afterAll(() => app.close());

  describe('a live session', () => {
    // The times are those the backend before issue #126 left on a session that is open.
    it('answers 204 without a body, counts as activity, and lasts the twelve hours (H13)', async () => {
      const { id, token } = await open();
      const createdAt = ago(HOUR);
      await moveSession(id, {
        createdAt,
        lastActivityAt: ago(20 * MINUTE),
        expiresAt: new Date(Date.now() + 10 * MINUTE),
      });

      const reply = await check(token);

      expect([reply.status, reply.body]).toEqual([204, undefined]);
      const { expiresAt, lastActivityAt } = await rowOf(id);
      expect(expiresAt.getTime()).toBe(createdAt.getTime() + 12 * HOUR);
      expect(lastActivityAt.getTime()).toBeGreaterThan(Date.now() - MINUTE);
    });

    it('is not carried past twelve hours from the login (H13)', async () => {
      const { id, token } = await open();
      const createdAt = ago(12 * HOUR - 5 * MINUTE);
      await moveSession(id, {
        createdAt,
        lastActivityAt: ago(MINUTE),
        expiresAt: new Date(Date.now() + 5 * MINUTE),
      });

      expect((await check(token)).status).toBe(204);

      expect((await rowOf(id)).expiresAt.getTime()).toBe(createdAt.getTime() + 12 * HOUR);
    });

    it('stays open however long nobody asked, within the twelve hours (E61, issue #126)', async () => {
      const { id, token } = await open();
      const createdAt = ago(11 * HOUR);
      await moveSession(id, {
        createdAt,
        lastActivityAt: createdAt,
        expiresAt: new Date(createdAt.getTime() + 12 * HOUR),
      });

      expect((await check(token)).status).toBe(204);
      expect((await rowOf(id)).expiresAt.getTime()).toBe(createdAt.getTime() + 12 * HOUR);
    });

    it('is confirmed to someone on a temporary password (E35)', async () => {
      const user = await createUser(app, {
        mustChangePassword: true,
        tempPasswordUntil: new Date(Date.now() + HOUR),
      });
      const { token } = await open(user);

      expect((await check(token)).status).toBe(204);
      expect((await app.api.get('/me/profile', { token })).code).toBe(
        EApiErrorCode.PasswordChangeRequired,
      );
    });

    it('is confirmed to someone without a role, whose session has no company (E43)', async () => {
      const { id, token } = await open(await createUser(app));

      expect((await rowOf(id)).activeCompanyId).toBeNull();
      expect((await check(token)).status).toBe(204);
    });

    it('is limited to the profile for someone who resigned, logging nothing, until it ends (E42)', async () => {
      const { id, token } = await open();
      await resign(app, qc.id);

      expect(answerOf(await check(token))).toEqual(PROFILE_ONLY);
      expect(await rejectionCount()).toBe(0);

      const ended = await app.api.post(`/access-review/sessions/${id}/end`, asAdmin());
      expect(ended.status).toBe(204);
      expect(answerOf(await check(token))).toEqual(UNAUTHENTICATED);
    });
  });

  describe('what the session may do now (QT-33 d, TASK-1516)', () => {
    const FIN03_VIEW = composePermissionCode(EAuditModule.Fin03, EPermissionAction.View);
    const readAccess = async (token: string) => {
      const reply = await app.api.get(ACCESS_PATH, { token, ip: USER_IP });
      expect(reply.status).toBe(200);
      return sessionAccessSchema.parse(reply.data);
    };

    it('follows a change of the matrix from the next check, the session still open', async () => {
      const { token } = await open();
      const me = sessionUserSchema.parse((await app.api.get('/auth/me', { token })).data);
      const before = await readAccess(token);
      expect(before).toEqual({
        activeCompanyId: me.activeCompany?.id,
        permissions: me.permissions,
        rootPermissions: me.rootPermissions,
        isAdministrator: me.isAdministrator,
        isActiveDirector: me.isActiveDirector,
      });
      expect(before.permissions).toContain(FIN03_VIEW);

      await app.prisma.rolePermission.deleteMany({ where: { permissionCode: FIN03_VIEW } });

      expect((await readAccess(token)).permissions).toEqual(
        before.permissions.filter((code) => code !== FIN03_VIEW),
      );
      expect((await check(token)).status).toBe(204);
    });

    it('leaves out the cells an administrator may not use, whatever other role holds them (QT-31.5)', async () => {
      await grantRole(app, group.people.administrator.id, group.mindra.id, CompanyRole.ACCOUNTANT);
      const { token } = await open(group.people.administrator);

      const { isAdministrator, permissions } = await readAccess(token);

      expect(isAdministrator).toBe(true);
      expect(permissions).not.toContain(
        composePermissionCode(EAuditModule.Fin13, EPermissionAction.View),
      );
    });

    it('is told to nobody without a live session, nor to someone who resigned', async () => {
      expect((await app.api.get(ACCESS_PATH, { ip: USER_IP })).status).toBe(401);
      const { token } = await open();
      await resign(app, qc.id);
      expect(answerOf(await app.api.get(ACCESS_PATH, { token, ip: USER_IP }))).toEqual(
        PROFILE_ONLY,
      );
    });
  });

  describe('a session ended by a change of roles', () => {
    it.each([
      ['given', assignRole],
      ['taken away', removeRole],
    ])(
      'says so to who holds a token of it, by both ways, when a role was %s (H14, E22)',
      async (_what, change) => {
        const { token, refreshToken } = await open();
        const elsewhere = await open();
        await change();

        // Every session of the user, on whichever device (E22).
        expect(answerOf(await check(elsewhere.token))).toEqual(ROLE_CHANGED);
        for (const reply of [await check(token), await refresh(refreshToken)]) {
          expect(answerOf(reply)).toEqual(ROLE_CHANGED);
          // Strict: neither the email nor who did it.
          expect(plainErrorSchema.parse(reply.body).message).not.toContain(qc.email);
        }
      },
    );

    it('says so when the role went with a resignation, at 00:00 (E19)', async () => {
      // Leaves Mindra and still works at Hoàn Long, so the account stays open.
      await createEmployee(app, qc.id, group.hoanLong.id);
      const { id, token, refreshToken } = await open();
      const yesterday = addDays(calendarDateOf(new Date()), -1);
      await app.prisma.employee.updateMany({
        where: { userId: qc.id, companyId: group.mindra.id },
        data: { resignationDate: new Date(`${yesterday}T00:00:00.000Z`) },
      });

      await app.get(ResignationJobService).run(new Date());

      expect((await rowOf(id)).endReason).toBe(SessionEndReason.ROLE_CHANGED);
      expect(answerOf(await check(token))).toEqual(ROLE_CHANGED);
      expect(answerOf(await refresh(refreshToken))).toEqual(ROLE_CHANGED);
    });

    it('does not say so when the twelve hours had already run out (E18)', async () => {
      const { id, token, refreshToken } = await open();
      await moveSession(id, {
        createdAt: ago(12 * HOUR + MINUTE),
        lastActivityAt: ago(2 * MINUTE),
        expiresAt: ago(MINUTE),
      });
      await assignRole();

      expect((await rowOf(id)).endReason).toBe(SessionEndReason.ROLE_CHANGED);
      expect(answerOf(await check(token))).toEqual(UNAUTHENTICATED);
      expect(answerOf(await refresh(refreshToken))).toEqual(REFRESH_REFUSED);
    });

    it('does not say so to a token signed with another key (R07)', async () => {
      const { id } = await open();
      await assignRole();
      const payload = { sub: qc.id, sid: id };

      const forged = 'another-secret-0123456789-abcdefghij';
      expect(answerOf(await check(sign(payload, forged)))).toEqual(UNAUTHENTICATED);
      expect(answerOf(await refresh(sign(payload, forged)))).toEqual(REFRESH_REFUSED);
      // Nor does one kind of token pass for the other.
      expect(answerOf(await check(sign(payload, refreshSecret)))).toEqual(UNAUTHENTICATED);
      expect(answerOf(await refresh(sign(payload, accessSecret)))).toEqual(REFRESH_REFUSED);
    });

    it('does not say so to an access token that has run out: refreshing tells (R09)', async () => {
      const { id, refreshToken } = await open();
      await assignRole();
      const expired = sign({ sub: qc.id, sid: id }, accessSecret, '-1m');

      expect(answerOf(await check(expired))).toEqual(UNAUTHENTICATED);
      expect(answerOf(await refresh(refreshToken))).toEqual(ROLE_CHANGED);
    });
  });

  it('refuses the sessions on the other devices once the password is changed (E60)', async () => {
    const { token } = await open();
    const elsewhere = await open();
    expect((await check(elsewhere.token)).status).toBe(204);

    const changed = await app.api.post('/auth/change-password', {
      token,
      body: { currentPassword: PASSWORD, newPassword: 'N3w-passw0rd' },
    });

    expect(changed.status).toBe(204);
    expect(answerOf(await check(elsewhere.token))).toEqual(UNAUTHENTICATED);
    expect(answerOf(await refresh(elsewhere.refreshToken))).toEqual(REFRESH_REFUSED);
  });

  it('refuses a session that never was (R10), and a request without a token (R08)', async () => {
    const unknown = sign({ sub: qc.id, sid: randomUUID() }, accessSecret);

    expect(answerOf(await check(unknown))).toEqual(UNAUTHENTICATED);
    expect(answerOf(await check())).toEqual(UNAUTHENTICATED);
  });

  describe('a session ended any other way', () => {
    /** Ends the session of `qc`; answers the tokens left, when they are not the first ones. */
    type TEnding = (session: IOpenedSession) => Promise<Partial<IOpenedSession> | void>;
    const expectDone = async (reply: Promise<IReply>): Promise<void> => {
      expect((await reply).status).toBeLessThan(300);
    };

    const endings: [string, SessionEndReason | null, TEnding][] = [
      [
        'logging out',
        SessionEndReason.LOGOUT,
        ({ token }) => expectDone(app.api.post('/auth/logout', { token })),
      ],
      [
        'its owner, from another one',
        SessionEndReason.ENDED_BY_SELF,
        async ({ id }) => {
          const { token } = await open();
          await expectDone(app.api.delete(`/me/sessions/${id}`, { token }));
        },
      ],
      [
        'an administrator',
        SessionEndReason.ENDED_BY_ADMIN,
        ({ id }) => expectDone(app.api.post(`/access-review/sessions/${id}/end`, asAdmin())),
      ],
      [
        'a new password',
        SessionEndReason.PASSWORD_CHANGED,
        ({ token }) =>
          expectDone(
            app.api.post('/auth/change-password', {
              token,
              body: { currentPassword: PASSWORD, newPassword: 'N3w-passw0rd' },
            }),
          ),
      ],
      [
        'a password issued again',
        SessionEndReason.PASSWORD_RESET,
        () => expectDone(app.api.post(`/users/${qc.id}/temporary-password`, asAdmin(PASSWORD))),
      ],
      [
        'a lock',
        SessionEndReason.ACCOUNT_LOCKED,
        () => expectDone(app.api.post(`/users/${qc.id}/lock`, asAdmin())),
      ],
      [
        'a new email',
        SessionEndReason.EMAIL_CHANGED,
        async () => {
          const reply = await app.api.get(`/users/${qc.id}`, { token: qt.token });
          const { name, phone, defaultCompanyId, updatedAt, status } = userDetailSchema.parse(
            reply.data,
          );
          expect(status).toBe(EUserAccountStatus.Active);
          const body = { email: 'qc.moi@mindra.vn', name, phone, defaultCompanyId, updatedAt };
          await expectDone(app.api.patch(`/users/${qc.id}`, { ...asAdmin(PASSWORD), body }));
        },
      ],
      [
        'the end of its company',
        SessionEndReason.COMPANY_DEACTIVATED,
        async ({ token }) => {
          const { id: companyId } = await createCompany(app, { code: 'X' });
          await grantRole(app, qc.id, companyId, CompanyRole.ACCOUNTANT);
          await expectDone(app.api.post('/auth/active-company', { token, body: { companyId } }));
          await expectDone(app.api.post(`/companies/${companyId}/deactivate`, asAdmin()));
        },
      ],
      [
        'a refresh token used twice',
        SessionEndReason.REFRESH_REUSED,
        async ({ refreshToken }) => {
          const pair = tokenPairSchema.parse((await refresh(refreshToken)).data);
          expect(answerOf(await refresh(refreshToken))).toEqual(REFRESH_REFUSED);
          return { token: pair.accessToken, refreshToken: pair.refreshToken };
        },
      ],
      [
        'its twelfth hour',
        null,
        async ({ id }) => {
          await moveSession(id, {
            createdAt: ago(12 * HOUR + MINUTE),
            lastActivityAt: ago(2 * MINUTE),
            expiresAt: ago(MINUTE),
          });
        },
      ],
    ];

    it.each(endings)('gives no reason by either way: %s (E24)', async (_how, reason, end) => {
      const opened = await open();
      const { token, refreshToken } = { ...opened, ...(await end(opened)) };
      const before = await rowOf(opened.id);
      expect(before.endReason).toBe(reason);

      const checked = await check(token);
      const refreshed = await refresh(refreshToken);

      expect(answerOf(checked)).toEqual(UNAUTHENTICATED);
      expect(answerOf(refreshed)).toEqual(REFRESH_REFUSED);
      for (const { body } of [checked, refreshed]) {
        const { message } = plainErrorSchema.parse(body);
        expect(['Unauthorized', 'Invalid refresh token']).toContain(message);
      }
      expect(await rowOf(opened.id)).toEqual(before);
    });
  });

  it('never outlives its end when both come together (E32)', async () => {
    const { id, token } = await open();

    const ending = app.api.post(`/access-review/sessions/${id}/end`, asAdmin());
    const together = await Promise.all(Array.from({ length: 20 }, () => check(token)));
    expect((await ending).status).toBe(204);
    const after = await Promise.all(Array.from({ length: 5 }, () => check(token)));

    expect(together.every(({ status }) => status === 204 || status === 401)).toBe(true);
    expect(after.map(({ status }) => status)).toEqual([401, 401, 401, 401, 401]);
    const { expiresAt, endedAt } = await rowOf(id);
    expect(endedAt).not.toBeNull();
    expect(expiresAt.getTime()).toBeLessThanOrEqual(endedAt?.getTime() ?? 0);
  });

  describe('the limit of its own', () => {
    /** An address no other run used: the count of requests outlives the test in Redis. */
    const newAddress = (): string =>
      `2001:db8::${randomUUID().slice(0, 4)}:${randomUUID().slice(0, 4)}`;

    it('lets thirty people at one address change page twenty times a minute each (E31)', async () => {
      const unlimited = process.env.SESSION_CHECK_THROTTLE_LIMIT;
      // The default, which the deployed application runs with.
      delete process.env.SESSION_CHECK_THROTTLE_LIMIT;
      const ip = newAddress();
      const sessions = await Promise.all(
        Array.from({ length: 30 }, async () => open(await createUser(app))),
      );
      try {
        const statuses: number[] = [];
        for (let round = 0; round < 20; round += 1) {
          const replies = await Promise.all(sessions.map(({ token }) => check(token, ip)));
          statuses.push(...replies.map(({ status }) => status));
        }
        expect(statuses).toHaveLength(600);
        expect(new Set(statuses)).toEqual(new Set([204]));

        const refused = await check(sessions[0]?.token, ip);

        expect(answerOf(refused)).toEqual([429, EApiErrorCode.RateLimited]);
      } finally {
        process.env.SESSION_CHECK_THROTTLE_LIMIT = unlimited;
      }
      const ids = sessions.map(({ id }) => id);
      expect(await app.prisma.session.count({ where: { id: { in: ids }, endedAt: null } })).toBe(
        30,
      );
    });

    it('fails without ending the session when the count cannot be read (R15)', async () => {
      const { id, token } = await open();
      const call = jest.spyOn(app.redis, 'call').mockRejectedValue(new Error('Redis is away'));
      try {
        expect((await check(token)).status).toBe(500);
        expect(call).toHaveBeenCalled();
      } finally {
        call.mockRestore();
      }
      expect((await rowOf(id)).endedAt).toBeNull();
      expect((await check(token)).status).toBe(204);
    });
  });
});
