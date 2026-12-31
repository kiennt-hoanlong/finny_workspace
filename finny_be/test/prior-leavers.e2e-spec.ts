import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  ECompanyStatus,
  EDepartmentStatus,
  EEmployeeStatus,
  EPermissionAction,
  ERecordHistoryChange,
} from '@finny/shared';
import { CompanyRole } from '@prisma/client';
import { addDays, calendarDateOf } from '../src/common/rules/calendar';
import { ResignationJobService } from '../src/modules/scheduler/resignation-job.service';
import { allow, IGroup, ISession, openSession, registerAt, setUpGroup } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import {
  addPriorLeaver,
  composePriorLeaver,
  findDepartmentId,
  openHrAtMindra,
} from './support/prior-leavers';
import { versionOf } from './support/versions';

const CITIZEN_ID = '001190012345';
const TAX_CODE = '8123456789';
const SOCIAL_INSURANCE_NO = '0123456789';

const day = (date: string): Date => new Date(`${date}T00:00:00.000Z`);
/** 00:00 of that day in Viet Nam, when the job runs. */
const midnightOf = (date: string): Date => new Date(`${date}T00:00:00+07:00`);

const fieldCodes = (reply: IReply): string[] =>
  ((reply.body as { fieldErrors?: { field: string; code: string }[] }).fieldErrors ?? [])
    .map(({ field, code }) => `${field}:${code}`)
    .sort();

/**
 * FIN-01 QT-43.8 over HTTP (TASK-1359): the record of someone who left before the group used
 * Finny. It is saved resigned, without an account; the 00:00 job never looks at it; it goes without
 * a citizen id until the person works again.
 */
describe('Records of prior leavers (e2e)', () => {
  let app: ITestApp;
  let group: IGroup;
  let hr: ISession;
  let departmentId: string;
  const today = calendarDateOf(new Date());

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    group = await setUpGroup(app);
    hr = await openHrAtMindra(app, group);
    departmentId = await findDepartmentId(app, group.mindra.id);
  });

  afterAll(() => app.close());

  const asHr = () => ({ token: hr.token, companyId: hr.companyId });

  const add = (overrides: Record<string, unknown> = {}): Promise<IReply> =>
    app.api.post('/employees/prior-leavers', {
      ...asHr(),
      body: composePriorLeaver(departmentId, overrides),
    });

  const addOrdinary = (overrides: Record<string, unknown> = {}): Promise<IReply> =>
    app.api.post('/employees', {
      ...asHr(),
      body: {
        code: 'NV050',
        fullName: 'Trần Văn Bình',
        userId: null,
        departmentId,
        jobTitle: null,
        managerId: null,
        citizenId: CITIZEN_ID,
        personalTaxCode: null,
        socialInsuranceNo: null,
        hireDate: null,
        ...overrides,
      },
    });

  const recordOf = (id: string) => app.prisma.employee.findUniqueOrThrow({ where: { id } });

  /** The edit form, sent with the numbers left out unless `overrides` names them. */
  const edit = async (id: string, overrides: Record<string, unknown> = {}): Promise<IReply> => {
    const record = await recordOf(id);
    return app.api.patch(`/employees/${id}`, {
      ...asHr(),
      body: {
        fullName: record.fullName,
        userId: record.userId,
        departmentId: record.departmentId,
        jobTitle: record.jobTitle,
        managerId: record.managerId,
        hireDate: record.hireDate?.toISOString().slice(0, 10) ?? null,
        updatedAt: record.updatedAt.toISOString(),
        ...overrides,
      },
    });
  };

  const listCodes = async (query: string): Promise<string[]> => {
    const reply = await app.api.get(`/employees?limit=50&${query}`, { token: hr.token });
    expect(reply.status).toBe(200);
    return (reply.data as { code: string }[]).map(({ code }) => code);
  };

  const rehire = async (id: string, body: Record<string, unknown>): Promise<IReply> =>
    app.api.post(`/employees/${id}/rehire`, {
      ...asHr(),
      body: {
        date: null,
        isResignationMistaken: false,
        citizenId: null,
        updatedAt: await versionOf(app, 'employee', id),
        ...body,
      },
    });

  const runMidnight = (date = today) => app.get(ResignationJobService).run(midnightOf(date));

  const countNotices = () => app.prisma.notificationOutbox.count();

  describe('adding one', () => {
    it('saves it resigned, without an account, in one audit line and no notice (H53, kiểm thêm 22, 44)', async () => {
      const reply = await add();

      expect(reply.status).toBe(201);
      expect(reply.data).toMatchObject({
        code: 'NV0019',
        status: EEmployeeStatus.Resigned,
        resignationDate: '2026-11-30',
        user: null,
        citizenId: null,
        personalTaxCode: null,
        socialInsuranceNo: null,
        payrollAccount: null,
        actions: { canRehire: true, canRecordResignation: false, canChangeResignation: false },
      });
      const { id } = reply.data as { id: string };
      const lines = await app.prisma.auditLog.findMany({
        where: { objectId: id },
        select: { action: true, module: true },
      });
      expect(lines).toEqual([{ action: EAuditAction.Create, module: EAuditModule.Fin01Hr }]);
      const history = await app.api.get(`/employees/${id}/history`, { token: hr.token });
      expect(history.data).toEqual([
        expect.objectContaining({ change: ERecordHistoryChange.Created }),
      ]);
      expect(await countNotices()).toBe(0);
    });

    it('keeps every field of the form, the numbers masked (H54)', async () => {
      const manager = await app.prisma.employee.findFirstOrThrow({
        where: { companyId: group.mindra.id, code: 'NV001' },
        select: { id: true },
      });

      const reply = await add({
        jobTitle: 'Thủ kho',
        managerId: manager.id,
        citizenId: CITIZEN_ID,
        personalTaxCode: TAX_CODE,
        socialInsuranceNo: SOCIAL_INSURANCE_NO,
        hireDate: '2020-03-01',
        resignationDate: '2026-12-31',
      });

      expect(reply.data).toMatchObject({
        status: EEmployeeStatus.Resigned,
        jobTitle: 'Thủ kho',
        manager: { code: 'NV001' },
        citizenId: '********2345',
        personalTaxCode: '******6789',
        socialInsuranceNo: '******6789',
        hireDate: '2020-03-01',
        resignationDate: '2026-12-31',
      });
    });

    it.each(['2000-01-01', '2016-11-30'])(
      'takes the last working day %s without a question (E36, E37)',
      async (resignationDate) => {
        const reply = await add({ resignationDate });

        expect(reply.status).toBe(201);
        expect(reply.data).toMatchObject({ status: EEmployeeStatus.Resigned, resignationDate });
      },
    );

    it('keeps one number and leaves the others empty (E38)', async () => {
      const reply = await add({ personalTaxCode: TAX_CODE });

      expect(reply.data).toMatchObject({
        personalTaxCode: '******6789',
        citizenId: null,
        socialInsuranceNo: null,
      });
    });

    it('takes a request that leaves the numbers out (E59)', async () => {
      const reply = await add({
        citizenId: undefined,
        personalTaxCode: undefined,
        socialInsuranceNo: undefined,
      });

      expect(reply.status).toBe(201);
      expect(reply.data).toMatchObject({
        citizenId: null,
        personalTaxCode: null,
        socialInsuranceNo: null,
      });
    });

    it('drops the spaces around the code and the name (E48)', async () => {
      const reply = await add({ code: ' NV0031 ', fullName: '  Lê Thị Nụ ' });

      expect(reply.data).toMatchObject({ code: 'NV0031', fullName: 'Lê Thị Nụ' });
    });

    it('takes the longest texts of Bảng 4.8 and refuses one character more (E49, R52)', async () => {
      const longest = {
        code: 'N'.repeat(30),
        fullName: 'a'.repeat(200),
        jobTitle: 'b'.repeat(100),
      };

      expect((await add(longest)).status).toBe(201);

      const replies = await Promise.all([
        add({ code: 'N'.repeat(31) }),
        add({ fullName: 'a'.repeat(201) }),
        add({ jobTitle: 'b'.repeat(101) }),
      ]);
      expect(replies.map(({ code }) => code)).toEqual(
        replies.map(() => EApiErrorCode.ValidationFailed),
      );
    });

    it('takes the code again once the record added by mistake is deleted (E51)', async () => {
      const id = await addPriorLeaver(app, group);

      const removed = await app.api.delete(
        `/employees/${id}?acknowledged=${EApiErrorCode.EmployeeDeleteIrreversible}`,
        asHr(),
      );

      expect(removed.status).toBe(204);
      expect((await add()).status).toBe(201);
    });
  });

  describe('refusing one', () => {
    afterEach(async () => {
      expect(await app.prisma.employee.count({ where: { code: 'NV0019' } })).toBe(0);
    });

    it.each([
      [{ code: '' }, 'code:FIELD_REQUIRED'],
      [{ fullName: '   ' }, 'fullName:FIELD_REQUIRED'],
      [{ departmentId: '' }, 'departmentId:FIELD_REQUIRED'],
      [{ resignationDate: null }, 'resignationDate:FIELD_REQUIRED'],
      [{ resignationDate: undefined }, 'resignationDate:FIELD_REQUIRED'],
    ])('names the field left empty: %j (R42)', async (overrides, expected) => {
      expect(fieldCodes(await add(overrides))).toEqual([expected]);
    });

    it('names the four fields a request leaves out, at once (E59)', async () => {
      const reply = await add({
        code: undefined,
        fullName: undefined,
        departmentId: undefined,
        resignationDate: undefined,
      });

      expect(fieldCodes(reply)).toEqual([
        'code:FIELD_REQUIRED',
        'departmentId:FIELD_REQUIRED',
        'fullName:FIELD_REQUIRED',
        'resignationDate:FIELD_REQUIRED',
      ]);
    });

    it.each([
      ['2027-01-01', 'PRIOR_LEAVER_DATE_TOO_LATE'],
      [`${Number(today.slice(0, 4)) + 2}-06-15`, 'PRIOR_LEAVER_DATE_TOO_LATE'],
      ['1999-12-31', 'EMPLOYEE_DATE_YEAR_INVALID'],
    ])('answers one sentence for the last working day %s (R38 to R40)', async (date, code) => {
      expect(fieldCodes(await add({ resignationDate: date }))).toEqual([`resignationDate:${code}`]);
    });

    it.each([
      [{ code: 'NV 0020' }, 'code:EMPLOYEE_CODE_INVALID'],
      [{ code: 'NVĐ20' }, 'code:EMPLOYEE_CODE_INVALID'],
      [{ citizenId: '00119001234' }, 'citizenId:CITIZEN_ID_INVALID'],
      [{ personalTaxCode: '81234567890' }, 'personalTaxCode:PERSONAL_TAX_CODE_INVALID'],
      [{ socialInsuranceNo: '012345678' }, 'socialInsuranceNo:SOCIAL_INSURANCE_NO_INVALID'],
    ])('refuses what is written wrong: %j (R45, R55)', async (overrides, expected) => {
      expect(fieldCodes(await add(overrides))).toEqual([expected]);
    });

    it('refuses a last working day before the hire date, and saves nothing (R57, N1a)', async () => {
      const reply = await add({ hireDate: '2026-12-01', resignationDate: '2026-11-30' });

      expect(fieldCodes(reply)).toEqual(['resignationDate:RESIGNATION_BEFORE_HIRE']);
      expect(await app.prisma.employee.count({ where: { isPriorLeaver: true } })).toBe(0);
    });

    it('names the code and the company of a code already used, whatever its case (R43)', async () => {
      const reply = await add({ code: 'nv012' });

      expect(reply.body).toMatchObject({
        fieldErrors: [
          { field: 'code', code: EApiErrorCode.EmployeeCodeTaken, mentions: ['nv012', 'Mindra'] },
        ],
      });
    });

    it('does not take "_" for any character (E58)', async () => {
      expect((await addOrdinary({ code: 'NV1A9' })).status).toBe(201);

      expect((await add({ code: 'NV1_9' })).status).toBe(201);
    });

    it('names the record that has each number (R44)', async () => {
      const holder = await addOrdinary({
        personalTaxCode: TAX_CODE,
        socialInsuranceNo: SOCIAL_INSURANCE_NO,
      });
      expect(holder.status).toBe(201);
      const numbers = {
        citizenId: CITIZEN_ID,
        personalTaxCode: TAX_CODE,
        socialInsuranceNo: SOCIAL_INSURANCE_NO,
      };

      for (const [field, value] of Object.entries(numbers)) {
        expect((await add({ [field]: value })).body).toMatchObject({
          fieldErrors: [{ field, code: EApiErrorCode.EmployeeNumberTaken, mentions: ['NV050'] }],
        });
      }
    });

    it('refuses a department or a manager the lists do not offer (R46)', async () => {
      const inactive = await app.prisma.department.create({
        data: {
          companyId: group.mindra.id,
          code: 'CU',
          name: 'Bộ phận cũ',
          status: EDepartmentStatus.Inactive,
        },
      });
      const [managerElsewhere, resigned] = [
        await app.prisma.employee.findFirstOrThrow({ where: { companyId: group.hoanLong.id } }),
        await addPriorLeaver(app, group, { code: 'NV0018' }),
      ];

      const byDepartment = await Promise.all([
        add({ departmentId: inactive.id }),
        add({ departmentId: await findDepartmentId(app, group.hoanLong.id) }),
      ]);
      const byManager = await Promise.all([
        add({ managerId: resigned }),
        add({ managerId: managerElsewhere.id }),
      ]);

      expect(byDepartment.map(fieldCodes)).toEqual([
        ['departmentId:EMPLOYEE_DEPARTMENT_UNAVAILABLE'],
        ['departmentId:EMPLOYEE_DEPARTMENT_UNAVAILABLE'],
      ]);
      expect(byManager.map(fieldCodes)).toEqual([
        ['managerId:EMPLOYEE_MANAGER_NOT_WORKING'],
        ['managerId:EMPLOYEE_MANAGER_NOT_WORKING'],
      ]);
    });

    it('answers the taken, the missing and the late at once (R54, NFR 8)', async () => {
      expect((await addOrdinary()).status).toBe(201);

      const reply = await add({
        code: 'NV012',
        fullName: '',
        departmentId: '',
        citizenId: CITIZEN_ID,
        personalTaxCode: '1',
        hireDate: '1999-12-31',
        resignationDate: '2027-01-01',
      });

      expect(fieldCodes(reply)).toEqual([
        'citizenId:EMPLOYEE_NUMBER_TAKEN',
        'code:EMPLOYEE_CODE_TAKEN',
        'departmentId:FIELD_REQUIRED',
        'fullName:FIELD_REQUIRED',
        'hireDate:EMPLOYEE_DATE_YEAR_INVALID',
        'personalTaxCode:PERSONAL_TAX_CODE_INVALID',
        'resignationDate:PRIOR_LEAVER_DATE_TOO_LATE',
      ]);
    });

    it('takes no account and no payroll account (R47)', async () => {
      const replies = await Promise.all([
        add({ userId: group.people.salesHead.id }),
        add({
          payrollAccount: { bankId: 'b', accountNo: '0011009876543', holder: 'A', documentId: 'd' },
        }),
      ]);

      expect(replies.map(({ code }) => code)).toEqual([
        EApiErrorCode.ValidationFailed,
        EApiErrorCode.ValidationFailed,
      ]);
      expect(await app.prisma.payrollAccountRequest.count()).toBe(0);
    });

    it('refuses a last working day that is not a calendar day (R51)', async () => {
      const replies = await Promise.all([
        add({ resignationDate: '30/11/2026' }),
        add({ resignationDate: '2026-11-31' }),
      ]);

      expect(replies.map(({ code }) => code)).toEqual([
        EApiErrorCode.ValidationFailed,
        EApiErrorCode.ValidationFailed,
      ]);
    });

    it('refuses whoever may not add an ordinary record, and logs it (R49)', async () => {
      await allow(app, CompanyRole.ACCOUNTANT, [
        [EAuditModule.Fin01Hr, EPermissionAction.View],
        [EAuditModule.Fin01Hr, EPermissionAction.Create],
      ]);
      const accountant = await registerAt(app, group.mindra, [CompanyRole.ACCOUNTANT]);
      const { chiefAccountant, administrator, qcHead } = group.people;
      const callers = [
        { token: accountant.accessToken, companyId: group.mindra.id },
        await openSession(app, chiefAccountant.email, { companyId: group.mindra.id }),
        await openSession(app, administrator.email, { companyId: group.mindra.id }),
        await openSession(app, qcHead.email, { companyId: group.mindra.id }),
      ];

      for (const { token, companyId } of callers) {
        const reply = await app.api.post('/employees/prior-leavers', {
          token,
          companyId,
          body: composePriorLeaver(departmentId),
        });
        expect(reply.status).toBe(403);
      }
      expect(await app.prisma.auditLog.count({ where: { action: EAuditAction.Rejected } })).toBe(
        callers.length,
      );
    });

    it('refuses it at an inactive company, where the list offers no add (R50)', async () => {
      await app.prisma.company.update({
        where: { id: group.mindra.id },
        data: { status: ECompanyStatus.Inactive },
      });

      const actions = await app.api.get('/employees/actions', { token: hr.token });
      const reply = await add();

      expect(actions.data).toEqual({ canCreate: false });
      expect(reply.code).toBe(EApiErrorCode.CompanyInactive);
    });
  });

  describe('two at the same time', () => {
    it('keeps one record of a code, and names the code to the other (E39)', async () => {
      const replies = await Promise.all([add({ code: 'NV0030' }), addOrdinary({ code: 'NV0030' })]);

      expect(replies.map(({ status }) => status).sort()).toEqual([201, 400]);
      expect(replies.find(({ status }) => status === 400)?.body).toMatchObject({
        fieldErrors: [
          { field: 'code', code: EApiErrorCode.EmployeeCodeTaken, mentions: ['NV0030', 'Mindra'] },
        ],
      });
      expect(await app.prisma.employee.count({ where: { code: 'NV0030' } })).toBe(1);
    });

    it('is not touched by a 00:00 job running meanwhile (E40)', async () => {
      const codes = Array.from({ length: 8 }, (_, index) => `NV01${index}0`);

      // One request at a time, as a person adds them, each with the job running beside it.
      const statuses: number[] = [];
      for (const code of codes) {
        const [reply] = await Promise.all([add({ code }), runMidnight(), runMidnight()]);
        statuses.push(reply.status);
      }

      expect(statuses).toEqual(codes.map(() => 201));
      const records = await app.prisma.employee.findMany({
        where: { code: { in: codes } },
        select: { status: true, createdAt: true, updatedAt: true },
      });
      expect(records.every(({ status }) => status === EEmployeeStatus.Resigned)).toBe(true);
      expect(await countNotices()).toBe(0);
      expect(
        await app.prisma.auditLog.count({ where: { objectType: 'EMPLOYEE', source: 'SCHEDULE' } }),
      ).toBe(0);
    });
  });

  describe('while it stays resigned', () => {
    let id: string;

    beforeEach(async () => {
      id = await addPriorLeaver(app, group);
    });

    it('is saved without a citizen id (H56)', async () => {
      const reply = await edit(id, { jobTitle: 'Thủ kho' });

      expect(reply.status).toBe(200);
      expect(reply.data).toMatchObject({ jobTitle: 'Thủ kho', citizenId: null });
    });

    it('still refuses a citizen id written wrong (R45)', async () => {
      expect(fieldCodes(await edit(id, { citizenId: '12345' }))).toEqual([
        'citizenId:CITIZEN_ID_INVALID',
      ]);
    });

    it('refuses a hire date after the last working day, not the day itself (R108, E108, 5m)', async () => {
      const refused = await edit(id, { hireDate: '2026-12-01' });

      expect(refused.status).toBe(400);
      expect(refused.body).toMatchObject({
        fieldErrors: [
          { field: 'hireDate', code: 'HIRE_AFTER_RESIGNATION', mentions: ['2026-11-30'] },
        ],
      });
      expect((await recordOf(id)).hireDate).toBeNull();
      expect((await edit(id, { hireDate: '2026-11-30' })).status).toBe(200);
    });

    it('takes no account (R48, 5i lý do 2)', async () => {
      const reply = await edit(id, { userId: group.people.salesHead.id });

      expect(fieldCodes(reply)).toEqual(['userId:EMPLOYEE_LINK_RESIGNED_UNLINKED']);
      expect((await recordOf(id)).userId).toBeNull();
    });

    it('is left out of "Thiếu số CCCD" only, not of the list (H57, E46)', async () => {
      expect((await addOrdinary({ code: 'NV050' })).status).toBe(201);
      await app.prisma.employee.updateMany({
        where: { code: 'NV050' },
        data: { citizenId: null, citizenIdHash: null },
      });

      const missing = await listCodes('isMissingCitizenId=true');
      expect(missing).toContain('NV050');
      expect(missing).not.toContain('NV0019');
      const queries = [
        '',
        'status=RESIGNED',
        'hasResignationDate=true',
        'isUnlinked=true',
        'q=nv0019',
        'q=hoang%20thi',
      ];
      for (const query of queries) {
        expect(await listCodes(query)).toContain('NV0019');
      }
    });

    it('refuses every step that does not fit its state (R53)', async () => {
      const updatedAt = await versionOf(app, 'employee', id);
      const date = { date: '2026-11-29', acknowledged: [], updatedAt };
      const back = { date: today, isResignationMistaken: false, citizenId: null, updatedAt };

      const replies = await Promise.all([
        app.api.post(`/employees/${id}/resignation`, { ...asHr(), body: date }),
        app.api.patch(`/employees/${id}/resignation`, { ...asHr(), body: date }),
        app.api.delete(`/employees/${id}/resignation?updatedAt=${updatedAt}`, asHr()),
        app.api.patch(`/employees/${id}/rehire`, { ...asHr(), body: back }),
        app.api.delete(`/employees/${id}/rehire?updatedAt=${updatedAt}`, asHr()),
      ]);

      expect(replies.map(({ code }) => code)).toEqual(
        replies.map(() => EApiErrorCode.EmployeeStateChanged),
      );
      expect(await recordOf(id)).toMatchObject({ status: 'RESIGNED', isPriorLeaver: true });
    });
  });

  describe('once the person works again (QT-43.8 g)', () => {
    let id: string;

    beforeEach(async () => {
      id = await addPriorLeaver(app, group);
    });

    const expectOrdinary = async (): Promise<void> => {
      expect(await listCodes('isMissingCitizenId=true')).toContain('NV0019');
      expect(fieldCodes(await edit(id, { jobTitle: 'Thủ kho' }))).toEqual([
        'citizenId:FIELD_REQUIRED',
      ]);
    };

    it('asks for the citizen id from the return date on, not before (H59, kiểm thêm 43)', async () => {
      const returnDate = addDays(today, 30);
      expect((await rehire(id, { date: returnDate })).status).toBe(200);
      expect((await edit(id, { jobTitle: 'Kho' })).status).toBe(200);
      await runMidnight(addDays(returnDate, -1));
      expect(await recordOf(id)).toMatchObject({ status: 'RESIGNED', isPriorLeaver: true });
      expect(await listCodes('isMissingCitizenId=true')).not.toContain('NV0019');

      await runMidnight(returnDate);

      expect(await recordOf(id)).toMatchObject({
        status: 'ACTIVE',
        hireDate: day(returnDate),
        resignationDate: null,
        isPriorLeaver: false,
      });
      const line = await app.prisma.auditLog.findFirstOrThrow({
        where: { objectId: id, source: 'SCHEDULE' },
        select: { before: true, after: true },
      });
      expect(line).toMatchObject({
        before: { isPriorLeaver: 'true' },
        after: { isPriorLeaver: 'false' },
      });
      await expectOrdinary();
      expect((await edit(id, { citizenId: CITIZEN_ID })).status).toBe(200);
      expect(await listCodes('isMissingCitizenId=true')).not.toContain('NV0019');
    });

    it('asks for it, and takes an account, after a return today (E41, E50)', async () => {
      const reply = await rehire(id, {
        date: today,
        acknowledged: [EApiErrorCode.RehireTakesEffect],
      });

      expect(reply.data).toMatchObject({ status: 'ACTIVE', hireDate: today });
      await expectOrdinary();
      const { salesHead } = group.people;
      const linked = await edit(id, { userId: salesHead.id, citizenId: CITIZEN_ID });
      expect(linked.data).toMatchObject({
        fullName: salesHead.name,
        user: { email: salesHead.email },
      });
    });

    it('asks for it after a mistaken date, and is not exempt when it resigns again (E42, E44)', async () => {
      const reply = await rehire(id, {
        isResignationMistaken: true,
        acknowledged: ['RESIGNATION_MISTAKEN'],
      });

      expect(reply.data).toMatchObject({
        status: 'ACTIVE',
        resignationDate: null,
        hireDate: null,
      });
      const { before, after } = await app.prisma.auditLog.findFirstOrThrow({
        where: { objectId: id, action: EAuditAction.Update },
        select: { before: true, after: true },
      });
      expect([before, after]).toMatchObject([
        { isPriorLeaver: 'true' },
        { isPriorLeaver: 'false' },
      ]);
      await expectOrdinary();

      const resigned = await app.api.post(`/employees/${id}/resignation`, {
        ...asHr(),
        body: {
          date: '2026-11-30',
          acknowledged: [EApiErrorCode.ResignationDateFar, EApiErrorCode.ResignationTakesEffect],
          updatedAt: await versionOf(app, 'employee', id),
        },
      });
      expect(resigned.status).toBe(200);
      await runMidnight();
      expect(await recordOf(id)).toMatchObject({ status: 'RESIGNED', isPriorLeaver: false });
      await expectOrdinary();
    });

    it('stays exempt when the return is cancelled before its day (E43)', async () => {
      const returnDate = addDays(today, 30);
      expect((await rehire(id, { date: returnDate })).status).toBe(200);
      const updatedAt = await versionOf(app, 'employee', id);
      const cancelled = await app.api.delete(
        `/employees/${id}/rehire?updatedAt=${updatedAt}`,
        asHr(),
      );
      expect(cancelled.status).toBe(200);

      await runMidnight(returnDate);

      expect((await edit(id, { jobTitle: 'Thủ kho' })).status).toBe(200);
      expect(await recordOf(id)).toMatchObject({ status: 'RESIGNED', isPriorLeaver: true });
      expect(await listCodes('isMissingCitizenId=true')).not.toContain('NV0019');
    });
  });

  it('exempts no ordinary record, nor one written without the mark by the release before (E47, E55)', async () => {
    const { id: writtenBefore } = await app.prisma.employee.findFirstOrThrow({
      where: { companyId: group.mindra.id, code: 'NV012' },
      select: { id: true },
    });
    await app.prisma.employee.update({
      where: { id: writtenBefore },
      data: { userId: null, resignationDate: day('2026-11-30') },
    });
    await app.prisma.$executeRaw`
      INSERT INTO "employees" ("id", "companyId", "code", "fullName", "departmentId", "updatedAt")
      VALUES (gen_random_uuid()::text, ${group.mindra.id}, 'NV060', 'Hồ sơ cũ', ${departmentId}, now())`;
    await runMidnight('2026-12-01');

    expect(await recordOf(writtenBefore)).toMatchObject({
      status: 'RESIGNED',
      isPriorLeaver: false,
    });
    expect(await listCodes('isMissingCitizenId=true')).toEqual(
      expect.arrayContaining(['NV012', 'NV060']),
    );
    expect(fieldCodes(await edit(writtenBefore, { jobTitle: 'QC' }))).toEqual([
      'citizenId:FIELD_REQUIRED',
    ]);
  });
});
