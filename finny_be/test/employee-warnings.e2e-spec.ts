import { EApiErrorCode, EEmployeeWarning, EResignationReminder } from '@finny/shared';
import { CompanyRole, Employee, EmployeeStatus, UserStatus } from '@prisma/client';
import { addDays, calendarDateOf } from '../src/common/rules/calendar';
import { IGroup, ISession, openSession, setUpGroup, SETUP_SAMPLE } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { createEmployed } from './support/resigned';

const { ResignationDateFar, ResignationReminders, ResignationTakesEffect } = EEmployeeWarning;
const { DepartmentHead, LastAdministrator, LastCeo } = EResignationReminder;

const day = (date: string): Date => new Date(`${date}T00:00:00.000Z`);

/**
 * What HR is asked before a resignation is saved (FIN-01 UC 4.8, steps 2 and 3), over HTTP. Nothing is saved until the last
 * question is accepted.
 */
describe('Questions before a resignation (e2e)', () => {
  let app: ITestApp;
  let group: IGroup;
  let hr: ISession;
  const today = calendarDateOf(new Date());
  const tomorrow = addDays(today, 1);

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    group = await setUpGroup(app);
    hr = await openSession(app, SETUP_SAMPLE.people.hrHead.email, {
      companyId: group.mindra.id,
    });
    await app.prisma.employee.updateMany({ data: { hireDate: null } });
  });

  afterAll(() => app.close());

  const recordOf = (userId: string): Promise<Employee> =>
    app.prisma.employee.findFirstOrThrow({ where: { userId, companyId: group.mindra.id } });

  const reload = (id: string): Promise<Employee> =>
    app.prisma.employee.findUniqueOrThrow({ where: { id } });

  const resign = (
    id: string,
    date: string,
    acknowledged: EEmployeeWarning[] = [],
    method: 'post' | 'patch' = 'post',
  ): Promise<IReply> =>
    app.api[method](`/employees/${id}/resignation`, { ...hr, body: { date, acknowledged } });

  const remindersOf = ({ body }: IReply) =>
    (body as { details?: { code: string; mentions: string[] }[] }).details;

  describe('a resignation', () => {
    it('warns that the company loses its last director, then saves all the same (H140, TASK-1472)', async () => {
      const { id } = await recordOf(group.people.directorMindra.id);

      const asked = await resign(id, tomorrow);

      expect([asked.status, asked.code]).toEqual([409, EApiErrorCode.ResignationReminders]);
      expect(remindersOf(asked)).toEqual([{ code: LastCeo, mentions: ['Mindra'] }]);
      expect((await reload(id)).resignationDate).toBeNull();
      expect((await resign(id, tomorrow, [ResignationReminders])).status).toBe(200);
      expect((await reload(id)).resignationDate).toEqual(day(tomorrow));
    });

    it('tells the last administrator and the head of a department in one question (H141, TASK-1473)', async () => {
      const { id } = await recordOf(group.people.administrator.id);

      expect(remindersOf(await resign(id, tomorrow))).toEqual([
        { code: DepartmentHead, mentions: ['Bộ phận Phát triển'] },
        { code: LastAdministrator, mentions: ['Mindra'] },
      ]);
    });

    it('asks the far date, the reminders, then the last question, and saves nothing before it (H142, TASK-1474)', async () => {
      const { id } = await recordOf(group.people.qcHead.id);
      const date = addDays(today, -105);

      expect((await resign(id, date)).code).toBe(ResignationDateFar);
      const reminded = await resign(id, date, [ResignationDateFar]);
      expect(reminded.code).toBe(ResignationReminders);
      expect(remindersOf(reminded)).toEqual([{ code: DepartmentHead, mentions: ['Bộ phận QC'] }]);
      const accepted = [ResignationDateFar, ResignationReminders];
      expect((await resign(id, date, accepted)).code).toBe(ResignationTakesEffect);
      expect((await reload(id)).resignationDate).toBeNull();

      expect((await resign(id, date, [...accepted, ResignationTakesEffect])).status).toBe(200);
      expect((await reload(id)).resignationDate).toEqual(day(date));
    });

    it('asks the same when the date is changed (E140)', async () => {
      const { id } = await recordOf(group.people.qcHead.id);
      await resign(id, tomorrow, [ResignationReminders]);

      expect((await resign(id, addDays(today, 5), [], 'patch')).code).toBe(ResignationReminders);
    });

    it('counts only another active holder of the same role at the same company (E142)', async () => {
      const { id } = await recordOf(group.people.directorMindra.id);
      const codesAsked = async () =>
        (remindersOf(await resign(id, tomorrow, [])) ?? []).map(({ code }) => code);

      // The director of Hoàn Long is no director of Mindra.
      expect(await codesAsked()).toEqual([LastCeo]);
      const other = await createEmployed(app, group.mindra, CompanyRole.CEO, {
        status: UserStatus.LOCKED,
      });
      expect(await codesAsked()).toEqual([LastCeo]);
      await app.prisma.user.update({
        where: { id: other.id },
        data: { status: UserStatus.ACTIVE },
      });
      await app.prisma.employee.updateMany({
        where: { userId: other.id },
        data: { status: EmployeeStatus.RESIGNED },
      });
      expect(await codesAsked()).toEqual([LastCeo]);
      await app.prisma.employee.updateMany({
        where: { userId: other.id },
        data: { status: EmployeeStatus.ACTIVE },
      });

      expect((await resign(id, tomorrow)).status).toBe(200);
    });

    it('asks nothing of someone who heads nothing and holds neither role (E143)', async () => {
      const user = await createEmployed(app, group.mindra, CompanyRole.REQUESTER);
      const { id } = await recordOf(user.id);

      expect((await resign(id, tomorrow)).status).toBe(200);
    });

    it('asks nothing of a record without an account (E144)', async () => {
      const { id } = await recordOf(group.people.qcHead.id);
      await app.prisma.employee.update({ where: { id }, data: { userId: null } });

      expect((await resign(id, tomorrow)).status).toBe(200);
    });

    it('refuses the date before it asks anything (R140)', async () => {
      const { id } = await recordOf(group.people.qcHead.id);
      await app.prisma.employee.update({ where: { id }, data: { hireDate: day(today) } });

      for (const date of ['1999-12-31', addDays(today, -1)]) {
        expect((await resign(id, date)).code).toBe(EApiErrorCode.FieldsRejected);
      }
    });
  });
});
