import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditRejectionReason,
  EControlSettingKey,
  ECompanyRole,
  ELoginNotice,
  EPayrollRequestKind,
  EPermissionAction,
  IWorkingCompany,
} from '@finny/shared';
import { CompanyRole, SessionEndReason, User } from '@prisma/client';
import { z } from 'zod';
import { calendarDateOf } from '../src/common/rules/calendar';
import { ENotificationKind } from '../src/modules/notifications/notification-kinds';
import { MonthlyReportJobService } from '../src/modules/scheduler/monthly-report-job.service';
import { BANK_DOCUMENT_FOLDER, FileStorageService } from '../src/storage/file-storage.service';
import {
  createUser,
  grantRole,
  IGroup,
  openSession,
  PASSWORD,
  setUpGroup,
  signIn,
} from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { partnerBody } from './support/partners';
import { answerOf, openSessionOf } from './support/resigned';
import { removeRoleUrl } from './support/roles';
import { loginResultSchema, partnerSchema, sessionUserSchema } from './support/schemas';

const { Fin01, Fin03 } = EAuditModule;
const { View, Create } = EPermissionAction;
const REFUSED = [403, EApiErrorCode.PermissionDenied];
const NEW_PASSWORD = 'N3w-passw0rd';
const PDF = Buffer.from('%PDF-1.7 evidence');

/** What the server already did for a session without a company, which the screens now rely on. */
describe('FIN-01 UC 4.1 5b: a session of someone without a role at any company', () => {
  let app: ITestApp;
  let group: IGroup;
  /** K of the test cases: no role and no employee record. */
  let k: User;
  let token: string;

  const getAsK = (path: string): Promise<IReply> => app.api.get(path, { token });
  const reportUsersPage = (): Promise<IReply> =>
    app.api.post('/access/screen-checks', {
      token,
      body: { module: Fin01, action: View, path: '/system/users' },
    });
  const rejections = () =>
    app.prisma.auditLog.findMany({
      where: { action: EAuditAction.Rejected },
      orderBy: { seq: 'asc' },
    });

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    group = await setUpGroup(app);
    k = await createUser(app, { name: 'Người chưa có vai trò', phone: '0900000001' });
    ({ token } = await openSessionOf(app, k));
  });

  afterAll(() => app.close());

  it('R61 is refused every route that needs a cell, with one line each and no company', async () => {
    const body = { email: 'new.user@mindra.vn', name: 'New User', phone: null };

    const replies = [
      await getAsK('/users'),
      await getAsK('/partners'),
      await app.api.post('/users', { token, companyId: group.hoanLong.id, body }),
    ];

    expect(replies.map(answerOf)).toEqual([REFUSED, REFUSED, REFUSED]);
    expect(replies.map(({ data }) => data)).toEqual([undefined, undefined, undefined]);
    expect(await app.prisma.user.count({ where: { email: body.email } })).toBe(0);
    const reason = EAuditRejectionReason.MissingPermission;
    const lines = await rejections();
    expect(lines).toHaveLength(3);
    expect(lines).toMatchObject(
      [
        { module: Fin01, attempted: 'FIN-01.view' },
        { module: Fin03, attempted: 'FIN-03.view' },
        { module: Fin01, attempted: `FIN-01.${Create}` },
      ].map(({ module, attempted }) => ({
        actorId: k.id,
        companyId: null,
        relatedCompanyIds: [],
        module,
        after: { attempted, reason },
      })),
    );
  });

  it('R62 has a page it opened logged once, for the report of the root company alone', async () => {
    expect(answerOf(await reportUsersPage())).toEqual(REFUSED);

    const lines = await rejections();
    expect(lines).toHaveLength(1);
    expect(lines).toMatchObject([
      {
        actorId: k.id,
        companyId: null,
        module: Fin01,
        after: {
          path: '/system/users',
          attempted: 'FIN-01.view',
          reason: EAuditRejectionReason.MissingPermission,
        },
      },
    ]);
    const [year, month] = calendarDateOf(new Date()).split('-').map(Number) as [number, number];
    // The report covers the month before the run: the middle of the next one.
    await app.get(MonthlyReportJobService).run(new Date(Date.UTC(year, month, 15)));
    const sent = await app.prisma.notificationOutbox.findMany({
      where: { kind: ENotificationKind.MonthlyReport },
      select: { payload: true },
    });
    const payload = z.looseObject({ companyName: z.string(), lines: z.array(z.string()) });
    const reports = new Map(
      sent.map((report) => {
        const { companyName, lines: told } = payload.parse(report.payload);
        return [companyName, told];
      }),
    );
    const nameOf = ({ shortName, name }: IWorkingCompany): string => shortName ?? name;
    const line = `${k.name} · bị từ chối 1 lần`;
    expect(reports.get(nameOf(group.hoanLong))).toContain(line);
    expect(reports.get(nameOf(group.mindra))).not.toContain(line);
  });

  it('R63 cannot move to a company', async () => {
    const reply = await app.api.post('/auth/active-company', {
      token,
      body: { companyId: group.hoanLong.id },
    });

    expect(answerOf(reply)).toEqual([409, EApiErrorCode.NoRoleAtCompany]);
    expect(sessionUserSchema.parse((await getAsK('/auth/me')).data)).toMatchObject({
      activeCompany: null,
      hasResigned: false,
      permissions: [],
      rootPermissions: [],
    });
  });

  it('E107 reads empty lists where no cell is needed, though others have requests', async () => {
    const { hoanLong, mindra, people } = group;
    const at = { companyId: hoanLong.id };
    const chief = await openSession(app, people.chiefAccountant.email, at);
    const sender = await createUser(app, { defaultCompanyId: hoanLong.id });
    await grantRole(app, sender.id, hoanLong.id, CompanyRole.ACCOUNTANT);
    const accountant = await openSession(app, sender.email, at);
    // TASK-1353: the owner of the record sends, and the HR head confirms (QT-44.2, QT-44.5).
    const hr = await openSession(app, people.hrHead.email, at);
    const owner = await openSession(app, people.qcHead.email, { companyId: mindra.id });
    const setting = await app.api.patch(
      `/control-settings/parameters/${EControlSettingKey.FsIssueDeadlineDays}`,
      {
        ...chief,
        body: {
          value: 60,
          reason: 'Kịp kiểm toán',
          expectedUpdatedAt: null,
          expectedConfirmationUpdatedAt: null,
        },
      },
    );
    const partner = await app.api.post('/partners', {
      ...accountant,
      body: partnerBody({ code: 'KH0001', name: 'Đối tác KH0001' }),
    });
    const { id: partnerId } = partnerSchema.parse(partner.data);
    const codeChange = await app.api.post(`/partners/${partnerId}/code-changes`, {
      ...accountant,
      body: { newCode: 'KH0001-MOI', reason: 'Chuẩn hoá mã' },
    });
    const { id: employeeId } = await app.prisma.employee.findFirstOrThrow({
      where: { companyId: mindra.id, code: 'NV012' },
    });
    const document = await app.prisma.storedFile.create({
      data: {
        storageKey: await app.get(FileStorageService).save(PDF, BANK_DOCUMENT_FOLDER),
        fileName: 'Giay-xac-nhan-TK.pdf',
        contentType: 'application/pdf',
        sizeBytes: PDF.length,
        uploadedById: owner.userId,
      },
    });
    const payroll = await app.api.post('/me/payroll-requests', {
      ...owner,
      confirmPassword: PASSWORD,
      body: {
        employeeId,
        kind: EPayrollRequestKind.Add,
        bankId: (await app.prisma.bank.findFirstOrThrow()).id,
        accountNo: '1903-4567-89012',
        holder: 'DANG THU TRANG',
        reason: 'Nhân viên mới đưa giấy tờ',
        documentId: document.id,
        acknowledged: [],
      },
    });
    expect([setting.status, codeChange.status, payroll.status]).toEqual([200, 201, 201]);
    const lists = [
      '/approvals',
      '/payroll-requests/pending-for-me',
      '/partner-code-changes/waiting-for-me',
    ];
    // Each kind really waits for someone.
    for (const path of lists) {
      const reader = path === '/payroll-requests/pending-for-me' ? hr : chief;
      expect((await app.api.get(path, reader)).data).toHaveLength(1);
    }

    const access = await getAsK('/approvals/access');
    const replies: IReply[] = [];
    for (const path of [...lists, '/auth/companies']) replies.push(await getAsK(path));

    expect([access.status, access.data]).toEqual([200, { isVisible: false }]);
    expect(replies.map(({ status, data }) => [status, data])).toEqual(replies.map(() => [200, []]));
    expect(await rejections()).toEqual([]);
  });

  it('H66 saves the phone, ends another session and changes the password', async () => {
    const other = await openSessionOf(app, k);

    const saved = await app.api.patch('/me/profile', {
      token,
      body: { phone: '0900000002', defaultCompanyId: null },
    });
    const ended = await app.api.delete(`/me/sessions/${other.id}`, { token });
    expect((await app.api.get('/auth/me', { token: other.token })).status).toBe(401);
    const changed = await app.api.post('/auth/change-password', {
      token,
      body: { currentPassword: PASSWORD, newPassword: NEW_PASSWORD },
    });

    expect([saved.status, ended.status, changed.status]).toEqual([200, 204, 204]);
    expect((await app.prisma.user.findUniqueOrThrow({ where: { id: k.id } })).phone).toBe(
      '0900000002',
    );
    expect((await getAsK('/auth/me')).status).toBe(401);
    expect((await signIn(app, k.email, { password: NEW_PASSWORD })).status).toBe(200);
  });

  it('H68 ends the session of someone whose last role is removed; the next has no company', async () => {
    const { hoanLong, people } = group;
    const l = await createUser(app, { defaultCompanyId: hoanLong.id });
    await grantRole(app, l.id, hoanLong.id, CompanyRole.ACCOUNTANT);
    const before = await openSessionOf(app, l);
    expect((await app.api.get('/partners', { token: before.token })).status).toBe(200);
    const administrator = await openSession(app, people.administrator.email, {
      companyId: hoanLong.id,
    });

    const removed = await app.api.delete(
      await removeRoleUrl(app, l.id, hoanLong.id, ECompanyRole.Accountant),
      { ...administrator, confirmPassword: PASSWORD },
    );

    expect(removed.status).toBe(204);
    expect((await app.api.get('/auth/me', { token: before.token })).status).toBe(401);
    expect(await app.prisma.session.findUniqueOrThrow({ where: { id: before.id } })).toMatchObject({
      endReason: SessionEndReason.ROLE_CHANGED,
    });
    const { user, notice, accessToken } = loginResultSchema.parse(
      (await signIn(app, l.email)).data,
    );
    expect(user).toMatchObject({ activeCompany: null, hasResigned: false, permissions: [] });
    expect(notice).toEqual({ code: ELoginNotice.NoActiveRole, defaultCompanyName: null });
    expect(answerOf(await app.api.get('/partners', { token: accessToken }))).toEqual(REFUSED);
  });
});
