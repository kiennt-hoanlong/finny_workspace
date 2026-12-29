import { EApiErrorCode, EDepartmentStatus } from '@finny/shared';
import { IGroup, ISession, openSession, setUpGroup } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { departmentSchema, fieldsRejectedSchema } from './support/schemas';

/** FIN-01 UC 4.7, step 4: of a stopped department only the mark "Là Bộ phận Nhân sự" changes. */
describe('FIN-01 UC 4.7: editing a stopped department (e2e)', () => {
  let app: ITestApp;
  let group: IGroup;
  let ns: ISession;
  let departmentId: string;

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    group = await setUpGroup(app);
    ns = await openSession(app, group.people.hrHead.email, { companyId: group.mindra.id });
    const parent = await app.prisma.department.create({
      data: {
        companyId: group.mindra.id,
        code: 'CHA',
        name: 'Khối cũ',
        status: EDepartmentStatus.Inactive,
      },
    });
    departmentId = (
      await app.prisma.department.create({
        data: {
          companyId: group.mindra.id,
          code: 'CU',
          name: 'Bộ phận cũ',
          parentId: parent.id,
          status: EDepartmentStatus.Inactive,
        },
      })
    ).id;
  });

  afterAll(() => app.close());

  const stored = () => app.prisma.department.findUniqueOrThrow({ where: { id: departmentId } });
  const edit = async (changes: object): Promise<IReply> => {
    const { name, parentId, updatedAt } = await stored();
    return app.api.patch(`/departments/${departmentId}`, {
      ...ns,
      body: {
        name,
        parentId,
        headEmployeeId: null,
        updatedAt: updatedAt.toISOString(),
        ...changes,
      },
    });
  };

  it('US-07 R66 refuses another name, parent or head, each at its field, and saves nothing', async () => {
    const head = await app.prisma.employee.findFirstOrThrow({
      where: { companyId: group.mindra.id, userId: group.people.strategyHead.id },
    });
    const before = await stored();

    const reply = await edit({
      name: 'Tên mới',
      parentId: null,
      headEmployeeId: head.id,
      isHrDepartment: true,
    });

    expect(reply.status).toBe(400);
    expect(
      fieldsRejectedSchema.parse(reply.body).fieldErrors.map(({ field, code }) => [field, code]),
    ).toEqual(
      ['name', 'parentId', 'headEmployeeId'].map((field) => [
        field,
        EApiErrorCode.DepartmentInactiveFieldLocked,
      ]),
    );
    expect(await stored()).toEqual(before);
  });

  it('US-07 H64 puts the mark on and takes it off, under an inactive parent too', async () => {
    for (const isHrDepartment of [true, false]) {
      const reply = await edit({ isHrDepartment });

      expect(departmentSchema.parse(reply.data)).toMatchObject({
        isHrDepartment,
        name: 'Bộ phận cũ',
        status: EDepartmentStatus.Inactive,
      });
    }
  });
});
