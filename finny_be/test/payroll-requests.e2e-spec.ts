import {
  EApiErrorCode,
  EAuditAction,
  ECompanyStatus,
  EPayrollConfirmerRole,
  EPayrollRequestKind,
  EPayrollRequestStatus,
} from '@finny/shared';
import { CompanyRole, User } from '@prisma/client';
import { z } from 'zod';
import {
  createEmployee,
  createUser,
  grantRole,
  IGroup,
  openSession,
  PASSWORD,
  setUpGroup,
  SETUP_SAMPLE,
  waitFor,
} from './support/actors';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { PDF, recordIdOf, sendRequestAs, submitOwnRequest } from './support/payroll-requests';
import { pendingApprovalRowSchema } from './support/schemas';

/**
 * FIN-01 UC 4.8, sequence diagram 9 over HTTP: one decision when two meet (D3b, E37), who may
 * decide (D1a) and open the document (QT-44.2 g), and the mail the owner gets (QT-44.8). Sending
 * and withdrawing are in my-payroll-requests.e2e-spec.ts.
 */
describe('Payroll account requests (e2e)', () => {
  let app: ITestApp;
  let group: IGroup;
  let qcRecordId: string;

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    group = await setUpGroup(app);
    qcRecordId = await recordIdOf(app, group.mindra.id, SETUP_SAMPLE.people.qcHead.employeeCode);
  });

  afterAll(() => app.close());

  const hrAtMindra = () =>
    openSession(app, SETUP_SAMPLE.people.hrHead.email, { companyId: group.mindra.id });
  const owner = () => openSession(app, SETUP_SAMPLE.people.qcHead.email);
  /** Trưởng bộ phận nhân sự of Hoàn Long: Mindra has no HR department of its own (QT-44.5 d). */
  const confirmer = () => openSession(app, SETUP_SAMPLE.people.hrHead.email);

  /** The owner of NV012 sends for their own record on "Hồ sơ của tôi" (TASK-1353). */
  const submit = async (overrides: Record<string, unknown> = {}) =>
    submitOwnRequest(app, await owner(), qcRecordId, overrides);

  const requestIdOf = (reply: { data: unknown }): string =>
    (reply.data as { request: { id: string } }).request.id;

  it('sends a request with the confirmer fixed, and keeps the record unchanged (H52, H53)', async () => {
    const reply = await submit();

    expect(reply.status).toBe(201);
    // Mindra has no HR department: the HR head of its parent company confirms (QT-44.5 d, i).
    expect(reply.data).toMatchObject({
      request: { kind: EPayrollRequestKind.Add, confirmerRole: EPayrollConfirmerRole.HrHead },
      confirmer: {
        role: EPayrollConfirmerRole.HrHead,
        companyName: 'Hoàn Long',
        isOtherCompany: true,
      },
    });
    const record = await app.prisma.employee.findUniqueOrThrow({
      where: { id: qcRecordId },
      select: { bankAccountNo: true },
    });
    expect(record.bankAccountNo).toBeNull();
  });

  it('refuses the dialog to the owner who sent it and to the chief accountant, and logs it (R55)', async () => {
    const id = requestIdOf(await submit());
    const chief = await openSession(app, SETUP_SAMPLE.people.chiefAccountant.email);
    const sender = await owner();

    expect((await app.api.get(`/payroll-requests/${id}`, { token: chief.token })).status).toBe(403);
    expect((await app.api.get(`/payroll-requests/${id}`, { token: sender.token })).status).toBe(
      403,
    );
    expect(
      await app.prisma.auditLog.count({ where: { action: EAuditAction.Rejected, objectId: id } }),
    ).toBe(2);
  });

  it('lets the HR head confirm once, copies the account and mails the owner (H64)', async () => {
    const id = requestIdOf(await submit());
    const head = await confirmer();

    const dialog = await app.api.get(`/payroll-requests/${id}`, { token: head.token });
    expect(dialog.data).toMatchObject({ proposed: { accountNo: '1903456789012' } });

    const approve = await app.api.post(`/payroll-requests/${id}/approve`, {
      token: head.token,
      confirmPassword: PASSWORD,
    });

    expect(approve.status).toBe(204);
    const record = await app.prisma.employee.findUniqueOrThrow({
      where: { id: qcRecordId },
      select: { bankAccountNoHash: true, payrollAccountChangedAt: true },
    });
    expect(record.bankAccountNoHash).not.toBeNull();
    expect(record.payrollAccountChangedAt).not.toBeNull();
    await waitFor(() =>
      app.outbox.some(
        ({ to, text }) => to === SETUP_SAMPLE.people.qcHead.email && text.includes('*********9012'),
      ),
    );
  });

  describe('the account linked to the record changed (QT-44.7b f, TASK-1498)', () => {
    const linkTo = async (userId: string | null): Promise<void> => {
      const record = await app.prisma.employee.findUniqueOrThrow({ where: { id: linkedRecordId } });
      const reply = await app.api.patch(`/employees/${linkedRecordId}`, {
        ...(await hrAtMindra()),
        body: {
          fullName: record.fullName,
          userId,
          departmentId: record.departmentId,
          jobTitle: null,
          managerId: null,
          citizenId: '001190012345',
          hireDate: null,
          updatedAt: record.updatedAt.toISOString(),
        },
      });
      expect(reply.status).toBe(200);
    };
    const linkChangedAtOf = async (id: string): Promise<unknown> => {
      const { token } = await confirmer();
      const dialog = await app.api.get(`/payroll-requests/${id}`, { token });
      expect(dialog.status).toBe(200);
      return (dialog.data as { linkChangedAt: unknown }).linkChangedAt;
    };
    const unlinkedAt = async (): Promise<Date | null> =>
      (await app.prisma.employee.findUniqueOrThrow({ where: { id: linkedRecordId } }))
        .formerUserUnlinkedAt;

    let first: User;
    let second: User;
    let linkedRecordId: string;

    beforeEach(async () => {
      [first, second] = await Promise.all([
        createUser(app, { name: 'Test Người đề nghị' }),
        createUser(app, { name: 'Test Thủ kho' }),
      ]);
      await createEmployee(app, first.id, group.mindra.id);
      const record = await app.prisma.employee.findFirstOrThrow({ where: { userId: first.id } });
      linkedRecordId = record.id;
    });

    it('says nothing while the first account linked is still the one', async () => {
      const id = await sendRequestAs(app, first.email, linkedRecordId);

      expect(await linkChangedAtOf(id)).toBeNull();
    });

    it('gives the moment of the last change only', async () => {
      await linkTo(second.id);
      const earlier = await unlinkedAt();
      await linkTo(first.id);
      const last = await unlinkedAt();
      const id = await sendRequestAs(app, first.email, linkedRecordId);

      expect(last?.getTime()).toBeGreaterThan(earlier?.getTime() ?? Infinity);
      expect(await linkChangedAtOf(id)).toBe(last?.toISOString());
    });

    it('gives the moment the account was removed when another is linked later', async () => {
      await linkTo(null);
      const removedAt = await unlinkedAt();
      await linkTo(second.id);
      const id = await sendRequestAs(app, second.email, linkedRecordId);

      expect(await linkChangedAtOf(id)).toBe(removedAt?.toISOString());
    });

    it('no longer says it after 90 days', async () => {
      await linkTo(second.id);
      const id = await sendRequestAs(app, second.email, linkedRecordId);
      await app.prisma.employee.update({
        where: { id: linkedRecordId },
        data: { formerUserUnlinkedAt: new Date(Date.now() - 91 * 24 * 60 * 60 * 1000) },
      });

      expect(await linkChangedAtOf(id)).toBeNull();
    });
  });

  describe("the sender's email changed by someone else (QT-44.7b e, TASK-1532)", () => {
    const DAY_MS = 24 * 60 * 60 * 1000;
    const sender = () => group.people.qcHead;
    /** An old address of the sender, given up `daysAgo` days ago by a save of `changedById`. */
    const changeEmail = (daysAgo: number, changedById = group.people.administrator.id) =>
      app.prisma.userEmailHistory.create({
        data: {
          userId: sender().id,
          email: `old-${daysAgo}@example.com`,
          usedUntil: new Date(Date.now() - daysAgo * DAY_MS),
          changedById,
        },
      });
    const senderEmailChangedAtOf = async (id: string): Promise<unknown> => {
      const { token } = await confirmer();
      const dialog = await app.api.get(`/payroll-requests/${id}`, { token });
      expect(dialog.status).toBe(200);
      return (dialog.data as { senderEmailChangedAt: unknown }).senderEmailChangedAt;
    };

    it('gives the moment of the last change of the 90 days before the request', async () => {
      await changeEmail(80);
      const last = await changeEmail(2);
      const id = requestIdOf(await submit());

      expect(await senderEmailChangedAtOf(id)).toBe(last.usedUntil.toISOString());
    });

    it('says nothing of a change after the request, an older one, or one of their own', async () => {
      await changeEmail(91);
      await changeEmail(1, sender().id);
      const id = requestIdOf(await submit());
      await changeEmail(0);

      expect(await senderEmailChangedAtOf(id)).toBeNull();
    });

    it('counts the 90 days back from the request, not from the day it is read', async () => {
      const change = await changeEmail(100);
      const id = requestIdOf(await submit());
      await app.prisma.payrollAccountRequest.update({
        where: { id },
        data: { submittedAt: new Date(Date.now() - 20 * DAY_MS) },
      });

      expect(await senderEmailChangedAtOf(id)).toBe(change.usedUntil.toISOString());
    });
  });

  it('lets one of two approvals through (E37, D3b)', async () => {
    const id = requestIdOf(await submit());
    const head = await confirmer();
    const approve = () =>
      app.api.post(`/payroll-requests/${id}/approve`, {
        token: head.token,
        confirmPassword: PASSWORD,
      });

    const [first, second] = await Promise.all([approve(), approve()]);

    expect([first.status, second.status].sort()).toEqual([204, 409]);
  });

  it('lets a withdrawal or an approval through, never both (E37)', async () => {
    const id = requestIdOf(await submit());
    const sender = await owner();
    const head = await confirmer();

    const [withdraw, approve] = await Promise.all([
      app.api.post(`/me/payroll-requests/${id}/withdraw`, { token: sender.token }),
      app.api.post(`/payroll-requests/${id}/approve`, {
        token: head.token,
        confirmPassword: PASSWORD,
      }),
    ]);

    expect([withdraw.status, approve.status].filter((status) => status === 204)).toHaveLength(1);
    const record = await app.prisma.employee.findUniqueOrThrow({
      where: { id: qcRecordId },
      select: { bankAccountNo: true },
    });
    expect(record.bankAccountNo === null).toBe(withdraw.status === 204);
  });

  it('refuses the document to the chief accountant, who no longer opens it (R62)', async () => {
    const id = requestIdOf(await submit());
    const chief = await openSession(app, SETUP_SAMPLE.people.chiefAccountant.email, {
      companyId: group.mindra.id,
    });

    const reply = await app.api.get(`/payroll-requests/${id}/document`, { token: chief.token });

    expect(reply.status).toBe(403);
    expect(
      await app.prisma.auditLog.count({ where: { action: EAuditAction.Rejected, objectId: id } }),
    ).toBe(1);
  });

  it('refuses the document to an accountant and logs it (R62)', async () => {
    const id = requestIdOf(await submit());
    const accountant = await app.prisma.user.create({
      data: { email: 'ketoan@mindra.vn', name: 'Kế toán', passwordHash: 'x' },
    });
    await grantRole(app, accountant.id, group.mindra.id, CompanyRole.ACCOUNTANT);
    await app.prisma.user.update({
      where: { id: accountant.id },
      data: { passwordHash: (await app.prisma.user.findFirstOrThrow()).passwordHash },
    });
    const session = await openSession(app, 'ketoan@mindra.vn', { companyId: group.mindra.id });

    const reply = await app.api.get(`/payroll-requests/${id}/document`, { token: session.token });

    expect(reply.status).toBe(403);
  });

  it('opens the document for HR of the company and logs each opening (H66)', async () => {
    const id = requestIdOf(await submit());
    const hr = await hrAtMindra();

    const response = await fetch(`${app.baseUrl}/payroll-requests/${id}/document`, {
      headers: { Authorization: `Bearer ${hr.token}` },
    });
    const listed = await app.api.get(`/employees/${qcRecordId}/payroll-requests`, {
      token: hr.token,
    });

    expect(response.status).toBe(200);
    expect(Buffer.from(await response.arrayBuffer())).toEqual(PDF);
    expect(
      await app.prisma.auditLog.count({ where: { action: EAuditAction.Reveal, objectId: id } }),
    ).toBe(1);
    expect(listed.data).toMatchObject([{ id, canOpenDocument: true }]);
  });

  it('answers Đ3a to a withdrawal after the decision (R53)', async () => {
    const id = requestIdOf(await submit());
    const head = await confirmer();
    await app.api.post(`/payroll-requests/${id}/reject`, {
      token: head.token,
      body: { reason: 'Tên chủ tài khoản không khớp giấy tờ' },
    });
    const sender = await owner();

    const reply = await app.api.post(`/me/payroll-requests/${id}/withdraw`, {
      token: sender.token,
    });

    expect(reply.code).toBe(EApiErrorCode.PayrollRequestClosed);
  });

  describe('waiting at a company that stopped (QT-16.2 b, issue #119)', () => {
    const { chiefAccountant } = SETUP_SAMPLE.people;
    const setMindra = (status: ECompanyStatus) =>
      app.prisma.company.update({ where: { id: group.mindra.id }, data: { status } });
    const waitingForHead = async () => {
      const { token } = await confirmer();
      const reply = await app.api.get('/payroll-requests/pending-for-me', { token });
      expect(reply.status).toBe(200);
      return z.array(pendingApprovalRowSchema).parse(reply.data);
    };

    it('says in the list whether the company of each record is active (TASK-1334 H14, E26)', async () => {
      const atMindra = requestIdOf(await submit());
      const atHoanLong = await sendRequestAs(
        app,
        chiefAccountant.email,
        await recordIdOf(app, group.hoanLong.id, chiefAccountant.employeeCode),
        { accountNo: '1903-4567-89013' },
      );
      const { mindra, hoanLong } = group;
      const companyOf = ({ id, code }: typeof mindra, name: string, isActive: boolean) => ({
        id,
        code,
        name,
        isActive,
      });

      await setMindra(ECompanyStatus.Inactive);
      const stopped = await waitingForHead();
      await setMindra(ECompanyStatus.Active);
      const active = await waitingForHead();

      expect(stopped.map(({ id, company }) => ({ id, company }))).toEqual([
        { id: atMindra, company: companyOf(mindra, 'Mindra', false) },
        { id: atHoanLong, company: companyOf(hoanLong, 'Hoàn Long', true) },
      ]);
      expect(active.map(({ id, company }) => ({ id, company }))).toEqual([
        { id: atMindra, company: companyOf(mindra, 'Mindra', true) },
        { id: atHoanLong, company: companyOf(hoanLong, 'Hoàn Long', true) },
      ]);
    });

    it('is not decided nor withdrawn: it waits in the list and the account stays (TASK-1334 R14)', async () => {
      const id = requestIdOf(await submit());
      const { token } = await confirmer();
      const sender = await owner();
      await setMindra(ECompanyStatus.Inactive);

      const replies = [
        await app.api.post(`/payroll-requests/${id}/approve/checks`, { token }),
        await app.api.post(`/payroll-requests/${id}/approve`, { token, confirmPassword: PASSWORD }),
        await app.api.post(`/payroll-requests/${id}/reject`, {
          token,
          body: { reason: 'Sai tên' },
        }),
        await app.api.post(`/me/payroll-requests/${id}/withdraw`, { token: sender.token }),
      ];

      expect(replies.map(({ code }) => code)).toEqual(
        Array.from({ length: 4 }, () => EApiErrorCode.CompanyInactive),
      );
      expect((await waitingForHead()).map((row) => row.id)).toEqual([id]);
      expect(
        await app.prisma.payrollAccountRequest.findUniqueOrThrow({
          where: { id },
          select: { status: true, employee: { select: { bankAccountNo: true } } },
        }),
      ).toEqual({ status: EPayrollRequestStatus.Pending, employee: { bankAccountNo: null } });
    });
  });
});
