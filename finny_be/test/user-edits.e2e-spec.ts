import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditRejectionReason,
  EUserAccountStatus,
} from '@finny/shared';
import {
  CompanyRole,
  EmployeeStatus,
  OutboxStatus,
  SessionEndReason,
  User,
  UserStatus,
} from '@prisma/client';
import { z } from 'zod';
import { LoginAttemptsService } from '../src/modules/auth/login-attempts.service';
import {
  createCompany,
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
import { temporaryPasswordIssueSchema, userDetailSchema } from './support/schemas';

const MAX_ATTEMPTS = Number(process.env.LOGIN_MAX_ATTEMPTS);
const HOUR = 3_600_000;
const ADMIN_IP = '203.0.113.60';
const USER_IP = '203.0.113.61';
const OTHER_IP = '203.0.113.62';
const WRONG = 'Wrong-passw0rd';
const TIME = String.raw`\d{2}:\d{2} \d{2}\/\d{2}\/\d{4}`;
const TEMP_PASSWORD_SUBJECT = 'Finny: mật khẩu tạm';
const CONTROL_SUBJECT = 'Finny: thông báo kiểm soát';
const EMAIL_CHANGED_SUBJECT = 'Finny: email đăng nhập đã đổi';
const NEW_PERSON = { email: 'kiemtoan@example.vn', name: 'Kiểm toán viên', phone: '0912 345 678' };

const validationErrorSchema = z.looseObject({ errors: z.array(z.string()) });

describe('FIN-01 UC 4.4: editing a user and reissuing a temporary password', () => {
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
  const isOpen = async (token: string): Promise<boolean> =>
    (await app.api.get('/auth/me', { token })).status === 200;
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

  describe('editing a user (sequence diagram 12)', () => {
    it('H06 saves the name, phone and default company with an audit line, and leaves the sessions open', async () => {
      const session = await openSession(app, qc.email, { ip: USER_IP });
      const before = await detailOf(qt, qc.id);

      const reply = await edit(qt, qc.id, {
        email: qc.email,
        name: '  Trưởng phòng QC  ',
        phone: ' 0987 654 321 ',
        defaultCompanyId: group.mindra.id,
        updatedAt: before.updatedAt,
      });

      expect(reply.status).toBe(200);
      const after = userDetailSchema.parse(reply.data);
      expect(after).toMatchObject({
        name: 'Trưởng phòng QC',
        phone: '0987 654 321',
        defaultCompanyId: group.mindra.id,
        email: qc.email,
      });
      expect(after.updatedAt).not.toBe(before.updatedAt);
      expect(await isOpen(session.token)).toBe(true);
      const [line] = await auditOf(qc.id);
      expect(line).toMatchObject({
        actorId: admin.id,
        module: EAuditModule.Fin01,
        relatedCompanyIds: [group.mindra.id],
        before: { email: qc.email, name: qc.name, phone: null, defaultCompanyId: null },
        after: {
          email: qc.email,
          name: 'Trưởng phòng QC',
          phone: '0987 654 321',
          defaultCompanyId: group.mindra.id,
        },
      });
      await settled();
      expect(app.outbox).toEqual([]);
    });

    it('H27 clears a valid default company, with an audit line (TASK-1369)', async () => {
      const defaultCompanyId = group.mindra.id;
      await app.prisma.user.update({ where: { id: qc.id }, data: { defaultCompanyId } });

      const reply = await edit(qt, qc.id, await formOf(qt, qc.id, { defaultCompanyId: null }));

      expect(reply.status).toBe(200);
      expect(userDetailSchema.parse(reply.data).defaultCompanyId).toBeNull();
      expect((await reload(qc)).defaultCompanyId).toBeNull();
      expect(await auditOf(qc.id)).toMatchObject([
        { before: { defaultCompanyId }, after: { defaultCompanyId: null } },
      ]);
    });

    it('H06 needs no password for a save that keeps the email, nor for the own email', async () => {
      const own = await edit(
        qt,
        admin.id,
        await formOf(qt, admin.id, { email: 'qt.moi@mindra.vn' }),
      );

      expect(own.status).toBe(200);
      expect((await reload(admin)).email).toBe('qt.moi@mindra.vn');
      // A changed email signs its owner out everywhere, the session that made the change too.
      expect(await isOpen(qt.token)).toBe(false);
    });

    it('H07 changes the email: ends the sessions, clears the locks of both addresses, mails both and keeps the history', async () => {
      const newEmail = 'qc.moi@mindra.vn';
      const sessions = [
        await openSession(app, qc.email, { ip: OTHER_IP }),
        await openSession(app, qc.email, { ip: OTHER_IP }),
      ];
      await failLogins(qc.email, USER_IP);
      await failLogins(newEmail, USER_IP, 2);
      expect((await detailOf(qt, qc.id)).status).toBe(EUserAccountStatus.TempLocked);

      const reply = await edit(
        qt,
        qc.id,
        await formOf(qt, qc.id, { email: '  QC.Moi@Mindra.vn ' }),
        PASSWORD,
      );

      expect(reply.status).toBe(200);
      const detail = userDetailSchema.parse(reply.data);
      expect(detail).toMatchObject({
        email: newEmail,
        status: EUserAccountStatus.Active,
        openSessionCount: 0,
      });
      expect(await isOpen(sessions[0]?.token ?? '')).toBe(false);
      expect(await isOpen(sessions[1]?.token ?? '')).toBe(false);
      const ended = await app.prisma.session.findMany({ where: { userId: qc.id } });
      expect(ended.map((session) => session.endReason)).toEqual([
        SessionEndReason.EMAIL_CHANGED,
        SessionEndReason.EMAIL_CHANGED,
      ]);
      expect(ended.map((session) => session.endedById)).toEqual([admin.id, admin.id]);
      expect(await countersOf(qc.email)).toEqual([]);
      expect(await countersOf(newEmail)).toEqual([]);
      expect((await signIn(app, newEmail, { ip: USER_IP })).status).toBe(200);
      expect((await signIn(app, qc.email, { ip: USER_IP })).code).toBe(
        EApiErrorCode.InvalidCredentials,
      );

      await waitFor(
        () =>
          mailsTo(qc.email, EMAIL_CHANGED_SUBJECT).length === 1 &&
          mailsTo(newEmail, EMAIL_CHANGED_SUBJECT).length === 1,
      );
      const text = new RegExp(
        `^Quản trị viên vừa đổi email đăng nhập Finny của bạn từ qc@mindra\\.vn sang qc\\.moi@mindra\\.vn lúc ${TIME}\\. Nếu bạn không yêu cầu việc này, hãy báo ngay Tổng giám đốc$`,
      );
      expect(mailsTo(qc.email, EMAIL_CHANGED_SUBJECT)[0]?.text).toMatch(text);
      expect(mailsTo(newEmail, EMAIL_CHANGED_SUBJECT)[0]?.text).toMatch(text);
      // QC holds none of the seven watched roles and had no temporary password: beside the notice
      // of the temporary lock from before, these two mails are all.
      await settled();
      expect(app.outbox.map((mail) => mail.subject).sort()).toEqual([
        EMAIL_CHANGED_SUBJECT,
        EMAIL_CHANGED_SUBJECT,
        'Finny: tài khoản bị khóa tạm',
      ]);

      const history = await app.prisma.userEmailHistory.findMany({ where: { userId: qc.id } });
      expect(history).toHaveLength(1);
      expect(history[0]).toMatchObject({ email: qc.email, changedById: admin.id });
      const [line] = await auditOf(qc.id);
      expect(line).toMatchObject({ actorId: admin.id, relatedCompanyIds: [group.mindra.id] });
      expect(line?.before).toMatchObject({ email: qc.email });
      expect(line?.after).toMatchObject({ email: newEmail });
    });

    it('H08 replaces a temporary password that is still valid, and mails the new one to the new address (QT-04 e)', async () => {
      const newEmail = 'kiemtoan.moi@example.vn';
      await create(qt, NEW_PERSON);
      const oldPassword = mailedPassword(NEW_PERSON.email);
      const created = await app.prisma.user.findUniqueOrThrow({
        where: { email: NEW_PERSON.email },
      });
      const before = Date.now();

      const reply = await edit(
        qt,
        created.id,
        await formOf(qt, created.id, { email: newEmail }),
        PASSWORD,
      );

      expect(reply.status).toBe(200);
      const newPassword = mailedPassword(newEmail);
      expect(newPassword).not.toBe(oldPassword);
      expect(mailsTo(NEW_PERSON.email, TEMP_PASSWORD_SUBJECT)).toHaveLength(1);
      expect((await signIn(app, newEmail, { password: oldPassword })).code).toBe(
        EApiErrorCode.InvalidCredentials,
      );
      const stored = await reload(created);
      expect(stored.mustChangePassword).toBe(true);
      expect((stored.tempPasswordUntil?.getTime() ?? 0) - before).toBeGreaterThanOrEqual(24 * HOUR);
      expect((await signIn(app, newEmail, { password: newPassword })).status).toBe(200);
      const [line] = await auditOf(created.id);
      expect(line?.after).toMatchObject({
        email: newEmail,
        tempPasswordUntil: stored.tempPasswordUntil?.toISOString(),
      });
      expect(JSON.stringify(line)).not.toContain(newPassword);
    });

    it('H08 mails no temporary password when the old one had run out, or the owner had replaced it', async () => {
      await create(qt, NEW_PERSON);
      const created = await app.prisma.user.findUniqueOrThrow({
        where: { email: NEW_PERSON.email },
      });
      await app.prisma.user.update({
        where: { id: created.id },
        data: { tempPasswordUntil: new Date(Date.now() - 1000) },
      });

      await edit(
        qt,
        created.id,
        await formOf(qt, created.id, { email: 'het.han@example.vn' }),
        PASSWORD,
      );
      await edit(qt, qc.id, await formOf(qt, qc.id, { email: 'qc.moi@mindra.vn' }), PASSWORD);

      await settled();
      expect(mailsTo('het.han@example.vn', TEMP_PASSWORD_SUBJECT)).toEqual([]);
      expect(mailsTo('qc.moi@mindra.vn', TEMP_PASSWORD_SUBJECT)).toEqual([]);
    });

    it('H09 tells each director once when the email of someone holding a watched role changes, never that person', async () => {
      const newEmail = 'nhansu.moi@hoanlong.vn';

      const reply = await edit(qt, hr.id, await formOf(qt, hr.id, { email: newEmail }), PASSWORD);

      expect(reply.status).toBe(200);
      await settled();
      const text = new RegExp(
        `^Quản trị viên vừa đổi email của Trưởng bộ phận nhân sự từ nhansu@hoanlong\\.vn sang nhansu\\.moi@hoanlong\\.vn lúc ${TIME}\\. Hãy xem lại nếu việc này không theo chỉ đạo$`,
      );
      for (const recipient of [ceo, director]) {
        expect(mailsTo(recipient.email, CONTROL_SUBJECT)).toHaveLength(1);
        expect(mailsTo(recipient.email, CONTROL_SUBJECT)[0]?.text).toMatch(text);
      }
      expect(app.outbox.filter((mail) => mail.subject === CONTROL_SUBJECT)).toHaveLength(2);
      expect(mailsTo(hr.email, EMAIL_CHANGED_SUBJECT)).toHaveLength(1);
      expect(mailsTo(newEmail, EMAIL_CHANGED_SUBJECT)).toHaveLength(1);
    });

    it('E03 refuses the second of two administrators who opened the same form, and saves nothing of theirs', async () => {
      const second = group.people.strategyHead;
      await grantRole(app, second.id, group.mindra.id, CompanyRole.COMPANY_ADMIN);
      const other = await openSession(app, second.email);
      const [mine, theirs] = [await formOf(qt, qc.id), await formOf(other, qc.id)];

      const first = await edit(other, qc.id, { ...theirs, name: 'Người thứ nhất' });
      const late = await edit(qt, qc.id, { ...mine, name: 'Người thứ hai', phone: '0900 000 000' });

      expect(first.status).toBe(200);
      expect(late.status).toBe(409);
      expect(late.code).toBe(EApiErrorCode.RecordChanged);
      expect(await reload(qc)).toMatchObject({ name: 'Người thứ nhất', phone: null });
      expect(await auditOf(qc.id)).toHaveLength(1);
      // Reloading the page gives a form that saves.
      const again = await edit(qt, qc.id, await formOf(qt, qc.id, { name: 'Người thứ hai' }));
      expect(again.status).toBe(200);
    });

    it('E03 does not take a login of the user for a change by someone else', async () => {
      const form = await formOf(qt, qc.id);
      await openSession(app, qc.email, { ip: USER_IP });

      const reply = await edit(qt, qc.id, { ...form, name: 'Sau khi đăng nhập' });

      expect(reply.status).toBe(200);
      expect(userDetailSchema.parse(reply.data).lastLoginAt).not.toBeNull();
    });

    it('E03 lets exactly one of two saves through that arrive at the same moment', async () => {
      for (let round = 0; round < 5; round += 1) {
        const form = await formOf(qt, qc.id);

        const replies = await Promise.all([
          edit(qt, qc.id, { ...form, name: `Lượt ${round} A` }),
          edit(qt, qc.id, { ...form, name: `Lượt ${round} B` }),
        ]);

        expect(replies.map((reply) => reply.status).sort()).toEqual([200, 409]);
        expect(replies.find((reply) => reply.status === 409)?.code).toBe(
          EApiErrorCode.RecordChangedByYou,
        );
        expect(await auditOf(qc.id)).toHaveLength(round + 1);
      }
    });

    it('E04 refuses an email another account has, whatever its case (3c)', async () => {
      const reply = await edit(
        qt,
        qc.id,
        await formOf(qt, qc.id, { email: ' NhanSu@HoanLong.vn' }),
        PASSWORD,
      );

      expect(reply.status).toBe(409);
      expect(reply.code).toBe(EApiErrorCode.EmailTaken);
      expect((await reload(qc)).email).toBe(qc.email);
      expect(await app.prisma.userEmailHistory.count()).toBe(0);
      expect(await auditOf(qc.id)).toEqual([]);
    });

    it('R01 R02 checks an edit like a new account, every wrong field at once', async () => {
      const form = await formOf(qt, qc.id);

      const reply = await edit(qt, qc.id, { ...form, email: 'sai', name: ' ', phone: 'abc' });

      expect(reply.code).toBe(EApiErrorCode.ValidationFailed);
      const fields = new Set(errorsOf(reply).map((error) => error.split(' ')[0]));
      expect(fields).toEqual(new Set(['email', 'name', 'phone']));
      expect((await edit(qt, qc.id, { ...form, updatedAt: 'hôm qua' })).status).toBe(400);
      expect((await edit(qt, 'khong-phai-uuid', form)).status).toBe(400);
      expect(await auditOf(qc.id)).toEqual([]);
    });

    it('R04 keeps the email of a director, a chief accountant and an accountant read-only, also against a direct call (3e)', async () => {
      const accountant = await createUser(app, { name: 'Kế toán viên' });
      await grantRole(app, accountant.id, group.mindra.id, CompanyRole.ACCOUNTANT);
      const chief = group.people.chiefAccountant;

      for (const target of [chief, director, accountant]) {
        const detail = await detailOf(qt, target.id);
        expect(detail.actions).toMatchObject({ canEdit: true, canChangeEmail: false });

        const reply = await edit(
          qt,
          target.id,
          { ...(await formOf(qt, target.id)), email: 'chiem.quyen@example.vn' },
          PASSWORD,
        );

        expect(reply.status).toBe(403);
        expect(reply.code).toBe(EApiErrorCode.EmailChangeForbidden);
        expect((await reload(target)).email).toBe(target.email);
      }
      // A director at another company counts as well: the role is held "anywhere".
      const atHoanLong = await openSession(app, admin.email, { companyId: group.hoanLong.id });
      expect((await detailOf(atHoanLong, ceo.id)).actions.canChangeEmail).toBe(false);
      const logged = await rejections();
      expect(logged).toHaveLength(3);
      expect(logged[0]).toMatchObject({ objectId: chief.id, actorId: admin.id });
      expect(logged[0]?.after).toMatchObject({ reason: EAuditRejectionReason.HardLock });
      expect(await app.prisma.userEmailHistory.count()).toBe(0);
      expect(app.outbox).toEqual([]);
      // The other fields of such an account are still edited.
      const renamed = await edit(
        qt,
        chief.id,
        await formOf(qt, chief.id, { phone: '0911 111 111' }),
      );
      expect(renamed.status).toBe(200);
    });

    it('R05 asks for the password before the email of someone else changes, and counts a wrong one like a wrong login', async () => {
      const form = await formOf(qt, qc.id, { email: 'qc.moi@mindra.vn' });

      const missing = await edit(qt, qc.id, form);
      const wrong = await edit(qt, qc.id, form, WRONG);

      expect(missing.status).toBe(403);
      expect(missing.code).toBe(EApiErrorCode.PasswordConfirmationRequired);
      expect(wrong.status).toBe(403);
      expect(wrong.code).toBe(EApiErrorCode.PasswordConfirmationWrong);
      expect((await reload(qc)).email).toBe(qc.email);
      expect(await auditOf(qc.id)).toEqual([]);
      expect(await countersOf(admin.email)).toMatchObject([{ ip: ADMIN_IP, attempts: 1 }]);
      expect(app.outbox).toEqual([]);
    });

    it('R16 refuses a default company the user holds no role at (QT-08)', async () => {
      const inactive = await createCompany(app, { code: 'X', name: 'Công ty X' });
      await grantRole(app, qc.id, inactive.id, CompanyRole.REQUESTER);
      await app.prisma.company.update({ where: { id: inactive.id }, data: { status: 'INACTIVE' } });

      for (const defaultCompanyId of [group.hoanLong.id, inactive.id]) {
        const reply = await edit(qt, qc.id, await formOf(qt, qc.id, { defaultCompanyId }));

        expect(reply.status).toBe(409);
        expect(reply.code).toBe(EApiErrorCode.DefaultCompanyNotAllowed);
      }
      expect((await reload(qc)).defaultCompanyId).toBeNull();
      expect(await auditOf(qc.id)).toEqual([]);
      const detail = await detailOf(qt, qc.id);
      expect(detail.selectableCompanies.map((company) => company.code)).toEqual(['MDR']);
    });

    it('H09 tells the directors of the other companies when a director is renamed, and nobody for anyone else (Bảng 3.3a)', async () => {
      const second = await createUser(app, { name: 'Phó giám đốc' });
      await grantRole(app, second.id, group.mindra.id, CompanyRole.CEO);

      const renamed = await edit(
        qt,
        director.id,
        await formOf(qt, director.id, { name: 'Giám đốc mới' }),
      );
      await edit(qt, qc.id, await formOf(qt, qc.id, { name: 'QC mới' }));
      await edit(qt, director.id, await formOf(qt, director.id, { phone: '0900 000 001' }));
      await settled();

      expect(renamed.status).toBe(200);
      const told = app.outbox.filter((mail) => mail.subject === CONTROL_SUBJECT);
      // Not the director themselves, not their fellow director at Mindra, and one notice only.
      expect(told.map((mail) => mail.to)).toEqual([ceo.email]);
      expect(told[0]?.text).toMatch(
        new RegExp(
          `^Quản trị viên vừa đổi họ tên của Giám đốc Mindra thành Giám đốc mới lúc ${TIME}\\. Hãy xem lại nếu việc này không theo chỉ đạo$`,
        ),
      );
    });

    it('H20 at an inactive working company saves a change of the email alone, and refuses any other field (QT-16.3 b)', async () => {
      const inactive = await createCompany(app, { code: 'X', name: 'Công ty X' });
      const member = await createUser(app, { name: 'Người của X', phone: '0911 000 000' });
      await grantRole(app, member.id, inactive.id, CompanyRole.REQUESTER);
      await grantRole(app, admin.id, inactive.id, CompanyRole.COMPANY_ADMIN);
      await app.prisma.company.update({ where: { id: inactive.id }, data: { status: 'INACTIVE' } });
      const atX = await openSession(app, admin.email, { ip: ADMIN_IP, companyId: inactive.id });
      const form = await formOf(atX, member.id);
      // The page already says what still runs from an inactive company.
      expect((await detailOf(atX, member.id)).actions).toMatchObject({
        canEdit: true,
        canChangeEmail: true,
        canReissuePassword: true,
        canLock: true,
        canRemoveTempLock: false,
      });

      const refused = [
        await edit(atX, member.id, { ...form, name: 'Tên khác' }),
        await edit(atX, member.id, { ...form, phone: null }),
        await edit(atX, member.id, { ...form, defaultCompanyId: group.mindra.id }),
        await edit(
          atX,
          member.id,
          { ...form, email: 'x.moi@example.vn', name: 'Tên khác' },
          PASSWORD,
        ),
      ];

      expect(refused.map((reply) => reply.status)).toEqual([403, 403, 403, 403]);
      expect(refused.map((reply) => reply.code)).toEqual(
        refused.map(() => EApiErrorCode.CompanyInactive),
      );
      expect(await reload(member)).toMatchObject({
        email: member.email,
        name: 'Người của X',
        phone: '0911 000 000',
      });
      expect(await auditOf(member.id)).toEqual([]);

      const changed = await edit(atX, member.id, { ...form, email: 'x.moi@example.vn' }, PASSWORD);

      expect(changed.status).toBe(200);
      expect(await reload(member)).toMatchObject({
        email: 'x.moi@example.vn',
        name: 'Người của X',
        phone: '0911 000 000',
      });
      expect((await edit(atX, member.id, await formOf(atX, member.id))).status).toBe(200);
    });

    it('E06 changes the email of a locked account without mailing a password; unlocking then mails the new address', async () => {
      const newEmail = 'qc.moi@mindra.vn';
      await app.api.post(`/users/${qc.id}/lock`, qt);
      await settled();
      app.outbox.length = 0;

      const changed = await edit(qt, qc.id, await formOf(qt, qc.id, { email: newEmail }), PASSWORD);

      expect(changed.status).toBe(200);
      expect(userDetailSchema.parse(changed.data).status).toBe(EUserAccountStatus.Locked);
      await settled();
      expect(app.outbox.filter((mail) => mail.subject === TEMP_PASSWORD_SUBJECT)).toEqual([]);
      expect(mailsTo(newEmail, EMAIL_CHANGED_SUBJECT)).toHaveLength(1);

      const unlocked = await app.api.post(`/users/${qc.id}/unlock`, {
        ...qt,
        confirmPassword: PASSWORD,
      });

      expect(temporaryPasswordIssueSchema.parse(unlocked.data).email).toBe(newEmail);
      expect(mailsTo(newEmail, TEMP_PASSWORD_SUBJECT)).toHaveLength(1);
      expect(mailsTo(qc.email, TEMP_PASSWORD_SUBJECT)).toEqual([]);
      expect((await signIn(app, newEmail, { password: mailedPassword(newEmail) })).status).toBe(
        200,
      );
    });
  });

  describe('reissuing a temporary password (sequence diagram 12)', () => {
    it('H10 mails a new temporary password, ends the sessions, removes the temporary lock and logs it', async () => {
      const session = await openSession(app, qc.email, { ip: OTHER_IP });
      await failLogins(qc.email, USER_IP);
      const before = Date.now();

      const reply = await reissue(qt, qc.id, PASSWORD);

      expect(reply.status).toBe(200);
      const issue = temporaryPasswordIssueSchema.parse(reply.data);
      const stored = await reload(qc);
      expect(issue).toEqual({
        email: qc.email,
        validUntil: stored.tempPasswordUntil?.toISOString(),
        isMailed: true,
      });
      expect((stored.tempPasswordUntil?.getTime() ?? 0) - before).toBeGreaterThanOrEqual(24 * HOUR);
      expect(stored.mustChangePassword).toBe(true);
      const password = mailedPassword(qc.email);
      expect(JSON.stringify(reply.body)).not.toContain(password);
      expect(await isOpen(session.token)).toBe(false);
      const [ended] = await app.prisma.session.findMany({ where: { userId: qc.id } });
      expect(ended).toMatchObject({
        endReason: SessionEndReason.PASSWORD_RESET,
        endedById: admin.id,
      });
      expect(await countersOf(qc.email)).toEqual([]);
      expect((await signIn(app, qc.email, { ip: USER_IP })).code).toBe(
        EApiErrorCode.InvalidCredentials,
      );
      const login = await signIn(app, qc.email, { ip: OTHER_IP, password });
      expect(login.data).toMatchObject({ user: { mustChangePassword: true } });
      const [line] = await auditOf(qc.id);
      expect(line).toMatchObject({
        actorId: admin.id,
        relatedCompanyIds: [group.mindra.id],
        before: { tempPasswordUntil: null },
        after: {
          tempPasswordUntil: stored.tempPasswordUntil?.toISOString(),
          mustChangePassword: true,
        },
      });
      expect(JSON.stringify(await app.prisma.auditLog.findMany())).not.toContain(password);
      // QC holds none of the seven watched roles: nobody is told.
      await settled();
      expect(app.outbox.filter((mail) => mail.subject === CONTROL_SUBJECT)).toEqual([]);
    });

    it('H11 tells each director once; about a director, the other director', async () => {
      const text = (name: string): RegExp =>
        new RegExp(
          `^Quản trị viên vừa cấp lại mật khẩu tạm trên tài khoản của ${name} lúc ${TIME}\\. Hãy xem lại nếu việc này không theo chỉ đạo$`,
        );

      await reissue(qt, hr.id, PASSWORD);
      await settled();

      for (const recipient of [ceo, director]) {
        expect(mailsTo(recipient.email, CONTROL_SUBJECT)).toHaveLength(1);
        expect(mailsTo(recipient.email, CONTROL_SUBJECT)[0]?.text).toMatch(
          text('Trưởng bộ phận nhân sự'),
        );
      }
      expect(mailsTo(hr.email, CONTROL_SUBJECT)).toEqual([]);

      const atHoanLong = await openSession(app, admin.email, {
        ip: ADMIN_IP,
        companyId: group.hoanLong.id,
      });
      const second = await reissue(atHoanLong, ceo.id, PASSWORD);
      await settled();

      expect(second.status).toBe(200);
      expect(mailsTo(ceo.email, CONTROL_SUBJECT)).toHaveLength(1);
      expect(mailsTo(director.email, CONTROL_SUBJECT)).toHaveLength(2);
      expect(mailsTo(director.email, CONTROL_SUBJECT)[1]?.text).toMatch(
        text('Tổng giám đốc Hoàn Long'),
      );
    });

    it('R17 tells neither the person concerned nor anyone who is not active (QT-46.7)', async () => {
      await app.prisma.user.update({ where: { id: ceo.id }, data: { status: UserStatus.LOCKED } });

      const locked = await reissue(qt, director.id, PASSWORD);
      await settled();

      expect(locked.status).toBe(200);
      expect(app.outbox.filter((mail) => mail.subject === CONTROL_SUBJECT)).toEqual([]);

      // Resigned everywhere is not active either (QT-10 b).
      await app.prisma.user.update({ where: { id: ceo.id }, data: { status: UserStatus.ACTIVE } });
      await app.prisma.employee.updateMany({
        where: { userId: ceo.id },
        data: { status: EmployeeStatus.RESIGNED },
      });
      await reissue(qt, hr.id, PASSWORD);
      await settled();

      expect(mailsTo(ceo.email, CONTROL_SUBJECT)).toEqual([]);
      expect(mailsTo(director.email, CONTROL_SUBJECT)).toHaveLength(1);
    });

    it('H10 lets two administrators reissue for each other at the same moment: both succeed', async () => {
      const second = group.people.strategyHead;
      await grantRole(app, second.id, group.mindra.id, CompanyRole.COMPANY_ADMIN);
      // Several rounds: one lucky ordering must not be what makes this pass.
      for (let round = 0; round < 4; round += 1) {
        await app.prisma.user.updateMany({
          where: { id: { in: [admin.id, second.id] } },
          data: { mustChangePassword: false, tempPasswordUntil: null },
        });
        const [mine, theirs] = [
          await openSession(app, admin.email, {
            ip: ADMIN_IP,
            password: round === 0 ? PASSWORD : mailedPassword(admin.email),
          }),
          await openSession(app, second.email, {
            ip: OTHER_IP,
            password: round === 0 ? PASSWORD : mailedPassword(second.email),
          }),
        ];
        const confirm = (email: string): string => (round === 0 ? PASSWORD : mailedPassword(email));

        const replies = await Promise.all([
          reissue(mine, second.id, confirm(admin.email)),
          app.api.post(`/users/${admin.id}/temporary-password`, {
            ...theirs,
            confirmPassword: confirm(second.email),
            ip: OTHER_IP,
          }),
        ]);

        expect(replies.map((reply) => reply.status)).toEqual([200, 200]);
      }
    });

    it('R05 refuses to reissue without the right password, and changes nothing', async () => {
      const session = await openSession(app, qc.email, { ip: OTHER_IP });

      const missing = await reissue(qt, qc.id);
      const wrong = await reissue(qt, qc.id, WRONG);

      expect(missing.code).toBe(EApiErrorCode.PasswordConfirmationRequired);
      expect(wrong.code).toBe(EApiErrorCode.PasswordConfirmationWrong);
      expect(await isOpen(session.token)).toBe(true);
      expect((await reload(qc)).mustChangePassword).toBe(false);
      expect(await countersOf(admin.email)).toMatchObject([{ attempts: 1 }]);
      expect(app.outbox).toEqual([]);
      expect(await auditOf(qc.id)).toEqual([]);
    });

    it('R05 locks the administrator out of confirming after too many wrong passwords', async () => {
      for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
        await reissue(qt, qc.id, WRONG);
      }

      const reply = await reissue(qt, qc.id, PASSWORD);

      expect(reply.status).toBe(429);
      expect(reply.code).toBe(EApiErrorCode.LoginLocked);
      expect((await reload(qc)).mustChangePassword).toBe(false);
    });

    it('R06 refuses a locked account and the own account, and shows no button for either (C1a, C1c)', async () => {
      await app.prisma.user.update({ where: { id: qc.id }, data: { status: UserStatus.LOCKED } });

      const locked = await reissue(qt, qc.id, PASSWORD);
      const own = await reissue(qt, admin.id, PASSWORD);

      expect(locked.status).toBe(409);
      expect(locked.code).toBe(EApiErrorCode.UserLocked);
      expect(own.status).toBe(409);
      expect(own.code).toBe(EApiErrorCode.CannotActOnSelf);
      expect((await detailOf(qt, qc.id)).actions.canReissuePassword).toBe(false);
      const mine = await detailOf(qt, admin.id);
      expect(mine.isSelf).toBe(true);
      expect(mine.actions).toMatchObject({ canEdit: true, canReissuePassword: false });
      expect(app.outbox).toEqual([]);
      expect((await reload(qc)).mustChangePassword).toBe(false);
      expect((await reload(admin)).mustChangePassword).toBe(false);
    });

    it('answers 404 for a change to an account outside the working company, and for one that does not exist', async () => {
      const replies = [
        await reissue(qt, ceo.id, PASSWORD),
        await reissue(qt, '6f0c4b06-6f0e-4b53-9d0c-2f5b7a1f8f11', PASSWORD),
        await edit(qt, ceo.id, {
          email: ceo.email,
          name: 'Khác',
          phone: null,
          defaultCompanyId: null,
          updatedAt: ceo.updatedAt.toISOString(),
        }),
      ];

      expect(replies.map((reply) => reply.status)).toEqual([404, 404, 404]);
      expect((await reload(ceo)).name).toBe(ceo.name);
      // The page itself opens read-only: the director holds a role at Hoàn Long, where the
      // administrator holds the View cell (US-08, H24); no action is offered from Mindra.
      const page = await getDetail(qt, ceo.id);
      expect(page.status).toBe(200);
      const { actions } = userDetailSchema.parse(page.data);
      expect(Object.values(actions).every((isAllowed) => !isAllowed)).toBe(true);
    });
  });
});
