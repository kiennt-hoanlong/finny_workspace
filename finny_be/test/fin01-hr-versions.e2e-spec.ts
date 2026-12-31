import {
  composePermissionCode,
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  ECompanyRole,
  EEmployeeStatus,
  EEmployeeWarning,
  EPermissionAction,
} from '@finny/shared';
import { CompanyRole } from '@prisma/client';
import { addDays, calendarDateOf } from '../src/common/rules/calendar';
import { ResignationJobService } from '../src/modules/scheduler/resignation-job.service';
import { RetentionJobService } from '../src/modules/scheduler/retention-job.service';
import {
  grantRole,
  IGroup,
  ISession,
  openSession,
  PASSWORD,
  registerAt,
  setUpGroup,
} from './support/actors';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { sendRequestAs } from './support/payroll-requests';
import { changedBy, changedByYou, refusalOf, TNamedRecord } from './support/refusals';
import { mentionsSchema } from './support/schemas';
import { versionOf } from './support/versions';

const IP = '203.0.113.128';
const HR1 = 'Trưởng bộ phận nhân sự';
const HR2 = 'Phạm Thị Nhân Sự';
const { HR } = CompanyRole;
const { Hr } = ECompanyRole;
const { Department, Employee } = EAuditObjectType;
const day = (date: string): Date => new Date(`${date}T00:00:00.000Z`);
const DELETE_ACCEPTED = 'acknowledged=EMPLOYEE_DELETE_IRREVERSIBLE';

/**
 * "Hai người sửa cùng lúc" and "Bấm một nút hai lần" (FIN-01 mục 6 dòng 7, 12) for what HR keeps: the
 * departments and the employee records, at Mindra.
 */
describe('Departments and employee records changed since they were read (e2e)', () => {
  let app: ITestApp;
  let group: IGroup;
  let hr1: ISession;
  let hr2: ISession;

  const by = ({ token, companyId }: ISession) => ({ token, companyId, ip: IP });
  const linesOf = (objectId: string, action: EAuditAction = EAuditAction.Update) =>
    app.prisma.auditLog.count({ where: { objectId, action } });

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    group = await setUpGroup(app);
    hr1 = await openSession(app, group.people.hrHead.email, { ip: IP, companyId: group.mindra.id });
    const { accessToken, companyId, user } = await registerAt(app, group.mindra, [HR], {
      name: HR2,
    });
    hr2 = { token: accessToken, companyId, userId: user.id };
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await app.close();
  });

  describe('a department', () => {
    let id: string;
    const kt: TNamedRecord = [Department, 'KT'];

    const readForm = async () => {
      const row = await app.prisma.department.findUniqueOrThrow({ where: { id } });
      return {
        name: row.name,
        parentId: null,
        headEmployeeId: null,
        updatedAt: row.updatedAt.toISOString(),
      };
    };
    const edit = (who: ISession, body: object) =>
      app.api.patch(`/departments/${id}`, { ...by(who), body });
    const press = (who: ISession, action: 'deactivate' | 'deactivate/checks' | 'reactivate') =>
      app.api.post(`/departments/${id}/${action}`, by(who));
    const remove = (who: ISession) => app.api.delete(`/departments/${id}`, by(who));

    beforeEach(async () => {
      const row = await app.prisma.department.create({
        data: { companyId: group.mindra.id, code: 'KT', name: 'Kiểm thử' },
      });
      id = row.id;
    });

    it('names who saved it since, and keeps what they saved', async () => {
      const form = await readForm();
      expect((await edit(hr2, { ...form, name: 'Một' })).status).toBe(200);

      expect(refusalOf(await edit(hr1, { ...form, name: 'Hai' }))).toEqual(changedBy(kt, HR2, Hr));
      expect((await readForm()).name).toBe('Một');
    });

    it('takes the same save sent again as done, at once or later; other content is refused', async () => {
      const form = await readForm();
      const body = { ...form, name: 'Một' };
      const twice = await Promise.all([edit(hr1, body), edit(hr1, body)]);
      expect(twice.map(({ status }) => status)).toEqual([200, 200]);
      expect((await edit(hr1, body)).status).toBe(200);
      expect(await linesOf(id)).toBe(1);

      expect(refusalOf(await edit(hr1, { ...form, name: 'Hai' }))).toEqual(changedByYou(kt));
    });

    it('is stopped, then used again, once; someone else hears it is done', async () => {
      const { DepartmentStatusChanged } = EApiErrorCode;
      const twice = await Promise.all([press(hr1, 'deactivate'), press(hr1, 'deactivate')]);
      expect(twice.map(({ status }) => status)).toEqual([200, 200]);
      expect((await press(hr1, 'deactivate/checks')).status).toBe(204);
      expect((await press(hr2, 'deactivate/checks')).code).toBe(DepartmentStatusChanged);
      expect((await press(hr2, 'deactivate')).code).toBe(DepartmentStatusChanged);

      expect((await press(hr2, 'reactivate')).status).toBe(200);
      expect((await press(hr2, 'reactivate')).status).toBe(200);
      expect((await press(hr1, 'reactivate')).code).toBe(DepartmentStatusChanged);
      expect(await linesOf(id)).toBe(2);
    });

    it('is deleted once by one person; someone else hears who did it', async () => {
      const twice = await Promise.all([remove(hr1), remove(hr1)]);

      expect(twice.map(({ status }) => status)).toEqual([204, 204]);
      expect(mentionsSchema.parse((await remove(hr2)).body)).toMatchObject({
        code: EApiErrorCode.DepartmentRemoved,
        mentions: ['KT', HR1, Hr, expect.any(String)],
      });
      expect(await linesOf(id, EAuditAction.Delete)).toBe(1);
    });
  });

  describe('an employee record', () => {
    const CODE = 'NV020';
    const record: TNamedRecord = [Employee, CODE];
    const today = calendarDateOf(new Date());
    let id: string;

    const version = () => versionOf(app, 'employee', id);
    const storedOf = () => app.prisma.employee.findUniqueOrThrow({ where: { id } });
    const store = (data: object) => app.prisma.employee.update({ where: { id }, data });
    const readForm = async () => {
      const { fullName, userId, departmentId, jobTitle, updatedAt } = await storedOf();
      return {
        fullName,
        userId,
        departmentId,
        jobTitle,
        managerId: null,
        citizenId: '079200001234',
        hireDate: null,
        updatedAt: updatedAt.toISOString(),
      };
    };
    const edit = (who: ISession, body: object) =>
      app.api.patch(`/employees/${id}`, { ...by(who), body });
    const resign = (who: ISession, date: string, updatedAt: string, isChange = false) =>
      app.api[isChange ? 'patch' : 'post'](`/employees/${id}/resignation`, {
        ...by(who),
        body: {
          date,
          updatedAt,
          acknowledged: [EApiErrorCode.ResignationDateFar, EApiErrorCode.ResignationTakesEffect],
        },
      });
    const cancel = (who: ISession, step: 'resignation' | 'rehire', updatedAt: string) =>
      app.api.delete(`/employees/${id}/${step}?updatedAt=${updatedAt}`, by(who));
    const rehire = (who: ISession, updatedAt: string, date: string | null, isChange = false) =>
      app.api[isChange ? 'patch' : 'post'](`/employees/${id}/rehire`, {
        ...by(who),
        body: {
          date,
          isResignationMistaken: date === null,
          citizenId: null,
          updatedAt,
          acknowledged: Object.values(EEmployeeWarning),
        },
      });
    const remove = (who: ISession) =>
      app.api.delete(`/employees/${id}?${DELETE_ACCEPTED}`, by(who));
    const runMidnight = () => app.get(ResignationJobService).run(new Date());

    beforeEach(async () => {
      const department = await app.prisma.department.findFirstOrThrow({
        where: { companyId: group.mindra.id, code: 'QC' },
      });
      const created = await app.api.post('/employees', {
        ...by(hr1),
        body: {
          code: CODE,
          fullName: 'Nguyễn Văn A',
          userId: null,
          departmentId: department.id,
          jobTitle: null,
          managerId: null,
          citizenId: '079200001234',
          personalTaxCode: null,
          socialInsuranceNo: null,
          hireDate: null,
        },
      });
      expect(created.status).toBe(201);
      id = (created.data as { id: string }).id;
    });

    it('names who saved it since by the HR role, whatever else they hold', async () => {
      await grantRole(app, hr2.userId, group.mindra.id, CompanyRole.CHIEF_ACCOUNTANT);
      await app.prisma.rolePermission.createMany({
        data: [
          {
            role: CompanyRole.CHIEF_ACCOUNTANT,
            permissionCode: composePermissionCode(EAuditModule.Fin01Hr, EPermissionAction.Update),
          },
        ],
        skipDuplicates: true,
      });
      const form = await readForm();
      expect((await edit(hr2, { ...form, jobTitle: 'Một' })).status).toBe(200);

      expect(refusalOf(await edit(hr1, { ...form, jobTitle: 'Hai' }))).toEqual(
        changedBy(record, HR2, Hr),
      );
      expect((await storedOf()).jobTitle).toBe('Một');
    });

    it('takes the same save sent again as done, at once or later; other content is refused', async () => {
      const body = { ...(await readForm()), jobTitle: 'Một' };
      const twice = await Promise.all([edit(hr1, body), edit(hr1, body)]);
      expect(twice.map(({ status }) => status)).toEqual([200, 200]);
      expect((await edit(hr1, body)).status).toBe(200);
      expect(await linesOf(id)).toBe(1);

      expect(refusalOf(await edit(hr1, { ...body, jobTitle: 'Hai' }))).toEqual(
        changedByYou(record),
      );
    });

    it('names the administrator who renamed its account, by that role', async () => {
      const { user: person } = await registerAt(app, group.hoanLong, [CompanyRole.REPORT_VIEWER]);
      await store({ userId: person.id, fullName: person.name });
      const form = await readForm();
      const admin = await openSession(app, group.people.administrator.email, {
        ip: IP,
        companyId: group.hoanLong.id,
      });
      const { email, phone, defaultCompanyId, updatedAt } = await app.prisma.user.findUniqueOrThrow(
        { where: { id: person.id } },
      );
      const renamed = await app.api.patch(`/users/${person.id}`, {
        ...by(admin),
        body: { email, name: 'Tên Mới', phone, defaultCompanyId, updatedAt },
      });
      expect(renamed.status).toBe(200);

      expect(refusalOf(await edit(hr1, { ...form, jobTitle: 'Hai' }))).toEqual(
        changedBy(record, group.people.administrator.name, ECompanyRole.CompanyAdmin),
      );
    });

    it('names who confirmed its payroll account: the head of HR, or the CEO of another record', async () => {
      const own = await app.prisma.employee.findFirstOrThrow({
        where: { companyId: group.hoanLong.id, userId: group.people.hrHead.id },
      });
      id = own.id;
      const updatedAt = await version();
      const request = await sendRequestAs(app, group.people.hrHead.email, id);
      const ceo = await openSession(app, group.people.ceoHoanLong.email, { ip: IP });
      const approved = await app.api.post(`/payroll-requests/${request}/approve`, {
        token: ceo.token,
        confirmPassword: PASSWORD,
      });
      expect(approved.status).toBe(204);
      const hrAtRoot = await openSession(app, group.people.hrHead.email, {
        ip: IP,
        companyId: group.hoanLong.id,
      });

      expect(refusalOf(await resign(hrAtRoot, today, updatedAt))).toEqual(
        changedBy([Employee, own.code], group.people.ceoHoanLong.name, ECompanyRole.Ceo),
      );
    });

    it('takes a last working day recorded, changed, then cancelled twice as done', async () => {
      const { EmployeeStateChanged } = EApiErrorCode;
      const [first, second] = [addDays(today, 5), addDays(today, 9)];
      const steps: ((who: ISession, updatedAt: string) => ReturnType<typeof edit>)[] = [
        (who, updatedAt) => resign(who, first, updatedAt),
        (who, updatedAt) => resign(who, second, updatedAt, true),
        (who, updatedAt) => cancel(who, 'resignation', updatedAt),
      ];
      for (const [index, step] of steps.entries()) {
        const updatedAt = await version();
        const twice = await Promise.all([step(hr1, updatedAt), step(hr1, updatedAt)]);
        expect([index, ...twice.map(({ status }) => status < 300)]).toEqual([index, true, true]);
        expect((await step(hr1, updatedAt)).status).toBeLessThan(300);
        expect((await step(hr2, updatedAt)).code).toBe(EmployeeStateChanged);
        expect(await linesOf(id)).toBe(index + 1);
      }
    });

    it('goes through from a page loaded before it sent its reading, held to the state alone', async () => {
      const body = { date: addDays(today, 5), acknowledged: [EApiErrorCode.ResignationDateFar] };
      const url = `/employees/${id}/resignation`;
      expect((await app.api.post(url, { ...by(hr1), body })).status).toBe(200);
      expect((await app.api.post(url, { ...by(hr1), body })).code).toBe(
        EApiErrorCode.EmployeeStateChanged,
      );
      expect((await app.api.delete(url, by(hr1))).status).toBe(200);
    });

    it('refuses another day recorded, or a day cancelled, from a page read before', async () => {
      const opened = await version();
      expect((await resign(hr2, addDays(today, 5), opened)).status).toBe(200);
      const named = changedBy(record, HR2, Hr);

      expect(refusalOf(await resign(hr1, addDays(today, 9), opened))).toEqual(named);
      const read = await version();
      expect((await resign(hr2, addDays(today, 7), read, true)).status).toBe(200);
      expect(refusalOf(await resign(hr1, addDays(today, 9), read, true))).toEqual(named);
      expect(refusalOf(await cancel(hr1, 'resignation', read))).toEqual(named);
      expect(refusalOf(await resign(hr2, addDays(today, 9), read, true))).toEqual(
        changedByYou(record),
      );
      expect((await storedOf()).resignationDate).toEqual(day(addDays(today, 7)));
    });

    it('takes a return to work recorded, changed, cancelled, then marked a mistake twice as done', async () => {
      await store({ status: EEmployeeStatus.Resigned, resignationDate: day(addDays(today, -9)) });
      await runMidnight();
      const [first, second] = [addDays(today, 5), addDays(today, 9)];
      const steps: ((who: ISession, updatedAt: string) => ReturnType<typeof edit>)[] = [
        (who, updatedAt) => rehire(who, updatedAt, first),
        (who, updatedAt) => rehire(who, updatedAt, second, true),
        (who, updatedAt) => cancel(who, 'rehire', updatedAt),
        (who, updatedAt) => rehire(who, updatedAt, null),
      ];
      const before = await linesOf(id);
      for (const [index, step] of steps.entries()) {
        const updatedAt = await version();
        const twice = await Promise.all([step(hr1, updatedAt), step(hr1, updatedAt)]);
        expect([index, ...twice.map(({ status }) => status)]).toEqual([index, 200, 200]);
        expect((await step(hr2, updatedAt)).code).toBe(EApiErrorCode.EmployeeStateChanged);
        expect((await linesOf(id)) - before).toBe(index + 1);
      }
    });

    it('is not taken as marked a mistake when it came back to work another way', async () => {
      await store({ status: EEmployeeStatus.Resigned, resignationDate: day(addDays(today, -9)) });
      const updatedAt = await version();
      expect((await rehire(hr2, updatedAt, today)).status).toBe(200);

      expect(refusalOf(await rehire(hr1, updatedAt, null))).toEqual(changedBy(record, HR2, Hr));
      expect(refusalOf(await rehire(hr2, updatedAt, null))).toEqual(changedByYou(record));
    });

    it('is not taken as marked a mistake from an older mark of the same person', async () => {
      const left = { status: EEmployeeStatus.Resigned, resignationDate: day(addDays(today, -9)) };
      await store(left);
      expect((await rehire(hr1, await version(), null)).status).toBe(200);
      expect((await resign(hr2, addDays(today, -5), await version())).status).toBe(200);
      await runMidnight();
      const opened = await version();
      expect((await rehire(hr2, opened, today)).status).toBe(200);

      expect(refusalOf(await rehire(hr1, opened, null))).toEqual(changedBy(record, HR2, Hr));
    });

    it('refuses the same return with another citizen id, once its numbers were erased', async () => {
      await store({
        status: EEmployeeStatus.Resigned,
        resignationDate: day(addDays(today, -9)),
        personalDataErasedAt: new Date(),
        citizenId: null,
        citizenIdHash: null,
      });
      const updatedAt = await version();
      const back = (citizenId: string) =>
        app.api.post(`/employees/${id}/rehire`, {
          ...by(hr1),
          body: {
            date: today,
            isResignationMistaken: false,
            citizenId,
            updatedAt,
            acknowledged: Object.values(EEmployeeWarning),
          },
        });
      expect((await back('079200001234')).status).toBe(200);

      expect((await back('079200001234')).status).toBe(200);
      expect(refusalOf(await back('079200009999'))).toEqual(changedByYou(record));
    });

    it('is named as changed by Finny once its numbers were erased (QT-21b)', async () => {
      await store({
        status: EEmployeeStatus.Resigned,
        resignationDate: day(addDays(today, -4100)),
        resignationProcessedAt: new Date(),
      });
      const form = await readForm();
      await app.get(RetentionJobService).run(new Date());
      expect((await storedOf()).personalDataErasedAt).not.toBeNull();

      expect(refusalOf(await edit(hr1, { ...form, jobTitle: 'Một' }))).toEqual(
        changedBy(record, '', ''),
      );
    });

    it('is deleted once by one person; someone else hears it was HR, whatever cell another role has', async () => {
      await grantRole(app, hr1.userId, group.mindra.id, CompanyRole.CHIEF_ACCOUNTANT);
      const permissionCode = composePermissionCode(EAuditModule.Fin01Hr, EPermissionAction.Delete);
      await app.prisma.rolePermission.createMany({
        data: [{ role: CompanyRole.CHIEF_ACCOUNTANT, permissionCode }],
        skipDuplicates: true,
      });
      const twice = await Promise.all([remove(hr1), remove(hr1)]);

      expect(twice.map(({ status }) => status)).toEqual([204, 204]);
      expect(mentionsSchema.parse((await remove(hr2)).body)).toMatchObject({
        code: EApiErrorCode.EmployeeRemoved,
        mentions: [CODE, HR1, Hr, expect.any(String)],
      });
      expect(await linesOf(id, EAuditAction.Delete)).toBe(1);
    });

    describe('and the 00:00 job (QT-43.6)', () => {
      it('is named as changed by nobody, that is by Finny, once it has resigned', async () => {
        await store({ resignationDate: day(addDays(today, -1)) });
        const opened = await version();
        await runMidnight();

        expect(refusalOf(await cancel(hr1, 'resignation', opened))).toEqual(
          changedBy(record, '', ''),
        );
      });

      it.each([
        ['linked to an account', true],
        ['linked to none', false],
      ])('leaves a form open while it only marks the record settled, %s', async (_, isLinked) => {
        // Resigned the night before, when settling the person failed: only the mark is left to do.
        const { user } = await registerAt(app, group.hoanLong, [CompanyRole.REPORT_VIEWER]);
        await store({
          status: EEmployeeStatus.Resigned,
          resignationDate: day(addDays(today, -2)),
          userId: isLinked ? user.id : null,
        });
        const form = await readForm();
        await runMidnight();

        const { resignationProcessedAt } = await storedOf();
        expect(Math.abs(Date.now() - (resignationProcessedAt?.getTime() ?? 0))).toBeLessThan(
          60_000,
        );
        expect((await edit(hr1, { ...form, jobTitle: 'Một' })).status).toBe(200);
      });
    });
  });
});
