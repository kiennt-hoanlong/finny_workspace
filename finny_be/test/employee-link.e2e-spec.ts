import { EApiErrorCode, ECompanyRole, EPayrollRequestStatus } from '@finny/shared';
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
import { fieldsRejectedSchema } from './support/schemas';

const LAST_DAY = '2027-01-20';

/**
 * FIN-01 QT-43.7 and UC 4.8, 5i: when the account of a record may be linked, changed or removed. The
 * reasons are read again in the transaction that saves.
 */
describe('The account linked to an employee record (e2e)', () => {
  let app: ITestApp;
  let group: IGroup;
  let hrAtMindra: ISession;
  let hrAtHoanLong: ISession;
  let person: User;

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    group = await setUpGroup(app);
    const { email } = SETUP_SAMPLE.people.hrHead;
    hrAtMindra = await openSession(app, email, { companyId: group.mindra.id });
    hrAtHoanLong = await openSession(app, email, { companyId: group.hoanLong.id });
    person = await createUser(app, { name: 'Test Kế toán' });
  });

  afterAll(() => app.close());

  const recordOf = (user: User, companyId: string) =>
    app.prisma.employee.findUniqueOrThrow({
      where: { companyId_userId: { companyId, userId: user.id } },
    });

  /** Saves the form of the record as it stands, with another account. */
  const link = async (session: ISession, id: string, userId: string | null): Promise<IReply> => {
    const record = await app.prisma.employee.findUniqueOrThrow({ where: { id } });
    return app.api.patch(`/employees/${id}`, {
      ...session,
      body: {
        fullName: record.fullName,
        userId,
        departmentId: record.departmentId,
        jobTitle: null,
        managerId: null,
        citizenId: `0011900${record.code.replace(/\D/g, '').padEnd(5, '0').slice(0, 5)}`,
        hireDate: null,
        updatedAt: record.updatedAt.toISOString(),
      },
    });
  };
  const refusalOf = (reply: IReply) =>
    fieldsRejectedSchema
      .parse(reply.body)
      .fieldErrors.map(({ field, code, mentions }) => ({ field, code, mentions }));
  const refused = (code: EApiErrorCode, mentions: string[] = []) => [
    { field: 'userId', code, mentions },
  ];
  const accountOf = async (id: string): Promise<string | null> =>
    (await app.prisma.employee.findUniqueOrThrow({ where: { id } })).userId;

  describe('the last working record of a role that needs one (reason 7, QT-43.7 h)', () => {
    it.each([
      [[CompanyRole.ACCOUNTANT], ['Kế toán']],
      [[CompanyRole.CHIEF_ACCOUNTANT], ['Kế toán trưởng']],
      [[CompanyRole.CASHIER], ['Thủ quỹ']],
      [[CompanyRole.HR], ['Nhân sự']],
      [
        [CompanyRole.HR, CompanyRole.CASHIER, CompanyRole.REQUESTER],
        ['Thủ quỹ', 'Nhân sự'],
      ],
    ])('H122 keeps its account for %j, naming the roles', async (roles, names) => {
      await createEmployee(app, person.id, group.mindra.id);
      for (const role of roles) {
        await grantRole(app, person.id, group.mindra.id, role);
      }
      const { id } = await recordOf(person, group.mindra.id);
      const spare = await createUser(app);

      const unlinked = await link(hrAtMindra, id, null);
      const changed = await link(hrAtMindra, id, spare.id);

      const refusal = refused(EApiErrorCode.EmployeeLinkLastWorkingRecord, names);
      expect(refusalOf(unlinked)).toEqual(refusal);
      expect(refusalOf(changed)).toEqual(refusal);
      expect(await accountOf(id)).toBe(person.id);
    });

    it('H123 lets the account go once the role is removed, and for a role that needs no record', async () => {
      await createEmployee(app, person.id, group.mindra.id);
      await grantRole(app, person.id, group.mindra.id, CompanyRole.ACCOUNTANT);
      await grantRole(app, person.id, group.mindra.id, CompanyRole.REQUESTER);
      const { id } = await recordOf(person, group.mindra.id);
      expect((await link(hrAtMindra, id, null)).status).toBe(400);

      await app.prisma.userCompanyRole.deleteMany({
        where: { userId: person.id, role: CompanyRole.ACCOUNTANT },
      });

      expect((await link(hrAtMindra, id, null)).status).toBe(200);
      expect(await accountOf(id)).toBeNull();
    });

    it('E123 counts the records and the roles of every company, working ones only', async () => {
      await createEmployee(app, person.id, group.mindra.id);
      await createEmployee(app, person.id, group.hoanLong.id, EmployeeStatus.RESIGNED);
      await grantRole(app, person.id, group.hoanLong.id, CompanyRole.ACCOUNTANT);
      const { id } = await recordOf(person, group.mindra.id);
      const elsewhere = await recordOf(person, group.hoanLong.id);

      expect(refusalOf(await link(hrAtMindra, id, null))).toEqual(
        refused(EApiErrorCode.EmployeeLinkLastWorkingRecord, ['Kế toán']),
      );

      await app.prisma.employee.update({
        where: { id: elsewhere.id },
        data: { status: EmployeeStatus.ACTIVE },
      });
      expect((await link(hrAtMindra, id, null)).status).toBe(200);
      expect(refusalOf(await link(hrAtHoanLong, elsewhere.id, null))).toEqual(
        refused(EApiErrorCode.EmployeeLinkLastWorkingRecord, ['Kế toán']),
      );
    });

    it('E124 leaves one working record when both are unlinked at once', async () => {
      await createEmployee(app, person.id, group.mindra.id);
      await createEmployee(app, person.id, group.hoanLong.id);
      await grantRole(app, person.id, group.mindra.id, CompanyRole.ACCOUNTANT);
      const atMindra = await recordOf(person, group.mindra.id);
      const atHoanLong = await recordOf(person, group.hoanLong.id);

      const replies = await Promise.all([
        link(hrAtMindra, atMindra.id, null),
        link(hrAtHoanLong, atHoanLong.id, null),
      ]);

      expect(replies.map(({ status }) => status).sort()).toEqual([200, 400]);
      expect(await app.prisma.employee.count({ where: { userId: person.id } })).toBe(1);
    });

    it('never gives an accounting role to an account unlinked at the same moment (QT-11a, QT-45.1 e, TASK-1506)', async () => {
      await createEmployee(app, person.id, group.mindra.id);
      const { id } = await recordOf(person, group.mindra.id);
      const admin = await openSession(app, group.people.administrator.email);

      const [assigned, unlinked] = await Promise.all([
        app.api.post(`/users/${person.id}/company-roles/${group.mindra.id}`, {
          ...admin,
          body: { roles: [ECompanyRole.Accountant] },
          confirmPassword: PASSWORD,
        }),
        link(hrAtMindra, id, null),
      ]);

      const isHeld = (await app.prisma.userCompanyRole.count({ where: { userId: person.id } })) > 0;
      expect((await accountOf(id)) !== null).toBe(isHeld);
      expect([assigned.status, unlinked.status]).toEqual(isHeld ? [204, 400] : [409, 200]);
      if (isHeld) {
        expect(refusalOf(unlinked)).toEqual(
          refused(EApiErrorCode.EmployeeLinkLastWorkingRecord, ['Kế toán']),
        );
      } else {
        expect(assigned.code).toBe(EApiErrorCode.RoleNeedsEmployeeRecord);
      }
    });
  });

  it('R122 takes no first account on a record with a last working day, nor on a resigned one (reasons 1, 2)', async () => {
    await createEmployee(app, person.id, group.mindra.id);
    const { id } = await recordOf(person, group.mindra.id);
    const leave = (status: EmployeeStatus) =>
      app.prisma.employee.update({
        where: { id },
        data: { userId: null, status, resignationDate: new Date(LAST_DAY) },
      });

    await leave(EmployeeStatus.ACTIVE);
    expect(refusalOf(await link(hrAtMindra, id, person.id))).toEqual(
      refused(EApiErrorCode.EmployeeLinkHasResignation, [LAST_DAY]),
    );
    await leave(EmployeeStatus.RESIGNED);
    expect(refusalOf(await link(hrAtMindra, id, person.id))).toEqual(
      refused(EApiErrorCode.EmployeeLinkResignedUnlinked),
    );
    expect(await accountOf(id)).toBeNull();
  });

  it('R123 names one reason at a time of a resigned record: open account, payroll account, request (3, 4, 5)', async () => {
    await createEmployee(app, person.id, group.mindra.id, EmployeeStatus.RESIGNED);
    const { id } = await recordOf(person, group.mindra.id);
    await app.prisma.employee.update({
      where: { id },
      data: { resignationDate: new Date(LAST_DAY), bankAccountNo: 'stored' },
    });
    await app.prisma.payrollAccountRequest.create({
      data: {
        employeeId: id,
        kind: 'REMOVE',
        submittedById: person.id,
        approverCompanyId: group.mindra.id,
        status: EPayrollRequestStatus.Withdrawn,
      },
    });
    const reasonNow = async () => refusalOf(await link(hrAtMindra, id, null));

    expect(await reasonNow()).toEqual(refused(EApiErrorCode.EmployeeLinkAccountOpen));
    await app.prisma.user.update({
      where: { id: person.id },
      data: { status: UserStatus.LOCKED },
    });
    expect(await reasonNow()).toEqual(refused(EApiErrorCode.EmployeeLinkHasPayroll));
    await app.prisma.employee.update({ where: { id }, data: { bankAccountNo: null } });
    expect(await reasonNow()).toEqual(refused(EApiErrorCode.EmployeeLinkHasPayrollRequest));
  });
});
