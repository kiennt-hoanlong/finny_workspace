import {
  EApiErrorCode,
  EAuditAction,
  EAuditObjectType,
  ECompanyRole,
  ECompanyStatus,
  EPayrollRequestKind,
  ESessionDevice,
  IWorkingCompany,
  PASSWORD_MAX_LENGTH,
} from '@finny/shared';
import { CompanyRole, SessionEndReason, User } from '@prisma/client';
import { z } from 'zod';
import { createCompany, createUser, grantRole, PASSWORD, signIn } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import {
  loginLockErrorSchema,
  loginResultSchema,
  sessionUserSchema,
  workingCompanySchema,
} from './support/schemas';

const MAX_ATTEMPTS = Number(process.env.LOGIN_MAX_ATTEMPTS);
const IP = '203.0.113.50';
const OTHER_IP = '203.0.113.51';
const NEW_PASSWORD = 'N3w-passw0rd';
const WRONG = 'Wrong-passw0rd';
const PHONE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const COMPUTER_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const PASSWORD_CHANGED_SUBJECT = 'Finny: mật khẩu đã đổi';

const profileSchema = z.strictObject({
  email: z.string(),
  name: z.string(),
  phone: z.string().nullable(),
  defaultCompanyId: z.string().nullable(),
  selectableCompanies: z.array(workingCompanySchema),
  previousLoginAt: z.iso.datetime().nullable(),
  employments: z.array(
    z.strictObject({
      companyId: z.string(),
      companyName: z.string(),
      departmentName: z.string(),
      jobTitle: z.string().nullable(),
      headOf: z.array(z.string()),
      resignationDate: z.string().nullable(),
    }),
  ),
  // FIN-01 UC 4.2 H1a, H1b (QT-21 j): the owner's numbers, masked, and the requests of the record.
  personalData: z.array(
    z.strictObject({
      employeeId: z.string(),
      employeeCode: z.string(),
      companyId: z.string(),
      companyName: z.string(),
      isCompanyActive: z.boolean(),
      payrollAccount: z
        .strictObject({
          bank: z.strictObject({ id: z.string(), code: z.string(), name: z.string() }),
          accountNo: z.string(),
          holder: z.string(),
        })
        .nullable(),
      citizenId: z.string().nullable(),
      personalTaxCode: z.string().nullable(),
      socialInsuranceNo: z.string().nullable(),
      pendingRequest: z
        .strictObject({
          id: z.string(),
          kind: z.enum(EPayrollRequestKind),
          submittedAt: z.iso.datetime(),
          canWithdraw: z.boolean(),
        })
        .nullable(),
      lastRejectedRequest: z
        .strictObject({ submittedAt: z.iso.datetime(), reason: z.string() })
        .nullable(),
      canSubmitPayrollRequest: z.boolean(),
    }),
  ),
  roles: z.array(
    z.strictObject({
      companyId: z.string(),
      companyName: z.string(),
      role: z.enum(ECompanyRole),
      roleName: z.string(),
    }),
  ),
  // FIN-02 QT-80: the sources in use the user keeps.
  custodianOf: z.array(
    z.strictObject({ companyId: z.string(), companyName: z.string(), label: z.string() }),
  ),
  sessions: z.array(
    z.strictObject({
      id: z.string(),
      device: z.enum(ESessionDevice),
      browser: z.string().nullable(),
      ip: z.string().nullable(),
      startedAt: z.iso.datetime(),
      endsBy: z.iso.datetime(),
      isCurrent: z.boolean(),
    }),
  ),
});

const waitFor = async (isDone: () => boolean | Promise<boolean>): Promise<void> => {
  const deadline = Date.now() + 5000;
  while (!(await isDone())) {
    if (Date.now() > deadline) {
      throw new Error('Timed out waiting');
    }
    await new Promise((resolve) => {
      setTimeout(resolve, 20);
    });
  }
};

describe('FIN-01: change password and "my profile" (UC 4.2)', () => {
  let app: ITestApp;
  let hoanLong: IWorkingCompany;
  let mindra: IWorkingCompany;

  /** A user holding a role at Mindra, their default company. */
  const createMember = async (data: Parameters<typeof createUser>[1] = {}): Promise<User> => {
    const user = await createUser(app, { defaultCompanyId: mindra.id, ...data });
    await grantRole(app, user.id, mindra.id, CompanyRole.MANAGER);
    return user;
  };
  const open = async (
    user: User,
    { ip = IP, userAgent = COMPUTER_UA, password = PASSWORD } = {},
  ): Promise<string> => {
    const reply = await signIn(app, user.email, {
      ip,
      password,
      headers: { 'User-Agent': userAgent },
    });
    return loginResultSchema.parse(reply.data).accessToken;
  };
  const changePassword = (token: string, body: Record<string, unknown>, ip = IP): Promise<IReply> =>
    app.api.post('/auth/change-password', { token, body, ip });
  const change = (token: string, newPassword = NEW_PASSWORD, ip = IP): Promise<IReply> =>
    changePassword(token, { currentPassword: PASSWORD, newPassword }, ip);
  const getProfile = async (token: string) =>
    profileSchema.parse((await app.api.get('/me/profile', { token })).data);
  const saveProfile = (token: string, body: Record<string, unknown>): Promise<IReply> =>
    app.api.patch('/me/profile', { token, body });
  const endSession = (token: string, id: string): Promise<IReply> =>
    app.api.delete(`/me/sessions/${id}`, { token });
  const isOpen = async (token: string): Promise<boolean> =>
    (await app.api.get('/auth/me', { token })).status === 200;
  const counterOf = (ip = IP) => app.prisma.loginFailureCounter.findFirst({ where: { ip } });
  const auditOf = (objectId: string, action: EAuditAction = EAuditAction.Update) =>
    app.prisma.auditLog.findMany({ where: { objectId, action }, orderBy: { seq: 'asc' } });

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    app.outbox.length = 0;
    hoanLong = await createCompany(app, { code: 'HL', name: 'Hoàn Long' });
    mindra = await createCompany(app, { code: 'MDR', name: 'Mindra' });
  });

  afterAll(() => app.close());

  describe('changing the password', () => {
    it('H01 saves the new password, ends every session, logs it and mails the owner', async () => {
      const user = await createMember();
      const [first, second] = [await open(user), await open(user, { userAgent: PHONE_UA })];

      const reply = await change(first);

      expect(reply.status).toBe(204);
      expect(await isOpen(first)).toBe(false);
      expect(await isOpen(second)).toBe(false);
      const sessions = await app.prisma.session.findMany({ where: { userId: user.id } });
      expect(sessions.map((session) => session.endReason)).toEqual([
        SessionEndReason.PASSWORD_CHANGED,
        SessionEndReason.PASSWORD_CHANGED,
      ]);
      expect((await signIn(app, user.email, { ip: OTHER_IP })).status).toBe(401);
      expect((await signIn(app, user.email, { ip: OTHER_IP, password: NEW_PASSWORD })).status).toBe(
        200,
      );

      const [line] = await auditOf(user.id);
      expect(line).toMatchObject({
        actorId: user.id,
        objectType: EAuditObjectType.User,
        relatedCompanyIds: [mindra.id],
      });
      expect(JSON.stringify(line)).not.toContain(NEW_PASSWORD);
      expect(JSON.stringify(line)).not.toContain('argon2');

      await waitFor(() => app.outbox.some((mail) => mail.subject === PASSWORD_CHANGED_SUBJECT));
      const mail = app.outbox.find((sent) => sent.subject === PASSWORD_CHANGED_SUBJECT);
      expect(mail?.to).toBe(user.email);
      expect(mail?.text).toMatch(
        /^Mật khẩu Finny của bạn vừa được đổi lúc \d{2}:\d{2} \d{2}\/\d{2}\/\d{4}\. Nếu không phải bạn đổi, hãy báo ngay Tổng giám đốc$/,
      );
      const notice = await app.prisma.notificationOutbox.findFirstOrThrow();
      expect(JSON.stringify(notice.payload)).not.toContain(NEW_PASSWORD);
    });

    it('H02 H03 keeps someone with a temporary password out of the profile until it is changed', async () => {
      const user = await createMember({
        mustChangePassword: true,
        tempPasswordUntil: new Date(Date.now() + 3_600_000),
      });
      const token = await open(user);

      const refused = await app.api.get('/me/profile', { token });
      const changed = await change(token);
      const next = await open(user, { password: NEW_PASSWORD });

      expect(refused.code).toBe(EApiErrorCode.PasswordChangeRequired);
      expect(changed.status).toBe(204);
      expect(await app.prisma.user.findUniqueOrThrow({ where: { id: user.id } })).toMatchObject({
        mustChangePassword: false,
        tempPasswordUntil: null,
      });
      expect((await app.api.get('/me/profile', { token: next })).status).toBe(200);
    });

    it('E01 accepts a new password of 8 and of 128 characters', async () => {
      const user = await createMember();

      const shortest = await change(await open(user), 'abcdefg1');
      const longest = await changePassword(await open(user, { password: 'abcdefg1' }), {
        currentPassword: 'abcdefg1',
        newPassword: `${'a'.repeat(PASSWORD_MAX_LENGTH - 1)}1`,
      });

      expect(shortest.status).toBe(204);
      expect(longest.status).toBe(204);
    });

    it('R03 R06 refuses a new password outside the policy, and an empty field, without counting', async () => {
      const user = await createMember();
      const token = await open(user);
      const bodies = [
        { currentPassword: PASSWORD, newPassword: 'abcdef1' },
        { currentPassword: PASSWORD, newPassword: `${'a'.repeat(PASSWORD_MAX_LENGTH)}1` },
        { currentPassword: PASSWORD, newPassword: 'abcdefghij' },
        { currentPassword: PASSWORD, newPassword: '1234567890' },
        { currentPassword: '', newPassword: NEW_PASSWORD },
        { currentPassword: PASSWORD },
      ];

      const replies = [];
      for (const body of bodies) {
        replies.push(await changePassword(token, body));
      }

      expect(replies.map((reply) => reply.status)).toEqual(bodies.map(() => 400));
      expect((await counterOf())?.attempts ?? 0).toBe(0);
      expect((await signIn(app, user.email, { ip: OTHER_IP })).status).toBe(200);
      expect(await isOpen(token)).toBe(true);
    });

    it('R01 counts a wrong current password as a wrong login and changes nothing', async () => {
      const user = await createMember();
      const token = await open(user);

      const reply = await changePassword(token, { currentPassword: WRONG, newPassword: WRONG });

      expect(reply.status).toBe(403);
      expect(reply.code).toBe(EApiErrorCode.CurrentPasswordWrong);
      expect((await counterOf())?.attempts).toBe(1);
      expect(await isOpen(token)).toBe(true);
      expect((await signIn(app, user.email, { ip: OTHER_IP })).status).toBe(200);
    });

    it('R02 locks on the fifth wrong one and then checks nothing; the session stays open', async () => {
      const user = await createMember();
      const token = await open(user);

      const replies: IReply[] = [];
      for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
        replies.push(
          await changePassword(token, { currentPassword: WRONG, newPassword: NEW_PASSWORD }),
        );
      }
      const whileLocked = await change(token);

      const last = replies.pop();
      expect(new Set(replies.map((reply) => reply.code))).toEqual(
        new Set([EApiErrorCode.CurrentPasswordWrong]),
      );
      expect(last?.status).toBe(429);
      expect(last?.code).toBe(EApiErrorCode.LoginLockStarted);
      expect(loginLockErrorSchema.parse(last?.body).failedAttempts).toBe(MAX_ATTEMPTS);
      expect(whileLocked.code).toBe(EApiErrorCode.LoginLocked);
      expect(await isOpen(token)).toBe(true);
      expect((await signIn(app, user.email, { ip: OTHER_IP })).status).toBe(200);
    });

    it('E04 changes the password on the fifth try when that one is right', async () => {
      const user = await createMember();
      const token = await open(user);
      for (let attempt = 0; attempt < MAX_ATTEMPTS - 1; attempt += 1) {
        await changePassword(token, { currentPassword: WRONG, newPassword: NEW_PASSWORD });
      }

      const reply = await change(token);

      expect(reply.status).toBe(204);
      expect((await counterOf())?.lockedUntil ?? null).toBeNull();
    });

    it('R05 refuses a new password equal to the current one, without counting it', async () => {
      const user = await createMember();
      const token = await open(user);

      const reply = await change(token, PASSWORD);

      expect(reply.status).toBe(400);
      expect(reply.code).toBe(EApiErrorCode.NewPasswordSameAsCurrent);
      expect((await counterOf())?.attempts ?? 0).toBe(0);
      expect(await isOpen(token)).toBe(true);
    });

    it('E02 lets one of two changes at the same moment win', async () => {
      const user = await createMember();
      const [first, second] = [await open(user), await open(user)];
      const candidates = ['First-passw0rd', 'Second-passw0rd'];

      const replies = await Promise.all([
        change(first, candidates[0]),
        change(second, candidates[1]),
      ]);

      const winners = replies.filter((reply) => reply.status === 204);
      expect(winners).toHaveLength(1);
      const works = await Promise.all(
        candidates.map(async (password) => {
          const reply = await signIn(app, user.email, { ip: OTHER_IP, password });
          return reply.status === 200;
        }),
      );
      expect(works).toEqual(replies.map((reply) => reply.status === 204));
      expect(await auditOf(user.id)).toHaveLength(1);
    });

    it('E03 leaves no session open when a login with the old password runs at the same moment', async () => {
      const user = await createMember();
      const token = await open(user);

      for (let round = 0; round < 3; round += 1) {
        const password = round === 0 ? PASSWORD : `Round-${round}-passw0rd`;
        const next = `Round-${round + 1}-passw0rd`;
        const current = round === 0 ? token : await open(user, { password });
        await Promise.all([
          changePassword(current, { currentPassword: password, newPassword: next }),
          signIn(app, user.email, { ip: OTHER_IP, password }),
        ]);
        expect(await app.prisma.session.count({ where: { userId: user.id, endedAt: null } })).toBe(
          0,
        );
        expect((await signIn(app, user.email, { ip: OTHER_IP, password })).status).toBe(401);
      }
      expect(
        (await signIn(app, user.email, { ip: OTHER_IP, password: 'Round-3-passw0rd' })).status,
      ).toBe(200);
    });
  });

  describe('my profile', () => {
    it('H04 H06 H09 shows the account, the employee records, the roles and the open sessions', async () => {
      const user = await createUser(app, {
        name: 'Trưởng bộ phận QC',
        phone: '0912 345 678',
        defaultCompanyId: mindra.id,
      });
      await grantRole(app, user.id, mindra.id, CompanyRole.MANAGER);
      await grantRole(app, user.id, hoanLong.id, CompanyRole.REPORT_VIEWER);
      const department = await app.prisma.department.create({
        data: { companyId: mindra.id, code: 'QC', name: 'Bộ phận QC' },
      });
      await app.prisma.employee.create({
        data: {
          companyId: mindra.id,
          userId: user.id,
          code: 'NV01',
          fullName: user.name,
          departmentId: department.id,
          jobTitle: 'Trưởng bộ phận QC',
        },
      });
      await app.prisma.department.update({
        where: { id: department.id },
        data: { headUserId: user.id },
      });
      const computer = await open(user);
      await open(user, { userAgent: PHONE_UA, ip: OTHER_IP });

      const profile = await getProfile(computer);

      expect(profile).toMatchObject({
        email: user.email,
        name: 'Trưởng bộ phận QC',
        phone: '0912 345 678',
        defaultCompanyId: mindra.id,
      });
      expect(profile.selectableCompanies.map((company) => company.code)).toEqual(['HL', 'MDR']);
      expect(profile.employments).toEqual([
        {
          companyId: mindra.id,
          companyName: 'Mindra',
          departmentName: 'Bộ phận QC',
          jobTitle: 'Trưởng bộ phận QC',
          headOf: ['Bộ phận QC'],
          resignationDate: null,
        },
      ]);
      expect(profile.roles.map(({ companyName, role }) => [companyName, role])).toEqual([
        ['Hoàn Long', ECompanyRole.ReportViewer],
        ['Mindra', ECompanyRole.Manager],
      ]);
      expect(profile.roles.every((role) => role.roleName.length > 0)).toBe(true);
      expect(
        profile.sessions.map(({ device, browser, ip, isCurrent }) => ({
          device,
          browser,
          ip,
          isCurrent,
        })),
      ).toEqual([
        { device: ESessionDevice.Computer, browser: 'Chrome', ip: IP, isCurrent: true },
        { device: ESessionDevice.Phone, browser: 'Safari', ip: OTHER_IP, isCurrent: false },
      ]);
      const [current] = profile.sessions;
      const hours = Number(process.env.SESSION_MAX_HOURS ?? 12);
      expect(Date.parse(current?.endsBy ?? '') - Date.parse(current?.startedAt ?? '')).toBe(
        hours * 3_600_000,
      );
    });

    it('H05 shows the successful login before the one in use, or none', async () => {
      const user = await createMember();
      const first = await open(user);
      const before = await app.prisma.loginAttempt.findFirstOrThrow({
        where: { userId: user.id },
      });
      await signIn(app, user.email, { ip: IP, password: WRONG });
      const second = await open(user);

      expect((await getProfile(first)).previousLoginAt).toBeNull();
      expect((await getProfile(second)).previousLoginAt).toBe(before.attemptedAt.toISOString());
    });

    it('H09 needs no role at all', async () => {
      const user = await createUser(app);
      const token = await open(user);

      const profile = await getProfile(token);

      expect(profile).toMatchObject({ roles: [], employments: [], selectableCompanies: [] });
      expect((await change(token)).status).toBe(204);
    });

    it('H07 E06 saves the phone number and the default company, with an audit line', async () => {
      const user = await createMember({ phone: '0900' });
      await grantRole(app, user.id, hoanLong.id);
      const token = await open(user);

      const reply = await saveProfile(token, {
        phone: ' 0912 345 678 ',
        defaultCompanyId: hoanLong.id,
      });
      const longest = await saveProfile(token, {
        phone: '0'.repeat(30),
        defaultCompanyId: hoanLong.id,
      });
      const empty = await saveProfile(token, { phone: '', defaultCompanyId: hoanLong.id });

      expect(reply.status).toBe(200);
      expect(profileSchema.parse(reply.data)).toMatchObject({
        phone: '0912 345 678',
        defaultCompanyId: hoanLong.id,
      });
      expect(longest.status).toBe(200);
      expect(profileSchema.parse(empty.data).phone).toBeNull();
      const [line] = await auditOf(user.id);
      expect(line).toMatchObject({
        actorId: user.id,
        before: { phone: '0900', defaultCompanyId: mindra.id },
        after: { phone: '0912 345 678', defaultCompanyId: hoanLong.id },
      });
    });

    it('E05 shows a default company that no longer counts as empty, and still saves', async () => {
      const user = await createUser(app, { defaultCompanyId: hoanLong.id });
      await grantRole(app, user.id, mindra.id);
      const token = await open(user);

      const shown = await getProfile(token);
      const saved = await saveProfile(token, { phone: '0912', defaultCompanyId: null });

      expect(shown.defaultCompanyId).toBeNull();
      expect(profileSchema.parse(saved.data)).toMatchObject({
        phone: '0912',
        defaultCompanyId: null,
      });
    });

    it('H20 H21 clears a valid default company; the next login opens the first active one by code (TASK-1369)', async () => {
      const user = await createMember({ phone: '0900' });
      await grantRole(app, user.id, hoanLong.id);
      const inactive = await createCompany(app, { code: 'AAA', status: ECompanyStatus.Inactive });
      await grantRole(app, user.id, inactive.id);
      const token = await open(user);
      const activeCompanyOf = async (accessToken: string) =>
        sessionUserSchema.parse((await app.api.get('/auth/me', { token: accessToken })).data)
          .activeCompany;
      expect(await activeCompanyOf(token)).toEqual(mindra);

      const saved = await saveProfile(token, { phone: '0900', defaultCompanyId: null });

      expect(saved.status).toBe(200);
      expect(profileSchema.parse(saved.data)).toMatchObject({
        phone: '0900',
        defaultCompanyId: null,
      });
      expect((await getProfile(token)).defaultCompanyId).toBeNull();
      const lines = await auditOf(user.id);
      expect(lines).toHaveLength(1);
      expect(lines[0]).toMatchObject({
        actorId: user.id,
        before: { defaultCompanyId: mindra.id },
        after: { defaultCompanyId: null },
      });
      // The session in use stays at the company it works in.
      expect(await activeCompanyOf(token)).toEqual(mindra);

      expect((await app.api.post('/auth/logout', { token })).status).toBe(204);
      const next = loginResultSchema.parse((await signIn(app, user.email, { ip: IP })).data);

      expect(next.user.activeCompany).toEqual(hoanLong);
      expect(next.notice).toBeNull();
    });

    it('R07 refuses a phone number with other characters or more than 30 of them', async () => {
      const user = await createMember({ phone: '0900' });
      const token = await open(user);

      const replies = await Promise.all(
        ['0912-345-678', '+84912345678', '0912a', '0'.repeat(31)].map((phone) =>
          saveProfile(token, { phone, defaultCompanyId: mindra.id }),
        ),
      );

      expect(replies.map((reply) => reply.status)).toEqual([400, 400, 400, 400]);
      expect((await getProfile(token)).phone).toBe('0900');
    });

    it('R08 refuses a default company without a role there, or one that is inactive', async () => {
      const user = await createMember({ phone: '0900' });
      const inactive = await createCompany(app, { status: ECompanyStatus.Inactive });
      await grantRole(app, user.id, inactive.id);
      const token = await open(user);

      const replies = [
        await saveProfile(token, { phone: '0911', defaultCompanyId: hoanLong.id }),
        await saveProfile(token, { phone: '0911', defaultCompanyId: inactive.id }),
      ];

      expect(replies.map((reply) => [reply.status, reply.code])).toEqual([
        [409, EApiErrorCode.DefaultCompanyNotAllowed],
        [409, EApiErrorCode.DefaultCompanyNotAllowed],
      ]);
      expect(await getProfile(token)).toMatchObject({
        phone: '0900',
        defaultCompanyId: mindra.id,
      });
      expect(await auditOf(user.id)).toHaveLength(0);
    });
  });

  describe('ending one of my other sessions', () => {
    it('H08 ends that session only, and logs it', async () => {
      const user = await createMember();
      const [first, second] = [await open(user), await open(user, { userAgent: PHONE_UA })];
      const other = (await getProfile(first)).sessions.find((session) => !session.isCurrent);

      const reply = await endSession(first, other?.id ?? '');

      expect(reply.status).toBe(204);
      expect(await isOpen(second)).toBe(false);
      expect(await isOpen(first)).toBe(true);
      expect(
        await app.prisma.session.findUniqueOrThrow({ where: { id: other?.id } }),
      ).toMatchObject({ endReason: SessionEndReason.ENDED_BY_SELF, endedById: user.id });
      expect((await getProfile(first)).sessions).toHaveLength(1);
      const [line] = await auditOf(other?.id ?? '');
      expect(line).toMatchObject({ actorId: user.id, objectType: EAuditObjectType.Session });
    });

    it("R09 answers the same for someone else's session and for one that does not exist", async () => {
      const [user, stranger] = [await createMember(), await createMember()];
      const token = await open(user);
      const theirs = await open(stranger);
      const session = await app.prisma.session.findFirstOrThrow({
        where: { userId: stranger.id },
      });

      const replies = [
        await endSession(token, session.id),
        await endSession(token, '6f1c1e0e-58a5-4c8f-9a43-0f6f1a2b3c4d'),
      ];

      expect(replies.map((reply) => [reply.status, reply.code])).toEqual([
        [404, EApiErrorCode.SessionNotFound],
        [404, EApiErrorCode.SessionNotFound],
      ]);
      expect(await isOpen(theirs)).toBe(true);
    });

    it('R10 does not end the session in use this way', async () => {
      const user = await createMember();
      const token = await open(user);
      const [current] = (await getProfile(token)).sessions;

      const reply = await endSession(token, current?.id ?? '');

      expect([reply.status, reply.code]).toEqual([409, EApiErrorCode.CannotEndCurrentSession]);
      expect(await isOpen(token)).toBe(true);
    });
  });
});
