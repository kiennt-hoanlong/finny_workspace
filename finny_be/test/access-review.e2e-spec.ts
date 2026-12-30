import { randomUUID } from 'node:crypto';
import {
  EApiErrorCode,
  EAttentionNote,
  EAuditAction,
  EAuditObjectType,
  EAuditScreen,
  ECompanyRole,
  ECompanyStatus,
  ELoginAttemptResult,
  ELoginMethod,
  ESessionState,
} from '@finny/shared';
import { CompanyRole, LoginFailureReason, UserStatus } from '@prisma/client';
import { z } from 'zod';
import { calendarDateOf } from '../src/common/rules/calendar';
import { ResignationJobService } from '../src/modules/scheduler/resignation-job.service';
import {
  createCompany,
  createEmployee,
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
import { addPriorLeaver } from './support/prior-leavers';
import { createEmployed, rehire, resign } from './support/resigned';
import { removeRoleUrl } from './support/roles';
import {
  accessReviewPrintoutSchema,
  accessReviewRowSchema,
  pageMetaSchema,
  reviewLoginAttemptSchema,
  reviewSessionSchema,
  sessionReviewFiltersSchema,
  sessionsEndedSchema,
  userDetailSchema,
} from './support/schemas';

const sessionPageSchema = z.strictObject({
  success: z.literal(true),
  data: z.array(reviewSessionSchema),
  meta: pageMetaSchema,
});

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

    it('searches by name and email, with the other filters and before paging (TASK-1519)', async () => {
      const { qcHead } = group.people;
      const idsOf = async (query: Record<string, string>) =>
        new Set(
          (await rowsOf(qt, `&${new URLSearchParams(query).toString()}`)).map((row) => row.userId),
        );

      // `null`: the row about their employee record, which has no citizen id in the seeded data.
      expect(await idsOf({ q: 'BO PHAN qc' })).toEqual(new Set([qcHead.id, null]));
      expect(await idsOf({ q: qcHead.email.toUpperCase() })).toEqual(new Set([qcHead.id]));
      expect(await idsOf({ q: qcHead.email, companyId: group.hoanLong.id })).toEqual(new Set());
      const paged = await app.api.get(
        `/access-review?limit=1&page=2&q=${encodeURIComponent(qcHead.email)}`,
        { token: qt.token },
      );
      expect(paged.body).toMatchObject({ meta: { total: 2 } });
      expect(z.array(accessReviewRowSchema).parse(paged.data)).toHaveLength(1);
    });

    it('never finds someone outside the companies the viewer reviews (QT-33, TASK-1519)', async () => {
      const elsewhere = await createCompany(app);
      const outsider = await createUser(app);
      await grantRole(app, outsider.id, elsewhere.id, CompanyRole.MANAGER);

      expect(await rowsOf(qt, `&q=${encodeURIComponent(outsider.email)}`)).toEqual([]);
    });

    it('refuses a search text over the limit (TASK-1519)', async () => {
      const reply = await app.api.get(`/access-review?q=${'a'.repeat(255)}`, { token: qt.token });
      expect(reply.status).toBe(400);
    });

    it('marks a locked account that still holds roles, not among those that need attention (H20, TASK-1520)', async () => {
      const qc = group.people.qcHead;
      await app.prisma.user.update({ where: { id: qc.id }, data: { status: UserStatus.LOCKED } });

      const rowsOfQc = async (query: string) =>
        (await rowsOf(qt, query)).filter(({ userId }) => userId === qc.id);
      const ofQc = await rowsOfQc('');
      expect(ofQc.length).toBeGreaterThan(0);
      expect(await rowsOfQc('&onlyAttention=true')).toEqual([]);
      expect(ofQc.every(({ notes }) => notes.includes(EAttentionNote.LockedWithRoles))).toBe(true);
    });

    it('says of a cashier not seen for 91 days that the role has no screen yet, until another role held has a cell (QT-46.6 d, TASK-1525)', async () => {
      const lastLoginAt = new Date(Date.now() - 91 * 24 * 60 * 60 * 1000);
      const cashier = await createUser(app, { lastLoginAt });
      await grantRole(app, cashier.id, group.mindra.id, CompanyRole.CASHIER);
      await createEmployee(app, cashier.id, group.mindra.id);
      const notesOf = async () =>
        (await rowsOf(qt, '&onlyAttention=true'))
          .filter(({ userId }) => userId === cashier.id)
          .map(({ notes, isRoleWithoutScreen }) => [notes, isRoleWithoutScreen]);

      expect(await notesOf()).toEqual([[[EAttentionNote.Inactive90Days], true]]);
      // A role at a company the viewer does not review counts too.
      const elsewhere = await createCompany(app);
      await grantRole(app, cashier.id, elsewhere.id, CompanyRole.MANAGER);
      expect(await notesOf()).toEqual([[[EAttentionNote.Inactive90Days], false]]);
    });

    it('leaves the rows that need attention once the account is locked (QT-02 c, TASK-1520)', async () => {
      const outsider = await createUser(app, { name: 'Kiểm toán viên' });
      await grantRole(app, outsider.id, group.hoanLong.id, CompanyRole.REPORT_VIEWER);
      const notes = async (query = '&onlyAttention=true') =>
        (await rowsOf(qt, query))
          .filter(({ userId }) => userId === outsider.id)
          .map((row) => row.notes);
      expect(await notes()).toEqual([[EAttentionNote.NoEmployeeRecord]]);

      await app.prisma.user.update({
        where: { id: outsider.id },
        data: { status: UserStatus.LOCKED },
      });

      expect(await notes()).toEqual([]);
      expect(await notes('')).toEqual([[EAttentionNote.LockedWithRoles]]);
    });

    it('marks an ordinary record without a citizen id, a prior leaver only once back at work (US-09 H58, H59)', async () => {
      const id = await addPriorLeaver(app, group);
      const labels = async (): Promise<string[]> =>
        (await rowsOf(qt, `&companyId=${group.mindra.id}&onlyAttention=true`))
          .filter(({ notes }) => notes.includes(EAttentionNote.MissingCitizenId))
          .map(({ employeeLabel }) => employeeLabel ?? '');

      const whileResigned = (await labels()).join();
      await app.prisma.employee.update({
        where: { id },
        data: { rehireDate: new Date(`${calendarDateOf(new Date())}T00:00:00.000Z`) },
      });
      await app.get(ResignationJobService).run();
      const onceBack = (await labels()).join();

      expect(whileResigned).toContain('NV012');
      expect(whileResigned).not.toContain('NV0019');
      expect(onceBack).toContain('NV0019');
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

    describe('printing (step 5, TASK-1522)', () => {
      const printoutOf = async (session: ISession, query: Record<string, string> = {}) => {
        const reply = await app.api.get(
          `/access-review/printout?${new URLSearchParams(query).toString()}`,
          { token: session.token },
        );
        expect(reply.status).toBe(200);
        return accessReviewPrintoutSchema.parse(reply.data);
      };

      it('gives every row in the order of the table, past the 50 of a page', async () => {
        for (let count = 0; count < 45; count += 1) {
          const user = await createUser(app, { name: `Người ${count}` });
          await grantRole(app, user.id, group.mindra.id, CompanyRole.REQUESTER);
        }

        const { rows } = await printoutOf(qt);

        expect(rows.length).toBeGreaterThan(50);
        expect(rows.slice(0, 50)).toEqual(await rowsOf(qt));
        expect(rows.slice(50)).toEqual(await rowsOf(qt, '&page=2'));
      });

      it('keeps to the search and the filters', async () => {
        const query = { companyId: group.mindra.id, q: 'qc', onlyAttention: 'false' };
        const { rows } = await printoutOf(qt, query);

        expect(rows.length).toBeGreaterThan(0);
        expect(rows).toEqual(await rowsOf(qt, `&${new URLSearchParams(query).toString()}`));
      });

      it('keeps to the companies the viewer reviews (QT-33)', async () => {
        const director = await openSession(app, group.people.directorMindra.email);

        const { rows } = await printoutOf(director);

        expect(rows.length).toBeGreaterThan(0);
        expect(rows.every(({ companyId }) => companyId === group.mindra.id)).toBe(true);
      });

      it('refuses someone without the View cell of FIN-01', async () => {
        const qc = await openSession(app, group.people.qcHead.email);

        const reply = await app.api.get('/access-review/printout', { token: qc.token });

        expect(reply.status).toBe(403);
      });
    });

    it('logs a print (H25)', async () => {
      const reply = await app.api.post('/access-review/prints', {
        token: qt.token,
        companyId: qt.companyId,
        body: { companyId: group.mindra.id },
      });

      expect(reply.status).toBe(204);
      // "In", not "Xuất" (FIN-21, row 25 of the logged actions).
      const printed = await app.prisma.auditLog.findMany({
        where: { after: { path: ['screen'], equals: EAuditScreen.AccessReview } },
      });
      expect(printed).toMatchObject([
        {
          action: EAuditAction.Print,
          objectType: EAuditObjectType.Screen,
          objectId: null,
          before: null,
          after: { companyId: group.mindra.id, onlyAttention: false },
        },
      ]);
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

    it('names no company for the open session of someone who resigned everywhere, and keeps that of the sessions already over (US-08 E96, E97)', async () => {
      const leaver = await createEmployed(app, group.mindra, CompanyRole.REQUESTER);
      const ended = await openSession(app, leaver.email);
      expect((await app.api.post('/auth/logout', { token: ended.token })).status).toBe(204);
      await openSession(app, leaver.email);
      const viewer = await openSession(app, group.people.administrator.email);
      const companiesOf = async (): Promise<Record<string, string | null>> => {
        const reply = await app.api.get(`/access-review/sessions?userId=${leaver.id}`, {
          token: viewer.token,
        });
        const { data } = sessionPageSchema.parse(reply.body);
        return Object.fromEntries(data.map((row) => [row.state, row.workingCompanyName]));
      };
      const whileWorking = { [ESessionState.Open]: 'Mindra', [ESessionState.Ended]: 'Mindra' };
      expect(await companiesOf()).toEqual(whileWorking);

      await resign(app, leaver.id);
      expect(await companiesOf()).toEqual({ ...whileWorking, [ESessionState.Open]: null });

      await rehire(app, leaver.id, group.mindra);
      expect(await companiesOf()).toEqual(whileWorking);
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
          await removeRoleUrl(app, id, group.mindra.id, ECompanyRole.Manager),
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
          body: { roles: [ECompanyRole.Manager], expectedRoles: [] },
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

  describe('the sessions of one user (TASK-1318)', () => {
    const HOUR_MS = 3_600_000;

    /** Sessions written straight to the database, the first one the newest. */
    const addSessions = async (
      userId: string,
      count: number,
      state: ESessionState = ESessionState.Open,
    ) => {
      const now = Date.now();
      await app.prisma.session.createMany({
        data: Array.from({ length: count }, (_, index) => {
          const createdAt = new Date(now - (index + 1) * 1000);
          return {
            userId,
            refreshTokenHash: randomUUID(),
            createdAt,
            expiresAt: state === ESessionState.Open ? new Date(now + HOUR_MS) : createdAt,
            endedAt: state === ESessionState.Ended ? createdAt : null,
          };
        }),
      });
    };
    /** Someone holding one role at one company. */
    const addHolder = async (companyId: string, data: Parameters<typeof createUser>[1] = {}) => {
      const user = await createUser(app, { defaultCompanyId: companyId, ...data });
      await grantRole(app, user.id, companyId, CompanyRole.REQUESTER);
      return user;
    };
    const pageOf = async (session: ISession, query: Record<string, string>) => {
      const reply = await app.api.get(
        `/access-review/sessions?${new URLSearchParams(query).toString()}`,
        { token: session.token },
      );
      expect(reply.status).toBe(200);
      return sessionPageSchema.parse(reply.body);
    };
    const usersOf = async (session: ISession) => {
      const reply = await app.api.get('/access-review/sessions/filters', { token: session.token });
      expect(reply.status).toBe(200);
      return sessionReviewFiltersSchema.parse(reply.data).users;
    };
    const idsOf = (rows: { id: string }[]) => rows.map(({ id }) => id);

    it('keeps the sessions of that user, together with the state (US-08 H42)', async () => {
      const userId = group.people.qcHead.id;
      await addSessions(userId, 2);
      await addSessions(userId, 1, ESessionState.Ended);
      await addSessions(group.people.directorMindra.id, 2);
      const unfiltered = (await pageOf(qt, {})).data.filter((row) => row.userId === userId);

      const all = await pageOf(qt, { userId });
      const open = await pageOf(qt, { userId, state: ESessionState.Open });
      const ended = await pageOf(qt, { userId, state: ESessionState.Ended });

      expect(all.meta.total).toBe(3);
      // The same rows in the same order, `canEnd` and `isCurrent` included.
      expect(all.data).toEqual(unfiltered);
      expect(open.meta.total).toBe(2);
      expect(open.data).toEqual(
        unfiltered.filter(({ state, canEnd }) => state === ESessionState.Open && canEnd),
      );
      expect(open.data).toHaveLength(2);
      expect(ended.meta.total).toBe(1);
      expect(ended.data).toEqual(unfiltered.filter(({ state }) => state === ESessionState.Ended));
      const startedAt = all.data.map((row) => row.startedAt);
      expect(startedAt).toEqual([...startedAt].sort().reverse());
      const own = await pageOf(qt, { userId: qt.userId });
      expect(own.data).toMatchObject([{ userId: qt.userId, isCurrent: true, canEnd: true }]);
    });

    it('filters before it cuts the list into pages (US-08 E51)', async () => {
      const userId = group.people.qcHead.id;
      await addSessions(userId, 51);
      await addSessions(group.people.directorMindra.id, 5);

      const first = await pageOf(qt, { userId, page: '1' });
      const second = await pageOf(qt, { userId, page: '2' });

      expect([first.meta.total, second.meta.total]).toEqual([51, 51]);
      expect([first.data.length, second.data.length]).toEqual([50, 1]);
      const rows = [...first.data, ...second.data];
      expect(new Set(idsOf(rows)).size).toBe(51);
      expect(rows.every((row) => row.userId === userId)).toBe(true);
    });

    it('offers everyone holding a role at the companies in view, once each, by name (US-08 H43)', async () => {
      const locked = await addHolder(group.mindra.id, {
        name: 'Đặng Văn Khóa',
        status: UserStatus.LOCKED,
      });
      const neverSignedIn = await addHolder(group.mindra.id, { name: 'Ánh Chưa Vào' });
      await grantRole(app, neverSignedIn.id, group.mindra.id, CompanyRole.MANAGER);
      await grantRole(app, neverSignedIn.id, group.hoanLong.id, CompanyRole.REQUESTER);
      const elsewhere = await createCompany(app);
      await addHolder(elsewhere.id);

      const users = await usersOf(qt);

      const holders = await app.prisma.user.findMany({
        where: {
          companyRoles: { some: { companyId: { in: [group.hoanLong.id, group.mindra.id] } } },
        },
        select: { id: true, name: true, email: true },
      });
      const byName = [...holders].sort((a, b) => a.name.localeCompare(b.name, 'vi'));
      expect(users).toEqual(byName);
      expect(idsOf(users)).toEqual(
        expect.arrayContaining([qt.userId, locked.id, neverSignedIn.id]),
      );
    });

    it('offers all of more than one page of people at once (US-08 E59)', async () => {
      const before = await usersOf(qt);
      await app.prisma.user.createMany({
        data: Array.from({ length: 60 }, (_, index) => ({
          email: `nguoi-${index}@mindra.vn`,
          name: `Người ${String(index).padStart(2, '0')}`,
          passwordHash: 'unused',
        })),
      });
      const added = await app.prisma.user.findMany({
        where: { passwordHash: 'unused' },
        select: { id: true },
      });
      await app.prisma.userCompanyRole.createMany({
        data: added.map(({ id }) => ({
          userId: id,
          companyId: group.mindra.id,
          role: CompanyRole.REQUESTER,
        })),
      });

      const users = await usersOf(qt);

      expect(users).toHaveLength(before.length + 60);
      expect(idsOf(users)).toEqual(expect.arrayContaining(idsOf(added)));
    });

    it('offers two people of one name as two rows, by email (US-08 E66)', async () => {
      const name = 'Nguyễn Văn An';
      const second = await addHolder(group.mindra.id, { name, email: 'an.b@mindra.vn' });
      const first = await addHolder(group.mindra.id, { name, email: 'an.a@mindra.vn' });
      await addSessions(first.id, 1);
      await addSessions(second.id, 1);

      const namesakes = (await usersOf(qt)).filter((user) => user.name === name);
      const { data } = await pageOf(qt, { userId: second.id });

      expect(namesakes).toEqual([
        { id: first.id, name, email: 'an.a@mindra.vn' },
        { id: second.id, name, email: 'an.b@mindra.vn' },
      ]);
      expect(data.map(({ userId }) => userId)).toEqual([second.id]);
    });

    it('keeps to Mindra for a viewer with the View cell there only (US-08 E63)', async () => {
      const director = await openSession(app, group.people.directorMindra.email);
      const atHoanLong = await addHolder(group.hoanLong.id);
      const atBoth = await addHolder(group.hoanLong.id);
      await grantRole(app, atBoth.id, group.mindra.id, CompanyRole.REQUESTER);
      await addSessions(atHoanLong.id, 1);
      await addSessions(atBoth.id, 2);

      const users = idsOf(await usersOf(director));
      const unfiltered = (await pageOf(director, {})).data;
      const filtered = await pageOf(director, { userId: atBoth.id });

      const holders = await app.prisma.userCompanyRole.findMany({
        where: { companyId: group.mindra.id },
        distinct: ['userId'],
        select: { userId: true },
      });
      expect([...users].sort()).toEqual(holders.map(({ userId }) => userId).sort());
      expect(users).toContain(atBoth.id);
      expect(users).not.toContain(atHoanLong.id);
      expect(filtered.data).toHaveLength(2);
      expect(filtered.data).toEqual(unfiltered.filter(({ userId }) => userId === atBoth.id));
      expect(filtered.data.every(({ canEnd }) => !canEnd)).toBe(true);
    });

    it('no longer finds someone whose last role was removed (US-08 E64)', async () => {
      const person = await addHolder(group.mindra.id);
      await addSessions(person.id, 1);
      expect((await pageOf(qt, { userId: person.id })).meta.total).toBe(1);

      const removed = await app.api.delete(
        await removeRoleUrl(app, person.id, group.mindra.id, ECompanyRole.Requester),
        { token: qt.token, companyId: qt.companyId },
      );
      expect(removed.status).toBe(204);

      const after = await pageOf(qt, { userId: person.id });
      expect(after.data).toEqual([]);
      expect(after.meta.total).toBe(0);
      expect(idsOf(await usersOf(qt))).not.toContain(person.id);
    });

    it('finds the earlier sessions of someone given a first role (US-08 E65)', async () => {
      const person = await createUser(app);
      await addSessions(person.id, 2);
      expect((await pageOf(qt, { userId: person.id })).meta.total).toBe(0);

      const assigned = await app.api.post(`/users/${person.id}/company-roles/${group.mindra.id}`, {
        token: qt.token,
        companyId: qt.companyId,
        body: { roles: [ECompanyRole.Manager], expectedRoles: [] },
      });
      expect(assigned.status).toBe(204);

      expect((await pageOf(qt, { userId: person.id })).meta.total).toBe(2);
      expect(idsOf(await usersOf(qt))).toContain(person.id);
    });

    it('answers the same for someone out of scope, nobody, and someone without a session (US-08 R26)', async () => {
      const director = await openSession(app, group.people.directorMindra.email);
      const outside = await addHolder(group.hoanLong.id);
      await addSessions(outside.id, 1);
      const withoutSession = await addHolder(group.mindra.id);

      const forOutside = await pageOf(director, { userId: outside.id });
      const forNobody = await pageOf(director, { userId: randomUUID() });
      const forWithoutSession = await pageOf(director, { userId: withoutSession.id });

      expect(forOutside.data).toEqual([]);
      expect(forOutside.meta.total).toBe(0);
      expect(forNobody).toEqual(forOutside);
      expect(forWithoutSession).toEqual(forOutside);
      expect((await pageOf(qt, { userId: outside.id })).data).toMatchObject([
        { userId: outside.id },
      ]);
    });

    it('does not reach an account without a role (US-08 R27)', async () => {
      const person = await createUser(app);
      await addSessions(person.id, 1);

      const page = await pageOf(qt, { userId: person.id });

      expect(page.data).toEqual([]);
      expect(page.meta.total).toBe(0);
      expect(idsOf(await usersOf(qt))).not.toContain(person.id);
    });

    it.each([
      ['not an id', 'userId=abc'],
      ['empty', 'userId='],
      ['given twice', `userId=${randomUUID()}&userId=${randomUUID()}`],
    ])('refuses a user %s (US-08 R28)', async (_case, query) => {
      const reply = await app.api.get(`/access-review/sessions?${query}`, { token: qt.token });

      expect(reply.status).toBe(400);
      expect(reply.code).toBe(EApiErrorCode.ValidationFailed);
      expect(reply.data).toBeUndefined();
    });

    it('is closed without the View cell of FIN-01, even about oneself (US-08 R29)', async () => {
      const person = await addHolder(group.mindra.id);
      const session = await openSession(app, person.email);

      const filters = await app.api.get('/access-review/sessions/filters', {
        token: session.token,
      });
      const sessions = await app.api.get(`/access-review/sessions?userId=${person.id}`, {
        token: session.token,
      });

      expect([filters.status, sessions.status]).toEqual([403, 403]);
      expect([filters.data, sessions.data]).toEqual([undefined, undefined]);
    });

    it('tells nobody who is not signed in whom it could filter by (US-08 R30)', async () => {
      const reply = await app.api.get('/access-review/sessions/filters');

      expect(reply.status).toBe(401);
      expect(reply.data).toBeUndefined();
    });
  });
});
