import { EApiErrorCode, ELarkLinkSource, ELarkLoginHint, ELarkOpenOutcome } from '@finny/shared';
import { CompanyRole, LoginMethod, LoginResult, UserStatus } from '@prisma/client';
import { z } from 'zod';
import {
  createCompany,
  createEmployee,
  createUser,
  grantRole,
  IGroup,
  PASSWORD,
  setUpGroup,
} from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { resign } from './support/resigned';
import { loginResultSchema } from './support/schemas';

const openedSchema = z.discriminatedUnion('outcome', [
  z.strictObject({ outcome: z.literal(ELarkOpenOutcome.Continued) }),
  z.strictObject({ outcome: z.literal(ELarkOpenOutcome.SignedIn), login: loginResultSchema }),
  z.strictObject({
    outcome: z.literal(ELarkOpenOutcome.PasswordNeeded),
    hint: z.enum(ELarkLoginHint),
    ticket: z.string().nullable(),
    hasEndedSession: z.boolean(),
  }),
]);

/** FIN-04 UC-04 "Mở Finny trong Lark", through the API, with Lark replaced by `FakeLark`. */
describe('FIN-04 opening Finny inside Lark', () => {
  let app: ITestApp;
  let group: IGroup;
  let serial = 0;

  /** The page opens inside Lark, open as `openId`; `refreshToken` when the browser has a session. */
  const open = async (
    openId: string | null,
    {
      email,
      refreshToken,
      tenantKey,
    }: { email?: string | null; refreshToken?: string; tenantKey?: string } = {},
  ): Promise<IReply> => {
    serial += 1;
    const code = `code-${serial}`;
    if (openId !== null) {
      app.lark.addCode(code, { openId, email: email ?? null, ...(tenantKey ? { tenantKey } : {}) });
    }
    return app.api.post('/auth/lark/open', { body: { code, refreshToken } });
  };
  const opened = (reply: IReply) => openedSchema.parse(reply.data);
  /** The user's own link to the Lark account `openId`. */
  const linkTo = (
    userId: string,
    openId: string,
    data: { canSignIn?: boolean; source?: ELarkLinkSource } = {},
  ) =>
    app.prisma.larkLink.create({
      data: {
        userId,
        openId,
        unionId: openId.replace('ou_', 'on_'),
        source: ELarkLinkSource.Self,
        canSignIn: true,
        displayName: 'Lark',
        ...data,
      },
    });
  /** Someone who holds exactly `roles` at Mindra, linked to a Lark account of their own. */
  const personWith = async (
    roles: CompanyRole[],
  ): Promise<{ id: string; email: string; openId: string }> => {
    const user = await createUser(app, { defaultCompanyId: group.mindra.id });
    for (const role of roles) {
      await grantRole(app, user.id, group.mindra.id, role);
    }
    const openId = `ou_${user.id.slice(0, 8)}`;
    await linkTo(user.id, openId);
    return { id: user.id, email: user.email, openId };
  };
  const attemptsOf = (userId: string) =>
    app.prisma.loginAttempt.findMany({ where: { userId }, orderBy: { attemptedAt: 'asc' } });

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    app.lark.reset();
    group = await setUpGroup(app);
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await app.close();
  });

  describe('the app a page asks Lark about', () => {
    it('names the app of Finny on Lark to anyone, and nothing while Lark is not connected', async () => {
      const connected = await app.api.get('/auth/lark/app');
      expect([connected.status, connected.data]).toEqual([200, { appId: 'cli_e2e' }]);

      app.lark.isConfigured = false;
      expect((await app.api.get('/auth/lark/app')).data).toEqual({ appId: null });
    });
  });

  describe('"Cách đăng nhập theo vai trò"', () => {
    it.each([
      [[CompanyRole.REQUESTER]],
      [[CompanyRole.MANAGER]],
      [[CompanyRole.REQUESTER, CompanyRole.MANAGER]],
    ])('signs in without a password someone who holds only %j', async (roles) => {
      const person = await personWith(roles);

      const reply = await open(person.openId);

      const result = opened(reply);
      expect(result.outcome).toBe(ELarkOpenOutcome.SignedIn);
      if (result.outcome !== ELarkOpenOutcome.SignedIn) {
        return;
      }
      expect(result.login.user).toMatchObject({
        id: person.id,
        activeCompany: { id: group.mindra.id },
      });
      expect((await app.api.get('/auth/me', { token: result.login.accessToken })).status).toBe(200);
      expect(await attemptsOf(person.id)).toEqual([
        expect.objectContaining({ method: LoginMethod.LARK, result: LoginResult.SUCCESS }),
      ]);
      expect(
        await app.prisma.session.findFirstOrThrow({ where: { userId: person.id } }),
      ).toMatchObject({ larkOpenId: person.openId, endedAt: null });
    });

    it.each([
      CompanyRole.ACCOUNTANT,
      CompanyRole.CHIEF_ACCOUNTANT,
      CompanyRole.CEO,
      CompanyRole.COMPANY_ADMIN,
      CompanyRole.CASHIER,
      CompanyRole.HR,
      CompanyRole.REPORT_VIEWER,
    ])('asks someone who holds %s for their password, and records no login', async (role) => {
      const person = await personWith([CompanyRole.REQUESTER, role]);

      const result = opened(await open(person.openId));

      expect(result).toMatchObject({
        outcome: ELarkOpenOutcome.PasswordNeeded,
        hint: ELarkLoginHint.None,
        hasEndedSession: false,
      });
      expect(await attemptsOf(person.id)).toEqual([]);
    });

    it('asks someone without any role for their password', async () => {
      const person = await personWith([]);

      expect(opened(await open(person.openId))).toMatchObject({
        outcome: ELarkOpenOutcome.PasswordNeeded,
        hint: ELarkLoginHint.None,
      });
    });

    it('counts every role at every company, an inactive company included', async () => {
      const person = await personWith([CompanyRole.MANAGER]);
      const stopped = await createCompany(app, { status: 'INACTIVE' });
      await grantRole(app, person.id, stopped.id, CompanyRole.ACCOUNTANT);

      expect(opened(await open(person.openId)).outcome).toBe(ELarkOpenOutcome.PasswordNeeded);
    });
  });

  describe('"Điều kiện tự đăng nhập", in order', () => {
    it('A2: an account linked to nobody: the login screen says to link it afterwards', async () => {
      const result = opened(await open('ou_stranger'));

      expect(result).toMatchObject({
        outcome: ELarkOpenOutcome.PasswordNeeded,
        hint: ELarkLoginHint.NotLinked,
        hasEndedSession: false,
      });
      expect(result.outcome === ELarkOpenOutcome.PasswordNeeded && result.ticket).toBeTruthy();
      expect(await app.prisma.loginAttempt.count()).toBe(0);
    });

    it('A2: a link its owner did not confirm signs nobody in', async () => {
      const person = await personWith([CompanyRole.MANAGER]);
      await app.prisma.larkLink.updateMany({
        where: { userId: person.id },
        data: { source: ELarkLinkSource.EmailMatch, canSignIn: false },
      });

      expect(opened(await open(person.openId))).toMatchObject({
        outcome: ELarkOpenOutcome.PasswordNeeded,
        hint: ELarkLoginHint.LinkUnconfirmed,
      });
    });

    it('E1: a locked account is told so at once, by the kind of its lock, and the try is recorded as a failed login through Lark', async () => {
      const plain = await personWith([CompanyRole.MANAGER]);
      const admin = await personWith([CompanyRole.COMPANY_ADMIN]);
      const gone = await personWith([CompanyRole.MANAGER]);
      await app.prisma.employee.deleteMany({ where: { userId: gone.id } });
      await createEmployee(app, gone.id, group.mindra.id);
      await resign(app, gone.id);
      await app.prisma.user.updateMany({
        where: { id: { in: [plain.id, admin.id, gone.id] } },
        data: { status: UserStatus.LOCKED, lockedAt: new Date() },
      });
      // A lock also takes the right to sign in away from the link: the sentence is the same.
      await app.prisma.larkLink.updateMany({
        where: { userId: admin.id },
        data: { canSignIn: false },
      });

      const replies = [await open(plain.openId), await open(admin.openId), await open(gone.openId)];

      expect(replies.map(({ status, code }) => [status, code])).toEqual([
        [403, EApiErrorCode.AccountLocked],
        [403, EApiErrorCode.AccountLockedAdministrator],
        [403, EApiErrorCode.AccountLockedResigned],
      ]);
      expect(await attemptsOf(plain.id)).toEqual([
        expect.objectContaining({
          method: LoginMethod.LARK,
          result: LoginResult.FAILED,
          failureReason: 'ACCOUNT_LOCKED',
        }),
      ]);
      expect(await app.prisma.session.count({ where: { userId: plain.id } })).toBe(0);
    });

    it('A3: an account on a temporary password types it', async () => {
      const person = await personWith([CompanyRole.MANAGER]);
      await app.prisma.user.update({
        where: { id: person.id },
        data: { mustChangePassword: true, tempPasswordUntil: new Date(Date.now() + 3_600_000) },
      });

      expect(opened(await open(person.openId)).outcome).toBe(ELarkOpenOutcome.PasswordNeeded);
    });

    it('A4: someone who resigned everywhere, with the account still open, signs in with their password', async () => {
      const person = await personWith([CompanyRole.MANAGER]);
      await createEmployee(app, person.id, group.mindra.id);
      await resign(app, person.id);

      expect(opened(await open(person.openId))).toMatchObject({
        outcome: ELarkOpenOutcome.PasswordNeeded,
        hint: ELarkLoginHint.None,
      });
    });
  });

  describe('when Lark confirms nobody', () => {
    it('shows the login screen, with no ticket, and records nothing', async () => {
      const unknownCode = opened(await open(null));
      const noCode = opened(await app.api.post('/auth/lark/open', { body: {} }));

      for (const result of [unknownCode, noCode]) {
        expect(result).toEqual({
          outcome: ELarkOpenOutcome.PasswordNeeded,
          hint: ELarkLoginHint.None,
          ticket: null,
          hasEndedSession: false,
        });
      }
      expect(await app.prisma.loginAttempt.count()).toBe(0);
    });

    it('takes an account of another organisation for nobody', async () => {
      const person = await personWith([CompanyRole.MANAGER]);

      expect(opened(await open(person.openId, { tenantKey: 'another-tenant' }))).toMatchObject({
        outcome: ELarkOpenOutcome.PasswordNeeded,
        ticket: null,
      });
    });
  });

  describe('a password typed inside Lark', () => {
    it('opens a session that remembers which Lark account had Finny open', async () => {
      const person = await personWith([CompanyRole.CHIEF_ACCOUNTANT]);
      const asked = opened(await open(person.openId));
      const ticket = asked.outcome === ELarkOpenOutcome.PasswordNeeded ? asked.ticket : null;

      const reply = await app.api.post('/auth/login', {
        body: { email: person.email, password: PASSWORD, larkTicket: ticket },
      });

      expect(reply.status).toBe(200);
      expect(
        await app.prisma.session.findFirstOrThrow({ where: { userId: person.id } }),
      ).toMatchObject({ larkOpenId: person.openId });
      expect(await attemptsOf(person.id)).toEqual([
        expect.objectContaining({ method: LoginMethod.PASSWORD, result: LoginResult.SUCCESS }),
      ]);
    });

    it('signs in as usual with a ticket that is unknown', async () => {
      const reply = await app.api.post('/auth/login', {
        body: { email: group.people.qcHead.email, password: PASSWORD, larkTicket: 'never-issued' },
      });

      expect(reply.status).toBe(200);
      expect(
        await app.prisma.session.findFirstOrThrow({ where: { userId: group.people.qcHead.id } }),
      ).toMatchObject({ larkOpenId: null });
    });
  });

  describe('"Kiểm lại người mở khi đang có phiên"', () => {
    const signIn = async (email: string) =>
      loginResultSchema.parse(
        (await app.api.post('/auth/login', { body: { email, password: PASSWORD } })).data,
      );

    it('goes on when Lark is open as an account with the login email of the session, whatever the case', async () => {
      const session = await signIn(group.people.qcHead.email);

      const reply = await open('ou_qc', {
        email: group.people.qcHead.email.toUpperCase(),
        refreshToken: session.refreshToken,
      });

      expect(opened(reply)).toEqual({ outcome: ELarkOpenOutcome.Continued });
      expect((await app.api.get('/auth/me', { token: session.accessToken })).status).toBe(200);
      expect(
        await app.prisma.session.findFirstOrThrow({ where: { userId: group.people.qcHead.id } }),
      ).toMatchObject({ larkOpenId: 'ou_qc', endedAt: null });
    });

    it.each([
      ['another email', 'ketoan@mindra.vn'],
      ['no email', null],
    ])(
      'ends the session when the Lark account has %s, then treats the person as not signed in',
      async (_case, email) => {
        const session = await signIn(group.people.qcHead.email);

        const result = opened(
          await open('ou_other', { email, refreshToken: session.refreshToken }),
        );

        expect(result).toMatchObject({
          outcome: ELarkOpenOutcome.PasswordNeeded,
          hint: ELarkLoginHint.NotLinked,
          hasEndedSession: true,
        });
        expect((await app.api.get('/auth/me', { token: session.accessToken })).status).toBe(401);
        expect(
          await app.prisma.session.findFirstOrThrow({ where: { userId: group.people.qcHead.id } }),
        ).toMatchObject({ endReason: 'LARK_USER_CHANGED' });
      },
    );

    it('ends the session when Lark does not say who has Finny open', async () => {
      const session = await signIn(group.people.qcHead.email);

      const result = opened(
        await app.api.post('/auth/lark/open', { body: { refreshToken: session.refreshToken } }),
      );

      expect(result).toMatchObject({
        outcome: ELarkOpenOutcome.PasswordNeeded,
        hasEndedSession: true,
      });
      expect((await app.api.get('/auth/me', { token: session.accessToken })).status).toBe(401);
    });

    it('A9: ends the session of someone else and signs the owner of the Lark account in', async () => {
      const owner = await personWith([CompanyRole.MANAGER]);
      const borrower = await signIn(group.people.chiefAccountant.email);

      const result = opened(
        await open(owner.openId, { email: owner.email, refreshToken: borrower.refreshToken }),
      );

      expect(result.outcome).toBe(ELarkOpenOutcome.SignedIn);
      expect(result.outcome === ELarkOpenOutcome.SignedIn && result.login.user.id).toBe(owner.id);
      expect((await app.api.get('/auth/me', { token: borrower.accessToken })).status).toBe(401);
    });

    it('takes a refresh token that is not one of ours for no session', async () => {
      const person = await personWith([CompanyRole.MANAGER]);

      const result = opened(await open(person.openId, { refreshToken: 'not-a-token' }));

      expect(result.outcome).toBe(ELarkOpenOutcome.SignedIn);
    });
  });
});
