import {
  EApiErrorCode,
  EAttentionNote,
  ECompanyRole,
  ELoginAttemptResult,
  ELoginMethod,
  ESessionState,
} from '@finny/shared';
import { CompanyRole, LoginFailureReason, UserStatus } from '@prisma/client';
import { z } from 'zod';
import {
  createCompany,
  createUser,
  grantRole,
  IGroup,
  ISession,
  openSession,
  setUpGroup,
  signIn,
} from './support/actors';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import {
  accessReviewRowSchema,
  pageMetaSchema,
  reviewLoginAttemptSchema,
  reviewSessionSchema,
  sessionsEndedSchema,
  userDetailSchema,
} from './support/schemas';

const loginAttemptPageSchema = z.strictObject({
  success: z.literal(true),
  data: z.array(reviewLoginAttemptSchema),
  meta: pageMetaSchema,
});

describe('FIN-01 UC 4.12: reviewing roles, sessions and login attempts', () => {
  let app: ITestApp;
  let group: IGroup;
  /** The administrator, working in Mindra. */
  let qt: ISession;

  const rowsOf = async (session: ISession, query = '') => {
    const reply = await app.api.get(`/access-review?limit=50${query}`, { token: session.token });
    expect(reply.status).toBe(200);
    return z.array(accessReviewRowSchema).parse(reply.data);
  };
  const sessionsOf = async (session: ISession, query = '') => {
    const reply = await app.api.get(`/access-review/sessions?limit=50${query}`, {
      token: session.token,
    });
    expect(reply.status).toBe(200);
    return z.array(reviewSessionSchema).parse(reply.data);
  };

  beforeAll(async () => {
    app = await startApp();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    group = await setUpGroup(app);
    qt = await openSession(app, group.people.administrator.email);
  });

  describe('the review table', () => {
    it('lists the assignments of the seeded data by company (kiểm thêm 1 and 2)', async () => {
      const assignments = (rows: z.infer<typeof accessReviewRowSchema>[]) =>
        rows.filter(({ role }) => role !== null);

      expect(assignments(await rowsOf(qt, `&companyId=${group.hoanLong.id}`))).toHaveLength(9);
      expect(assignments(await rowsOf(qt, `&companyId=${group.mindra.id}`))).toHaveLength(12);
      expect(await rowsOf(qt, `&role=${ECompanyRole.ChiefAccountant}`)).toHaveLength(2);
      expect(
        await rowsOf(qt, `&role=${ECompanyRole.ChiefAccountant}&accountStatus=LOCKED`),
      ).toHaveLength(0);
    });

    it('marks a locked account that still holds roles (H20)', async () => {
      const qc = group.people.qcHead;
      await app.prisma.user.update({ where: { id: qc.id }, data: { status: UserStatus.LOCKED } });

      const rows = await rowsOf(qt, '&onlyAttention=true');

      const ofQc = rows.filter(({ userId }) => userId === qc.id);
      expect(ofQc.length).toBeGreaterThan(0);
      expect(ofQc.every(({ notes }) => notes.includes(EAttentionNote.LockedWithRoles))).toBe(true);
    });

    it('shows a director only the companies where they hold the View cell (kiểm thêm 3, E23)', async () => {
      const director = await openSession(app, group.people.directorMindra.email);

      const rows = await rowsOf(director);

      expect(rows.length).toBeGreaterThan(0);
      expect(rows.every(({ companyId }) => companyId === group.mindra.id)).toBe(true);
    });

    it('opens the user page of a row of another company the viewer reviews (H24)', async () => {
      const atHoanLong = await openSession(app, group.people.administrator.email, {
        companyId: group.hoanLong.id,
      });
      const qcRows = (await rowsOf(atHoanLong)).filter(
        ({ userId }) => userId === group.people.qcHead.id,
      );
      expect(qcRows.length).toBeGreaterThan(0);
      expect(qcRows.every(({ companyId }) => companyId === group.mindra.id)).toBe(true);

      const page = await app.api.get(`/users/${group.people.qcHead.id}`, {
        token: atHoanLong.token,
      });

      expect(page.status).toBe(200);
      // Read only: every action stays with the working company, where this person holds nothing.
      const { actions } = userDetailSchema.parse(page.data);
      expect(Object.values(actions).every((isAllowed) => !isAllowed)).toBe(true);
    });

    it('keeps the page of someone holding roles only where the viewer has no View cell out of reach', async () => {
      const elsewhere = await createCompany(app);
      const outsider = await createUser(app);
      await grantRole(app, outsider.id, elsewhere.id, CompanyRole.MANAGER);

      const page = await app.api.get(`/users/${outsider.id}`, { token: qt.token });

      expect(page.status).toBe(404);
    });

    it('logs a print (H25)', async () => {
      const reply = await app.api.post('/access-review/prints', {
        token: qt.token,
        companyId: qt.companyId,
        body: { companyId: group.mindra.id },
      });

      expect(reply.status).toBe(204);
      const printed = await app.prisma.auditLog.count({
        where: { objectType: 'SCREEN', after: { path: ['screen'], equals: 'access-review' } },
      });
      expect(printed).toBe(1);
    });
  });

  describe('sessions', () => {
    it('lists the open sessions of the people in scope and ends one (H26, H28)', async () => {
      const qc = await openSession(app, group.people.qcHead.email);

      const open = await sessionsOf(qt, `&state=${ESessionState.Open}`);
      const ofQc = open.find(({ userId }) => userId === qc.userId);
      expect(ofQc).toMatchObject({ state: ESessionState.Open, canEnd: true });

      const reply = await app.api.post(`/access-review/sessions/${ofQc?.id ?? ''}/end`, {
        token: qt.token,
        companyId: qt.companyId,
      });
      expect(reply.status).toBe(204);
      const after = await app.api.get('/me/profile', { token: qc.token });
      expect(after.status).toBe(401);
    });

    it('ends every session of a user and tells the other director for a director (H29, H30)', async () => {
      const director = group.people.directorMindra;
      await openSession(app, director.email);
      await openSession(app, director.email);

      const reply = await app.api.post(`/users/${director.id}/sessions/end`, {
        token: qt.token,
        companyId: qt.companyId,
      });

      expect(reply.status).toBe(200);
      expect(sessionsEndedSchema.parse(reply.data)).toEqual({ endedCount: 2 });
      const notices = await app.prisma.notificationOutbox.findMany({
        where: { kind: 'CONTROL_SESSION_ENDED' },
      });
      expect(notices.flatMap(({ recipientUserIds }) => recipientUserIds)).toEqual([
        group.people.ceoHoanLong.id,
      ]);
    });

    it('refuses to end a session for someone with the View cell only (K1b, R20)', async () => {
      const director = await openSession(app, group.people.directorMindra.email);
      const qc = await openSession(app, group.people.qcHead.email);
      const target = (await sessionsOf(director)).find(({ userId }) => userId === qc.userId);
      expect(target?.canEnd).toBe(false);

      const reply = await app.api.post(`/access-review/sessions/${target?.id ?? ''}/end`, {
        token: director.token,
        companyId: director.companyId,
      });

      expect(reply.status).toBe(403);
    });
  });

  describe('login attempts', () => {
    const attemptsOf = async (email: string) => {
      const reply = await app.api.get(
        `/access-review/login-attempts?email=${encodeURIComponent(email)}`,
        { token: qt.token },
      );
      expect(reply.status).toBe(200);
      return z.array(reviewLoginAttemptSchema).parse(reply.data);
    };

    it('shows the tries of an unknown email only to a viewer at the root company (kiểm thêm 4)', async () => {
      const unknown = 'khong-co@mindra.vn';
      await Promise.all([1, 2, 3].map(() => signIn(app, unknown, { password: 'Wrong-passw0rd' })));
      const director = await openSession(app, group.people.directorMindra.email);
      const query = `/access-review/login-attempts?email=${encodeURIComponent(unknown)}`;

      const forAdministrator = await app.api.get(query, { token: qt.token });
      const forDirector = await app.api.get(query, { token: director.token });

      const attempts = z.array(reviewLoginAttemptSchema);
      expect(attempts.parse(forAdministrator.data)).toMatchObject(
        [1, 2, 3].map(() => ({ method: ELoginMethod.Password })),
      );
      expect(attempts.parse(forDirector.data)).toHaveLength(0);
    });

    it('says how each login was made, successful or not (US-08 H33)', async () => {
      const { email } = group.people.directorMindra;
      await signIn(app, email, { password: 'Wrong-passw0rd' });
      await signIn(app, email);

      expect(await attemptsOf(email)).toMatchObject([
        { result: ELoginAttemptResult.Success, method: ELoginMethod.Password },
        { result: ELoginAttemptResult.Failed, method: ELoginMethod.Password },
      ]);
    });

    it('reads a row written without the method, as the release before writes it, as a password login (US-08 E30)', async () => {
      const email = 'ban-truoc@mindra.vn';
      await app.prisma.$executeRaw`
        INSERT INTO "login_attempts" ("id", "emailInput", "result", "failureReason", "ip")
        VALUES (gen_random_uuid(), ${email}, 'FAILED', 'UNKNOWN_EMAIL', '203.0.113.10')`;

      expect(await attemptsOf(email)).toMatchObject([{ method: ELoginMethod.Password }]);
    });

    it('tells a login through Lark from one with a password (US-08 E33)', async () => {
      const { id, email } = group.people.directorMindra;
      await signIn(app, email);
      // Nothing records such a login yet (FIN-04), so the row is written here.
      await app.prisma.$executeRaw`
        INSERT INTO "login_attempts" ("id", "emailInput", "userId", "method", "result", "ip")
        VALUES (gen_random_uuid(), ${email}, ${id}, 'LARK', 'SUCCESS', '203.0.113.10')`;

      const methods = (await attemptsOf(email)).map(({ method }) => method);
      expect(methods.sort()).toEqual([ELoginMethod.Lark, ELoginMethod.Password]);
    });

    describe('filtered by the login method', () => {
      const pageOf = async (query: Record<string, string>, session = qt) => {
        const reply = await app.api.get(
          `/access-review/login-attempts?${new URLSearchParams(query).toString()}`,
          { token: session.token },
        );
        expect(reply.status).toBe(200);
        return loginAttemptPageSchema.parse(reply.body);
      };

      it('keeps the attempts made that way and counts only them (US-08 H36)', async () => {
        const { id, email } = group.people.directorMindra;
        await signIn(app, email);
        await signIn(app, email, { password: 'Wrong-passw0rd' });
        await app.prisma.loginAttempt.create({
          data: {
            emailInput: email,
            userId: id,
            method: ELoginMethod.Lark,
            result: ELoginAttemptResult.Success,
            ip: '203.0.113.10',
          },
        });

        const all = await pageOf({ email });
        const withPassword = await pageOf({ email, method: ELoginMethod.Password });
        const throughLark = await pageOf({ email, method: ELoginMethod.Lark });

        expect(all.meta.total).toBe(3);
        expect(withPassword.data.map(({ method }) => method)).toEqual([
          ELoginMethod.Password,
          ELoginMethod.Password,
        ]);
        expect(withPassword.meta.total).toBe(2);
        expect(throughLark.data.map(({ method }) => method)).toEqual([ELoginMethod.Lark]);
        expect(throughLark.meta.total).toBe(1);
      });

      it('goes together with the other filters (US-08 E38)', async () => {
        const { id: userId, email } = group.people.directorMindra;
        const wanted = {
          attemptedAt: new Date('2026-12-02T03:00:00.000Z'),
          emailInput: email,
          userId,
          ip: '203.0.113.10',
          method: ELoginMethod.Password,
          result: ELoginAttemptResult.Failed,
          failureReason: LoginFailureReason.WRONG_PASSWORD,
        };
        await app.prisma.loginAttempt.createMany({
          data: [
            wanted,
            // Each of the others misses exactly one of the filters.
            { ...wanted, attemptedAt: new Date('2026-12-01T03:00:00.000Z') },
            { ...wanted, method: ELoginMethod.Lark },
            { ...wanted, result: ELoginAttemptResult.Success, failureReason: null },
            { ...wanted, emailInput: 'nguoi-khac@mindra.vn' },
          ],
        });

        const { data, meta } = await pageOf({
          email,
          method: ELoginMethod.Password,
          result: ELoginAttemptResult.Failed,
          from: '2026-12-02T00:00:00.000+07:00',
          to: '2026-12-02T23:59:59.999+07:00',
        });

        expect(data).toMatchObject([
          {
            emailInput: email,
            method: ELoginMethod.Password,
            result: ELoginAttemptResult.Failed,
            attemptedAt: wanted.attemptedAt.toISOString(),
          },
        ]);
        expect(meta.total).toBe(1);
      });

      it('still hides the tries of an unknown email from a viewer elsewhere (US-08 E39)', async () => {
        const email = 'khong-co@mindra.vn';
        await Promise.all([1, 2, 3].map(() => signIn(app, email, { password: 'Wrong-passw0rd' })));
        const director = await openSession(app, group.people.directorMindra.email);
        const query = { email, method: ELoginMethod.Password };

        expect((await pageOf(query, director)).meta.total).toBe(0);
        expect((await pageOf(query)).meta.total).toBe(3);
      });

      it.each(['SSO', 'password', ''])(
        'refuses "%s", which is not a login method (US-08 R21)',
        async (method) => {
          const reply = await app.api.get(`/access-review/login-attempts?method=${method}`, {
            token: qt.token,
          });

          expect(reply.status).toBe(400);
          expect(reply.code).toBe(EApiErrorCode.ValidationFailed);
          expect(reply.data).toBeUndefined();
        },
      );
    });
  });
});
