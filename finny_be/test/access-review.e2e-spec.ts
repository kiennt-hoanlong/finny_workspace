import {
  EApiErrorCode,
  EAttentionNote,
  ECompanyRole,
  ECompanyStatus,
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
    const pageOf = async (query: Record<string, string>, session = qt) => {
      const reply = await app.api.get(
        `/access-review/login-attempts?${new URLSearchParams(query).toString()}`,
        { token: session.token },
      );
      expect(reply.status).toBe(200);
      return loginAttemptPageSchema.parse(reply.body);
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

    describe('of an account holding no role (TASK-1311)', () => {
      const ip = '203.0.113.10';
      const wrongPassword = {
        ip,
        method: ELoginMethod.Password,
        result: ELoginAttemptResult.Failed,
        failureReason: LoginFailureReason.WRONG_PASSWORD,
      };
      const totalFor = async (session: ISession, email: string) =>
        (await pageOf({ email }, session)).meta.total;
      const failLogins = async (email: string, times: number) => {
        for (let count = 0; count < times; count += 1) {
          await signIn(app, email, { password: 'Wrong-passw0rd', ip });
        }
        expect(await app.prisma.loginAttempt.count({ where: { emailInput: email } })).toBe(times);
      };
      let director: ISession;

      beforeEach(async () => {
        director = await openSession(app, group.people.directorMindra.email);
      });

      it.each([
        ['H37', UserStatus.LOCKED],
        ['H38', UserStatus.ACTIVE],
      ])(
        'shows its wrong passwords to a viewer at the root company (US-08 %s, %s)',
        async (_, status) => {
          const { email, name } = await createUser(app, { status });
          await failLogins(email, 5);

          const { data, meta } = await pageOf({ email });

          expect(data).toMatchObject(
            Array.from({ length: 5 }, () => ({ ...wrongPassword, userName: name })),
          );
          expect(meta.total).toBe(5);
        },
      );

      it('shows its successful login too (US-08 H39)', async () => {
        const { email, name } = await createUser(app);
        await openSession(app, email);

        expect((await pageOf({ email })).data).toMatchObject([
          { userName: name, result: ELoginAttemptResult.Success, failureReason: null },
        ]);
        expect(await totalFor(director, email)).toBe(0);
      });

      it('hides them from a viewer elsewhere (US-08 R22)', async () => {
        const locked = await createUser(app, { status: UserStatus.LOCKED });
        const active = await createUser(app);
        await failLogins(locked.email, 1);
        await failLogins(active.email, 1);

        const shown = (await pageOf({}, director)).data.map(({ emailInput }) => emailInput);

        expect(shown).not.toContain(locked.email);
        expect(shown).not.toContain(active.email);
        expect(await totalFor(director, locked.email)).toBe(0);
        expect(await totalFor(director, active.email)).toBe(0);
      });

      it('leaves a locked account that still holds a role to the viewers of its company (US-08 E43)', async () => {
        const { id, email } = await createUser(app, { status: UserStatus.LOCKED });
        await grantRole(app, id, group.mindra.id, CompanyRole.MANAGER);
        await failLogins(email, 5);

        expect(await totalFor(qt, email)).toBe(5);
        expect(await totalFor(director, email)).toBe(5);
      });

      it('goes by the roles held now: the last one removed (US-08 E44)', async () => {
        const { id, email } = await createUser(app);
        await grantRole(app, id, group.mindra.id, CompanyRole.MANAGER);
        await failLogins(email, 2);
        expect(await totalFor(director, email)).toBe(2);

        const reply = await app.api.delete(
          `/users/${id}/company-roles/${group.mindra.id}/${ECompanyRole.Manager}`,
          { token: qt.token, companyId: qt.companyId },
        );

        expect(reply.status).toBe(204);
        expect(await totalFor(director, email)).toBe(0);
        expect(await totalFor(qt, email)).toBe(2);

        await signIn(app, email, { password: 'Wrong-passw0rd', ip });
        expect(await totalFor(director, email)).toBe(0);
        expect(await totalFor(qt, email)).toBe(3);
      });

      it('goes by the roles held now: the first one assigned (US-08 E45)', async () => {
        const { id, email } = await createUser(app);
        await failLogins(email, 2);

        const reply = await app.api.post(`/users/${id}/company-roles/${group.mindra.id}`, {
          token: qt.token,
          companyId: qt.companyId,
          body: { roles: [ECompanyRole.Manager] },
        });

        expect(reply.status).toBe(204);
        expect(await totalFor(director, email)).toBe(2);
        expect(await totalFor(qt, email)).toBe(2);
      });

      it('counts and pages them like the others (US-08 E46)', async () => {
        const { id: userId, email } = await createUser(app);
        await app.prisma.loginAttempt.createMany({
          data: Array.from({ length: 51 }, () => ({ ...wrongPassword, userId, emailInput: email })),
        });

        const first = await pageOf({ email, page: '1', limit: '50' });
        const second = await pageOf({ email, page: '2', limit: '50' });

        expect([first.meta.total, second.meta.total]).toEqual([51, 51]);
        expect([first.data.length, second.data.length]).toEqual([50, 1]);
        expect(new Set([...first.data, ...second.data].map(({ id }) => id)).size).toBe(51);
      });

      it('goes together with the filters (US-08 E47)', async () => {
        const { id: userId, email } = await createUser(app);
        const attemptedAt = new Date('2026-12-02T03:00:00.000Z');
        const wanted = { ...wrongPassword, userId, emailInput: email, attemptedAt };
        const success = { result: ELoginAttemptResult.Success, failureReason: null };
        await app.prisma.loginAttempt.createMany({
          data: [
            wanted,
            { ...wanted, attemptedAt: new Date('2026-12-01T03:00:00.000Z') },
            { ...wanted, ...success },
            { ...wanted, method: ELoginMethod.Lark },
          ],
        });

        const { data, meta } = await pageOf({
          email,
          method: ELoginMethod.Password,
          result: ELoginAttemptResult.Failed,
          from: '2026-12-02T00:00:00.000+07:00',
          to: '2026-12-02T23:59:59.999+07:00',
        });

        expect(data).toMatchObject([{ ...wrongPassword, attemptedAt: attemptedAt.toISOString() }]);
        expect(meta.total).toBe(1);
      });

      it('mixes them with the others, newest first (US-08 E48)', async () => {
        const [first, third] = [await createUser(app), await createUser(app)];
        const { id, email } = group.people.qcHead;
        const newestFirst = [
          { userId: first.id, emailInput: first.email },
          { userId: id, emailInput: email },
          { userId: third.id, emailInput: third.email },
          { userId: null, emailInput: 'khong-co@mindra.vn' },
        ];
        await app.prisma.loginAttempt.createMany({
          data: newestFirst.map((attempt, index) => ({
            ...wrongPassword,
            ...attempt,
            ...(attempt.userId ? {} : { failureReason: LoginFailureReason.UNKNOWN_EMAIL }),
            attemptedAt: new Date(Date.UTC(2026, 11, 2, 9 - index)),
          })),
        });

        const { data } = await pageOf({
          from: '2026-12-02T00:00:00.000+07:00',
          to: '2026-12-02T23:59:59.999+07:00',
        });

        expect(data.map(({ emailInput }) => emailInput)).toEqual(
          newestFirst.map(({ emailInput }) => emailInput),
        );
      });

      it.each([
        ['R23', ECompanyStatus.Active],
        ['R24', ECompanyStatus.Inactive],
      ])(
        'still hides someone holding a role only out of scope (US-08 %s, company %s)',
        async (_, status) => {
          const elsewhere = await createCompany(app, { status });
          const { id, email } = await createUser(app);
          await grantRole(app, id, elsewhere.id, CompanyRole.MANAGER);
          await failLogins(email, 3);

          expect(await totalFor(qt, email)).toBe(0);
        },
      );

      it('leaves someone holding a role only at an inactive company to its viewers (US-08 E50)', async () => {
        const inactive = await createCompany(app, { status: ECompanyStatus.Inactive });
        const { id, email } = await createUser(app);
        await grantRole(app, id, inactive.id, CompanyRole.ACCOUNTANT);
        const viewer = await createUser(app, { defaultCompanyId: inactive.id });
        await grantRole(app, viewer.id, inactive.id, CompanyRole.COMPANY_ADMIN);
        await failLogins(email, 2);

        expect(await totalFor(await openSession(app, viewer.email), email)).toBe(2);
        expect(await totalFor(qt, email)).toBe(0);
      });
    });
  });
});
