import { EApiErrorCode, EAuditModule, EPermissionAction } from '@finny/shared';
import { CompanyRole } from '@prisma/client';
import { allow, createUser, ICompanyActor, registerAt } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { runInOrder } from './support/overlap';
import {
  addPayrollCatalogues,
  dropPayrollCatalogues,
  IPayrollBooks,
  IPayrollCatalogues,
  openPayrollBooks,
} from './support/payroll-imports';
import { fieldsRejectedSchema } from './support/schemas';

const { View, Update, Delete } = EPermissionAction;

/**
 * FIN-01 QT-23.2 and UC 4.8, X1b to X1f: only a record added by mistake and never used goes. The
 * reasons are read again in the transaction that deletes.
 */
describe('Deleting an employee record (e2e)', () => {
  let app: ITestApp;
  let catalogues: IPayrollCatalogues;
  let books: IPayrollBooks;
  let hr: ICompanyActor;
  let id: string;

  beforeAll(async () => {
    app = await startApp();
    catalogues = await addPayrollCatalogues(app);
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await dropPayrollCatalogues(app, catalogues);
    await app.close();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    books = await openPayrollBooks(app);
    await allow(
      app,
      CompanyRole.HR,
      [View, Update, Delete].map((action) => [EAuditModule.Fin01Hr, action]),
    );
    hr = await registerAt(app, books.company, [CompanyRole.HR]);
    ({ id } = await app.prisma.employee.findFirstOrThrow({
      where: { companyId: books.company.id, code: 'NV012' },
    }));
  });

  const asHr = () => ({ token: hr.accessToken, companyId: hr.companyId });
  /** `isConfirmed`: the question of X1 is answered already. */
  const remove = (isConfirmed = true): Promise<IReply> =>
    app.api.delete(
      `/employees/${id}${isConfirmed ? '?acknowledged=EMPLOYEE_DELETE_IRREVERSIBLE' : ''}`,
      asHr(),
    );
  const reasonsOf = ({ status, body }: IReply) => ({
    status,
    reasons: fieldsRejectedSchema.safeParse(body).data?.fieldErrors.map(({ code }) => code),
  });
  const refused = (...reasons: EApiErrorCode[]) => ({ status: 400, reasons });
  const isThere = async (): Promise<boolean> =>
    (await app.prisma.employee.count({ where: { id } })) === 1;
  const link = async (): Promise<void> => {
    const { id: userId } = await createUser(app, { name: 'Test Kế toán' });
    await app.prisma.employee.update({ where: { id }, data: { userId } });
  };

  describe('X1f: the record is linked to an account', () => {
    it('H126 refuses before the question and after it, and lets it go once unlinked', async () => {
      await link();

      expect(reasonsOf(await remove(false))).toEqual(refused(EApiErrorCode.EmployeeIsLinked));
      expect(reasonsOf(await remove())).toEqual(refused(EApiErrorCode.EmployeeIsLinked));
      expect(await isThere()).toBe(true);

      await app.prisma.employee.update({ where: { id }, data: { userId: null } });
      expect((await remove()).status).toBe(204);
      expect(await isThere()).toBe(false);
    });

    it('E126 keeps a record that is being linked while it is deleted', async () => {
      const user = await createUser(app, { name: 'Test Kế toán', defaultCompanyId: hr.companyId });
      const record = await app.prisma.employee.findUniqueOrThrow({ where: { id } });

      const [linked, removed] = await runInOrder(
        app,
        (tx) => tx.$queryRaw`SELECT "id" FROM "employees" WHERE "id" = ${id} FOR UPDATE`,
        () =>
          app.api.patch(`/employees/${id}`, {
            ...asHr(),
            body: {
              fullName: record.fullName,
              userId: user.id,
              departmentId: record.departmentId,
              jobTitle: null,
              managerId: null,
              citizenId: '001190012345',
              hireDate: null,
              updatedAt: record.updatedAt.toISOString(),
            },
          }),
        remove,
      );

      expect(linked.status).toBe(200);
      expect(reasonsOf(removed)).toEqual(refused(EApiErrorCode.EmployeeIsLinked));
      expect(await isThere()).toBe(true);
    });
  });
});
