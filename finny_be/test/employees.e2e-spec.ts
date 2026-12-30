import { randomUUID } from 'node:crypto';
import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EPayrollRequestHint,
  EPermissionAction,
} from '@finny/shared';
import { CompanyRole, EmployeeStatus, UserStatus } from '@prisma/client';
import { EmployeeAccessService } from '../src/modules/employees/employee-access.service';
import { ResignationJobService } from '../src/modules/scheduler/resignation-job.service';
import {
  allow,
  createUser,
  grantRole,
  IGroup,
  ISession,
  openSession,
  setUpGroup,
  SETUP_SAMPLE,
} from './support/actors';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { UNREAL_DAYS } from './support/days';
import { expectHistoryInTwenties } from './support/history';
import { versionOf } from './support/versions';

const CITIZEN_ID = '001190012345';

/**
 * FIN-01 UC 4.8 over HTTP: who may write a record (QT-23.1, QT-31.6), the numbers that must stay
 * unique in a company when two saves meet (QT-21 f h, E03, E04), and "Hiện" (QT-21a).
 */
describe('Employee records (e2e)', () => {
  let app: ITestApp;
  let group: IGroup;
  let departmentId: string;

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    group = await setUpGroup(app);
    const department = await app.prisma.department.findFirstOrThrow({
      where: { companyId: group.mindra.id },
      select: { id: true },
    });
    departmentId = department.id;
  });

  afterAll(() => app.close());

  const hrAtMindra = () =>
    openSession(app, SETUP_SAMPLE.people.hrHead.email, { companyId: group.mindra.id });

  const newRecord = (overrides: Record<string, unknown> = {}) => ({
    code: 'NV020',
    fullName: 'Nguyễn Văn A',
    userId: null,
    departmentId,
    jobTitle: null,
    managerId: null,
    citizenId: CITIZEN_ID,
    personalTaxCode: null,
    socialInsuranceNo: null,
    hireDate: '2027-01-05',
    ...overrides,
  });

  const createAs = async (overrides: Record<string, unknown> = {}) => {
    const hr = await hrAtMindra();
    return app.api.post('/employees', {
      token: hr.token,
      companyId: hr.companyId,
      body: newRecord(overrides),
    });
  };

  const fieldCodes = (body: unknown): string[] =>
    ((body as { fieldErrors?: { field: string; code: string }[] }).fieldErrors ?? []).map(
      ({ field, code }) => `${field}:${code}`,
    );

  it('lets HR add a record and logs it (H04)', async () => {
    const reply = await createAs();

    expect(reply.status).toBe(201);
    expect(reply.data).toMatchObject({ code: 'NV020', citizenId: '********2345' });
    const lines = await app.prisma.auditLog.count({
      where: { objectType: 'EMPLOYEE', action: EAuditAction.Create, module: EAuditModule.Fin01Hr },
    });
    expect(lines).toBeGreaterThan(0);
  });

  it('reports every missing field at once (R04)', async () => {
    const reply = await createAs({ code: '', fullName: '', departmentId: '', citizenId: null });

    expect(reply.code).toBe(EApiErrorCode.FieldsRejected);
    expect(fieldCodes(reply.body)).toEqual([
      'code:FIELD_REQUIRED',
      'fullName:FIELD_REQUIRED',
      'departmentId:FIELD_REQUIRED',
      'citizenId:FIELD_REQUIRED',
    ]);
  });

  it('refuses a code and a citizen id already used in the company (R05, R07)', async () => {
    expect((await createAs()).status).toBe(201);

    const reply = await createAs({ code: 'NV020', citizenId: CITIZEN_ID });

    expect(fieldCodes(reply.body)).toEqual([
      'code:EMPLOYEE_CODE_TAKEN',
      'citizenId:EMPLOYEE_NUMBER_TAKEN',
    ]);
  });

  it('takes no day that does not exist, and keeps the saved one (FIN-02 US-02 R57, R58)', async () => {
    const added = await createAs();
    const { id, updatedAt } = added.data as { id: string; updatedAt: string };
    const hr = await hrAtMindra();
    const as = { token: hr.token, companyId: hr.companyId };
    const resign = (date: unknown) =>
      app.api.post(`/employees/${id}/resignation`, { ...as, body: { date, updatedAt } });

    for (const day of [...UNREAL_DAYS, '']) {
      const replies = [
        await createAs({ code: 'NV021', citizenId: '001190099999', hireDate: day }),
        await app.api.patch(`/employees/${id}`, {
          ...as,
          body: { ...newRecord(), code: undefined, hireDate: day, updatedAt },
        }),
        await resign(day),
        await app.api.post(`/employees/${id}/rehire`, {
          ...as,
          body: { date: day, isResignationMistaken: false, citizenId: null, updatedAt },
        }),
      ];
      expect([day, ...replies.map(({ status }) => status)]).toEqual([day, 400, 400, 400, 400]);
    }
    expect((await resign(null)).status).toBe(400);
    const rows = await app.prisma.employee.findMany({
      where: { code: { in: ['NV020', 'NV021'] } },
      select: { hireDate: true, resignationDate: true },
    });
    expect(rows).toEqual([{ hireDate: new Date('2027-01-05'), resignationDate: null }]);
  });

  it('takes the same code and citizen id at another company (H09)', async () => {
    expect((await createAs()).status).toBe(201);
    const hr = await openSession(app, SETUP_SAMPLE.people.hrHead.email, {
      companyId: group.hoanLong.id,
    });
    const hlDepartment = await app.prisma.department.findFirstOrThrow({
      where: { companyId: group.hoanLong.id },
      select: { id: true },
    });

    const reply = await app.api.post('/employees', {
      token: hr.token,
      companyId: hr.companyId,
      body: newRecord({ departmentId: hlDepartment.id }),
    });

    expect(reply.status).toBe(201);
  });

  it('keeps one record when two saves of one code meet (E03)', async () => {
    const [first, second] = await Promise.all([
      createAs({ citizenId: '001190011111' }),
      createAs({ citizenId: '001190022222' }),
    ]);

    expect([first.status, second.status].sort()).toEqual([201, 400]);
    expect(await app.prisma.employee.count({ where: { code: 'NV020' } })).toBe(1);
  });

  it('keeps one record when two saves of one citizen id meet (E03)', async () => {
    const [first, second] = await Promise.all([
      createAs({ code: 'NV021' }),
      createAs({ code: 'NV022' }),
    ]);

    expect([first.status, second.status].sort()).toEqual([201, 400]);
  });

  it('links an account to one record of a company only, also when two saves meet (E04)', async () => {
    const account = await app.prisma.user.create({
      data: { email: 'moi@mindra.vn', name: 'Người mới', passwordHash: 'x' },
    });

    const [first, second] = await Promise.all([
      createAs({ code: 'NV031', citizenId: '001190033333', userId: account.id }),
      createAs({ code: 'NV032', citizenId: '001190044444', userId: account.id }),
    ]);

    expect([first.status, second.status].sort()).toEqual([201, 400]);
  });

  it('refuses an administrator any write, logs the refusal, and gives no "Hiện" (R01, R28)', async () => {
    const admin = await openSession(app, SETUP_SAMPLE.people.administrator.email, {
      companyId: group.mindra.id,
    });
    const record = await app.prisma.employee.findFirstOrThrow({
      where: { companyId: group.mindra.id, code: 'NV012' },
      select: { id: true },
    });

    const write = await app.api.post('/employees', {
      token: admin.token,
      companyId: admin.companyId,
      body: newRecord(),
    });
    const reveal = await app.api.post(`/employees/${record.id}/reveal`, {
      token: admin.token,
      companyId: admin.companyId,
      body: { field: 'citizenId' },
    });

    expect(write.status).toBe(403);
    expect(reveal.status).toBe(403);
    expect(
      await app.prisma.auditLog.count({
        where: { action: EAuditAction.Rejected, actorId: admin.userId },
      }),
    ).toBeGreaterThanOrEqual(2);
  });

  it('keeps a record read-only for whoever lacks the HR role, a cell switched on or not (R02)', async () => {
    await allow(app, CompanyRole.ACCOUNTANT, [[EAuditModule.Fin01Hr, EPermissionAction.Update]]);
    const chief = await openSession(app, SETUP_SAMPLE.people.chiefAccountant.email, {
      companyId: group.hoanLong.id,
    });
    const record = await app.prisma.employee.findFirstOrThrow({
      where: { companyId: group.hoanLong.id },
      select: { id: true, updatedAt: true, fullName: true, departmentId: true },
    });

    const reply = await app.api.patch(`/employees/${record.id}`, {
      token: chief.token,
      companyId: chief.companyId,
      body: {
        fullName: record.fullName,
        userId: null,
        departmentId: record.departmentId,
        jobTitle: 'Kế toán',
        managerId: null,
        citizenId: CITIZEN_ID,
        hireDate: null,
        updatedAt: record.updatedAt.toISOString(),
      },
    });

    expect(reply.status).toBe(403);
  });

  it('refuses a save over a newer one of the same person (E78, MSG-CHUNG-03)', async () => {
    const { id, updatedAt } = (await createAs()).data as { id: string; updatedAt: string };
    const hr = await hrAtMindra();
    const save = (jobTitle: string) =>
      app.api.patch(`/employees/${id}`, {
        token: hr.token,
        companyId: hr.companyId,
        body: { ...newRecord(), code: undefined, jobTitle, updatedAt },
      });

    expect((await save('Một')).status).toBe(200);
    expect((await save('Hai')).code).toBe(EApiErrorCode.RecordChangedByYou);

    const { jobTitle } = await app.prisma.employee.findUniqueOrThrow({
      where: { id },
      select: { jobTitle: true },
    });
    expect(jobTitle).toBe('Một');
  });

  describe('the edit form (TASK-1461, 1463, 1467)', () => {
    /** A record at Mindra, and its edit form sent as HR with `changes`. */
    const openEdit = async (overrides: Record<string, unknown> = {}) => {
      const { id } = (await createAs(overrides)).data as { id: string };
      const { token, companyId } = await hrAtMindra();
      const readRecord = () => app.prisma.employee.findUniqueOrThrow({ where: { id } });
      const edit = async (changes: Record<string, unknown>) => {
        const { updatedAt } = await readRecord();
        return app.api.patch(`/employees/${id}`, {
          token,
          companyId,
          body: {
            ...newRecord(overrides),
            code: undefined,
            citizenId: undefined,
            updatedAt: updatedAt.toISOString(),
            ...changes,
          },
        });
      };
      return { id, as: { token, companyId }, readRecord, edit };
    };

    it('changes the code to one the company does not have, in one audit line (H103, QT-21 a)', async () => {
      const { id, as, readRecord, edit } = await openEdit();

      const reply = await edit({ code: ' NV99 ' });

      expect(reply.status).toBe(200);
      expect(reply.data).toMatchObject({ code: 'NV99' });
      expect((await readRecord()).code).toBe('NV99');
      const lines = await app.prisma.auditLog.findMany({
        where: { objectId: id, action: EAuditAction.Update },
        select: { before: true, after: true },
      });
      expect(lines).toEqual([{ before: { code: 'NV020' }, after: { code: 'NV99' } }]);
      const history = await app.api.get(`/employees/${id}/history?page=1&limit=20`, as);
      expect((history.data as unknown[])[0]).toMatchObject({
        field: 'CODE',
        before: 'NV020',
        after: 'NV99',
      });
    });

    it('keeps the code a form leaves out, as the release before sends it (E101)', async () => {
      const { readRecord, edit } = await openEdit();

      expect((await edit({ jobTitle: 'QC' })).status).toBe(200);
      expect(await readRecord()).toMatchObject({ code: 'NV020', jobTitle: 'QC' });
    });

    it('takes its own code in another case, and a code used at another company (E102)', async () => {
      const { readRecord, edit } = await openEdit();
      // Of Hoàn Long only.
      const { employeeCode: code } = SETUP_SAMPLE.people.hrHead;

      expect((await edit({ code: 'nv020' })).status).toBe(200);
      expect((await edit({ code })).status).toBe(200);
      expect((await readRecord()).code).toBe(code);
    });

    it('keeps a code of other characters while it is not edited (E113, QT-22)', async () => {
      const { readRecord, edit } = await openEdit({ code: 'NV 20/A' });

      expect((await edit({ code: 'NV 20/A', jobTitle: 'QC' })).status).toBe(200);
      expect(await readRecord()).toMatchObject({ code: 'NV 20/A', jobTitle: 'QC' });
    });

    it.each([
      ['', 'code:FIELD_REQUIRED'],
      ['NV 99', 'code:EMPLOYEE_CODE_INVALID'],
      ['NVĐ9', 'code:EMPLOYEE_CODE_INVALID'],
      ['nv021', 'code:EMPLOYEE_CODE_TAKEN'],
    ])('refuses the code "%s" and saves nothing (R101, R102, R103)', async (code, expected) => {
      await createAs({ code: 'NV021', citizenId: '001190099999' });
      const { readRecord, edit } = await openEdit();

      const reply = await edit({ code, jobTitle: 'QC' });

      expect(reply.status).toBe(400);
      expect(fieldCodes(reply.body)).toEqual([expected]);
      expect(await readRecord()).toMatchObject({ code: 'NV020', jobTitle: null });
    });

    it('names the code typed and the company when it is taken (R101, MSG-CHUNG-24)', async () => {
      await createAs({ code: 'NV021', citizenId: '001190099999' });
      const { edit } = await openEdit();

      const { body } = await edit({ code: 'nv021' });

      expect(body).toMatchObject({ fieldErrors: [{ mentions: ['nv021', 'Mindra'] }] });
    });

    it('gives a code to one of two records that take it at once (E103)', async () => {
      const one = await openEdit();
      const two = await openEdit({ code: 'NV021', citizenId: '001190099999' });

      const replies = await Promise.all([one.edit({ code: 'NV99' }), two.edit({ code: 'NV99' })]);

      expect(replies.map(({ status }) => status).sort()).toEqual([200, 400]);
      expect(replies.flatMap(({ body }) => fieldCodes(body))).toEqual(['code:EMPLOYEE_CODE_TAKEN']);
      expect(await app.prisma.employee.count({ where: { code: 'NV99' } })).toBe(1);
    });

    it('refuses a hire date after the last working day, not the day itself (R107, E107, 5m)', async () => {
      const { id, readRecord, edit } = await openEdit();
      await app.prisma.employee.update({
        where: { id },
        data: { resignationDate: new Date('2027-01-20') },
      });

      const refused = await edit({ hireDate: '2027-01-21' });

      expect(refused.status).toBe(400);
      expect(refused.body).toMatchObject({
        fieldErrors: [
          { field: 'hireDate', code: 'HIRE_AFTER_RESIGNATION', mentions: ['2027-01-20'] },
        ],
      });
      expect((await readRecord()).hireDate).toEqual(new Date('2027-01-05'));
      expect((await edit({ hireDate: '2027-01-20' })).status).toBe(200);
    });

    it('offers no account linked to a record of this company, and those of another (H101, 5c)', async () => {
      const { salesHead, qcHead } = group.people;
      const { as } = await openEdit();

      const { data } = await app.api.get('/employees/form-options', as);

      const offered = (data as { users: { id: string }[] }).users.map(({ id }) => id);
      expect(offered).toContain(salesHead.id);
      expect(offered).not.toContain(qcHead.id);
    });
  });

  it('shows the full number to HR and logs the look (H03)', async () => {
    const created = await createAs();
    const { id } = created.data as { id: string };
    const hr = await hrAtMindra();

    const reveal = await app.api.post(`/employees/${id}/reveal`, {
      token: hr.token,
      companyId: hr.companyId,
      body: { field: 'citizenId' },
    });

    expect(reveal.data).toEqual({ field: 'citizenId', value: CITIZEN_ID });
    expect(
      await app.prisma.auditLog.count({ where: { action: EAuditAction.Reveal, objectId: id } }),
    ).toBe(1);
  });

  it('takes "nv020" for the code "NV020" already used (story question 7)', async () => {
    expect((await createAs()).status).toBe(201);

    const reply = await createAs({ code: 'nv020', citizenId: '001190055555' });

    expect(fieldCodes(reply.body)).toEqual(['code:EMPLOYEE_CODE_TAKEN']);
  });

  it('finds "Ánh" when "anh" is typed (E30, story question 8)', async () => {
    await createAs({ fullName: 'Nguyễn Thị Ánh Tuyết' });
    const hr = await hrAtMindra();

    const reply = await app.api.get('/employees?q=anh', { token: hr.token });

    expect((reply.data as { fullName: string }[]).map((row) => row.fullName)).toEqual([
      'Nguyễn Thị Ánh Tuyết',
    ]);
  });

  it('narrows the list by department, status and each flag of Bảng 3.8 (H50)', async () => {
    const hr = await hrAtMindra();
    const linked = await app.prisma.employee.findFirstOrThrow({
      where: { companyId: group.mindra.id, userId: { not: null } },
      select: { code: true },
    });
    await createAs();
    await app.prisma.employee.updateMany({
      where: { companyId: group.mindra.id, code: 'NV020' },
      data: { citizenId: null, citizenIdHash: null },
    });
    await app.prisma.employee.updateMany({
      where: { companyId: group.mindra.id, code: linked.code },
      data: { resignationDate: new Date('2027-01-20') },
    });
    const codesOf = async (query: string) => {
      const reply = await app.api.get(`/employees?${query}`, { token: hr.token });
      return (reply.data as { code: string }[]).map((row) => row.code);
    };

    expect(await codesOf('isMissingCitizenId=true')).toContain('NV020');
    expect(await codesOf('isUnlinked=true')).toContain('NV020');
    expect(await codesOf('isUnlinked=true')).not.toContain(linked.code);
    expect(await codesOf('hasResignationDate=true')).toEqual([linked.code]);
    expect(await codesOf(`departmentId=${departmentId}&q=nv020`)).toEqual(['NV020']);
    expect(await codesOf('status=RESIGNED')).toEqual([]);
  });

  it('pages the list by 50 in the order of the codes (E35)', async () => {
    const hr = await hrAtMindra();
    const existing = await app.prisma.employee.count({ where: { companyId: group.mindra.id } });
    await app.prisma.employee.createMany({
      data: Array.from({ length: 51 - existing }, (_unused, index) => ({
        companyId: group.mindra.id,
        departmentId,
        code: `ZZ${String(index).padStart(3, '0')}`,
        fullName: `Nhân viên ${index}`,
      })),
    });

    const first = await app.api.get('/employees', { token: hr.token });
    const second = await app.api.get('/employees?page=2', { token: hr.token });

    expect((first.data as unknown[]).length).toBe(50);
    expect(first.body).toMatchObject({ meta: { page: 1, limit: 50, total: 51, totalPages: 2 } });
    const lastCode = `ZZ${String(50 - existing).padStart(3, '0')}`;
    expect((second.data as { code: string }[]).map((row) => row.code)).toEqual([lastCode]);
  });

  it('tells whether "Thêm nhân viên" shows (2a)', async () => {
    const hr = await hrAtMindra();

    const reply = await app.api.get('/employees/actions', { token: hr.token });

    expect(reply.data).toEqual({ canCreate: true });
  });

  it('refuses every step that does not fit a working record without a date (R29)', async () => {
    const { id, updatedAt } = (await createAs()).data as { id: string; updatedAt: string };
    const hr = await hrAtMindra();
    const send = { token: hr.token, companyId: hr.companyId };
    const date = { date: '2027-03-01', acknowledged: [], updatedAt };
    const back = { date: '2027-03-01', isResignationMistaken: false, citizenId: null, updatedAt };

    const replies = await Promise.all([
      app.api.patch(`/employees/${id}/resignation`, { ...send, body: date }),
      app.api.delete(`/employees/${id}/resignation?updatedAt=${updatedAt}`, send),
      app.api.post(`/employees/${id}/rehire`, { ...send, body: back }),
      app.api.post(`/employees/${id}/rehire`, {
        ...send,
        body: { ...back, date: null, isResignationMistaken: true },
      }),
      app.api.patch(`/employees/${id}/rehire`, { ...send, body: back }),
      app.api.delete(`/employees/${id}/rehire?updatedAt=${updatedAt}`, send),
    ]);

    expect(replies.map(({ code }) => code)).toEqual(
      replies.map(() => EApiErrorCode.EmployeeStateChanged),
    );
    expect(app.outbox).toHaveLength(0);
  });

  it('answers a record of another company as not found, and logs the refusal (R34)', async () => {
    const hr = await openSession(app, SETUP_SAMPLE.people.hrHead.email, {
      companyId: group.hoanLong.id,
    });
    const qc = await app.prisma.employee.findFirstOrThrow({
      where: { companyId: group.mindra.id, code: 'NV012' },
      select: { id: true },
    });

    const view = await app.api.get(`/employees/${qc.id}`, { token: hr.token });
    const reveal = await app.api.post(`/employees/${qc.id}/reveal`, {
      token: hr.token,
      companyId: hr.companyId,
      body: { field: 'citizenId' },
    });

    expect([view.status, reveal.status]).toEqual([404, 404]);
    expect(
      await app.prisma.auditLog.count({
        where: { action: EAuditAction.Rejected, objectId: qc.id },
      }),
    ).toBe(2);
  });

  it('refuses a record of a company the caller holds no role at, and logs it once (R161, TASK-1552)', async () => {
    const accountant = await createUser(app, { defaultCompanyId: group.hoanLong.id });
    await grantRole(app, accountant.id, group.hoanLong.id, CompanyRole.ACCOUNTANT);
    const { token, companyId } = await openSession(app, accountant.email, {
      companyId: group.hoanLong.id,
    });
    const elsewhere = await app.prisma.employee.findFirstOrThrow({
      where: { companyId: group.mindra.id, code: 'NV004' },
      select: { id: true, fullName: true },
    });

    const view = await app.api.get(`/employees/${elsewhere.id}`, { token });

    expect([view.status, view.code]).toEqual([403, EApiErrorCode.PermissionDenied]);
    expect(JSON.stringify(view.body)).not.toContain(elsewhere.fullName);
    expect(
      await app.prisma.auditLog.count({
        where: {
          action: EAuditAction.Rejected,
          objectId: elsewhere.id,
          companyId: group.mindra.id,
        },
      }),
    ).toBe(1);
    // A record that never was stays "not found", for the same caller.
    expect((await app.api.get(`/employees/${randomUUID()}`, { token })).status).toBe(404);
    // A role there, whatever it opens, keeps the answer of R34: change the working company.
    await grantRole(app, accountant.id, group.mindra.id, CompanyRole.REQUESTER);
    const again = await openSession(app, accountant.email, { companyId });
    expect((await app.api.get(`/employees/${elsewhere.id}`, { token: again.token })).status).toBe(
      404,
    );
  });

  it('lets a cancellation or the 00:00 job win, never a resigned record without its date (E21)', async () => {
    const { id } = (await createAs({ hireDate: '2026-01-05' })).data as { id: string };
    await app.prisma.employee.update({
      where: { id },
      data: { resignationDate: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000) },
    });
    const hr = await hrAtMindra();
    const updatedAt = await versionOf(app, 'employee', id);

    await Promise.all([
      app.api.delete(`/employees/${id}/resignation?updatedAt=${updatedAt}`, {
        token: hr.token,
        companyId: hr.companyId,
      }),
      app.get(ResignationJobService).run(),
    ]);

    const record = await app.prisma.employee.findUniqueOrThrow({ where: { id } });
    // Exactly one side won: cancelled (working, no date) or resigned with its date kept.
    expect(`${record.status}:${record.resignationDate === null ? 'none' : 'kept'}`).toMatch(
      /^(ACTIVE:none|RESIGNED:kept)$/,
    );
  });

  it('never deletes a record a new manager link points to (E22)', async () => {
    const { id } = (await createAs()).data as { id: string };
    const other = (await createAs({ code: 'NV021', citizenId: '001190066666' })).data as {
      id: string;
      updatedAt: string;
      fullName: string;
    };
    const hr = await hrAtMindra();
    const send = { token: hr.token, companyId: hr.companyId };

    await Promise.all([
      app.api.delete(`/employees/${id}?acknowledged=EMPLOYEE_DELETE_IRREVERSIBLE`, send),
      app.api.patch(`/employees/${other.id}`, {
        ...send,
        body: {
          fullName: other.fullName,
          userId: null,
          departmentId,
          jobTitle: null,
          managerId: id,
          hireDate: '2027-01-05',
          updatedAt: other.updatedAt,
        },
      }),
    ]);

    const [deleted, linked] = await Promise.all([
      app.prisma.employee.count({ where: { id } }),
      app.prisma.employee.count({ where: { id: other.id, managerId: id } }),
    ]);
    // Exactly one side won: the record is gone or the link to it is written, never both or neither.
    expect(deleted === 0).not.toBe(linked === 1);
  });

  it('names who deleted a record meanwhile, on every other write to it (R82, MSG-CHUNG-10)', async () => {
    const { id, updatedAt } = (await createAs()).data as { id: string; updatedAt: string };
    const hr = await hrAtMindra();
    const send = { token: hr.token, companyId: hr.companyId };
    const gone = `/employees/${id}?acknowledged=EMPLOYEE_DELETE_IRREVERSIBLE`;
    expect((await app.api.delete(gone, send)).status).toBe(204);

    const date = { date: '2027-01-20', acknowledged: [], updatedAt };
    const back = { date: '2027-02-01', isResignationMistaken: false, citizenId: null, updatedAt };
    const writes = () => [
      app.api.patch(`/employees/${id}`, {
        ...send,
        body: { ...newRecord(), code: undefined, updatedAt },
      }),
      app.api.post(`/employees/${id}/resignation`, { ...send, body: date }),
      app.api.delete(`/employees/${id}/resignation?updatedAt=${updatedAt}`, send),
      app.api.post(`/employees/${id}/rehire`, { ...send, body: back }),
      app.api.delete(`/employees/${id}/rehire?updatedAt=${updatedAt}`, send),
    ];
    const expectNamed = async (): Promise<void> => {
      for (const reply of await Promise.all(writes())) {
        expect(reply.status).toBe(409);
        expect(reply.body).toMatchObject({
          code: EApiErrorCode.EmployeeRemoved,
          mentions: ['NV020', 'Trưởng bộ phận nhân sự', 'HR', expect.any(String)],
        });
      }
    };
    await expectNamed();
    // Deleted between the first look and the transaction, which says the same.
    const look = jest.spyOn(app.get(EmployeeAccessService), 'assertWritable').mockResolvedValue();
    try {
      await expectNamed();
      expect(look).toHaveBeenCalledTimes(5);
    } finally {
      look.mockRestore();
    }
    expect((await app.api.get(`/employees/${id}`, send)).status).toBe(404);
    // "Xóa" sent again by whoever deleted it: done, once.
    expect((await app.api.delete(gone, send)).status).toBe(204);
    expect(
      await app.prisma.auditLog.count({ where: { objectId: id, action: EAuditAction.Delete } }),
    ).toBe(1);
  });

  it('finds nothing for a record of another company, there or deleted, or that never was (R83)', async () => {
    const { id } = (await createAs()).data as { id: string };
    const atMindra = await hrAtMindra();
    const atHoanLong = await openSession(app, SETUP_SAMPLE.people.hrHead.email, {
      companyId: group.hoanLong.id,
    });
    const removeAs = async ({ token, companyId }: ISession, record: string): Promise<number> =>
      (
        await app.api.delete(`/employees/${record}?acknowledged=EMPLOYEE_DELETE_IRREVERSIBLE`, {
          token,
          companyId,
        })
      ).status;

    expect(await removeAs(atHoanLong, id)).toBe(404);
    expect(await removeAs(atMindra, id)).toBe(204);
    expect(await removeAs(atHoanLong, id)).toBe(404);
    expect(await removeAs(atMindra, randomUUID())).toBe(404);
  });

  it('takes no payroll account on a new record, and starts no request (H69, R67)', async () => {
    const withAccount = await createAs({
      payrollAccount: {
        bankId: (await app.prisma.bank.findFirstOrThrow({ select: { id: true } })).id,
        accountNo: '1903456789012',
        holder: 'NGUYEN VAN A',
        documentId: 'doc-1',
      },
    });

    expect(withAccount.code).toBe(EApiErrorCode.ValidationFailed);
    expect(await app.prisma.employee.count({ where: { code: 'NV020' } })).toBe(0);

    const plain = await createAs();

    expect(plain.status).toBe(201);
    expect(plain.data).toMatchObject({ payrollAccount: null, pendingRequest: null });
    expect(await app.prisma.payrollAccountRequest.count()).toBe(0);
  });

  it('explains in the record why no request can be sent for it, and offers no button (H67, H68)', async () => {
    const hr = await hrAtMindra();
    const { id: unlinked } = (await createAs()).data as { id: string };
    const qc = await app.prisma.employee.findFirstOrThrow({
      where: { companyId: group.mindra.id, code: SETUP_SAMPLE.people.qcHead.employeeCode },
      select: { id: true, userId: true },
    });
    const read = async (id: string) =>
      (await app.api.get(`/employees/${id}`, { token: hr.token })).data as {
        payrollRequestHint: string | null;
        actions: Record<string, boolean>;
      };

    const working = await read(qc.id);
    expect(working.payrollRequestHint).toBeNull();
    expect(Object.keys(working.actions)).not.toContain('canRequestPayrollChange');
    expect(Object.keys(working.actions)).not.toContain('canWithdrawPayrollRequest');
    expect((await read(unlinked)).payrollRequestHint).toBe(EPayrollRequestHint.NotLinked);

    await app.prisma.employee.updateMany({
      where: { id: { in: [unlinked, qc.id] } },
      data: { status: EmployeeStatus.RESIGNED, resignationDate: new Date('2027-02-01') },
    });
    expect((await read(unlinked)).payrollRequestHint).toBe(EPayrollRequestHint.ResignedNoLogin);
    expect((await read(qc.id)).payrollRequestHint).toBeNull();

    await app.prisma.user.update({
      where: { id: qc.userId ?? '' },
      data: { status: UserStatus.LOCKED },
    });
    expect((await read(qc.id)).payrollRequestHint).toBe(EPayrollRequestHint.ResignedNoLogin);
  });

  it('reads the phone number from the linked account, and takes none on a save (H89, R88)', async () => {
    const hr = await hrAtMindra();
    const { id: unlinked } = (await createAs()).data as { id: string };
    const qc = await app.prisma.employee.findFirstOrThrow({
      where: { companyId: group.mindra.id, code: SETUP_SAMPLE.people.qcHead.employeeCode },
      select: { id: true, userId: true },
    });
    const setPhone = (phone: string | null) =>
      app.prisma.user.update({ where: { id: qc.userId ?? '' }, data: { phone } });
    const read = async (id: string) =>
      (await app.api.get(`/employees/${id}`, { token: hr.token })).data as {
        user: { phone: string | null } | null;
        updatedAt: string;
      };

    await setPhone('0912 345 678');
    expect((await read(qc.id)).user?.phone).toBe('0912 345 678');
    await setPhone(null);
    expect((await read(qc.id)).user?.phone).toBeNull();
    const { user, updatedAt } = await read(unlinked);
    expect(user).toBeNull();

    const refused = await app.api.patch(`/employees/${unlinked}`, {
      token: hr.token,
      companyId: hr.companyId,
      body: { ...newRecord(), code: undefined, jobTitle: 'Mới', updatedAt, phone: '0900 000 000' },
    });
    expect(refused.status).toBe(400);
    const { jobTitle } = await app.prisma.employee.findUniqueOrThrow({
      where: { id: unlinked },
      select: { jobTitle: true },
    });
    expect(jobTitle).toBeNull();
  });

  it('gives 45 changes of a record 20 at a time, none twice or skipped while one more is written (H84, E76)', async () => {
    const hr = await hrAtMindra();
    const { id } = await app.prisma.employee.findFirstOrThrow({
      where: { companyId: group.mindra.id },
      select: { id: true },
    });

    await expectHistoryInTwenties(
      app,
      {
        objectType: EAuditObjectType.Employee,
        objectId: id,
        module: EAuditModule.Fin01Hr,
        nameKey: 'fullName',
      },
      async (query) =>
        (await app.api.get(`/employees/${id}/history${query}`, { token: hr.token })).body,
    );
  });
});
