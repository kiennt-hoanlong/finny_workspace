import {
  ACCOUNTING_CURRENCY,
  EApiErrorCode,
  EAuditModule,
  EDocumentNumberSource,
  EPermissionAction,
} from '@finny/shared';
import { CompanyRole } from '@prisma/client';
import { allow, createUser, ICompanyActor, registerAt } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { entryOf, journalApi, lineOf } from './support/journal-books';
import { savedJournalEntrySchema } from './support/journal-schemas';
import { editOf, misaEntryDetailSchema, misaVersionApi } from './support/misa-version';
import { runInOrder } from './support/overlap';
import {
  addPayrollCatalogues,
  dropPayrollCatalogues,
  IPayrollBooks,
  IPayrollCatalogues,
  NV012,
  openPayrollBooks,
  payrollApi,
} from './support/payroll-imports';
import { fieldsRejectedSchema } from './support/schemas';

const { View, Update, Delete } = EPermissionAction;

/**
 * FIN-01 QT-23.2 and UC 4.8, X1a to X1f: only a record added by mistake and never used goes. The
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
  const accountOf = (code: string) => {
    const account = books.accounts.get(code);
    if (!account) {
      throw new Error(`The chart has no account ${code}`);
    }
    return account;
  };
  const addBalance = () =>
    app.prisma.accountPartyBalance.create({
      data: {
        companyId: books.company.id,
        periodId: books.july.id,
        accountId: accountOf('141').id,
        currencyCode: ACCOUNTING_CURRENCY,
        employeeId: id,
        partyKey: `E:${id}`,
        debit: 1_000_000,
      },
    });
  /** The payroll of July: one draft entry of the employee. */
  const importPayroll = (): Promise<IReply> =>
    payrollApi(app, books.accountant).create([NV012], { month: '2025-07' });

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

  describe('X1a: the books name the record (TASK-1482)', () => {
    /** A draft typed by hand that names the employee on one line. */
    const addDraft = (): Promise<IReply> =>
      journalApi(app.api, books.accountant).create(
        entryOf(
          { voucherType: catalogues.documentType },
          [
            lineOf(accountOf('141'), { debit: 1_000_000 }, { employeeId: id }),
            lineOf(accountOf('3388'), { credit: 1_000_000 }),
          ],
          { postingDate: '2025-07-12', documentDate: '2025-07-12' },
        ),
      );

    /** The entry names nobody in the original books, and the employee once edited for MISA. */
    const editForMisa = async (): Promise<IReply> => {
      const [debit, credit] = [{ debit: 1_000_000 }, { credit: 1_000_000 }];
      const entry = entryOf(
        { voucherType: catalogues.documentType },
        [lineOf(accountOf('4212'), debit), lineOf(accountOf('4211'), credit)],
        {
          postingDate: '2025-07-12',
          documentDate: '2025-07-12',
          documentNumberSource: EDocumentNumberSource.Manual,
          documentNumber: 'CT-01',
        },
      );
      const created = await journalApi(app.api, books.accountant).create({ ...entry, post: true });
      const { id: entryId } = savedJournalEntrySchema.parse(created.data).entry;
      const misa = misaVersionApi(app, books.accountant);
      const detail = misaEntryDetailSchema.parse((await misa.read(entryId)).data);
      return misa.edit(
        entryId,
        editOf(detail, {
          lines: [
            lineOf(accountOf('141'), debit, { employeeId: id }),
            lineOf(accountOf('4211'), credit),
          ],
        }),
      );
    };

    /** The entry of a payroll import alone: its lines name nobody. */
    const importPayrollWithoutParty = async (): Promise<IReply> => {
      const reply = await importPayroll();
      await app.prisma.journalEntryLine.updateMany({
        where: { employeeId: id },
        data: { employeeId: null },
      });
      return reply;
    };
    /** A line of a reconciliation whose balance is gone since. */
    const addDiscrepancy = () =>
      app.prisma.balanceReconciliationRun.create({
        data: {
          companyId: books.company.id,
          kind: 'NIGHTLY',
          status: 'DONE',
          discrepancies: {
            create: {
              companyId: books.company.id,
              periodId: books.july.id,
              accountId: accountOf('141').id,
              employeeId: id,
              partyKey: `E:${id}`,
              mismatchedFields: ['DEBIT'],
              storedDebit: 1,
              recomputedDebit: 0,
              storedCredit: 0,
              recomputedCredit: 0,
              storedClosing: 1,
              recomputedClosing: 0,
              status: 'OPEN',
            },
          },
        },
      });

    it.each([
      ['a line of an entry', addDraft],
      ['a line of an entry in the MISA version', editForMisa],
      ['an entry of a payroll import', importPayrollWithoutParty],
      ['a balance', addBalance],
      ['a difference of a reconciliation', addDiscrepancy],
    ])('R126 refuses for %s, before the question and after it', async (_name, add) => {
      await add();

      expect(reasonsOf(await remove(false))).toEqual(refused(EApiErrorCode.EmployeeHasEntries));
      expect(reasonsOf(await remove())).toEqual(refused(EApiErrorCode.EmployeeHasEntries));
      expect(await isThere()).toBe(true);
    });

    it.each([
      ['a line of an entry', addDraft],
      ['an entry of a payroll import', importPayroll],
    ])('E127 keeps a record that %s names while it is deleted', async (_name, add) => {
      const [added, removed] = await runInOrder(
        app,
        (tx) => tx.$queryRaw`SELECT "id" FROM "employees" WHERE "id" = ${id} FOR UPDATE`,
        add,
        remove,
      );

      expect(added.status).toBe(201);
      expect(reasonsOf(removed)).toEqual(refused(EApiErrorCode.EmployeeHasEntries));
      expect(await isThere()).toBe(true);
    });
  });

  it('R127 gives every reason at once, in the order X1a to X1f', async () => {
    await link();
    await addBalance();
    const { userId, departmentId, companyId } = await app.prisma.employee.update({
      where: { id },
      data: { bankAccountNo: 'ciphertext' },
    });
    await app.prisma.department.update({
      where: { id: departmentId },
      data: { headUserId: userId },
    });
    await app.prisma.employee.updateMany({
      where: { companyId, code: 'NV015' },
      data: { managerId: id },
    });

    expect(reasonsOf(await remove())).toEqual(
      refused(
        EApiErrorCode.EmployeeHasEntries,
        EApiErrorCode.EmployeeHasPayrollAccount,
        EApiErrorCode.EmployeeIsManager,
        EApiErrorCode.EmployeeIsDepartmentHead,
        EApiErrorCode.EmployeeIsLinked,
      ),
    );
    expect(await isThere()).toBe(true);
  });
});
