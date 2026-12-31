import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditRejectionReason,
  ECompanyRole,
  EPermissionAction,
  EUserAccountStatus,
  composePermissionCode,
  USER_LIST_PAGE_SIZE,
} from '@finny/shared';
import { CompanyRole, OutboxStatus, User, UserStatus } from '@prisma/client';
import { z } from 'zod';
import { LoginAttemptsService } from '../src/modules/auth/login-attempts.service';
import {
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
  createdUserSchema,
  pageMetaSchema,
  userDetailSchema,
  userListFiltersSchema,
  userListItemSchema,
} from './support/schemas';
import { TEMP_PASSWORD_TEXT } from './support/temporary-password-mail';

const MAX_ATTEMPTS = Number(process.env.LOGIN_MAX_ATTEMPTS);
const HOUR = 3_600_000;
const ADMIN_IP = '203.0.113.60';
const USER_IP = '203.0.113.61';
const WRONG = 'Wrong-passw0rd';
const TIME = String.raw`\d{2}:\d{2} \d{2}\/\d{2}\/\d{4}`;
const TEMP_PASSWORD_SUBJECT = 'Finny: mật khẩu tạm';
const CONTROL_SUBJECT = 'Finny: thông báo kiểm soát';
const NEW_PERSON = { email: 'kiemtoan@example.vn', name: 'Kiểm toán viên', phone: '0912 345 678' };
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
};

const pageSchema = z.strictObject({
  success: z.literal(true),
  data: z.array(userListItemSchema),
  meta: pageMetaSchema,
});
const validationErrorSchema = z.looseObject({ errors: z.array(z.string()) });

describe('FIN-01 UC 4.4: the list of users and adding one', () => {
  let app: ITestApp;
  let group: IGroup;
  let admin: User;
  let qc: User;
  let hr: User;
  let ceo: User;
  let director: User;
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
  /** Mails go out after the answer: this waits until none is left waiting. */
  const settled = (): Promise<void> =>
    waitFor(
      async () =>
        (await app.prisma.notificationOutbox.count({ where: { status: OutboxStatus.PENDING } })) ===
        0,
    );
  const list = async (session: ISession, query = '') =>
    pageSchema.parse((await app.api.get(`/users${query}`, { token: session.token })).body);
  const namesOf = async (session: ISession, query = ''): Promise<string[]> =>
    (await list(session, query)).data.map((user) => user.name);
  const getDetail = (session: ISession, id: string): Promise<IReply> =>
    app.api.get(`/users/${id}`, { token: session.token });
  const detailOf = async (session: ISession, id: string) =>
    userDetailSchema.parse((await getDetail(session, id)).data);
  const create = (session: ISession, body: object): Promise<IReply> =>
    app.api.post('/users', { ...session, body, ip: ADMIN_IP });
  const edit = (
    session: ISession,
    id: string,
    body: object,
    confirmPassword?: string,
  ): Promise<IReply> =>
    app.api.patch(`/users/${id}`, { ...session, body, confirmPassword, ip: ADMIN_IP });
  /** The form as the page would send it back, with some fields changed. */
  const formOf = async (session: ISession, id: string, changes: object = {}) => {
    const { email, name, phone, defaultCompanyId, updatedAt } = await detailOf(session, id);
    return { email, name, phone, defaultCompanyId, updatedAt, ...changes };
  };
  const reissue = (session: ISession, id: string, confirmPassword?: string): Promise<IReply> =>
    app.api.post(`/users/${id}/temporary-password`, { ...session, confirmPassword, ip: ADMIN_IP });
  const failLogins = async (email: string, ip: string, times = MAX_ATTEMPTS): Promise<void> => {
    for (let attempt = 0; attempt < times; attempt += 1) {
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
  const errorsOf = (reply: IReply): string[] => validationErrorSchema.parse(reply.body).errors;

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    app.refusedAddresses.clear();
    group = await setUpGroup(app);
    ({
      administrator: admin,
      qcHead: qc,
      hrHead: hr,
      ceoHoanLong: ceo,
      directorMindra: director,
    } = group.people);
    qt = await openSession(app, admin.email, { ip: ADMIN_IP });
  });

  afterEach(() => settled());

  afterAll(() => app.close());

  describe('when the audit line cannot be written (FIN-21 UC 4.1 step 6a)', () => {
    const breakAuditLog = async (): Promise<void> => {
      await app.prisma.$executeRaw`
        CREATE OR REPLACE FUNCTION e2e_refuse_audit_line() RETURNS trigger AS $$
        BEGIN RAISE EXCEPTION 'audit log unavailable'; END $$ LANGUAGE plpgsql`;
      await app.prisma.$executeRaw`
        CREATE TRIGGER e2e_refuse_audit_line BEFORE INSERT ON audit_logs
        FOR EACH ROW EXECUTE FUNCTION e2e_refuse_audit_line()`;
    };
    const repairAuditLog = async (): Promise<void> => {
      await app.prisma.$executeRaw`DROP TRIGGER IF EXISTS e2e_refuse_audit_line ON audit_logs`;
      await app.prisma.$executeRaw`DROP FUNCTION IF EXISTS e2e_refuse_audit_line()`;
    };

    afterEach(repairAuditLog);

    it('H10 saves nothing and answers AUDIT_LOG_WRITE_FAILED', async () => {
      const form = await formOf(qt, qc.id, { phone: '0999 000 111' });
      const notices = await app.prisma.notificationOutbox.count();
      await breakAuditLog();

      const reply = await edit(qt, qc.id, form);

      expect(reply.status).toBe(500);
      expect(reply.code).toBe(EApiErrorCode.AuditLogWriteFailed);
      expect((await reload(qc)).phone).toBe(qc.phone);
      expect(await app.prisma.notificationOutbox.count()).toBe(notices);
    });
  });

  describe('the list (Bảng 3.8)', () => {
    it('H01 lists the users of the working company by name, 50 to a page, with department, roles and status', async () => {
      const page = await list(qt);

      expect(page.meta).toEqual({ page: 1, limit: USER_LIST_PAGE_SIZE, total: 7, totalPages: 1 });
      expect(page.data.map((user) => user.name)).toEqual([
        'Giám đốc Mindra',
        'Kế toán trưởng',
        'Quản trị viên',
        'Trưởng bộ phận chiến lược',
        'Trưởng bộ phận kinh doanh',
        'Trưởng bộ phận nhân sự',
        'Trưởng bộ phận QC',
      ]);
      const row = page.data.find((user) => user.id === qc.id);
      expect(row).toMatchObject({
        email: 'qc@mindra.vn',
        departmentName: 'Bộ phận QC',
        status: EUserAccountStatus.Active,
        lastLoginAt: null,
      });
      expect(row?.roles.map((role) => role.roleName).sort()).toEqual([
        'Người lập phiếu',
        'Quản lý',
      ]);
      // No employee record at Mindra: no department there (QT-19 c).
      expect(page.data.find((user) => user.id === hr.id)?.departmentName).toBeNull();
      expect(page.data.find((user) => user.id === admin.id)?.lastLoginAt).not.toBeNull();
      // The user page names the same department, and the job title of that employee record.
      expect(await detailOf(qt, qc.id)).toMatchObject({
        departmentName: 'Bộ phận QC',
        jobTitle: null,
        temporaryLocks: [],
        resignations: [],
      });
    });

    it('H66 sorts the whole list by name either way, in Vietnamese order, within the filters and pages (TASK-1569)', async () => {
      // Đ comes after D, and Ă, Â after A: the order of the Vietnamese alphabet, not of the bytes.
      const ordered = [
        'An',
        'Ăn',
        'Ân',
        'Dương',
        'Đặng',
        'Em',
        'Oanh',
        'Ông',
        'Ơn',
        'Uyên',
        'Ứng',
        'Yến',
      ];
      for (const [index, name] of [...ordered].reverse().entries()) {
        const { id } = await createUser(app, {
          name: `${name} xếp`,
          email: `xep${index}@example.vn`,
        });
        await grantRole(app, id, group.mindra.id, CompanyRole.REQUESTER);
      }
      const sorted = ordered.map((name) => `${name} xếp`);

      expect(await namesOf(qt, '?q=xep')).toEqual(sorted);
      expect(await namesOf(qt, '?q=xep&sortDirection=asc')).toEqual(sorted);
      expect(await namesOf(qt, '?q=xep&sortDirection=desc')).toEqual([...sorted].reverse());
      const role = `role=${ECompanyRole.Requester}`;
      const second = await list(qt, `?q=xep&${role}&sortDirection=desc&limit=4&page=2`);
      expect(second.data.map(({ name }) => name)).toEqual([...sorted].reverse().slice(4, 8));
      expect(second.meta).toEqual({ page: 2, limit: 4, total: 12, totalPages: 3 });
      expect((await app.api.get('/users?sortDirection=up', { token: qt.token })).status).toBe(400);
    });

    it('H58, E49 gives the end of a temporary password while it waits to be used, past or not', async () => {
      const past = new Date(Date.now() - HOUR);
      const coming = new Date(Date.now() + HOUR);
      const waiting = { mustChangePassword: true, tempPasswordUntil: past };
      await app.prisma.user.update({ where: { id: qc.id }, data: waiting });
      await app.prisma.user.update({
        where: { id: hr.id },
        data: { ...waiting, tempPasswordUntil: coming, lastLoginAt: past },
      });
      await app.prisma.user.update({
        where: { id: group.people.strategyHead.id },
        data: { ...waiting, status: UserStatus.LOCKED },
      });

      const { data } = await list(qt);
      const endOf = (id: string) => data.find((user) => user.id === id)?.temporaryPasswordUntil;

      expect(endOf(qc.id)).toBe(past.toISOString());
      // Someone who logged in before and got a new temporary password since.
      expect(endOf(hr.id)).toBe(coming.toISOString());
      expect(endOf(group.people.strategyHead.id)).toBeNull();
      expect(endOf(admin.id)).toBeNull();
    });

    it('H01 sorts names the Vietnamese way, whatever their case, and pages through them', async () => {
      for (const name of ['Đỗ Văn Ân', 'an Bình', 'Ánh Dương', 'Zalo']) {
        const user = await createUser(app, { name });
        await grantRole(app, user.id, group.mindra.id, CompanyRole.REQUESTER);
      }

      const names = await namesOf(qt);
      const second = await list(qt, '?limit=4&page=2');

      expect(names.slice(0, 3)).toEqual(['an Bình', 'Ánh Dương', 'Đỗ Văn Ân']);
      expect(names.at(-1)).toBe('Zalo');
      expect(second.meta).toEqual({ page: 2, limit: 4, total: 11, totalPages: 3 });
      expect(second.data.map((user) => user.name)).toEqual(names.slice(4, 8));
    });

    it('H01 refuses a page larger than 50 rows', async () => {
      const reply = await app.api.get('/users?limit=51', { token: qt.token });

      expect(reply.status).toBe(400);
      expect(reply.code).toBe(EApiErrorCode.ValidationFailed);
    });

    it('H02 finds names without regard to accents or case, and emails by a part', async () => {
      for (const name of ['Nguyễn Văn Thành', 'Trần THANH Tâm']) {
        const user = await createUser(app, { name });
        await grantRole(app, user.id, group.mindra.id, CompanyRole.REQUESTER);
      }

      expect(await namesOf(qt, '?q=thanh')).toEqual(['Nguyễn Văn Thành', 'Trần THANH Tâm']);
      expect(await namesOf(qt, `?q=${encodeURIComponent('THÀNH')}`)).toEqual([
        'Nguyễn Văn Thành',
        'Trần THANH Tâm',
      ]);
      expect(await namesOf(qt, `?q=${encodeURIComponent('  qc@MIN ')}`)).toEqual([
        'Trưởng bộ phận QC',
      ]);
      // What is typed is text, not a pattern.
      expect(await namesOf(qt, '?q=%25')).toEqual([]);
      expect(await namesOf(qt, '?q=_')).toEqual([]);
    });

    it('H02 narrows by department, role and status, and answers an empty page when nothing matches', async () => {
      const department = await app.prisma.department.findFirstOrThrow({
        where: { companyId: group.mindra.id, name: 'Bộ phận QC' },
      });
      await app.prisma.user.update({
        where: { id: group.people.strategyHead.id },
        data: { status: UserStatus.LOCKED },
      });
      await failLogins(qc.email, USER_IP);

      expect(await namesOf(qt, `?departmentId=${department.id}`)).toEqual(['Trưởng bộ phận QC']);
      expect(await namesOf(qt, `?role=${ECompanyRole.Hr}`)).toEqual(['Trưởng bộ phận nhân sự']);
      expect(await namesOf(qt, `?status=${EUserAccountStatus.Locked}`)).toEqual([
        'Trưởng bộ phận chiến lược',
      ]);
      expect(await namesOf(qt, `?status=${EUserAccountStatus.TempLocked}`)).toEqual([
        'Trưởng bộ phận QC',
      ]);
      expect(await namesOf(qt, `?status=${EUserAccountStatus.Active}`)).toHaveLength(5);
      expect(
        await namesOf(qt, `?role=${ECompanyRole.Manager}&status=${EUserAccountStatus.Locked}`),
      ).toEqual(['Trưởng bộ phận chiến lược']);
      // A role held at Hoàn Long only does not count at Mindra.
      expect(await namesOf(qt, `?role=${ECompanyRole.Manager}&q=kinh`)).toEqual([]);
      const nothing = await list(qt, '?q=khong-co-ai');
      expect(nothing.data).toEqual([]);
      expect(nothing.meta.total).toBe(0);
      const bad = await app.api.get('/users?status=GONE&role=KING&departmentId=1', {
        token: qt.token,
      });
      expect(bad.status).toBe(400);
    });

    it('H02 offers the departments of the working company and the nine roles as filters', async () => {
      const reply = await app.api.get('/users/filters', { token: qt.token });

      const filters = userListFiltersSchema.parse(reply.data);
      expect(filters.departments.map((department) => department.name)).toEqual([
        'Ban Giám đốc',
        'Bộ phận Chiến lược',
        'Bộ phận Phát triển',
        'Bộ phận QC',
      ]);
      expect(filters.roles).toHaveLength(9);
      expect(filters.roles).toContainEqual({ role: ECompanyRole.Hr, roleName: 'Nhân sự' });
    });

    it('H03 shows who holds a role at the working company and who holds none anywhere', async () => {
      const roleless = await createUser(app, { name: 'Chưa có vai trò' });
      const atHoanLong = await openSession(app, admin.email, {
        ip: ADMIN_IP,
        companyId: group.hoanLong.id,
      });

      const [mindra, hoanLong] = [await list(qt), await list(atHoanLong)];

      const emailsAt = (page: typeof mindra): string[] => page.data.map((user) => user.email);
      expect(emailsAt(mindra)).not.toContain(ceo.email);
      expect(emailsAt(mindra)).toContain(roleless.email);
      expect(emailsAt(hoanLong)).toContain(roleless.email);
      expect(emailsAt(hoanLong)).toContain(ceo.email);
      expect(emailsAt(hoanLong)).not.toContain(qc.email);
      // One account for both companies, under one email (UC 4.4, kiểm thêm 1).
      const sales = group.people.salesHead;
      expect(mindra.data.filter((user) => user.email === sales.email)).toHaveLength(1);
      expect(hoanLong.data.find((user) => user.email === sales.email)?.id).toBe(sales.id);
      expect(mindra.data.find((user) => user.id === sales.id)?.departmentName).toBeNull();
      expect(hoanLong.data.find((user) => user.id === sales.id)?.departmentName).toBe(
        'Bộ phận Kinh doanh',
      );
    });

    it('H19 shows a director the administrators of every company, and opens them read-only', async () => {
      const strategy = group.people.strategyHead;
      await grantRole(app, strategy.id, group.mindra.id, CompanyRole.COMPANY_ADMIN);
      const tgd = await openSession(app, ceo.email);

      const names = await namesOf(tgd);
      const detail = await detailOf(tgd, strategy.id);

      // Works at Hoàn Long, where the strategy head holds nothing.
      expect(names).toContain('Trưởng bộ phận chiến lược');
      expect(names).not.toContain('Trưởng bộ phận QC');
      expect(detail.actions).toEqual({ ...NO_ACTIONS, canEmergencyLock: true });
      expect(detail.roles.map((role) => role.role)).toContain(ECompanyRole.CompanyAdmin);
      // Someone of another company who is no administrator stays out of reach.
      expect((await getDetail(tgd, qc.id)).status).toBe(403);
      // An administrator who is no director lists nobody extra. The page of someone holding a
      // role at another company where the administrator holds the View cell opens read-only, as
      // the role blocks and the access review show that person (UC 4.9 step 1, UC 4.12 step 4).
      const atHoanLong = await openSession(app, admin.email, { companyId: group.hoanLong.id });
      expect(await namesOf(atHoanLong)).not.toContain('Trưởng bộ phận chiến lược');
      expect((await detailOf(atHoanLong, strategy.id)).actions).toEqual(NO_ACTIONS);
    });

    it('R54 refuses the page of someone who works only where the caller holds no role, and logs it (TASK-1552)', async () => {
      const tgd = await openSession(app, ceo.email);

      const reply = await getDetail(tgd, qc.id);

      expect([reply.status, reply.code]).toEqual([403, EApiErrorCode.PermissionDenied]);
      expect(JSON.stringify(reply.body)).not.toContain(qc.name);
      const logged = await rejections();
      expect(logged.map((line) => line.after)).toEqual([
        {
          path: `/api/v1/users/${qc.id}`,
          attempted: 'FIN-01.view',
          reason: EAuditRejectionReason.MissingPermission,
        },
      ]);
      // An account that never was is not found, and logs nothing.
      expect((await getDetail(tgd, '6f0c4b06-6f0e-4b53-9d0c-2f5b7a1f8f11')).status).toBe(404);
      expect(await rejections()).toHaveLength(1);
      // A role there, whatever it opens, keeps the page not found.
      await grantRole(app, ceo.id, group.mindra.id, CompanyRole.REQUESTER);
      const again = await openSession(app, ceo.email, { companyId: group.hoanLong.id });
      expect((await getDetail(again, qc.id)).status).toBe(404);
    });

    it('H19, H41 lets an active director without the View cell list and open the administrators, and nobody else (QT-10a)', async () => {
      await app.prisma.rolePermission.deleteMany({
        where: {
          role: CompanyRole.CEO,
          permissionCode: composePermissionCode(EAuditModule.Fin01, EPermissionAction.View),
        },
      });
      const tgd = await openSession(app, ceo.email);

      expect((await detailOf(tgd, admin.id)).actions).toEqual({
        ...NO_ACTIONS,
        canEmergencyLock: true,
      });
      expect((await getDetail(tgd, hr.id)).code).toBe(EApiErrorCode.PermissionDenied);
      expect(await namesOf(tgd)).toEqual([admin.name]);
      const filters = await app.api.get('/users/filters', { token: tgd.token });
      expect(userListFiltersSchema.parse(filters.data)).toEqual({
        departments: [],
        roles: [{ role: ECompanyRole.CompanyAdmin, roleName: 'Quản trị' }],
      });
      expect((await getDetail(tgd, '6f0c4b06-6f0e-4b53-9d0c-2f5b7a1f8f11')).status).toBe(403);
    });

    it('R15 refuses the list, the filters and a user page without the View cell, and logs it', async () => {
      const outsider = await openSession(app, qc.email);

      const replies = [
        await app.api.get('/users', { token: outsider.token }),
        await app.api.get('/users/filters', { token: outsider.token }),
        await getDetail(outsider, admin.id),
      ];

      expect(replies.map((reply) => reply.code)).toEqual(
        replies.map(() => EApiErrorCode.PermissionDenied),
      );
      const logged = await rejections();
      expect(logged).toHaveLength(3);
      expect(logged.map((line) => line.after)).toContainEqual({
        path: `/api/v1/users/${admin.id}`,
        attempted: 'FIN-01.view',
        reason: EAuditRejectionReason.MissingPermission,
      });
    });

    it('R14 lets a director with only the View cell look, and logs every write as refused (QT-31.3)', async () => {
      const tgd = await openSession(app, ceo.email);
      const target = group.people.salesHead;

      expect((await list(tgd)).data.length).toBeGreaterThan(0);
      expect((await detailOf(tgd, target.id)).actions).toEqual(NO_ACTIONS);
      const writes = [
        await create(tgd, NEW_PERSON),
        await edit(tgd, target.id, await formOf(tgd, target.id, { name: 'Khác' })),
        await reissue(tgd, target.id, PASSWORD),
        await app.api.post(`/users/${target.id}/lock`, tgd),
        await app.api.post(`/users/${target.id}/unlock`, { ...tgd, confirmPassword: PASSWORD }),
        await app.api.delete(`/users/${target.id}/temporary-lock`, tgd),
      ];

      expect(writes.map((reply) => reply.code)).toEqual(
        writes.map(() => EApiErrorCode.PermissionDenied),
      );
      expect(
        (await rejections()).map((line) => (line.after as { attempted: string }).attempted),
      ).toEqual([
        'FIN-01.create',
        'FIN-01.update',
        'FIN-01.update',
        'FIN-01.delete',
        'FIN-01.delete',
        'FIN-01.delete',
      ]);
      expect(await app.prisma.user.count()).toBe(8);
      expect((await reload(target)).name).toBe(target.name);
    });
  });

  describe('adding a user (sequence diagram 5)', () => {
    it('H04 creates the account, mails a temporary password, tells the director of Hoàn Long and logs it', async () => {
      const before = Date.now();

      const reply = await create(qt, NEW_PERSON);

      expect(reply.status).toBe(201);
      const created = createdUserSchema.parse(reply.data);
      const stored = await app.prisma.user.findUniqueOrThrow({
        where: { email: NEW_PERSON.email },
      });
      expect(stored).toMatchObject({
        id: created.id,
        name: NEW_PERSON.name,
        phone: NEW_PERSON.phone,
        status: UserStatus.ACTIVE,
        mustChangePassword: true,
        defaultCompanyId: null,
        lastLoginAt: null,
      });
      expect(created).toMatchObject({
        email: NEW_PERSON.email,
        name: NEW_PERSON.name,
        isMailed: true,
      });
      expect(created.validUntil).toBe(stored.tempPasswordUntil?.toISOString());
      const validFor = (stored.tempPasswordUntil?.getTime() ?? 0) - before;
      expect(validFor).toBeGreaterThanOrEqual(24 * HOUR);
      expect(validFor).toBeLessThan(24 * HOUR + 30_000);

      const password = mailedPassword(NEW_PERSON.email);
      expect(mailsTo(NEW_PERSON.email, TEMP_PASSWORD_SUBJECT)).toHaveLength(1);
      expect(mailsTo(NEW_PERSON.email, TEMP_PASSWORD_SUBJECT)[0]?.text).toMatch(TEMP_PASSWORD_TEXT);
      expect(JSON.stringify(reply.body)).not.toContain(password);

      await waitFor(() => mailsTo(ceo.email, CONTROL_SUBJECT).length === 1);
      expect(mailsTo(ceo.email, CONTROL_SUBJECT)[0]?.text).toMatch(
        new RegExp(
          `^Quản trị viên vừa tạo tài khoản kiemtoan@example\\.vn cho Kiểm toán viên lúc ${TIME}\\. Hãy xem lại nếu việc này không theo chỉ đạo$`,
        ),
      );
      await settled();
      expect(mailsTo(director.email, CONTROL_SUBJECT)).toHaveLength(0);

      const [line] = await auditOf(created.id, EAuditAction.Create);
      expect(line).toMatchObject({
        actorId: admin.id,
        module: EAuditModule.Fin01,
        companyId: null,
        relatedCompanyIds: [],
        before: null,
      });
      expect(line?.after).toMatchObject({
        email: NEW_PERSON.email,
        name: NEW_PERSON.name,
        phone: NEW_PERSON.phone,
        mustChangePassword: true,
      });
      const everything = JSON.stringify([
        await app.prisma.auditLog.findMany(),
        await app.prisma.notificationOutbox.findMany(),
      ]);
      expect(everything).not.toContain(password);
      expect(everything).not.toContain('passwordHash');
    });

    it('H04 has no field for a department, a company, a role or a password chosen by the administrator', async () => {
      for (const extra of [
        { departmentId: 'x' },
        { companyId: group.mindra.id },
        { role: 'ADMIN' },
        { password: 'Passw0rd!chosen' },
        { defaultCompanyId: group.mindra.id },
      ]) {
        const reply = await create(qt, { ...NEW_PERSON, ...extra });

        expect(reply.code).toBe(EApiErrorCode.ValidationFailed);
      }
      expect(await app.prisma.user.count()).toBe(8);
    });

    it('H04 tells the directors of the other companies when Hoàn Long has no active director (FIN-04 QT-35 b)', async () => {
      await app.prisma.user.update({ where: { id: ceo.id }, data: { status: UserStatus.LOCKED } });

      await create(qt, NEW_PERSON);
      await settled();

      expect(mailsTo(ceo.email, CONTROL_SUBJECT)).toEqual([]);
      expect(mailsTo(director.email, CONTROL_SUBJECT)).toHaveLength(1);
      expect(mailsTo(director.email, CONTROL_SUBJECT)[0]?.text).toContain(
        'vừa tạo tài khoản kiemtoan@example.vn cho Kiểm toán viên',
      );
    });

    it('H04 clears what was counted against the email before it had an account (QT-05 h)', async () => {
      await failLogins(NEW_PERSON.email, USER_IP);
      expect(await countersOf(NEW_PERSON.email)).toHaveLength(1);

      await create(qt, NEW_PERSON);

      expect(await countersOf(NEW_PERSON.email)).toEqual([]);
      const login = await signIn(app, NEW_PERSON.email, {
        ip: USER_IP,
        password: mailedPassword(NEW_PERSON.email),
      });
      expect(login.status).toBe(200);
    });

    it('H05 lets the new user sign in with the mailed password, and only change it', async () => {
      await create(qt, { ...NEW_PERSON, phone: null });
      const created = await app.prisma.user.findUniqueOrThrow({
        where: { email: NEW_PERSON.email },
      });
      await grantRole(app, created.id, group.mindra.id, CompanyRole.COMPANY_ADMIN);

      const session = await openSession(app, NEW_PERSON.email, {
        password: mailedPassword(NEW_PERSON.email),
      });

      const me = await app.api.get('/auth/me', { token: session.token });
      expect(me.data).toMatchObject({ mustChangePassword: true });
      const elsewhere = await app.api.get('/users', { token: session.token });
      expect(elsewhere.code).toBe(EApiErrorCode.PasswordChangeRequired);
    });

    it('E07 still creates the account when the mail is refused, never sends it again, and a reissue brings a new password and a new notice', async () => {
      app.refusedAddresses.add(NEW_PERSON.email);
      const noticesOf = (userId: string) =>
        app.prisma.notificationOutbox.findMany({
          where: { kind: 'TEMP_PASSWORD', recipientUserIds: { has: userId } },
          orderBy: { createdAt: 'asc' },
        });

      const reply = await create(qt, NEW_PERSON);

      expect(reply.status).toBe(201);
      const created = createdUserSchema.parse(reply.data);
      expect(created.isMailed).toBe(false);
      const first = await app.prisma.user.findUniqueOrThrow({ where: { id: created.id } });
      expect(first).toMatchObject({ status: UserStatus.ACTIVE, mustChangePassword: true });
      expect(await noticesOf(created.id)).toMatchObject([
        {
          status: OutboxStatus.FAILED,
          attempts: 1,
          lastError: 'The mail server refused the message',
          payload: { note: 'Đã gửi mật khẩu tạm' },
        },
      ]);

      // Nothing sends it again, however long one waits (FIN-04 QT-41 b).
      app.refusedAddresses.clear();
      await new Promise((resolve) => {
        setTimeout(resolve, 2500);
      });
      expect(mailsTo(NEW_PERSON.email, TEMP_PASSWORD_SUBJECT)).toEqual([]);
      expect(await noticesOf(created.id)).toHaveLength(1);
      expect(
        (await app.prisma.user.findUniqueOrThrow({ where: { id: created.id } })).passwordHash,
      ).toBe(first.passwordHash);

      const reissued = await app.api.post(`/users/${created.id}/temporary-password`, {
        ...qt,
        confirmPassword: PASSWORD,
        ip: ADMIN_IP,
      });

      expect(reissued.data).toMatchObject({ email: NEW_PERSON.email, isMailed: true });
      expect(mailsTo(NEW_PERSON.email, TEMP_PASSWORD_SUBJECT)).toHaveLength(1);
      expect(mailsTo(NEW_PERSON.email, TEMP_PASSWORD_SUBJECT)[0]?.text).toMatch(TEMP_PASSWORD_TEXT);
      const login = await signIn(app, NEW_PERSON.email, {
        password: mailedPassword(NEW_PERSON.email),
      });
      expect(login.status).toBe(200);
      const notices = await noticesOf(created.id);
      expect(notices.map((notice) => notice.status)).toEqual([
        OutboxStatus.FAILED,
        OutboxStatus.SENT,
      ]);
      expect(notices[1]?.payload).toEqual({ note: 'Đã gửi mật khẩu tạm' });
    });

    it('E02 creates one account and mails one password when two requests bring the same email at once', async () => {
      for (let round = 0; round < 3; round += 1) {
        const email = `dong-thoi-${round}@example.vn`;

        const replies = await Promise.all([
          create(qt, { ...NEW_PERSON, email }),
          create(qt, { ...NEW_PERSON, email }),
        ]);

        expect(replies.map((reply) => reply.status).sort()).toEqual([201, 409]);
        expect(replies.find((reply) => reply.status === 409)?.code).toBe(EApiErrorCode.EmailTaken);
        expect(await app.prisma.user.count({ where: { email } })).toBe(1);
        expect(mailsTo(email, TEMP_PASSWORD_SUBJECT)).toHaveLength(1);
        expect(
          await app.prisma.auditLog.count({
            where: { action: EAuditAction.Create, after: { path: ['email'], equals: email } },
          }),
        ).toBe(1);
      }
    });

    it('E04 treats an email that differs only by case and outer spaces as the same (QT-01)', async () => {
      const reply = await create(qt, { ...NEW_PERSON, email: '  QC@Mindra.VN ' });

      expect(reply.status).toBe(409);
      expect(reply.code).toBe(EApiErrorCode.EmailTaken);
      const stored = await create(qt, { ...NEW_PERSON, email: '  Kiem.Toan@Example.VN ' });
      expect(createdUserSchema.parse(stored.data).email).toBe('kiem.toan@example.vn');
    });

    it('E05 accepts an email of 254 characters, a name of 200 and a phone of 30 (Bảng 4.4)', async () => {
      const label = 'a'.repeat(63);
      const email = `${'e'.repeat(64)}@${label}.${label}.${'b'.repeat(58)}.vn`;
      expect(email).toHaveLength(254);

      const reply = await create(qt, { email, name: 'N'.repeat(200), phone: '0'.repeat(30) });

      expect(reply.status).toBe(201);
      expect(await app.prisma.user.count({ where: { email } })).toBe(1);
    });

    it('R01 refuses a missing email and name together, naming both (3a)', async () => {
      for (const body of [
        { email: '', name: '', phone: null },
        { email: '   ', name: '   ', phone: null },
        { phone: null },
      ]) {
        const reply = await create(qt, body);

        expect(reply.status).toBe(400);
        expect(reply.code).toBe(EApiErrorCode.ValidationFailed);
        const errors = errorsOf(reply);
        expect(errors.some((error) => error.startsWith('email'))).toBe(true);
        expect(errors.some((error) => error.startsWith('name'))).toBe(true);
      }
      expect(await app.prisma.user.count()).toBe(8);
      expect(app.outbox).toEqual([]);
    });

    it('R02 refuses a malformed or too long email and phone, both at once (3b, 3d)', async () => {
      const tooLong = `${'e'.repeat(64)}@${'a'.repeat(63)}.${'a'.repeat(63)}.${'b'.repeat(59)}.vn`;
      expect(tooLong).toHaveLength(255);
      const invalid = async (body: object): Promise<string[]> => {
        const reply = await create(qt, { ...NEW_PERSON, ...body });
        expect(reply.code).toBe(EApiErrorCode.ValidationFailed);
        return errorsOf(reply).map((error) => error.split(' ')[0] ?? '');
      };

      expect(new Set(await invalid({ email: 'khong-phai-email' }))).toEqual(new Set(['email']));
      expect(new Set(await invalid({ email: tooLong }))).toEqual(new Set(['email']));
      expect(new Set(await invalid({ phone: '0912 abc' }))).toEqual(new Set(['phone']));
      expect(new Set(await invalid({ phone: '+84912345678' }))).toEqual(new Set(['phone']));
      expect(new Set(await invalid({ phone: '1'.repeat(31) }))).toEqual(new Set(['phone']));
      expect(new Set(await invalid({ name: 'N'.repeat(201) }))).toEqual(new Set(['name']));
      expect(new Set(await invalid({ email: 'sai', phone: 'sai' }))).toEqual(
        new Set(['email', 'phone']),
      );
      expect(await app.prisma.user.count()).toBe(8);
    });

    it('R03 refuses the email of an existing account, locked or not, and the list finds that account (3c)', async () => {
      await app.prisma.user.update({ where: { id: hr.id }, data: { status: UserStatus.LOCKED } });

      for (const taken of [qc, hr]) {
        const reply = await create(qt, { ...NEW_PERSON, email: taken.email });

        expect(reply.status).toBe(409);
        expect(reply.code).toBe(EApiErrorCode.EmailTaken);
        const found = await list(qt, `?q=${encodeURIComponent(taken.email)}`);
        expect(found.data.map((user) => user.id)).toEqual([taken.id]);
      }
      expect(await app.prisma.user.count()).toBe(8);
      expect(app.outbox).toEqual([]);
      expect(await app.prisma.notificationOutbox.count()).toBe(0);
    });
  });
});
