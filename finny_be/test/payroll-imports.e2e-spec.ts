import { randomUUID } from 'node:crypto';
import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EAuditSource,
  EDocumentNumberSource,
  EJournalBlockerCode,
  EJournalEntryStatus,
  EPayrollFileIssueCode,
  EPayrollImportSkipReason,
  EPayrollImportStatus,
  EPermissionAction,
  IJournalEntry,
  IPayrollImport,
  IUpdateJournalEntryInput,
  PAYROLL_IMPORT_CANCEL_REASON_MAX_LENGTH,
} from '@finny/shared';
import { CompanyRole, Prisma } from '@prisma/client';
import { z } from 'zod';
import { composeSystemAuditContext } from '../src/common/decorators/audit-context.decorator';
import { toDateColumn } from '../src/database/date-column';
import { AuditLogService } from '../src/modules/audit-log/audit-log.service';
import { composeEmployeeEntry } from '../src/modules/employees/employee-store';
import { BalanceComparisonService } from '../src/modules/journal/balance-comparison.service';
import { FileStorageService } from '../src/storage/file-storage.service';
import { createCompany, grantRole } from './support/actors';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { IClerk, journalApi, lineOf, registerClerk, storeEvidence } from './support/journal-books';
import { amendCheckSchema, correctionsApi, reversedSchema } from './support/journal-corrections';
import {
  issuesRefusalSchema,
  journalEntryDetailSchema,
  savedJournalEntrySchema,
} from './support/journal-schemas';
import { holdRows, runInOrder, waitForBlocked } from './support/overlap';
import {
  addEmployees,
  addPayrollCatalogues,
  composePayrollFile,
  dropPayrollCatalogues,
  IPayrollBooks,
  IPayrollCatalogues,
  IPayrollRow,
  NV012,
  NV015,
  NV020,
  openPayrollBooks,
  payrollApi,
  payrollFileRefusalSchema,
  payrollImportDetailSchema,
  payrollImportEntrySchema,
  payrollImportSchema,
  postedPayrollImportSchema,
} from './support/payroll-imports';
import { nightOf, runNight } from './support/reconciliation';
import { fieldsRejectedSchema, mentionsSchema } from './support/schemas';

const { View, Create, Update, Post, AmendPosted } = EPermissionAction;
const { Fin13 } = EAuditModule;

const JULY: readonly IPayrollRow[] = [NV012, NV015, NV020];

/** FIN-13 UC 4.16, routes 8.1 to 8.9: the payroll files of the months Finny catches up on. */
describe('Payroll imports (e2e)', () => {
  let app: ITestApp;
  let catalogues: IPayrollCatalogues;
  let books: IPayrollBooks;
  let api: ReturnType<typeof payrollApi>;
  let journal: ReturnType<typeof journalApi>;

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
    api = payrollApi(app, books.accountant);
    journal = journalApi(app.api, books.accountant);
  });

  const importRows = async (
    rows: readonly IPayrollRow[] = JULY,
    month = '2025-07',
  ): Promise<IPayrollImport> => {
    const reply = await api.create(rows, { month });
    if (reply.status !== 201) {
      throw new Error(`the import answered ${reply.status}: ${JSON.stringify(reply.body)}`);
    }
    return payrollImportSchema.parse(reply.data);
  };

  const postImport = async ({ id, version }: IPayrollImport) => {
    const reply = await api.post(id, version);
    if (reply.status !== 200) {
      throw new Error(`the posting answered ${reply.status}: ${JSON.stringify(reply.body)}`);
    }
    return postedPayrollImportSchema.parse(reply.data);
  };

  const readImport = async (id: string) =>
    payrollImportDetailSchema.parse((await api.read(id)).data);

  const entriesOf = async (id: string) =>
    payrollImportEntrySchema.array().parse((await api.entries(id)).data);

  const entryDetail = async (id: string) =>
    journalEntryDetailSchema.parse((await journal.read(id)).data);

  /** The first entry of the import, by employee code: the one of NV012. */
  const firstEntryId = async (importId: string): Promise<string> => {
    const [first] = await entriesOf(importId);
    if (first === undefined) throw new Error('the import has no entry');
    return first.id;
  };

  const accountOf = (code: string) => {
    const account = books.accounts.get(code);
    if (account === undefined) throw new Error(`no account ${code}`);
    return account;
  };

  /** What the books say an account has moved by, credit less debit. */
  const creditOf = async (code: string): Promise<number> => {
    const { _sum } = await app.prisma.accountBalance.aggregate({
      where: { companyId: books.company.id, accountId: accountOf(code).id },
      _sum: { debit: true, credit: true },
    });
    return (_sum.credit?.toNumber() ?? 0) - (_sum.debit?.toNumber() ?? 0);
  };

  /** Every balance the ledger does not confirm. */
  const compareBalances = () =>
    app.prisma.$transaction((tx) =>
      app
        .get(BalanceComparisonService)
        .compare(tx, { companyId: books.company.id, day: '2025-08-31' }),
    );

  const auditsOf = (objectType: EAuditObjectType, action: EAuditAction) =>
    app.prisma.auditLog.findMany({ where: { objectType, action }, orderBy: { seq: 'asc' } });

  const lockJuly = () =>
    app.prisma.accountingPeriod.update({
      where: { id: books.july.id },
      data: { status: 'LOCKED' },
    });

  const corrections = () => correctionsApi(app.api, books.accountant);

  const lockAccount = (code: string) =>
    app.prisma.account.update({ where: { id: accountOf(code).id }, data: { status: 'INACTIVE' } });

  describe('P5-S1: from the file to the books', () => {
    it('makes a draft per employee, then posts them all with consecutive numbers', async () => {
      const draft = await importRows([NV020, NV012, NV015]);
      expect(draft).toMatchObject({
        salaryMonth: '2025-07',
        fileName: 'luong-07-2025.xlsx',
        createdBy: { id: books.accountant.userId },
        employeeCount: 3,
        skippedCount: 0,
        status: EPayrollImportStatus.Draft,
        totalAmount: 65_100_000,
        payrollMasked: false,
        version: 0,
      });

      // By employee code, whatever the order of the file.
      const drafts = await entriesOf(draft.id);
      expect(drafts.map(({ employee }) => employee?.code)).toEqual(['NV012', 'NV015', 'NV020']);
      expect(drafts[0]).toMatchObject({
        entryNumber: null,
        postingDate: '2025-07-31',
        status: EJournalEntryStatus.Draft,
        description: 'Lương tháng 07/2025 NV012',
        totalAmount: 28_920_000,
      });

      const nv012 = await entryDetail(await firstEntryId(draft.id));
      expect(
        nv012.lines.map(({ account, debit, credit, employee, department, expenseItem }) => [
          account.code,
          debit,
          credit,
          employee?.code ?? null,
          department?.code ?? null,
          expenseItem?.code ?? null,
        ]),
      ).toEqual([
        ['6421', 22_000_000, 0, null, 'KT', 'LUONG'],
        ['3341', 0, 22_000_000, 'NV012', null, null],
        ['3341', 2_100_000, 0, 'NV012', null, null],
        ['3383', 0, 1_600_000, null, null, null],
        ['3384', 0, 300_000, null, null, null],
        ['3386', 0, 200_000, null, null, null],
        ['3341', 120_000, 0, 'NV012', null, null],
        ['3335', 0, 120_000, null, null, null],
        ['6421', 4_700_000, 0, null, 'KT', 'LUONG'],
        ['3383', 0, 3_500_000, null, null, null],
        ['3384', 0, 600_000, null, null, null],
        ['3386', 0, 200_000, null, null, null],
        ['3382', 0, 400_000, null, null, null],
      ]);
      expect(nv012).toMatchObject({
        documentType: { code: 'PKT' },
        documentNumber: null,
        documentNumberSource: EDocumentNumberSource.Manual,
        payrollImport: { id: draft.id, salaryMonth: '2025-07' },
        missingAttachmentReasons: [],
      });

      const posted = await postImport(draft);
      expect(posted).toMatchObject({
        payrollImport: { status: EPayrollImportStatus.Posted, version: 1 },
        entryNumbers: { first: 'BT-2025-00001', last: 'BT-2025-00003' },
      });
      expect(
        (await entriesOf(draft.id)).map(({ employee, entryNumber }) => [
          employee?.code,
          entryNumber,
        ]),
      ).toEqual([
        ['NV012', 'BT-2025-00001'],
        ['NV015', 'BT-2025-00002'],
        ['NV020', 'BT-2025-00003'],
      ]);
      expect(await creditOf('3341')).toBe(43_945_000);
      expect(await creditOf('3335')).toBe(120_000);
      expect(await entryDetail(nv012.id)).toMatchObject({
        documentNumber: 'PKT-2025-00001',
        postedBy: { id: books.accountant.userId },
        missingAttachmentReasons: [],
      });
      expect(await readImport(draft.id)).toMatchObject({
        columnTotals: { salary: 47_000_000, netPay: 43_945_000, unionFee: 940_000 },
        skipped: [],
        postedBy: { id: books.accountant.userId },
        cancelledAt: null,
      });
    });

    it('leaves the checksum a check of the books finds again, and one audit line an entry', async () => {
      const { id } = await importRows();
      await postImport(await readImport(id));

      const audits = await auditsOf(EAuditObjectType.JournalEntry, EAuditAction.Post);
      expect(audits.map(({ after }) => after)).toEqual([
        expect.objectContaining({
          entryNumber: 'BT-2025-00001',
          documentNumber: 'PKT-2025-00001',
          missingAttachment: false,
          manualDocumentNumber: null,
          sensitiveAccounts: ['3335', '3341', '3382', '3383', '3384', '3386'],
        }),
        expect.objectContaining({ entryNumber: 'BT-2025-00002' }),
        expect.objectContaining({ entryNumber: 'BT-2025-00003' }),
      ]);
      // Nobody's pay is in the log: it holds no figure, only texts.
      expect(JSON.stringify(audits.map(({ after }) => after))).not.toMatch(/:\d/);
      const [importAudit] = await auditsOf(EAuditObjectType.PayrollImport, EAuditAction.Post);
      expect(importAudit).toMatchObject({
        objectId: id,
        module: Fin13,
        after: { entryCount: 3, entryNumbers: { first: 'BT-2025-00001', last: 'BT-2025-00003' } },
      });

      // The nightly check finds each checksum as it was written, and every balance added up.
      await runNight(app, nightOf(25));
      const run = await app.prisma.ledgerIntegrityRun.findFirstOrThrow({
        where: { companyId: books.company.id },
      });
      expect(run).toMatchObject({ status: 'DONE', entriesChecked: 3 });
      expect(await app.prisma.ledgerIntegrityFinding.count()).toBe(0);
      expect(await compareBalances()).toEqual([]);
    });

    it('writes the advance and the other deduction to 141 and 1388 with the employee', async () => {
      const { id } = await importRows([
        { ...NV012, advance: 1_000_000, otherDeduction: 200_000, netPay: 18_580_000 },
      ]);
      await postImport(await readImport(id));
      const { lines } = await entryDetail(await firstEntryId(id));
      expect(
        lines
          .filter(({ account }) => ['141', '1388'].includes(account.code))
          .map(({ account, credit, employee }) => [account.code, credit, employee?.code]),
      ).toEqual([
        ['141', 1_000_000, 'NV012'],
        ['1388', 200_000, 'NV012'],
      ]);
      expect(await creditOf('3341')).toBe(18_580_000);
      // QT-12 a: 1388 names the employee where it has no partner, so its balance is that person's.
      const owed = await app.prisma.accountPartyBalance.findMany({
        where: { accountId: { in: [accountOf('141').id, accountOf('1388').id] } },
        select: { credit: true, partnerId: true, employee: { select: { code: true } } },
        orderBy: { credit: 'asc' },
      });
      expect(owed.map(({ credit, ...party }) => ({ ...party, credit: Number(credit) }))).toEqual([
        { partnerId: null, employee: { code: 'NV012' }, credit: 200_000 },
        { partnerId: null, employee: { code: 'NV012' }, credit: 1_000_000 },
      ]);
      expect(await compareBalances()).toEqual([]);
    });

    it('leaves the employee off a deduction whose account keeps nobody (BA-Q-093)', async () => {
      await app.prisma.account.update({
        where: { id: accountOf('141').id },
        data: { requiresEmployee: false, tracksPartner: false },
      });
      const { id } = await importRows([
        { ...NV012, advance: 1_000_000, otherDeduction: 200_000, netPay: 18_580_000 },
      ]);
      await postImport(await readImport(id));
      const { lines } = await entryDetail(await firstEntryId(id));
      const employeesOn = (code: string) =>
        lines
          .filter(({ account }) => account.code === code)
          .map(({ employee }) => employee?.code ?? null);
      expect(employeesOn('141')).toEqual([null]);
      expect(employeesOn('1388')).toEqual(['NV012']);
      expect(new Set(employeesOn('3341'))).toEqual(new Set(['NV012']));
      // The books still take the amount: only the balance by person goes without it.
      expect(await creditOf('141')).toBe(1_000_000);
      const keptByPerson = await app.prisma.accountPartyBalance.count({
        where: { accountId: accountOf('141').id },
      });
      expect(keptByPerson).toBe(0);
      expect(await compareBalances()).toEqual([]);
    });

    it('counts the document numbers on from the last import of the year', async () => {
      await postImport(await importRows());
      const august = JULY.map((row) => ({ ...row, month: '08/2025' }));
      const { payrollImport, entryNumbers } = await postImport(await importRows(august, '2025-08'));
      expect(entryNumbers).toEqual({ first: 'BT-2025-00004', last: 'BT-2025-00006' });
      expect(await entryDetail(await firstEntryId(payrollImport.id))).toMatchObject({
        documentNumber: 'PKT-2025-00004',
        postingDate: '2025-08-31',
      });
      const list = await api.list();
      expect(
        payrollImportSchema
          .array()
          .parse(list.data)
          .map(({ salaryMonth }) => salaryMonth),
      ).toEqual(['2025-08', '2025-07']);
    });

    it('counts the imports on the overview', async () => {
      await importRows();
      const overview = await app.api.get('/accounting/overview', {
        token: books.accountant.token,
        companyId: books.company.id,
      });
      expect(JSON.stringify(overview.data)).toContain('"payrollImportCount":1');
    });
  });

  describe('the template and the file (8.2, 8.5)', () => {
    it('gives a template that imports nobody as it is', async () => {
      const response = await api.download('template');
      expect(response.status).toBe(200);
      const template = Buffer.from(await response.arrayBuffer());
      const reply = await api.upload(template);
      expect(reply.status).toBe(422);
      expect(payrollFileRefusalSchema.parse(reply.body).details).toEqual([
        { code: EPayrollFileIssueCode.NothingToImport },
      ]);
    });

    it('gives the file back as uploaded, to whoever imports or posts, and logs it', async () => {
      const bytes = await composePayrollFile(JULY);
      const created = await api.upload(bytes, { fileName: 'lương tháng 7.xlsx' });
      const { id, fileName } = payrollImportSchema.parse(created.data);
      expect(fileName).toBe('lương tháng 7.xlsx');

      const poster = await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, [
        View,
        Post,
      ]);
      const response = await payrollApi(app, poster).download(`${id}/file`);
      expect(response.status).toBe(200);
      expect(Buffer.from(await response.arrayBuffer()).equals(bytes)).toBe(true);
      expect(await auditsOf(EAuditObjectType.PayrollImport, EAuditAction.Export)).toEqual([
        expect.objectContaining({ objectId: id, actorId: poster.userId }),
      ]);

      const viewer = await registerClerk(app, books.company, CompanyRole.REPORT_VIEWER, [View]);
      expect((await payrollApi(app, viewer).download(`${id}/file`)).status).toBe(403);
    });
  });

  describe('a file that is refused (8.3)', () => {
    const expectNothingSaved = async () => {
      expect(await app.prisma.payrollImport.count()).toBe(0);
      expect(await app.prisma.journalEntry.count()).toBe(0);
      expect(await app.prisma.storedFile.count()).toBe(0);
    };

    it('names everything wrong in every row and saves nothing', async () => {
      const reply = await api.create([
        { ...NV012, month: '06/2025', netPay: 1 },
        { ...NV012, salary: 'hai mươi triệu', account: '334' },
        { ...NV015, department: null },
        { ...NV020, department: 'XX' },
      ]);
      expect([reply.status, reply.code]).toEqual([422, EApiErrorCode.PayrollImportFileInvalid]);
      expect(
        payrollFileRefusalSchema
          .parse(reply.body)
          .details.map(({ code, lineNo, field }) => [code, lineNo, field]),
      ).toEqual([
        [EPayrollFileIssueCode.MonthMismatch, 2, 'salaryMonth'],
        [EPayrollFileIssueCode.NetPayMismatch, 2, 'netPay'],
        [EPayrollFileIssueCode.EmployeeDuplicate, 3, 'employeeCode'],
        [EPayrollFileIssueCode.AmountInvalid, 3, 'salary'],
        [EPayrollFileIssueCode.ExpenseAccountInvalid, 3, 'expenseAccount'],
        [EPayrollFileIssueCode.DepartmentRequired, 4, 'department'],
        [EPayrollFileIssueCode.DepartmentInvalid, 5, 'department'],
      ]);
      await expectNothingSaved();
    });

    it('takes a locked expense account for no account', async () => {
      await lockAccount('6421');
      const reply = await api.create([NV012]);
      expect(payrollFileRefusalSchema.parse(reply.body).details).toEqual([
        expect.objectContaining({ code: EPayrollFileIssueCode.ExpenseAccountInvalid, lineNo: 2 }),
      ]);
    });

    it('refuses what is not the template, and a file over 5 MB, the same way', async () => {
      const mismatch = [{ code: EPayrollFileIssueCode.TemplateMismatch }];
      for (const bytes of [
        Buffer.from('not a workbook'),
        Buffer.alloc(0),
        Buffer.alloc(5 * 1024 * 1024 + 1),
      ]) {
        const reply = await api.upload(bytes);
        expect(reply.status).toBe(422);
        expect(payrollFileRefusalSchema.parse(reply.body).details).toEqual(mismatch);
      }
      await expectNothingSaved();
    });

    it('asks for the file and for a month', async () => {
      const noFile = await api.upload(null);
      expect(noFile.status).toBe(400);
      expect(JSON.stringify(noFile.body)).toContain(EApiErrorCode.FieldRequired);
      expect((await api.create(JULY, { month: '7/2025' })).status).toBe(400);
    });

    it('takes only the months from the first period to December 2026 (1b)', async () => {
      for (const month of ['2025-06', '2027-01']) {
        const reply = await api.create(JULY, { month });
        expect([reply.status, reply.code]).toEqual([
          422,
          EApiErrorCode.PayrollImportMonthOutOfRange,
        ]);
        expect(mentionsSchema.parse(reply.body).mentions).toEqual(['2025-07-01', '2026-12-31']);
      }
    });

    it('refuses a locked month before it reads the file (2h)', async () => {
      await lockJuly();
      const reply = await api.create(JULY);
      expect([reply.status, reply.code]).toEqual([409, EApiErrorCode.PeriodLocked]);
      await expectNothingSaved();
    });

    it('leaves out who has no record or was gone, and says who (M-23)', async () => {
      await app.prisma.employee.update({
        where: { companyId_code: { companyId: books.company.id, code: 'NV020' } },
        data: { resignationDate: toDateColumn('2025-06-30'), status: 'RESIGNED' },
      });
      const { id, employeeCount, skippedCount, totalAmount } = await importRows([
        NV012,
        { ...NV015, code: 'NV099' },
        NV020,
      ]);
      expect({ employeeCount, skippedCount, totalAmount }).toEqual({
        employeeCount: 1,
        skippedCount: 2,
        totalAmount: 28_920_000,
      });
      const { skipped, columnTotals } = await readImport(id);
      expect(skipped).toEqual([
        {
          lineNo: 3,
          employeeCode: 'NV099',
          jobTitle: null,
          reason: EPayrollImportSkipReason.EmployeeNotFound,
        },
        {
          lineNo: 4,
          employeeCode: 'NV020',
          jobTitle: 'Kế toán viên',
          reason: EPayrollImportSkipReason.EmployeeResigned,
        },
      ]);
      expect(columnTotals?.salary).toBe(20_000_000);
    });
  });

  describe('one import a month (2i)', () => {
    it('refuses a second one while the first is a draft or posted', async () => {
      const first = await importRows();
      const again = await api.create([NV012]);
      expect([again.status, again.code]).toEqual([409, EApiErrorCode.PayrollImportMonthTaken]);
      expect(mentionsSchema.parse(again.body).mentions).toEqual([first.id]);
      await postImport(first);
      expect((await api.create([NV012])).code).toBe(EApiErrorCode.PayrollImportMonthTaken);
      expect(await app.prisma.storedFile.count()).toBe(1);
    });

    it('lets one of two people who import it at the same time through', async () => {
      const colleague = payrollApi(
        app,
        await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, [View, Create]),
      );
      const replies = await Promise.all([api.create(JULY), colleague.create(JULY)]);
      expect(replies.map(({ status }) => status).sort()).toEqual([201, 409]);
      expect(replies.find(({ status }) => status === 409)?.code).toBe(
        EApiErrorCode.PayrollImportMonthTaken,
      );
      expect(await app.prisma.payrollImport.count()).toBe(1);
      expect(await app.prisma.journalEntry.count()).toBe(3);
      expect(await app.prisma.storedFile.count()).toBe(1);
    });

    it('answers the same import to the same request sent again, at once or later', async () => {
      const key = randomUUID();
      const replies = await Promise.all([
        api.create(JULY, { key }),
        api.create(JULY, { key }),
        api.create(JULY, { key }),
      ]);
      expect(replies.map(({ status }) => status)).toEqual([201, 201, 201]);
      const later = await api.create(JULY, { key });
      const ids = [...replies, later].map(({ data }) => payrollImportSchema.parse(data).id);
      expect(new Set(ids).size).toBe(1);
      expect(await app.prisma.payrollImport.count()).toBe(1);
      expect(await app.prisma.storedFile.count()).toBe(1);
    });

    it('waits for whoever is locking the period, then refuses', async () => {
      const letGo = await holdRows(app, (tx) =>
        tx.accountingPeriod.update({ where: { id: books.july.id }, data: { status: 'LOCKED' } }),
      );
      const creating = api.create(JULY);
      await waitForBlocked(app, 1);
      await letGo();
      const reply = await creating;
      expect([reply.status, reply.code]).toEqual([409, EApiErrorCode.PeriodLocked]);
      expect(await app.prisma.payrollImport.count()).toBe(0);
      expect(await app.prisma.storedFile.count()).toBe(0);
    });
  });

  describe('the drafts of an import', () => {
    /** What the form of a draft sends once its pay is put to 15,000,000. */
    const correctionOf = (
      detail: z.infer<typeof journalEntryDetailSchema>,
      over: Partial<IUpdateJournalEntryInput> = {},
    ): IUpdateJournalEntryInput => {
      const employeeId = detail.lines.find(({ employee }) => employee !== null)?.employee?.id;
      const expenseItemId = detail.lines.find(({ expenseItem }) => expenseItem !== null)
        ?.expenseItem?.id;
      return {
        version: detail.version,
        postingDate: detail.postingDate,
        documentDate: detail.documentDate,
        documentTypeId: detail.documentType?.id ?? null,
        documentNumberSource: detail.documentNumberSource,
        documentNumber: detail.documentNumber,
        expectedDocumentNumber: null,
        description: detail.description,
        currencyCode: detail.currencyCode,
        templateId: null,
        inputMode: detail.inputMode,
        lines: [
          lineOf(
            accountOf('6421'),
            { debit: 15_000_000 },
            { departmentId: books.departmentId, expenseItemId: expenseItemId ?? null },
          ),
          lineOf(accountOf('3341'), { credit: 15_000_000 }, { employeeId: employeeId ?? null }),
        ],
        attachments: [],
        cashFlowOverrides: [],
        ...over,
      };
    };

    it('are not posted nor deleted one by one, but may be corrected', async () => {
      const { id } = await importRows();
      const entryId = await firstEntryId(id);
      const { version } = await entryDetail(entryId);
      expect((await journal.post(entryId, version)).code).toBe(
        EApiErrorCode.JournalEntryInPayrollImport,
      );
      expect((await journal.remove(entryId, version)).code).toBe(
        EApiErrorCode.JournalEntryInPayrollImport,
      );
    });

    it('keep the document number typed on one, the others numbered around it', async () => {
      const { id } = await importRows();
      const [, second] = await entriesOf(id);
      const detail = await entryDetail(second?.id ?? '');
      const saved = await journal.update(
        detail.id,
        correctionOf(detail, {
          documentNumberSource: EDocumentNumberSource.Manual,
          documentNumber: 'PKT-2025-00002',
        }),
      );
      expect(saved.status).toBe(200);
      expect(savedJournalEntrySchema.parse(saved.data).entry.totalAmount).toBe(15_000_000);
      expect((await readImport(id)).totalAmount).toBe(28_920_000 + 15_000_000 + 16_080_000);

      await postImport(await readImport(id));
      const numbers = await app.prisma.journalEntry.findMany({
        where: { payrollImportId: id },
        orderBy: { entryNumberSeq: 'asc' },
        select: { documentNumber: true },
      });
      expect(numbers.map(({ documentNumber }) => documentNumber)).toEqual([
        'PKT-2025-00001',
        'PKT-2025-00002',
        'PKT-2025-00003',
      ]);
      const audits = await auditsOf(EAuditObjectType.JournalEntry, EAuditAction.Post);
      expect(audits.map(({ after }) => after)).toEqual([
        expect.objectContaining({ manualDocumentNumber: null }),
        expect.objectContaining({
          manualDocumentNumber: {
            number: 'PKT-2025-00002',
            documentTypeId: catalogues.documentType.id,
          },
        }),
        expect.objectContaining({ manualDocumentNumber: null }),
      ]);
    });

    it('answer a correction sent again as the first, without the pay for who may not see it', async () => {
      const { id } = await importRows();
      const detail = await entryDetail(await firstEntryId(id));
      const correct = async (clerk: IClerk, version: number) => {
        const reply = await journalApi(app.api, clerk).update(
          detail.id,
          correctionOf(detail, { version }),
        );
        expect(reply.status).toBe(200);
        return savedJournalEntrySchema.parse(reply.data).entry;
      };
      const viewer = await registerClerk(app, books.company, CompanyRole.REPORT_VIEWER, [
        View,
        Update,
      ]);

      const first = await correct(books.accountant, detail.version);
      expect(first.lines.map(({ payrollMasked }) => payrollMasked)).toEqual([false, false]);
      expect(await correct(books.accountant, detail.version)).toEqual(first);

      const masked = await correct(viewer, first.version);
      expect(masked.lines.map(({ payrollMasked }) => payrollMasked)).toContain(true);
      expect(await correct(viewer, first.version)).toEqual(masked);
    });
  });

  describe('posting (8.6)', () => {
    it('posts nothing when one entry cannot be, and names the entries', async () => {
      const draft = await importRows();
      await lockAccount('3335');
      const reply = await api.post(draft.id, draft.version);
      expect([reply.status, reply.code]).toEqual([422, EApiErrorCode.PayrollImportPostBlocked]);
      const { details } = issuesRefusalSchema.parse(reply.body);
      expect(details).toEqual([
        expect.objectContaining({
          entryId: await firstEntryId(draft.id),
          params: expect.objectContaining({ employeeCode: 'NV012' }) as unknown,
        }),
      ]);
      expect(await app.prisma.journalEntry.count({ where: { status: 'POSTED' } })).toBe(0);
      expect(await creditOf('3341')).toBe(0);

      // No number was spent on it.
      await app.prisma.account.update({
        where: { id: accountOf('3335').id },
        data: { status: 'ACTIVE' },
      });
      expect((await postImport(draft)).entryNumbers.first).toBe('BT-2025-00001');
    });

    it('refuses a period locked since the import', async () => {
      const draft = await importRows();
      await lockJuly();
      const reply = await api.post(draft.id, draft.version);
      expect([reply.status, reply.code]).toEqual([409, EApiErrorCode.PeriodLocked]);
    });

    it('posts once when two people press the button together', async () => {
      const draft = await importRows();
      const [first, second] = await runInOrder(
        app,
        (tx) => tx.$queryRaw`SELECT 1 FROM "payroll_imports" WHERE "id" = ${draft.id} FOR UPDATE`,
        () => api.post(draft.id, draft.version),
        () => api.post(draft.id, draft.version),
      );
      expect(first.status).toBe(200);
      expect([second.status, second.code]).toEqual([409, EApiErrorCode.PayrollImportNotDraft]);
      expect(await creditOf('3341')).toBe(43_945_000);
    });

    it('takes turns with someone deleting the import', async () => {
      const draft = await importRows();
      const hold = (tx: Prisma.TransactionClient) =>
        tx.$queryRaw`SELECT 1 FROM "payroll_imports" WHERE "id" = ${draft.id} FOR UPDATE`;
      const [posted, removed] = await runInOrder(
        app,
        hold,
        () => api.post(draft.id, draft.version),
        () => api.remove(draft.id, draft.version),
      );
      expect(posted.status).toBe(200);
      expect([removed.status, removed.code]).toEqual([409, EApiErrorCode.PayrollImportNotDraft]);
      expect(await app.prisma.journalEntry.count({ where: { status: 'POSTED' } })).toBe(3);
    });

    it('refuses a version read before', async () => {
      const draft = await importRows();
      const reply = await api.post(draft.id, draft.version + 1);
      expect([reply.status, reply.code]).toEqual([409, EApiErrorCode.PayrollImportStale]);
    });

    it('posts a month of 5,000 people in one go, numbered by employee code', async () => {
      const codes = Array.from(
        { length: 5_000 },
        (_none, index) => `L${String(index + 1).padStart(5, '0')}`,
      );
      await addEmployees(
        app,
        { companyId: books.company.id, departmentId: books.departmentId },
        codes,
      );
      const draft = await importRows([...codes].reverse().map((code) => ({ ...NV012, code })));
      expect(draft.employeeCount).toBe(5_000);

      const { entryNumbers } = await postImport(draft);
      expect(entryNumbers).toEqual({ first: 'BT-2025-00001', last: 'BT-2025-05000' });
      const posted = await app.prisma.journalEntry.findMany({
        where: { payrollImportId: draft.id, status: 'POSTED' },
        orderBy: { entryNumberSeq: 'asc' },
        select: { documentNumber: true, payrollEmployee: { select: { code: true } } },
      });
      expect(posted.map(({ payrollEmployee }) => payrollEmployee?.code)).toEqual(codes);
      expect(posted.at(-1)?.documentNumber).toBe('PKT-2025-05000');
      expect(await creditOf('3341')).toBe(5_000 * NV012.netPay);

      const cancelled = await api.cancel(draft.id, { version: 1, reason: 'Nhầm tệp' });
      expect(cancelled.status).toBe(200);
      expect(await creditOf('3341')).toBe(0);
    }, 180_000);
  });

  describe('deleting an import not posted (8.7)', () => {
    it('deletes its drafts and keeps the file, which a document once held must be', async () => {
      const { id, version } = await importRows();
      expect((await api.remove(id, version)).status).toBe(204);
      expect(await app.prisma.payrollImport.count()).toBe(0);
      expect(await app.prisma.journalEntry.count()).toBe(0);
      const [file] = await app.prisma.storedFile.findMany();
      expect(file?.attachedAt).not.toBeNull();
      const kept = await app.get(FileStorageService).read(file?.storageKey ?? '');
      expect(kept.length).toBeGreaterThan(0);
      expect(await auditsOf(EAuditObjectType.PayrollImport, EAuditAction.Delete)).toEqual([
        expect.objectContaining({ objectId: id }),
      ]);
      expect((await api.read(id)).status).toBe(404);
      await importRows();
    });

    it('refuses a stale version and a posted import', async () => {
      const draft = await importRows();
      expect((await api.remove(draft.id, 5)).code).toBe(EApiErrorCode.PayrollImportStale);
      await postImport(draft);
      expect((await api.remove(draft.id, 1)).code).toBe(EApiErrorCode.PayrollImportNotDraft);
      expect(await app.prisma.journalEntry.count()).toBe(3);
    });
  });

  describe('cancelling a posted import (8.8)', () => {
    const reason = 'Nhập nhầm tháng';

    it('cancels every entry, empties the books and frees the month', async () => {
      // As long as the box takes: the import, its entries and their revisions all keep it.
      const longest = 'ữ'.repeat(PAYROLL_IMPORT_CANCEL_REASON_MAX_LENGTH);
      const draft = await importRows();
      await postImport(draft);
      const reply = await api.cancel(draft.id, { version: 1, reason: longest });
      expect(reply.status).toBe(200);
      expect(payrollImportSchema.parse(reply.data)).toMatchObject({
        status: EPayrollImportStatus.Cancelled,
        version: 2,
        totalAmount: 65_100_000,
      });
      expect(await readImport(draft.id)).toMatchObject({
        cancelledBy: { id: books.accountant.userId },
        cancelReason: longest,
      });
      expect((await entriesOf(draft.id)).map(({ status }) => status)).toEqual([
        EJournalEntryStatus.Cancelled,
        EJournalEntryStatus.Cancelled,
        EJournalEntryStatus.Cancelled,
      ]);
      for (const code of ['3341', '3335', '3383', '6421']) {
        expect(await creditOf(code)).toBe(0);
      }
      const revisions = await app.prisma.journalEntryRevision.findMany();
      expect(revisions).toHaveLength(3);
      expect(await auditsOf(EAuditObjectType.JournalEntry, EAuditAction.Cancel)).toHaveLength(3);
      expect(await auditsOf(EAuditObjectType.PayrollImport, EAuditAction.Cancel)).toEqual([
        expect.objectContaining({
          objectId: draft.id,
          after: {
            status: EPayrollImportStatus.Cancelled,
            reason: longest,
            cancelledEntryCount: 3,
          },
        }),
      ]);

      // The numbers of the cancelled entries are not given again.
      const { entryNumbers, payrollImport } = await postImport(await importRows());
      expect(entryNumbers.first).toBe('BT-2025-00004');
      expect((await entryDetail(await firstEntryId(payrollImport.id))).documentNumber).toBe(
        'PKT-2025-00004',
      );
    });

    it('names each person as on the day the import was posted, in its list, on the entry and in what a cancellation keeps (US-06 E56)', async () => {
      const record = await app.prisma.employee.findFirstOrThrow({ where: { code: NV012.code } });
      const rename = async (from: string, to: string): Promise<void> => {
        await app.prisma.$transaction(async (tx) => {
          await tx.employee.update({ where: { id: record.id }, data: { fullName: to } });
          await app.get(AuditLogService).record(
            tx,
            composeSystemAuditContext(EAuditSource.Setup),
            composeEmployeeEntry(EAuditAction.Update, record.id, record.companyId, {
              before: { fullName: from },
              after: { fullName: to },
            }),
          );
        });
      };
      const nameInList = async (): Promise<string | undefined> =>
        (await entriesOf(draft.id))[0]?.employee?.name;
      await rename(record.fullName, 'Tên lúc ghi');
      const draft = await importRows();
      await postImport(draft);
      await rename('Tên lúc ghi', 'Tên về sau');

      expect(await nameInList()).toBe('Tên lúc ghi');
      const entryId = await firstEntryId(draft.id);
      const lines = await app.prisma.journalEntryLine.findMany({
        where: { journalEntryId: entryId, employeeId: record.id },
        select: { id: true, employeeNameLogSeq: true },
      });
      const latest = await app.prisma.auditLog.findFirstOrThrow({
        where: { objectId: record.id },
        orderBy: { seq: 'desc' },
      });
      // Each line in turn as one an amendment adds after the new name: the list keeps the first.
      expect(lines.length).toBeGreaterThan(1);
      for (const { id, employeeNameLogSeq } of lines) {
        const mark = (seq: number | null) =>
          app.prisma.journalEntryLine.update({ where: { id }, data: { employeeNameLogSeq: seq } });
        await mark(latest.seq);
        expect(await nameInList()).toBe('Tên lúc ghi');
        await mark(employeeNameLogSeq);
      }
      const named = (await entryDetail(entryId)).lines.flatMap(({ employee }) => employee ?? []);
      expect(new Set(named.map(({ name }) => name))).toEqual(new Set(['Tên lúc ghi']));
      expect((await api.cancel(draft.id, { version: 1, reason })).status).toBe(200);
      const revision = await app.prisma.journalEntryRevision.findFirstOrThrow({
        where: { journalEntryId: entryId },
      });
      expect(JSON.stringify(revision.before)).toContain('Tên lúc ghi');
      expect(JSON.stringify(revision.before)).not.toContain('Tên về sau');
      expect(await nameInList()).toBe('Tên lúc ghi');
      // A draft of the next import goes by today's name.
      const next = await importRows();
      expect((await entriesOf(next.id))[0]?.employee?.name).toBe('Tên về sau');
    });

    /** The entry turned around on its own, in August. */
    const reverseEntry = async (entryId: string): Promise<IJournalEntry> => {
      const basis = await storeEvidence(app, books.company.id, books.accountant.userId);
      const reply = await corrections().reverse(entryId, {
        version: (await entryDetail(entryId)).version,
        postingDate: '2025-08-31',
        reversalBasis: 'Biên bản số 12',
        basisFileIds: [basis.id],
        documentNumber: 'PKT-D01',
      });
      expect(reply.status).toBe(201);
      return reversedSchema.parse(reply.data).entry;
    };

    const cancelEntry = async (id: string) =>
      corrections().cancel(id, {
        version: (await entryDetail(id)).version,
        reason: 'Đảo nhầm bút toán',
      });

    it('passes over an entry reversed meanwhile', async () => {
      const draft = await importRows();
      await postImport(draft);
      await reverseEntry(await firstEntryId(draft.id));

      expect((await api.cancel(draft.id, { version: 1, reason })).status).toBe(200);
      expect((await entriesOf(draft.id)).map(({ status }) => status)).toEqual([
        EJournalEntryStatus.Reversed,
        EJournalEntryStatus.Cancelled,
        EJournalEntryStatus.Cancelled,
      ]);
      expect(await creditOf('3341')).toBe(0);
      expect(await compareBalances()).toEqual([]);
    });

    it('takes an entry back from its reversal while it is in force, and no longer once cancelled', async () => {
      const draft = await importRows();
      await postImport(draft);
      const owed = await creditOf('3341');
      const entryId = await firstEntryId(draft.id);

      const undone = await reverseEntry(entryId);
      expect((await cancelEntry(undone.id)).status).toBe(200);
      expect((await entryDetail(entryId)).status).toBe(EJournalEntryStatus.Posted);
      expect(await creditOf('3341')).toBe(owed);

      const reversal = await reverseEntry(entryId);
      expect((await api.cancel(draft.id, { version: 1, reason })).status).toBe(200);
      const blocked = [
        {
          code: EJournalBlockerCode.OriginalImportCancelled,
          severity: 'ERROR',
          params: { entryNumber: 'BT-2025-00001', salaryMonth: '2025-07' },
        },
      ];
      const check = await corrections().check(reversal.id);
      expect(amendCheckSchema.parse(check.data)).toMatchObject({
        amend: { allowed: true, blockers: [] },
        cancel: { allowed: false, blockers: blocked },
      });
      const refuseToCancel = async () => {
        const reply = await cancelEntry(reversal.id);
        expect([reply.status, reply.code]).toEqual([409, EApiErrorCode.JournalEntryAmendBlocked]);
        expect(issuesRefusalSchema.parse(reply.body).details).toEqual(blocked);
      };
      await refuseToCancel();
      expect(await creditOf('3341')).toBe(0);

      // Imported again: what is owed to NV012 is in the books once.
      await postImport(await importRows());
      await refuseToCancel();
      expect((await entryDetail(entryId)).status).toBe(EJournalEntryStatus.Reversed);
      expect(await creditOf('3341')).toBe(owed);
      expect(await compareBalances()).toEqual([]);
    });

    it('is blocked by a locked period, for every entry', async () => {
      const draft = await importRows();
      await postImport(draft);
      await lockJuly();
      const reply = await api.cancel(draft.id, { version: 1, reason });
      expect(reply.code).toBe(EApiErrorCode.PayrollImportCancelBlocked);
      expect(
        issuesRefusalSchema
          .parse(reply.body)
          .details.map(({ code, params }) => [code, params?.period, params?.entryNumber]),
      ).toEqual([
        [EJournalBlockerCode.PeriodLocked, '2025-07', 'BT-2025-00001'],
        [EJournalBlockerCode.PeriodLocked, '2025-07', 'BT-2025-00002'],
        [EJournalBlockerCode.PeriodLocked, '2025-07', 'BT-2025-00003'],
      ]);
    });

    it('asks why, for a posted import read as it is', async () => {
      const draft = await importRows();
      expect((await api.cancel(draft.id, { version: 0, reason })).code).toBe(
        EApiErrorCode.PayrollImportNotPosted,
      );
      await postImport(draft);
      const errorsOf = async (text: string) => {
        const reply = await api.cancel(draft.id, { version: 1, reason: text });
        expect(reply.status).toBe(400);
        return fieldsRejectedSchema.parse(reply.body).fieldErrors;
      };
      expect(await errorsOf('  ')).toEqual([
        { field: 'reason', code: EApiErrorCode.FieldRequired, mentions: [] },
      ]);
      expect(await errorsOf('a'.repeat(PAYROLL_IMPORT_CANCEL_REASON_MAX_LENGTH + 1))).toEqual([
        { field: 'reason', code: EApiErrorCode.FieldTooLong, mentions: ['1000'] },
      ]);
      expect((await api.cancel(draft.id, { version: 0, reason })).code).toBe(
        EApiErrorCode.PayrollImportStale,
      );
    });

    it('takes the import along with the last entry cancelled on its own', async () => {
      const draft = await importRows([NV012, NV015]);
      await postImport(draft);
      const entries = await entriesOf(draft.id);
      const cancelEntry = async (id: string) => {
        const { version } = await entryDetail(id);
        const reply = await app.api.post(`/journal-entries/${id}/cancel`, {
          token: books.accountant.token,
          companyId: books.company.id,
          body: { version, reason },
        });
        expect(reply.status).toBe(200);
      };
      await cancelEntry(entries[0]?.id ?? '');
      expect((await readImport(draft.id)).status).toBe(EPayrollImportStatus.Posted);
      await cancelEntry(entries[1]?.id ?? '');
      expect(await readImport(draft.id)).toMatchObject({
        status: EPayrollImportStatus.Cancelled,
        cancelReason: reason,
        version: 2,
      });
      expect(await auditsOf(EAuditObjectType.PayrollImport, EAuditAction.Cancel)).toHaveLength(1);
      await importRows();
    });

    it('takes turns with an entry cancelled on its own at the same time', async () => {
      const draft = await importRows([NV012]);
      await postImport(draft);
      const entryId = await firstEntryId(draft.id);
      const { version } = await entryDetail(entryId);
      const [single, whole] = await runInOrder(
        app,
        (tx) =>
          tx.$queryRaw`SELECT 1 FROM "ledger_states" WHERE "companyId" = ${books.company.id} FOR UPDATE`,
        () =>
          app.api.post(`/journal-entries/${entryId}/cancel`, {
            token: books.accountant.token,
            companyId: books.company.id,
            body: { version, reason },
          }),
        () => api.cancel(draft.id, { version: 1, reason }),
      );
      expect(single.status).toBe(200);
      expect(whole.code).toBe(EApiErrorCode.PayrollImportNotPosted);
      expect(await creditOf('3341')).toBe(0);
    });
  });

  describe('who sees and does what', () => {
    it('hides whose pay it is and how much from someone who only views (QT-59 d)', async () => {
      const { id } = await importRows();
      const viewer = payrollApi(
        app,
        await registerClerk(app, books.company, CompanyRole.REPORT_VIEWER, [View]),
      );
      const detail = payrollImportDetailSchema.parse((await viewer.read(id)).data);
      expect(detail).toMatchObject({ totalAmount: null, columnTotals: null, payrollMasked: true });
      expect(detail.employeeCount).toBe(3);
      const entries = payrollImportEntrySchema.array().parse((await viewer.entries(id)).data);
      expect(entries).toHaveLength(3);
      for (const entry of entries) {
        expect(entry).toMatchObject({
          employee: null,
          description: null,
          totalAmount: null,
          payrollMasked: true,
        });
      }
    });

    it('asks for the cell of each step', async () => {
      const draft = await importRows();
      const viewer = payrollApi(
        app,
        await registerClerk(app, books.company, CompanyRole.REPORT_VIEWER, [View]),
      );
      const replies = [
        await viewer.create(JULY),
        await viewer.post(draft.id, 0),
        await viewer.remove(draft.id, 0),
        await viewer.cancel(draft.id, { version: 0, reason: 'x' }),
      ];
      expect(replies.map(({ status }) => status)).toEqual([403, 403, 403, 403]);
      expect((await viewer.download('template')).status).toBe(403);
    });

    it('tells nothing of an import of another company', async () => {
      const { id } = await importRows();
      const other = await createCompany(app);
      const stranger = await registerClerk(app, other, CompanyRole.CHIEF_ACCOUNTANT, [
        View,
        Create,
        Post,
        AmendPosted,
      ]);
      await grantRole(app, stranger.userId, other.id, CompanyRole.ACCOUNTANT);
      const theirs = payrollApi(app, stranger);
      const replies = [
        await theirs.read(id),
        await theirs.entries(id),
        await theirs.remove(id, 0),
        await theirs.cancel(id, { version: 0, reason: 'x' }),
      ];
      expect(replies.map(({ status }) => status)).toEqual([404, 404, 404, 404]);
      expect((await theirs.download(`${id}/file`)).status).toBe(404);
    });
  });
});
