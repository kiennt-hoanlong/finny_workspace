import {
  EAuditAction,
  EAuditModule,
  ECompanyRole,
  EControlSettingKey,
  EPartnerCodeChangeStatus,
  EPayrollRequestKind,
  EPayrollRequestStatus,
  EPermissionAction,
  IWorkingCompany,
} from '@finny/shared';
import { CompanyRole, OutboxStatus, User } from '@prisma/client';
import { z } from 'zod';
import { calendarDateOf } from '../src/common/rules/calendar';
import { ENotificationKind } from '../src/modules/notifications/notification-kinds';
import { MonthlyReportJobService } from '../src/modules/scheduler/monthly-report-job.service';
import { BANK_DOCUMENT_FOLDER, FileStorageService } from '../src/storage/file-storage.service';
import {
  createUser,
  grantRole,
  IGroup,
  ISession,
  openSession,
  PASSWORD,
  setUpGroup,
  waitFor,
} from './support/actors';
import { IReply, uploadFile } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { partnerBody } from './support/partners';
import { answerOf, createEmployed, openSessionOf, PROFILE_ONLY, resign } from './support/resigned';
import { partnerCodeChangeSchema, partnerSchema } from './support/schemas';

const REASON = 'Chuẩn hoá mã theo tên viết tắt';
const PDF = Buffer.from('%PDF-1.7 evidence');

type TCaller = Pick<ISession, 'token' | 'companyId'>;

/**
 * Requests that really wait, for someone who could decide or withdraw them a moment before: what
 * refuses them is the resignation, not a missing record or role. Then where that refusal is
 * reported.
 */
describe('FIN-01 QT-43.4 e: requests and reports about someone who resigned everywhere', () => {
  let app: ITestApp;
  let group: IGroup;

  const getAs = (token: string, path: string): Promise<IReply> => app.api.get(path, { token });
  const read = async <T>({ token }: ISession, path: string, schema: z.ZodType<T>): Promise<T> => {
    const reply = await getAs(token, path);
    expect(reply.status).toBe(200);
    return schema.parse(reply.data);
  };
  const settled = (): Promise<void> =>
    waitFor(
      async () =>
        (await app.prisma.notificationOutbox.count({
          where: { status: OutboxStatus.PENDING },
        })) === 0,
    );
  /** Calls made in turn by an older session of the person, then by one opened since. */
  const expectAllRefused = async (
    user: User,
    older: ISession,
    calls: ((as: TCaller) => Promise<IReply>)[],
  ): Promise<void> => {
    const recent = await openSessionOf(app, user);
    for (const { token } of [older, recent]) {
      for (const call of calls) {
        expect(answerOf(await call({ token, companyId: older.companyId }))).toEqual(PROFILE_ONLY);
      }
    }
  };

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    group = await setUpGroup(app);
  });

  afterEach(() => settled());

  afterAll(() => app.close());

  it('R47 refuses the CEO every step of a confirmation, and of the request they sent', async () => {
    const { hoanLong, people } = group;
    const ceo = people.ceoHoanLong;
    const at = { companyId: hoanLong.id };
    // Also sends a request of their own, which needs the cell of a chief accountant.
    await grantRole(app, ceo.id, hoanLong.id, CompanyRole.CHIEF_ACCOUNTANT);
    const accountant = await openSession(app, people.chiefAccountant.email, at);
    const session = await openSession(app, ceo.email, at);
    const evidence = await uploadFile(
      app.baseUrl,
      accountant,
      '/approvals/attachments/upload',
      'Quyet-dinh.pdf',
      PDF,
    );
    const { storedFileId: fileId } = z.looseObject({ storedFileId: z.uuid() }).parse(evidence.data);
    const change = (as: ISession, key: EControlSettingKey, body: object): Promise<IReply> =>
      app.api.patch(`/control-settings/parameters/${key}`, { ...as, body });
    const sent = [
      await change(accountant, EControlSettingKey.PeriodLockDeadlineDay, {
        value: 15,
        reason: 'Rút ngắn hạn khóa kỳ',
        evidenceFileIds: [fileId],
      }),
      await change(session, EControlSettingKey.FsIssueDeadlineDays, {
        value: 60,
        reason: 'Kịp kiểm toán',
      }),
    ];
    expect(sent.map(({ status }) => status)).toEqual([200, 200]);
    const requestOf = (requesterId: string) =>
      app.prisma.approvalRequest.findFirstOrThrow({ where: { requesterId } });
    const waiting = await requestOf(people.chiefAccountant.id);
    const own = await requestOf(ceo.id);
    const viewed = z.looseObject({});
    expect(await read(session, `/approvals/${waiting.id}`, viewed)).toMatchObject({
      rights: { canDecide: true },
    });
    expect(await read(session, `/approvals/${own.id}`, viewed)).toMatchObject({
      rights: { canWithdraw: true },
    });
    await settled();
    const rows = () => app.prisma.approvalRequest.findMany({ orderBy: { id: 'asc' } });
    const before = await rows();
    await resign(app, ceo.id);

    await expectAllRefused(ceo, session, [
      (as) => app.api.get('/approvals/access', as),
      (as) => app.api.get('/approvals', as),
      (as) => app.api.get(`/approvals/${waiting.id}`, as),
      (as) => app.api.get(`/approvals/${waiting.id}/files/${fileId}`, as),
      (as) =>
        app.api.post(`/approvals/${waiting.id}/approve`, { ...as, confirmPassword: PASSWORD }),
      (as) => app.api.post(`/approvals/${waiting.id}/reject`, { ...as, body: { note: REASON } }),
      (as) => app.api.post(`/approvals/${own.id}/withdraw`, as),
    ]);

    expect(before.map(({ status }) => status)).toEqual(['PENDING', 'PENDING']);
    expect(await rows()).toEqual(before);
  });

  it('R48 refuses the approver every step of a payroll account request, and of their own', async () => {
    const { mindra, people } = group;
    const chief = people.chiefAccountant;
    // Sends one too, as someone in charge of HR at Mindra.
    await grantRole(app, chief.id, mindra.id, CompanyRole.HR);
    const session = await openSession(app, chief.email, { companyId: mindra.id });
    const hr = await openSession(app, people.hrHead.email, { companyId: mindra.id });
    const send = async (as: ISession, code: string, accountNo: string): Promise<string> => {
      const { id: employeeId } = await app.prisma.employee.findFirstOrThrow({
        where: { companyId: mindra.id, code },
      });
      const document = await app.prisma.storedFile.create({
        data: {
          storageKey: await app.get(FileStorageService).save(PDF, BANK_DOCUMENT_FOLDER),
          fileName: 'Giay-xac-nhan-TK.pdf',
          contentType: 'application/pdf',
          sizeBytes: PDF.length,
          uploadedById: as.userId,
        },
      });
      const reply = await app.api.post(`/employees/${employeeId}/payroll-requests`, {
        ...as,
        confirmPassword: PASSWORD,
        body: {
          kind: EPayrollRequestKind.Add,
          bankId: (await app.prisma.bank.findFirstOrThrow()).id,
          accountNo,
          holder: 'DANG THU TRANG',
          reason: 'Nhân viên mới đưa giấy tờ',
          documentId: document.id,
          acknowledged: [],
        },
      });
      expect(reply.status).toBe(201);
      return z.looseObject({ request: z.looseObject({ id: z.uuid() }) }).parse(reply.data).request
        .id;
    };
    const waitingId = await send(hr, 'NV012', '1903-4567-89012');
    const ownId = await send(session, 'NV002', '1903-4567-89013');
    const pending = z.array(z.looseObject({ id: z.uuid() }));
    const mine = await read(session, '/payroll-requests/pending-for-me', pending);
    expect(mine.map(({ id }) => id)).toEqual([waitingId]);
    await settled();
    const rows = () => app.prisma.payrollAccountRequest.findMany({ orderBy: { id: 'asc' } });
    /** What was changed or looked at: every line but refusals and sign-ins. */
    const countOther = () =>
      app.prisma.auditLog.count({
        where: { action: { notIn: [EAuditAction.Rejected, EAuditAction.Login] } },
      });
    const before = await rows();
    await resign(app, chief.id);
    const lines = await countOther();

    await expectAllRefused(chief, session, [
      (as) => app.api.get('/payroll-requests/pending-for-me', as),
      (as) => app.api.get(`/payroll-requests/${waitingId}`, as),
      (as) => app.api.get(`/payroll-requests/${waitingId}/document`, as),
      (as) =>
        app.api.post(`/payroll-requests/${waitingId}/approve`, {
          ...as,
          confirmPassword: PASSWORD,
        }),
      (as) =>
        app.api.post(`/payroll-requests/${waitingId}/reject`, {
          ...as,
          body: { reason: 'Tên chủ tài khoản không khớp giấy tờ' },
        }),
      (as) => app.api.post(`/payroll-requests/${ownId}/withdraw`, as),
    ]);

    expect(before.map(({ status }) => status)).toEqual([
      EPayrollRequestStatus.Pending,
      EPayrollRequestStatus.Pending,
    ]);
    expect(await rows()).toEqual(before);
    // Neither the dialog nor the document was opened.
    expect(await countOther()).toBe(lines);
  });

  it('R49 refuses the approver every step of a partner code change, and of their own', async () => {
    const { hoanLong, people } = group;
    const chief = people.chiefAccountant;
    const at = { companyId: hoanLong.id };
    const sender = await createUser(app, { defaultCompanyId: hoanLong.id });
    await grantRole(app, sender.id, hoanLong.id, CompanyRole.ACCOUNTANT);
    const accountant = await openSession(app, sender.email, at);
    const session = await openSession(app, chief.email, at);
    const send = async (as: ISession, code: string): Promise<string> => {
      const created = await app.api.post('/partners', {
        ...accountant,
        body: partnerBody({ code, name: `Đối tác ${code}` }),
      });
      expect(created.status).toBe(201);
      const { id } = partnerSchema.parse(created.data);
      const reply = await app.api.post(`/partners/${id}/code-changes`, {
        ...as,
        body: { newCode: `${code}-MOI`, reason: REASON },
      });
      expect(reply.status).toBe(201);
      return partnerCodeChangeSchema.parse(reply.data).id;
    };
    const waitingId = await send(accountant, 'KH0001');
    const ownId = await send(session, 'KH0002');
    const waiting = z.array(partnerCodeChangeSchema);
    const mine = await read(session, '/partner-code-changes/waiting-for-me', waiting);
    expect(mine.map(({ id }) => id)).toEqual([waitingId]);
    expect(
      await read(session, `/partner-code-changes/${ownId}`, partnerCodeChangeSchema),
    ).toMatchObject({ viewer: { canWithdraw: true } });
    await settled();
    const rows = async () => ({
      changes: await app.prisma.partnerCodeChange.findMany({
        include: { approvals: true },
        orderBy: { id: 'asc' },
      }),
      partners: await app.prisma.partner.findMany({
        select: { id: true, code: true },
        orderBy: { id: 'asc' },
      }),
    });
    const before = await rows();
    await resign(app, chief.id);
    const role = ECompanyRole.ChiefAccountant;

    await expectAllRefused(chief, session, [
      (as) => app.api.get('/partner-code-changes/waiting-for-me', as),
      (as) => app.api.get(`/partner-code-changes/${waitingId}`, as),
      (as) => app.api.post(`/partner-code-changes/${waitingId}/approve`, { ...as, body: { role } }),
      (as) =>
        app.api.post(`/partner-code-changes/${waitingId}/reject`, {
          ...as,
          body: { role, reason: REASON },
        }),
      (as) => app.api.post(`/partner-code-changes/${ownId}/withdraw`, { ...as, body: {} }),
    ]);

    expect(before.changes.map(({ status }) => status)).toEqual([
      EPartnerCodeChangeStatus.Pending,
      EPartnerCodeChangeStatus.Pending,
    ]);
    expect(await rows()).toEqual(before);
  });

  describe('the refusal in the monthly report (QT-46.3 b)', () => {
    const NAME = 'Kế toán đã nghỉ';
    const LINE = `${NAME} · bị từ chối 1 lần`;

    /** The lines of the report of this month, by the name of its company. */
    const reportThisMonth = async (): Promise<Map<string, string[]>> => {
      const [year, month] = calendarDateOf(new Date()).split('-').map(Number) as [number, number];
      // The report covers the month before the run: the middle of the next one.
      await app.get(MonthlyReportJobService).run(new Date(Date.UTC(year, month, 15)));
      const reports = await app.prisma.notificationOutbox.findMany({
        where: { kind: ENotificationKind.MonthlyReport },
        select: { payload: true },
      });
      const payload = z.looseObject({ companyName: z.string(), lines: z.array(z.string()) });
      return new Map(
        reports.map((report) => {
          const { companyName, lines } = payload.parse(report.payload);
          return [companyName, lines];
        }),
      );
    };
    const nameOf = ({ shortName, name }: IWorkingCompany): string => shortName ?? name;
    const resignedAccountant = async (): Promise<User> => {
      const accountant = await createEmployed(app, group.mindra, CompanyRole.ACCOUNTANT, {
        name: NAME,
      });
      await resign(app, accountant.id);
      return accountant;
    };
    const readPartners = (token: string): Promise<IReply> => getAs(token, '/partners');
    const openPartnersPage = (token: string): Promise<IReply> =>
      app.api.post('/access/screen-checks', {
        token,
        body: {
          module: EAuditModule.Fin03,
          action: EPermissionAction.View,
          path: '/catalogs/partners',
        },
      });

    it.each([
      ['a route', readPartners],
      ['a page opened by its address', openPartnersPage],
    ])(
      'E76 reports the refusal of %s to the company of the role left, and to no other',
      async (_what, refuse) => {
        const { token } = await openSessionOf(app, await resignedAccountant());
        expect((await refuse(token)).status).toBe(403);

        const reports = await reportThisMonth();

        expect(reports.get(nameOf(group.mindra))).toContain(LINE);
        expect(reports.get(nameOf(group.hoanLong))).not.toContain(LINE);
      },
    );

    it.each([
      ['a route', readPartners],
      ['a page opened by its address', openPartnersPage],
    ])(
      'E77 reports the refusal of %s to the root company when no role is left',
      async (_what, refuse) => {
        const accountant = await resignedAccountant();
        await app.prisma.userCompanyRole.deleteMany({ where: { userId: accountant.id } });
        const { token } = await openSessionOf(app, accountant);
        expect((await refuse(token)).status).toBe(403);

        const reports = await reportThisMonth();

        expect(reports.get(nameOf(group.hoanLong))).toContain(LINE);
        expect(reports.get(nameOf(group.mindra))).not.toContain(LINE);
      },
    );
  });
});
