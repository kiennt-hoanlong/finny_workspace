import { EApiErrorCode, EEmployeeWarning, EResignationReminder } from '@finny/shared';
import { CompanyRole, Employee, EmployeeStatus, UserStatus } from '@prisma/client';
import { addDays, calendarDateOf } from '../src/common/rules/calendar';
import { IGroup, ISession, openSession, setUpGroup, SETUP_SAMPLE } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { createEmployed } from './support/resigned';

const { ResignationDateFar, ResignationReminders, ResignationTakesEffect, RehireTakesEffect } =
  EEmployeeWarning;
const { DepartmentHead, LastAdministrator, LastCeo } = EResignationReminder;

const day = (date: string): Date => new Date(`${date}T00:00:00.000Z`);

/**
 * What HR is asked before a resignation or a return to work is saved (FIN-01 UC 4.8: the resignation
 * flow, steps 2 and 3; the return to work, step 2), over HTTP. Nothing is saved until the last
 * question is accepted.
 */
describe('Questions before a resignation or a return to work (e2e)', () => {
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

  const rehire = (
    id: string,
    date: string | null,
    acknowledged: EEmployeeWarning[] = [],
    isResignationMistaken = false,
  ): Promise<IReply> =>
    app.api.post(`/employees/${id}/rehire`, {
      ...hr,
      body: { date, isResignationMistaken, citizenId: null, acknowledged },
    });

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

  describe('a return to work', () => {
    const resignedRecord = async (): Promise<string> => {
      const { id } = await recordOf(group.people.qcHead.id);
      await app.prisma.employee.update({
        where: { id },
        data: {
          status: EmployeeStatus.RESIGNED,
          resignationDate: day(addDays(today, -7)),
          resignationProcessedAt: new Date(),
        },
      });
      await app.prisma.user.update({
        where: { id: group.people.qcHead.id },
        data: { status: UserStatus.LOCKED, lockedAt: new Date() },
      });
      return id;
    };

    it.each([
      ['today', today, 'H143'],
      ['a past day', addDays(today, -2), 'E141'],
    ])(
      'asks before %s, then brings the record back at once (%s, %s, TASK-1478)',
      async (_name, date) => {
        const id = await resignedRecord();

        const asked = await rehire(id, date);

        expect([asked.status, asked.code]).toEqual([409, RehireTakesEffect]);
        expect(asked.body).toMatchObject({ mentions: ['NV012'] });
        expect((await reload(id)).status).toBe(EmployeeStatus.RESIGNED);
        expect((await rehire(id, date, [RehireTakesEffect])).status).toBe(200);
        expect(await reload(id)).toMatchObject({
          status: EmployeeStatus.ACTIVE,
          hireDate: day(date),
          resignationDate: null,
          rehireDate: null,
        });
        const { status } = await app.prisma.user.findUniqueOrThrow({
          where: { id: group.people.qcHead.id },
        });
        expect(status).toBe(UserStatus.LOCKED);
      },
    );

    it('asks nothing before a later day, and asks when that day is changed to today (E145)', async () => {
      const id = await resignedRecord();
      expect((await rehire(id, tomorrow)).status).toBe(200);

      const changed = await app.api.patch(`/employees/${id}/rehire`, {
        ...hr,
        body: { date: today, isResignationMistaken: false, citizenId: null },
      });

      expect(changed.code).toBe(RehireTakesEffect);
      expect(await reload(id)).toMatchObject({
        status: EmployeeStatus.RESIGNED,
        rehireDate: day(tomorrow),
      });
    });
  });
});
