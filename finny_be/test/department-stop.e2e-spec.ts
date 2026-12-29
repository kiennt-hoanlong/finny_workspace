import { EApiErrorCode, EDepartmentStaffIssue, EDepartmentStatus } from '@finny/shared';
import { EmployeeStatus, Prisma } from '@prisma/client';
import { IGroup, ISession, openSession, setUpGroup } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { runInOrder } from './support/overlap';
import { departmentSchema, departmentStaffRefusalSchema } from './support/schemas';

/**
 * FIN-01 UC 4.7, step 5 and 5c (QT-20 e): a department stops only once nobody working and no head
 * is left in it, also when somebody is put there at the same moment.
 */
describe('FIN-01 UC 4.7: stopping a department (e2e)', () => {
  let app: ITestApp;
  let group: IGroup;
  /** Trưởng bộ phận nhân sự, holding the HR role, working in Mindra. */
  let ns: ISession;
  let departmentId: string;
  let serial = 0;

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    group = await setUpGroup(app);
    ns = await openSession(app, group.people.hrHead.email, { companyId: group.mindra.id });
    departmentId = await created();
  });

  afterAll(() => app.close());

  const created = async (changes: object = {}): Promise<string> => {
    const body = {
      code: 'KT',
      name: 'Bộ phận Kiểm thử',
      parentId: null,
      headEmployeeId: null,
      ...changes,
    };
    return departmentSchema.parse((await app.api.post('/departments', { ...ns, body })).data).id;
  };
  const stop = (id = departmentId): Promise<IReply> =>
    app.api.post(`/departments/${id}/deactivate`, { ...ns });
  const check = (id = departmentId, session = ns): Promise<IReply> =>
    app.api.post(`/departments/${id}/deactivate/checks`, { ...session });
  const stored = (id = departmentId) => app.prisma.department.findUniqueOrThrow({ where: { id } });
  /** An employee record written straight to the database. */
  const addEmployee = (status: EmployeeStatus = EmployeeStatus.ACTIVE, id = departmentId) => {
    serial += 1;
    return app.prisma.employee.create({
      data: {
        companyId: group.mindra.id,
        departmentId: id,
        code: `T${serial}`,
        fullName: 'Nhân viên thử',
        status,
      },
    });
  };
  const workingHead = () =>
    app.prisma.employee.findUniqueOrThrow({
      where: {
        companyId_userId: { companyId: group.mindra.id, userId: group.people.strategyHead.id },
      },
    });
  const setHead = async (headEmployeeId: string | null): Promise<IReply> => {
    const { name, parentId, updatedAt } = await stored();
    return app.api.patch(`/departments/${departmentId}`, {
      ...ns,
      body: { name, parentId, headEmployeeId, updatedAt: updatedAt.toISOString() },
    });
  };
  const refusalOf = (reply: IReply) => {
    const { code, mentions, details } = departmentStaffRefusalSchema.parse(reply.body);
    return { status: reply.status, code, mentions, details };
  };
  const refusedWith = (...details: object[]) => ({
    status: 409,
    code: EApiErrorCode.DepartmentHasStaff,
    mentions: ['Bộ phận Kiểm thử'],
    details,
  });

  describe('5c, one after the other', () => {
    it('US-07 R60 refuses while three people work there, counting nobody else', async () => {
      const elsewhere = await created({ code: 'KT2' });
      await Promise.all([addEmployee(), addEmployee(), addEmployee()]);
      await addEmployee(EmployeeStatus.RESIGNED);
      await addEmployee(EmployeeStatus.ACTIVE, elsewhere);
      const lines = await app.prisma.auditLog.count();

      expect(refusalOf(await stop())).toEqual(
        refusedWith({ code: EDepartmentStaffIssue.ActiveEmployees, count: 3 }),
      );
      expect((await stored()).status).toBe(EDepartmentStatus.Active);
      expect(await app.prisma.auditLog.count()).toBe(lines);
    });

    it('US-07 R61 refuses while it has a head', async () => {
      await setHead((await workingHead()).id);

      expect(refusalOf(await stop())).toEqual(refusedWith({ code: EDepartmentStaffIssue.Head }));
      expect((await stored()).status).toBe(EDepartmentStatus.Active);
    });

    it('US-07 R62 names the people first, then the head, when both are left', async () => {
      await setHead((await workingHead()).id);
      await addEmployee();

      expect(refusalOf(await stop())).toEqual(
        refusedWith(
          { code: EDepartmentStaffIssue.ActiveEmployees, count: 1 },
          { code: EDepartmentStaffIssue.Head },
        ),
      );
    });

    it('US-07 H60 stops once the head is taken off, whatever records of leavers name it', async () => {
      await addEmployee(EmployeeStatus.RESIGNED);
      await setHead((await workingHead()).id);
      await setHead(null);

      expect((await stop()).status).toBe(200);
      expect((await stored()).status).toBe(EDepartmentStatus.Inactive);
    });
  });

  describe('the check before the question (step 5)', () => {
    it('US-07 H61 lets the question be asked, and changes nothing', async () => {
      const before = await stored();
      const lines = await app.prisma.auditLog.count();

      expect((await check()).status).toBe(204);

      expect(await stored()).toEqual(before);
      expect(await app.prisma.auditLog.count()).toBe(lines);
    });

    it('US-07 R64 answers 5a, 5c and a department already stopped, before any question', async () => {
      await addEmployee();
      expect(refusalOf(await check())).toEqual(
        refusedWith({ code: EDepartmentStaffIssue.ActiveEmployees, count: 1 }),
      );
      const parent = await created({ code: 'KT2' });
      const child = await created({ code: 'KT3', parentId: parent });
      expect((await check(parent)).code).toBe(EApiErrorCode.DepartmentHasActiveChildren);
      await stop(child);
      expect((await check(child)).code).toBe(EApiErrorCode.DepartmentChanged);
    });

    it('US-07 E63 checks again when the answer comes: someone was hired meanwhile', async () => {
      expect((await check()).status).toBe(204);
      await addEmployee();

      expect((await stop()).code).toBe(EApiErrorCode.DepartmentHasStaff);
      expect((await stored()).status).toBe(EDepartmentStatus.Active);
    });

    it('US-07 R65 is closed to someone who may not stop it, and to another company', async () => {
      const viewer = await openSession(app, group.people.chiefAccountant.email, {
        companyId: group.mindra.id,
      });
      const elsewhere = await app.prisma.department.findFirstOrThrow({
        where: { companyId: group.hoanLong.id },
      });

      expect((await check(departmentId, viewer)).code).toBe(EApiErrorCode.PermissionDenied);
      expect((await check(elsewhere.id)).status).toBe(404);
    });
  });

  describe('5c, at the same moment', () => {
    /** Both writes have read their rules before either may write: they wait for this row. */
    const holdDepartment = (tx: Prisma.TransactionClient) =>
      tx.$queryRaw`SELECT id FROM departments WHERE id = ${departmentId} FOR UPDATE`;
    const hire = (): Promise<IReply> =>
      app.api.post('/employees', {
        ...ns,
        body: {
          code: 'NV900',
          fullName: 'Nguyễn Văn A',
          userId: null,
          departmentId,
          jobTitle: null,
          managerId: null,
          citizenId: '001190012345',
          personalTaxCode: null,
          socialInsuranceNo: null,
          hireDate: '2026-01-05',
        },
      });
    /** One of the two is saved; nobody is left in a department that stopped. */
    const expectOneSaved = async (replies: IReply[]): Promise<void> => {
      expect(replies.filter(({ status }) => status < 300)).toHaveLength(1);
      const { status, headUserId } = await stored();
      const working = await app.prisma.employee.count({
        where: { departmentId, status: EmployeeStatus.ACTIVE },
      });
      expect(status === EDepartmentStatus.Inactive).toBe(working === 0 && headUserId === null);
    };

    it.each(['first', 'second'])(
      'US-07 E60 never leaves a new employee in a stopped department (the stop comes %s)',
      async (place) => {
        const replies =
          place === 'first'
            ? await runInOrder(app, holdDepartment, () => stop(), hire)
            : await runInOrder(app, holdDepartment, hire, () => stop());

        await expectOneSaved(replies);
      },
    );

    it.each(['first', 'second'])(
      'US-07 E61 never leaves someone moved into a stopped department (the stop comes %s)',
      async (place) => {
        const moved = await addEmployee(EmployeeStatus.ACTIVE, await created({ code: 'KT2' }));
        const move = (): Promise<IReply> =>
          app.api.patch(`/employees/${moved.id}`, {
            ...ns,
            body: {
              fullName: moved.fullName,
              userId: null,
              departmentId,
              jobTitle: null,
              managerId: null,
              citizenId: '001190012345',
              hireDate: '2026-01-05',
              updatedAt: moved.updatedAt.toISOString(),
            },
          });

        const replies =
          place === 'first'
            ? await runInOrder(app, holdDepartment, () => stop(), move)
            : await runInOrder(app, holdDepartment, move, () => stop());

        await expectOneSaved(replies);
      },
    );

    it.each(['first', 'second'])(
      'US-07 E62 never leaves a head on a stopped department (the stop comes %s)',
      async (place) => {
        const { id } = await workingHead();
        const name = (): Promise<IReply> => setHead(id);

        const replies =
          place === 'first'
            ? await runInOrder(app, holdDepartment, () => stop(), name)
            : await runInOrder(app, holdDepartment, name, () => stop());

        await expectOneSaved(replies);
      },
    );
  });

  describe('the other way round', () => {
    it('US-07 R63 takes no new employee into a stopped department', async () => {
      await stop();

      const reply = await app.api.post('/employees', {
        ...ns,
        body: {
          code: 'NV901',
          fullName: 'Nguyễn Văn A',
          userId: null,
          departmentId,
          jobTitle: null,
          managerId: null,
          citizenId: '001190012345',
          personalTaxCode: null,
          socialInsuranceNo: null,
          hireDate: '2026-01-05',
        },
      });

      expect(reply.body).toMatchObject({
        fieldErrors: [{ field: 'departmentId', code: EApiErrorCode.EmployeeDepartmentUnavailable }],
      });
    });
  });
});
