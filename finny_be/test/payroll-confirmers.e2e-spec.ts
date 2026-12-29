import {
  EApiErrorCode,
  EAuditAction,
  ECompanyStatus,
  EDepartmentStatus,
  EPayrollConfirmerRole,
  EPayrollRequestKind,
  EPayrollRequestStatus,
  PAYROLL_REJECT_REASON_MAX_LENGTH,
} from '@finny/shared';
import { CompanyRole, EmployeeStatus, User, UserStatus } from '@prisma/client';
import {
  createEmployee,
  createUser,
  grantRole,
  IGroup,
  ISession,
  openSession,
  PASSWORD,
  setUpGroup,
  SETUP_SAMPLE,
} from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { recordIdOf, storeDocument, submitOwnRequest } from './support/payroll-requests';
import { fieldsRejectedSchema } from './support/schemas';

const { people } = SETUP_SAMPLE;
const { HrHead, Ceo } = EPayrollConfirmerRole;

/**
 * TASK-1353, FIN-01 Bảng 3.2, QT-44.5, QT-44.9 over HTTP: who confirms a payroll account request.
 * The HR head (the head of the department marked "Là Bộ phận Nhân sự"), the director for that
 * person's own record, the substitutes of QT-44.5 d, and what changes when people change.
 */
describe('Who confirms a payroll account request (e2e)', () => {
  let app: ITestApp;
  let group: IGroup;

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    group = await setUpGroup(app);
  });

  afterAll(() => app.close());

  const sessionOf = (person: keyof typeof people): Promise<ISession> =>
    openSession(app, people[person].email);
  const ownRecordOf = (person: keyof typeof people, company: 'hoanLong' | 'mindra') =>
    recordIdOf(app, group[company].id, people[person].employeeCode);
  /** The person sends a request for their own record at the company; the reply of the route. */
  const send = async (person: keyof typeof people, company: 'hoanLong' | 'mindra' = 'hoanLong') =>
    submitOwnRequest(app, await sessionOf(person), await ownRecordOf(person, company));
  const confirmerOf = (reply: IReply) => (reply.data as { confirmer: unknown }).confirmer;
  const idOf = (reply: IReply): string => (reply.data as { request: { id: string } }).request.id;
  const open = async (person: keyof typeof people, id: string): Promise<number> =>
    (await app.api.get(`/payroll-requests/${id}`, { token: (await sessionOf(person)).token }))
      .status;
  const waitingFor = async (session: ISession): Promise<string[]> =>
    (
      (await app.api.get('/payroll-requests/pending-for-me', { token: session.token })).data as {
        id: string;
      }[]
    ).map(({ id }) => id);
  const approve = (session: ISession, id: string): Promise<IReply> =>
    app.api.post(`/payroll-requests/${id}/approve`, {
      token: session.token,
      confirmPassword: PASSWORD,
    });
  const checkApproval = (session: ISession, id: string): Promise<IReply> =>
    app.api.post(`/payroll-requests/${id}/approve/checks`, { token: session.token });
  const reject = (session: ISession, id: string, reason = 'Sai tên chủ tài khoản') =>
    app.api.post(`/payroll-requests/${id}/reject`, { token: session.token, body: { reason } });
  const setStatus = (user: User, status: UserStatus) =>
    app.prisma.user.update({ where: { id: user.id }, data: { status } });
  const hrDepartmentOfHoanLong = () =>
    app.prisma.department.findUniqueOrThrow({
      where: { companyId_code: { companyId: group.hoanLong.id, code: 'NS' } },
    });
  /** Marks a department of Mindra, headed by the given person. */
  const markAtMindra = (code: string, head: User) =>
    app.prisma.department.update({
      where: { companyId_code: { companyId: group.mindra.id, code } },
      data: { isHrDepartment: true, headUserId: head.id },
    });
  const statusOf = async (id: string): Promise<string> =>
    (await app.prisma.payrollAccountRequest.findUniqueOrThrow({ where: { id } })).status;

  describe('fixing the confirmer when the request is sent (Bảng 3.2, QT-44.5 a to f, h)', () => {
    it("H60 gives a record of Hoàn Long, the chief accountant's too, to its HR head", async () => {
      const reply = await send('chiefAccountant');

      expect(confirmerOf(reply)).toEqual({
        role: HrHead,
        companyName: 'Hoàn Long',
        isOtherCompany: false,
      });
      expect(await waitingFor(await sessionOf('hrHead'))).toEqual([idOf(reply)]);
      expect(await waitingFor(await sessionOf('chiefAccountant'))).toEqual([]);
    });

    it("H61 gives the HR head's own record to the director of the company", async () => {
      const reply = await send('hrHead');

      expect(confirmerOf(reply)).toEqual({
        role: Ceo,
        companyName: 'Hoàn Long',
        isOtherCompany: false,
      });
      expect(await waitingFor(await sessionOf('ceoHoanLong'))).toEqual([idOf(reply)]);
      expect(await waitingFor(await sessionOf('hrHead'))).toEqual([]);
    });

    it('H62 gives a record of Mindra, which has no HR department, to the HR head of Hoàn Long', async () => {
      const reply = await send('directorMindra', 'mindra');

      expect(confirmerOf(reply)).toEqual({
        role: HrHead,
        companyName: 'Hoàn Long',
        isOtherCompany: true,
      });
      expect(await open('directorMindra', idOf(reply))).toBe(403);
      expect((await approve(await sessionOf('hrHead'), idOf(reply))).status).toBe(204);
    });

    it('H63 gives a record the HR head of Hoàn Long has at Mindra to the director of Mindra', async () => {
      await createEmployee(app, group.people.hrHead.id, group.mindra.id);
      const hr = await sessionOf('hrHead');
      const own = await app.prisma.employee.findFirstOrThrow({
        where: { companyId: group.mindra.id, userId: hr.userId },
      });

      const reply = await submitOwnRequest(app, hr, own.id);

      expect(confirmerOf(reply)).toEqual({
        role: Ceo,
        companyName: 'Mindra',
        isOtherCompany: false,
      });
      expect((await approve(await sessionOf('directorMindra'), idOf(reply))).status).toBe(204);
    });

    it('H72 gives a record of Mindra to the HR head Mindra has once a department is marked', async () => {
      await markAtMindra('CL', group.people.strategyHead);

      const reply = await send('qcHead', 'mindra');

      expect(confirmerOf(reply)).toEqual({
        role: HrHead,
        companyName: 'Mindra',
        isOtherCompany: false,
      });
      expect(await open('strategyHead', idOf(reply))).toBe(200);
      expect(await waitingFor(await sessionOf('hrHead'))).toEqual([]);
    });

    it('E41 fixes the director while the HR head is locked, and keeps the director once unlocked', async () => {
      await setStatus(group.people.hrHead, UserStatus.LOCKED);

      const reply = await send('chiefAccountant');
      await setStatus(group.people.hrHead, UserStatus.ACTIVE);

      expect(confirmerOf(reply)).toMatchObject({ role: Ceo, isOtherCompany: false });
      expect(await open('hrHead', idOf(reply))).toBe(403);
      expect((await approve(await sessionOf('ceoHoanLong'), idOf(reply))).status).toBe(204);
    });

    it('E43 goes to the director of Mindra, then of Hoàn Long, when no HR head is valid', async () => {
      await setStatus(group.people.hrHead, UserStatus.LOCKED);
      const first = await send('qcHead', 'mindra');
      const qc = await sessionOf('qcHead');
      await app.api.post(`/me/payroll-requests/${idOf(first)}/withdraw`, { token: qc.token });
      await setStatus(group.people.directorMindra, UserStatus.LOCKED);

      const second = await send('qcHead', 'mindra');

      expect(confirmerOf(first)).toEqual({
        role: Ceo,
        companyName: 'Mindra',
        isOtherCompany: false,
      });
      expect(confirmerOf(second)).toEqual({
        role: Ceo,
        companyName: 'Hoàn Long',
        isOtherCompany: true,
      });
    });

    it('E44 does not count a head who resigned there, nor the head of a marked department that is stopped', async () => {
      const head = await app.prisma.employee.findUniqueOrThrow({
        where: {
          companyId_userId: { companyId: group.hoanLong.id, userId: group.people.hrHead.id },
        },
      });
      await createEmployee(app, group.people.hrHead.id, group.mindra.id);
      await app.prisma.employee.update({
        where: { id: head.id },
        data: { status: EmployeeStatus.RESIGNED, resignationDate: new Date('2027-02-01') },
      });
      const resigned = await send('chiefAccountant');
      const chief = await sessionOf('chiefAccountant');
      await app.api.post(`/me/payroll-requests/${idOf(resigned)}/withdraw`, { token: chief.token });
      await app.prisma.employee.update({
        where: { id: head.id },
        data: { status: EmployeeStatus.ACTIVE, resignationDate: null },
      });
      await app.prisma.department.update({
        where: { id: (await hrDepartmentOfHoanLong()).id },
        data: { status: EDepartmentStatus.Inactive },
      });

      const stopped = await send('chiefAccountant');

      expect(confirmerOf(resigned)).toMatchObject({ role: Ceo, companyName: 'Hoàn Long' });
      expect(confirmerOf(stopped)).toMatchObject({ role: Ceo, companyName: 'Hoàn Long' });
      // Story question 12 (issue #125): the mark stays on the stopped department.
      expect((await hrDepartmentOfHoanLong()).isHrDepartment).toBe(true);
    });

    it('E42 sends all the same when nobody may confirm, and waits for an HR head to be valid again', async () => {
      await setStatus(group.people.hrHead, UserStatus.LOCKED);
      await app.prisma.company.update({
        where: { id: group.mindra.id },
        data: { status: ECompanyStatus.Inactive },
      });

      const reply = await send('ceoHoanLong');

      expect(reply.status).toBe(201);
      expect(confirmerOf(reply)).toBeNull();
      expect(await open('ceoHoanLong', idOf(reply))).toBe(403);
      expect(await open('directorMindra', idOf(reply))).toBe(403);
      await setStatus(group.people.hrHead, UserStatus.ACTIVE);
      expect(await open('hrHead', idOf(reply))).toBe(200);
    });

    it('E39 never fails when the head of the HR department is removed as a request is sent', async () => {
      const chief = await sessionOf('chiefAccountant');
      const recordId = await ownRecordOf('chiefAccountant', 'hoanLong');
      const { id: departmentId } = await hrDepartmentOfHoanLong();

      const [sent] = await Promise.all([
        submitOwnRequest(app, chief, recordId),
        app.prisma.department.update({ where: { id: departmentId }, data: { headUserId: null } }),
      ]);

      expect(sent.status).toBe(201);
      // Fixed on the director after the removal, or the director stands in for the head removed.
      expect(await open('ceoHoanLong', idOf(sent))).toBe(200);
    });
  });

  describe('who may decide a waiting request (D1a, QT-44.9 a to c)', () => {
    it('H79 lets a new head of the marked department decide, and no longer the one before', async () => {
      const id = idOf(await send('chiefAccountant'));
      await app.prisma.department.update({
        where: { id: (await hrDepartmentOfHoanLong()).id },
        data: { headUserId: group.people.salesHead.id },
      });

      expect(await statusOf(id)).toBe(EPayrollRequestStatus.Pending);
      expect(await open('hrHead', id)).toBe(403);
      expect((await approve(await sessionOf('salesHead'), id)).status).toBe(204);
    });

    it('E40 hands a request over to the director while its HR head is locked, and back once unlocked', async () => {
      const id = idOf(await send('chiefAccountant'));
      const director = await sessionOf('ceoHoanLong');
      await setStatus(group.people.hrHead, UserStatus.LOCKED);

      expect(await waitingFor(director)).toEqual([id]);
      expect(await open('ceoHoanLong', id)).toBe(200);

      await setStatus(group.people.hrHead, UserStatus.ACTIVE);

      expect(await waitingFor(director)).toEqual([]);
      expect(await open('ceoHoanLong', id)).toBe(403);
      expect(await open('hrHead', id)).toBe(200);
    });

    it('E45 gives a request sent under the old rule to the substitute, not to the chief accountant', async () => {
      const hr = group.people.hrHead;
      const request = await app.prisma.payrollAccountRequest.create({
        data: {
          employeeId: await ownRecordOf('qcHead', 'mindra'),
          kind: EPayrollRequestKind.Remove,
          reason: 'Đã đóng tài khoản',
          documentId: await storeDocument(app, hr.id),
          approverRole: CompanyRole.CHIEF_ACCOUNTANT,
          approverCompanyId: group.mindra.id,
          submittedById: hr.id,
        },
      });

      expect(await open('chiefAccountant', request.id)).toBe(403);
      expect(await open('hrHead', request.id)).toBe(403);
      expect(await waitingFor(await sessionOf('directorMindra'))).toEqual([request.id]);
      expect((await reject(await sessionOf('directorMindra'), request.id)).status).toBe(204);
    });

    it('R61 answers D3f, before any password, to a head replaced after the dialog was opened', async () => {
      const id = idOf(await send('chiefAccountant'));
      const hr = await sessionOf('hrHead');
      expect(await open('hrHead', id)).toBe(200);
      await app.prisma.department.update({
        where: { id: (await hrDepartmentOfHoanLong()).id },
        data: { headUserId: group.people.salesHead.id },
      });

      const replies = [await checkApproval(hr, id), await approve(hr, id), await reject(hr, id)];

      expect(replies.map(({ code }) => code)).toEqual([
        EApiErrorCode.PayrollConfirmerNoLongerValid,
        EApiErrorCode.PayrollConfirmerNoLongerValid,
        EApiErrorCode.PayrollConfirmerNoLongerValid,
      ]);
      expect(await statusOf(id)).toBe(EPayrollRequestStatus.Pending);
      expect(
        await app.prisma.auditLog.count({ where: { action: EAuditAction.Rejected, objectId: id } }),
      ).toBe(3);
    });

    it('never fails when the head is replaced as they confirm: the decision goes through or answers D3f', async () => {
      const id = idOf(await send('chiefAccountant'));
      const hr = await sessionOf('hrHead');
      const departmentId = (await hrDepartmentOfHoanLong()).id;

      const [decision] = await Promise.all([
        approve(hr, id),
        app.prisma.department.update({
          where: { id: departmentId },
          data: { headUserId: group.people.salesHead.id },
        }),
      ]);

      // D3f is read again where the decision is written (QT-44.9 c): never a server error.
      const isConfirmed = decision.status === 204;
      expect(isConfirmed || decision.code === EApiErrorCode.PayrollConfirmerNoLongerValid).toBe(
        true,
      );
      expect(await statusOf(id)).toBe(
        isConfirmed ? EPayrollRequestStatus.Approved : EPayrollRequestStatus.Pending,
      );
    });

    it('tells someone who does not confirm nothing of the state of a request: D3f whatever it is', async () => {
      const id = idOf(await send('chiefAccountant'));
      const outsider = await sessionOf('salesHead');
      const ask = async () => [
        (await checkApproval(outsider, id)).code,
        (await approve(outsider, id)).code,
        (await reject(outsider, id)).code,
      ];
      const refused = Array.from({ length: 3 }, () => EApiErrorCode.PayrollConfirmerNoLongerValid);

      expect(await ask()).toEqual(refused);
      await approve(await sessionOf('hrHead'), id);
      expect(await ask()).toEqual(refused);
      expect(
        await app.prisma.auditLog.count({ where: { action: EAuditAction.Rejected, objectId: id } }),
      ).toBe(6);
    });

    it('R58 answers D3b before any password once the request is decided', async () => {
      const id = idOf(await send('chiefAccountant'));
      const hr = await sessionOf('hrHead');
      await approve(hr, id);

      const replies = [await checkApproval(hr, id), await approve(hr, id), await reject(hr, id)];

      expect(replies.map(({ code }) => code)).toEqual([
        EApiErrorCode.PayrollRequestClosed,
        EApiErrorCode.PayrollRequestClosed,
        EApiErrorCode.PayrollRequestClosed,
      ]);
    });
  });

  describe('what a confirmer may still do (D3c, D3g, Bảng 4.8b)', () => {
    it('E60 only lets a request be rejected once the account of its owner is locked', async () => {
      const id = idOf(await send('chiefAccountant'));
      const hr = await sessionOf('hrHead');
      await setStatus(group.people.chiefAccountant, UserStatus.LOCKED);

      const dialog = await app.api.get(`/payroll-requests/${id}`, { token: hr.token });
      const checked = await checkApproval(hr, id);
      const approved = await approve(hr, id);

      expect(dialog.data).toMatchObject({ isOwnerLocked: true });
      expect([checked.code, approved.code]).toEqual([
        EApiErrorCode.PayrollOwnerLocked,
        EApiErrorCode.PayrollOwnerLocked,
      ]);
      expect(await statusOf(id)).toBe(EPayrollRequestStatus.Pending);
      expect((await reject(hr, id)).status).toBe(204);
    });

    it('confirms the request of an owner who resigned there while the account is open (story question 10)', async () => {
      const id = idOf(await send('qcHead', 'mindra'));
      await createEmployee(app, group.people.qcHead.id, group.hoanLong.id);
      await app.prisma.employee.update({
        where: { id: await ownRecordOf('qcHead', 'mindra') },
        data: { status: EmployeeStatus.RESIGNED, resignationDate: new Date('2027-02-01') },
      });
      const hr = await sessionOf('hrHead');

      const dialog = await app.api.get(`/payroll-requests/${id}`, { token: hr.token });

      expect(dialog.data).toMatchObject({ isOwnerLocked: false });
      expect((await approve(hr, id)).status).toBe(204);
    });

    it('E61 decides nothing while the company of the record is inactive', async () => {
      const id = idOf(await send('qcHead', 'mindra'));
      const hr = await sessionOf('hrHead');
      await app.prisma.company.update({
        where: { id: group.mindra.id },
        data: { status: ECompanyStatus.Inactive },
      });

      const replies = [await checkApproval(hr, id), await approve(hr, id), await reject(hr, id)];

      expect(replies.map(({ code }) => code)).toEqual([
        EApiErrorCode.CompanyInactive,
        EApiErrorCode.CompanyInactive,
        EApiErrorCode.CompanyInactive,
      ]);
      expect(await statusOf(id)).toBe(EPayrollRequestStatus.Pending);
    });

    it('gives a request at an inactive company to the HR head of its parent once its own is locked, and to nobody to decide, until it is active again (TASK-1334 E30, E31)', async () => {
      await markAtMindra('CL', group.people.strategyHead);
      const id = idOf(await send('qcHead', 'mindra'));
      const setMindra = (status: ECompanyStatus) =>
        app.prisma.company.update({ where: { id: group.mindra.id }, data: { status } });
      const parentHead = await sessionOf('hrHead');
      const director = await sessionOf('directorMindra');
      expect(await waitingFor(parentHead)).toEqual([]);
      await setStatus(group.people.strategyHead, UserStatus.LOCKED);
      await setMindra(ECompanyStatus.Inactive);

      expect(await waitingFor(parentHead)).toEqual([id]);
      expect(await waitingFor(director)).toEqual([]);
      expect(await open('hrHead', id)).toBe(200);
      expect(await open('directorMindra', id)).toBe(403);
      const refused = [
        await checkApproval(parentHead, id),
        await approve(parentHead, id),
        await reject(parentHead, id),
      ];
      expect(refused.map(({ code }) => code)).toEqual([
        EApiErrorCode.CompanyInactive,
        EApiErrorCode.CompanyInactive,
        EApiErrorCode.CompanyInactive,
      ]);
      expect(await statusOf(id)).toBe(EPayrollRequestStatus.Pending);

      await setMindra(ECompanyStatus.Active);
      expect(await waitingFor(parentHead)).toEqual([id]);
      expect(await waitingFor(director)).toEqual([]);
      expect((await approve(parentHead, id)).status).toBe(204);
    });

    it('E48, R57 takes a reason of 1.000 characters to reject, and refuses one of 1.001', async () => {
      const id = idOf(await send('chiefAccountant'));
      const hr = await sessionOf('hrHead');
      const longest = 'L'.repeat(PAYROLL_REJECT_REASON_MAX_LENGTH);

      const tooLong = await reject(hr, id, `${longest}L`);
      const blank = await reject(hr, id, '   ');
      const taken = await reject(hr, id, longest);

      expect(tooLong.code).toBe(EApiErrorCode.ValidationFailed);
      expect(fieldsRejectedSchema.parse(blank.body).fieldErrors).toEqual([
        { field: 'reason', code: EApiErrorCode.FieldRequired, mentions: [] },
      ]);
      expect(taken.status).toBe(204);
      expect(
        (await app.prisma.payrollAccountRequest.findUniqueOrThrow({ where: { id } })).rejectReason,
      ).toBe(longest);
    });
  });

  describe('the menu entry "Đề nghị chờ tôi duyệt" (UC 4.2)', () => {
    const shows = async (session: ISession): Promise<boolean> =>
      (
        (await app.api.get('/me/approver-status', { token: session.token })).data as {
          showsPendingApprovals: boolean;
        }
      ).showsPendingApprovals;

    it('H75, H76 shows for a chief accountant, a director and the HR head, for nobody else', async () => {
      // Without the HR role: the position alone, with any role, is what counts.
      await app.prisma.userCompanyRole.deleteMany({
        where: { userId: group.people.hrHead.id, role: CompanyRole.HR },
      });

      expect(await shows(await sessionOf('chiefAccountant'))).toBe(true);
      expect(await shows(await sessionOf('ceoHoanLong'))).toBe(true);
      expect(await shows(await sessionOf('directorMindra'))).toBe(true);
      expect(await shows(await sessionOf('hrHead'))).toBe(true);
      expect(await shows(await sessionOf('qcHead'))).toBe(false);
      expect(await waitingFor(await sessionOf('qcHead'))).toEqual([]);
    });
  });

  describe('an HR head who holds no role at any company (project owner, TASK-1317)', () => {
    it('sees no menu entry and no request, decides nothing, and nobody stands in; a role given opens it all', async () => {
      const head = await createUser(app, { name: 'Trưởng phòng mới' });
      await createEmployee(app, head.id, group.mindra.id);
      const department = await app.prisma.department.findFirstOrThrow({
        where: { companyId: group.mindra.id, employees: { some: { userId: head.id } } },
      });
      await app.prisma.department.update({
        where: { id: department.id },
        data: { isHrDepartment: true, headUserId: head.id },
      });
      const sent = await send('qcHead', 'mindra');
      const id = idOf(sent);
      const session = await openSession(app, head.email);
      const status = () => app.api.get('/me/approver-status', { token: session.token });

      expect(confirmerOf(sent)).toMatchObject({ role: HrHead, companyName: 'Mindra' });
      expect((await status()).data).toEqual({ showsPendingApprovals: false });
      expect(await waitingFor(session)).toEqual([]);
      expect((await app.api.get(`/payroll-requests/${id}`, { token: session.token })).status).toBe(
        403,
      );
      expect((await approve(session, id)).code).toBe(EApiErrorCode.PayrollConfirmerNoLongerValid);
      expect((await reject(session, id)).code).toBe(EApiErrorCode.PayrollConfirmerNoLongerValid);
      // The request waits for that person: no substitute steps in (QT-44.5 g is not built).
      expect(await open('directorMindra', id)).toBe(403);
      expect(await open('hrHead', id)).toBe(403);
      expect(await statusOf(id)).toBe(EPayrollRequestStatus.Pending);

      await grantRole(app, head.id, group.mindra.id, CompanyRole.REQUESTER);

      expect((await status()).data).toEqual({ showsPendingApprovals: true });
      expect(await waitingFor(session)).toEqual([id]);
      expect((await approve(session, id)).status).toBe(204);
    });
  });

  describe('the account linked to the record of an HR head (5i, QT-43.7 c)', () => {
    it('H77 keeps the account of the HR head on their record, not that of a head of another department', async () => {
      const hr = await openSession(app, people.hrHead.email, { companyId: group.hoanLong.id });
      const other = await createUser(app);
      await grantRole(app, other.id, group.hoanLong.id, CompanyRole.HR);
      const editor = await openSession(app, other.email, { companyId: group.hoanLong.id });
      const edit = async (employeeId: string, userId: string | null) => {
        const record = (await app.api.get(`/employees/${employeeId}`, { token: hr.token }))
          .data as {
          fullName: string;
          department: { id: string };
          jobTitle: string | null;
          hireDate: string | null;
          updatedAt: string;
        };
        return app.api.patch(`/employees/${employeeId}`, {
          token: editor.token,
          companyId: editor.companyId,
          body: {
            fullName: record.fullName,
            userId,
            departmentId: record.department.id,
            jobTitle: record.jobTitle,
            managerId: null,
            // A seeded record gets its citizen id with its first edit (QT-21 d).
            citizenId: '001190012345',
            hireDate: record.hireDate,
            updatedAt: record.updatedAt,
          },
        });
      };
      const spare = await createUser(app);
      // With no other working record, the HR role is the reason given (5i, reason 7 before 8).
      const onLastRecord = await edit(await ownRecordOf('hrHead', 'hoanLong'), null);
      expect(fieldsRejectedSchema.parse(onLastRecord.body).fieldErrors).toEqual([
        {
          field: 'userId',
          code: EApiErrorCode.EmployeeLinkLastWorkingRecord,
          mentions: ['Nhân sự'],
        },
      ]);
      await createEmployee(app, group.people.hrHead.id, group.mindra.id);

      const unlinked = await edit(await ownRecordOf('hrHead', 'hoanLong'), null);
      const changed = await edit(await ownRecordOf('hrHead', 'hoanLong'), spare.id);
      const ofSales = await edit(await ownRecordOf('salesHead', 'hoanLong'), null);

      for (const reply of [unlinked, changed]) {
        expect(fieldsRejectedSchema.parse(reply.body).fieldErrors).toEqual([
          { field: 'userId', code: EApiErrorCode.EmployeeLinkHrHead, mentions: [] },
        ]);
      }
      expect(ofSales.status).toBe(200);
      expect(ofSales.data).toMatchObject({ user: null });
    });
  });
});
