import { EBooksVersion, EPermissionAction, IJournalEntry } from '@finny/shared';
import { CompanyRole } from '@prisma/client';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { IClerk, registerClerk, storeEvidence } from './support/journal-books';
import { correctionsApi, reversedSchema } from './support/journal-corrections';
import {
  generalJournalLineSchema,
  journalEntryListItemSchema,
} from './support/journal-read-schemas';
import { journalEntryDetailSchema } from './support/journal-schemas';
import { accountLedgerSchema } from './support/ledger-schemas';
import {
  addPayrollCatalogues,
  dropPayrollCatalogues,
  IPayrollBooks,
  IPayrollCatalogues,
  NV012,
  NV015,
  openPayrollBooks,
  payrollApi,
  payrollImportSchema,
} from './support/payroll-imports';

const DAYS = 'from=2025-07-01&to=2025-08-31';

/** The code of the employee: it is in their name too, and in the description of their entry. */
const WHOSE_PAY = NV012.code;

/** The accounts of their entry that others than 334 hold what is about pay on. */
const HELD_BACK_ON = ['141', '1388', '3383'];

/**
 * QT-59 d: the reversal of a payroll entry is made by hand, and says of the employee all that the
 * payroll entry says. Whoever may not see pay reads neither of them.
 */
describe('Reading the reversal of a payroll entry (e2e)', () => {
  let app: ITestApp;
  let catalogues: IPayrollCatalogues;
  let books: IPayrollBooks;
  let viewer: IClerk;
  let reversal: IJournalEntry;

  const get = (path: string, clerk: IClerk) =>
    app.api.get(path, { token: clerk.token, companyId: clerk.companyId });

  const inBothVersions = (path: string): string[] => [
    path,
    `${path}&version=${EBooksVersion.Misa}`,
  ];

  const accountIdOf = (code: string): string => {
    const account = books.accounts.get(code);
    if (account === undefined) throw new Error(`no account ${code}`);
    return account.id;
  };

  const corrections = () => correctionsApi(app.api, books.accountant);

  /** NV012, an advance and a loan taken back from their pay: in the books in July. */
  const postPayrollEntry = async (): Promise<string> => {
    const imports = payrollApi(app, books.accountant);
    const reply = await imports.create([
      { ...NV012, advance: 1_000_000, otherDeduction: 200_000, netPay: 18_580_000 },
    ]);
    const { id: payrollImportId, version } = payrollImportSchema.parse(reply.data);
    const { id } = await app.prisma.journalEntry.findFirstOrThrow({ where: { payrollImportId } });
    // Whatever the import writes there, the accountant may type whose pay it is.
    await app.prisma.journalEntry.update({
      where: { id },
      data: { description: `Lương tháng 07/2025 ${WHOSE_PAY}` },
    });
    expect((await imports.post(payrollImportId, version)).status).toBe(200);
    return id;
  };

  const versionOf = async (id: string): Promise<number> =>
    (await app.prisma.journalEntry.findUniqueOrThrow({ where: { id } })).version;

  const reverse = async (id: string): Promise<IJournalEntry> => {
    const basis = await storeEvidence(app, books.company.id, books.accountant.userId);
    const reply = await corrections().reverse(id, {
      version: await versionOf(id),
      postingDate: '2025-08-31',
      reversalBasis: 'Biên bản số 12',
      basisFileIds: [basis.id],
      documentNumber: 'PKT-D01',
    });
    expect(reply.status).toBe(201);
    return reversedSchema.parse(reply.data).entry;
  };

  /** Whom each of these answers tells whose pay it is about. */
  const readWhoIsTold = (paths: readonly string[]) =>
    Promise.all(
      paths.map(async (path) => {
        const [toViewer, toAccountant] = [
          await get(path, viewer),
          await get(path, books.accountant),
        ];
        expect([path, toViewer.status, toAccountant.status]).toEqual([path, 200, 200]);
        const names = (body: unknown) => JSON.stringify(body).includes(WHOSE_PAY);
        return { path, viewer: names(toViewer.body), accountant: names(toAccountant.body) };
      }),
    );

  const onlyTheAccountant = (paths: readonly string[]) =>
    paths.map((path) => ({ path, viewer: false, accountant: true }));

  beforeAll(async () => {
    app = await startApp();
    catalogues = await addPayrollCatalogues(app);
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    books = await openPayrollBooks(app);
    viewer = await registerClerk(app, books.company, CompanyRole.REPORT_VIEWER, [
      EPermissionAction.View,
    ]);
    reversal = await reverse(await postPayrollEntry());
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await dropPayrollCatalogues(app, catalogues);
    await app.close();
  });

  it('names the employee to who sees pay alone, on its page and in the books of both versions', async () => {
    const paths = [
      `/journal-entries/${reversal.id}`,
      `/journal-entries/${reversal.id}/misa-version`,
      ...inBothVersions(`/general-journal?${DAYS}`),
      ...HELD_BACK_ON.flatMap((code) =>
        inBothVersions(`/ledger/accounts/${accountIdOf(code)}?${DAYS}`),
      ),
    ];

    expect(await readWhoIsTold(paths)).toEqual(onlyTheAccountant(paths));
  });

  it('shows one total for each account and side, as on the page of the payroll entry', async () => {
    const readLines = async (clerk: IClerk) =>
      journalEntryDetailSchema.parse((await get(`/journal-entries/${reversal.id}`, clerk)).data)
        .lines;

    const hidden = await readLines(viewer);
    expect(hidden.map(({ account }) => account.code)).toEqual(
      expect.arrayContaining(['3341', ...HELD_BACK_ON]),
    );
    for (const { payrollMasked, employee, department, description } of hidden) {
      expect({ payrollMasked, employee, department, description }).toEqual({
        payrollMasked: true,
        employee: null,
        department: null,
        description: null,
      });
    }

    const seen = await readLines(books.accountant);
    expect(seen.filter(({ payrollMasked }) => payrollMasked)).toEqual([]);
    expect(seen.find(({ account }) => account.code === '141')).toMatchObject({
      debit: 1_000_000,
      employee: { code: WHOSE_PAY },
    });
  });

  it('is not found by the name of the employee', async () => {
    for (const path of inBothVersions(`/general-journal?${DAYS}&q=${WHOSE_PAY}`)) {
      const findEntries = async (clerk: IClerk) => {
        const lines = generalJournalLineSchema.array().parse((await get(path, clerk)).data);
        return new Set(lines.map(({ entryId }) => entryId));
      };

      expect(await findEntries(viewer)).toEqual(new Set());
      expect(await findEntries(books.accountant)).toContain(reversal.id);
    }
  });

  it('stays in the ledger whichever employee it is asked for', async () => {
    const employees = await app.prisma.employee.findMany({
      where: { companyId: books.company.id, code: { in: [NV012.code, NV015.code] } },
    });
    expect(employees).toHaveLength(2);

    for (const path of inBothVersions(`/ledger/accounts/${accountIdOf('141')}?${DAYS}`)) {
      for (const { id } of employees) {
        const reply = await get(`${path}&employeeId=${id}`, viewer);
        const { lines } = accountLedgerSchema.parse(reply.data);
        expect(
          lines.map(({ debit, credit, payrollMasked }) => [debit, credit, payrollMasked]),
        ).toEqual([
          [0, 1_000_000, true],
          [1_000_000, 0, true],
        ]);
      }
    }
  });

  it('names nobody once it is cancelled either, in the list and in what is kept of it', async () => {
    const { id } = reversal;
    const reply = await corrections().cancel(id, {
      version: await versionOf(id),
      reason: 'Đảo nhầm bút toán',
    });
    expect(reply.status).toBe(200);

    const paths = ['/journal-entries?status=CANCELLED', `/journal-entries/${id}/revisions/1`];
    expect(await readWhoIsTold(paths)).toEqual(onlyTheAccountant(paths));

    const list = async (query: string, clerk: IClerk) =>
      journalEntryListItemSchema
        .array()
        .parse((await get(`/journal-entries?status=CANCELLED${query}`, clerk)).data);
    expect(await list('', viewer)).toMatchObject([{ id, description: null, payrollMasked: true }]);
    expect(await list(`&q=${WHOSE_PAY}`, viewer)).toEqual([]);
    expect(await list(`&q=${WHOSE_PAY}`, books.accountant)).toMatchObject([
      { id, payrollMasked: false },
    ]);
  });
});
