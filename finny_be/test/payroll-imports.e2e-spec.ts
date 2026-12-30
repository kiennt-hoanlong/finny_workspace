import { randomUUID } from 'node:crypto';
import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EAuditSource,
  EDocumentNumberSource,
  EJournalBlockerCode,
  EJournalEntryCopyKind,
  EJournalEntryStatus,
  EJournalIssueCode,
  EPayrollFileIssueCode,
  EPayrollImportMarkCode,
  EPayrollImportSkipReason,
  EPayrollImportStatus,
  EPermissionAction,
  IUpdateJournalEntryInput,
  PAYROLL_IMPORT_CANCEL_REASON_MAX_LENGTH,
} from '@finny/shared';
import { CompanyRole, JournalEntryKind, JournalEntryStatus, Prisma } from '@prisma/client';
import writeXlsxFile from 'write-excel-file/node';
import { z } from 'zod';
import { composeSystemAuditContext } from '../src/common/decorators/audit-context.decorator';
import { toDateColumn } from '../src/database/date-column';
import { AuditLogService } from '../src/modules/audit-log/audit-log.service';
import { composeEmployeeEntry } from '../src/modules/employees/employee-store';
import { PeriodLockService } from '../src/modules/journal/period-lock.service';
import { FileStorageService } from '../src/storage/file-storage.service';
import { createCompany, grantRole } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { composeCompoundFile, composeWorkbookZip } from './support/documents';
import { entryOf, lineOf, registerClerk } from './support/journal-books';
import { amendCheckSchema, sentLineOf } from './support/journal-corrections';
import {
  issuesRefusalSchema,
  journalEntryDetailSchema,
  savedJournalEntrySchema,
} from './support/journal-schemas';
import { holdRows, runInOrder, waitForBlocked } from './support/overlap';
import { JULY, payrollBench } from './support/payroll-bench';
import {
  addEmployees,
  addPayrollCatalogues,
  cancelledPayrollImportSchema,
  composePayrollFile,
  dropPayrollCatalogues,
  IPayrollBooks,
  IPayrollCatalogues,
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
import { SWELLING_WORKBOOK } from './support/workbooks';

const { View, Create, Update, Post, AmendPosted } = EPermissionAction;
const { Fin13 } = EAuditModule;

/**
 * FIN-13 UC 4.16, routes 8.1 to 8.9: the payroll files of the months Finny catches up on. What
 * becomes of each draft on its own: `payroll-import-drafts.e2e-spec.ts`.
 */
describe('Payroll imports (e2e)', () => {
  let app: ITestApp;
  let catalogues: IPayrollCatalogues;
  let books: IPayrollBooks;
  let bench: ReturnType<typeof payrollBench>;
  let api: ReturnType<typeof payrollApi>;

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
    bench = payrollBench(app, books);
    ({ api } = bench);
  });

  describe('P5-S1: from the file to the books', () => {
    it('makes a draft per employee, then posts them all with consecutive numbers', async () => {
      const draft = await bench.importRows([NV020, NV012, NV015]);
      expect(draft).toMatchObject({
        salaryMonth: '2025-07',
        fileName: 'luong-07-2025.xlsx',
        createdBy: { id: books.accountant.userId },
        employeeCount: 3,
        skippedCount: 0,
        entryCount: 3,
        draftCount: 3,
        status: EPayrollImportStatus.Draft,
        totalAmount: 65_100_000,
        payrollMasked: false,
        version: 0,
      });

      // By employee code, whatever the order of the file.
      const drafts = await bench.entriesOf(draft.id);
      expect(drafts.map(({ employee }) => employee?.code)).toEqual(['NV012', 'NV015', 'NV020']);
      expect(drafts[0]).toMatchObject({
        lineNo: 3,
        entryNumber: null,
        postingDate: '2025-07-31',
        status: EJournalEntryStatus.Draft,
        description: 'Lương tháng 07/2025',
        amounts: {
          salary: 20_000_000,
          allowance: 2_000_000,
          employeeInsurance: 2_100_000,
          personalIncomeTax: 120_000,
          netPay: 19_780_000,
        },
        totalAmount: 28_920_000,
      });

      const nv012 = await bench.entryDetail(await bench.firstEntryId(draft.id));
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

      const posted = await bench.postImport(draft);
      expect(posted).toMatchObject({
        payrollImport: {
          status: EPayrollImportStatus.Posted,
          version: 1,
          entryCount: 3,
          draftCount: 0,
        },
        postedCount: 3,
        entryNumbers: { first: 'BT-2025-00001', last: 'BT-2025-00003' },
        documentNumbers: { first: 'PKT-2025-00001', last: 'PKT-2025-00003' },
        issues: [],
      });
      expect(
        (await bench.entriesOf(draft.id)).map(({ employee, entryNumber }) => [
          employee?.code,
          entryNumber,
        ]),
      ).toEqual([
        ['NV012', 'BT-2025-00001'],
        ['NV015', 'BT-2025-00002'],
        ['NV020', 'BT-2025-00003'],
      ]);
      expect(await bench.creditOf('3341')).toBe(43_945_000);
      expect(await bench.creditOf('3335')).toBe(120_000);
      expect(await bench.entryDetail(nv012.id)).toMatchObject({
        documentNumber: 'PKT-2025-00001',
        postedBy: { id: books.accountant.userId },
        missingAttachmentReasons: [],
      });
      expect(await bench.readImport(draft.id)).toMatchObject({
        columnTotals: { salary: 47_000_000, netPay: 43_945_000, unionFee: 940_000 },
        entryTotals: {
          salary: 47_000_000,
          allowance: 2_000_000,
          employeeInsurance: 4_935_000,
          personalIncomeTax: 120_000,
          netPay: 43_945_000,
        },
        skipped: [],
        marks: [],
        postedBy: { id: books.accountant.userId },
        cancelledAt: null,
      });
    });

    it('leaves the checksum a check of the books finds again, and one audit line an entry', async () => {
      const { id } = await bench.importRows();
      await bench.postImport(await bench.readImport(id));

      const audits = await bench.auditsOf(EAuditObjectType.JournalEntry, EAuditAction.Post);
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
      const [importAudit] = await bench.auditsOf(EAuditObjectType.PayrollImport, EAuditAction.Post);
      expect(importAudit).toMatchObject({
        objectId: id,
        module: Fin13,
        after: {
          status: EPayrollImportStatus.Posted,
          entryCount: 3,
          entryNumbers: { first: 'BT-2025-00001', last: 'BT-2025-00003' },
          documentNumbers: { first: 'PKT-2025-00001', last: 'PKT-2025-00003' },
        },
      });

      // The nightly check finds each checksum as it was written, and every balance added up.
      await runNight(app, nightOf(25));
      const run = await app.prisma.ledgerIntegrityRun.findFirstOrThrow({
        where: { companyId: books.company.id },
      });
      expect(run).toMatchObject({ status: 'DONE', entriesChecked: 3 });
      expect(await app.prisma.ledgerIntegrityFinding.count()).toBe(0);
      expect(await bench.compareBalances()).toEqual([]);
    });

    it('writes the advance and the other deduction to 141 and 1388 with the employee', async () => {
      const { id } = await bench.importRows([
        { ...NV012, advance: 1_000_000, otherDeduction: 200_000, netPay: 18_580_000 },
      ]);
      await bench.postImport(await bench.readImport(id));
      const { lines } = await bench.entryDetail(await bench.firstEntryId(id));
      expect(
        lines
          .filter(({ account }) => ['141', '1388'].includes(account.code))
          .map(({ account, credit, employee }) => [account.code, credit, employee?.code]),
      ).toEqual([
        ['141', 1_000_000, 'NV012'],
        ['1388', 200_000, 'NV012'],
      ]);
      expect(await bench.creditOf('3341')).toBe(18_580_000);
      // QT-12 a: 1388 names the employee where it has no partner, so its balance is that person's.
      const owed = await app.prisma.accountPartyBalance.findMany({
        where: { accountId: { in: [bench.accountOf('141').id, bench.accountOf('1388').id] } },
        select: { credit: true, partnerId: true, employee: { select: { code: true } } },
        orderBy: { credit: 'asc' },
      });
      expect(owed.map(({ credit, ...party }) => ({ ...party, credit: Number(credit) }))).toEqual([
        { partnerId: null, employee: { code: 'NV012' }, credit: 200_000 },
        { partnerId: null, employee: { code: 'NV012' }, credit: 1_000_000 },
      ]);
      expect(await bench.compareBalances()).toEqual([]);
    });

    it('leaves the employee off a deduction whose account keeps nobody (BA-Q-093)', async () => {
      await app.prisma.account.update({
        where: { id: bench.accountOf('141').id },
        data: { requiresEmployee: false, tracksPartner: false },
      });
      const { id } = await bench.importRows([
        { ...NV012, advance: 1_000_000, otherDeduction: 200_000, netPay: 18_580_000 },
      ]);
      await bench.postImport(await bench.readImport(id));
      const { lines } = await bench.entryDetail(await bench.firstEntryId(id));
      const employeesOn = (code: string) =>
        lines
          .filter(({ account }) => account.code === code)
          .map(({ employee }) => employee?.code ?? null);
      expect(employeesOn('141')).toEqual([null]);
      expect(employeesOn('1388')).toEqual(['NV012']);
      expect(new Set(employeesOn('3341'))).toEqual(new Set(['NV012']));
      // The books still take the amount: only the balance by person goes without it.
      expect(await bench.creditOf('141')).toBe(1_000_000);
      const keptByPerson = await app.prisma.accountPartyBalance.count({
        where: { accountId: bench.accountOf('141').id },
      });
      expect(keptByPerson).toBe(0);
      expect(await bench.compareBalances()).toEqual([]);
    });

    it('counts the document numbers on from the last import of the year', async () => {
      await bench.postImport(await bench.importRows());
      const august = JULY.map((row) => ({ ...row, month: '08/2025' }));
      const { payrollImport, entryNumbers } = await bench.postImport(
        await bench.importRows(august, '2025-08'),
      );
      expect(entryNumbers).toEqual({ first: 'BT-2025-00004', last: 'BT-2025-00006' });
      expect(await bench.entryDetail(await bench.firstEntryId(payrollImport.id))).toMatchObject({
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
      await bench.importRows();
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
        { code: EPayrollFileIssueCode.NoRows },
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
      expect(await bench.auditsOf(EAuditObjectType.PayrollImport, EAuditAction.Export)).toEqual([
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

    it.each([
      [
        'no workbook',
        'luong.xlsx',
        Buffer.from('not a workbook'),
        400,
        EApiErrorCode.UploadFileInvalid,
      ],
      ['an empty file', 'luong.xlsx', Buffer.alloc(0), 400, EApiErrorCode.UploadFileInvalid],
      [
        'a workbook without its sheets',
        'luong.xlsx',
        composeWorkbookZip('xlsx'),
        400,
        EApiErrorCode.UploadWorkbookUnreadable,
      ],
      [
        'a workbook a password opens',
        'luong.xlsx',
        composeCompoundFile('EncryptedPackage'),
        400,
        EApiErrorCode.UploadWorkbookLocked,
      ],
      [
        'a workbook made to swell',
        'luong.xlsx',
        SWELLING_WORKBOOK,
        400,
        EApiErrorCode.UploadWorkbookTooHeavy,
      ],
      [
        'an old Excel file',
        'luong.xls',
        Buffer.from('x'),
        400,
        EApiErrorCode.UploadFileTypeNotAllowed,
      ],
      [
        'a file over 5 MB',
        'luong.xlsx',
        Buffer.alloc(5 * 1024 * 1024 + 1),
        413,
        EApiErrorCode.UploadFileTooLarge,
      ],
    ])('takes nothing of %s (2a)', async (_case, fileName, bytes, status, code) => {
      const reply = await api.upload(bytes, { fileName });
      expect([reply.status, reply.code]).toEqual([status, code]);
      await expectNothingSaved();
    });

    it('names the columns a workbook lacks, and takes nothing of it (2a)', async () => {
      const bytes = await writeXlsxFile([
        { sheet: 'Lương', data: [[{ value: 'Mã nhân viên' }], [{ value: 'NV012' }]] },
      ]).toBuffer();
      const reply = await api.upload(bytes);
      expect([reply.status, reply.code]).toEqual([422, EApiErrorCode.PayrollImportFileInvalid]);
      const [issue, ...others] = payrollFileRefusalSchema.parse(reply.body).details;
      expect(issue?.code).toBe(EPayrollFileIssueCode.ColumnsMissing);
      expect(issue?.params?.columns).toHaveLength(16);
      expect(others).toEqual([]);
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
      await bench.lockJuly();
      const reply = await api.create(JULY);
      expect([reply.status, reply.code]).toEqual([409, EApiErrorCode.PeriodLocked]);
      await expectNothingSaved();
    });

    it('refuses a month no fiscal year of the company has (2h)', async () => {
      const reply = await api.create(JULY, { month: '2026-03' });
      expect([reply.status, reply.code]).toEqual([
        422,
        EApiErrorCode.PayrollImportMonthWithoutPeriod,
      ]);
      expect(mentionsSchema.parse(reply.body).mentions).toEqual(['2026-03']);
      await expectNothingSaved();
    });
  });

  describe('a row that cannot be booked (QT-82 d)', () => {
    it('leaves its employee out, says everything wrong with it, and takes the others in', async () => {
      const { id, ...counts } = await bench.importRows([
        { ...NV012, code: 'NV099', month: '06/2025', netPay: 1 },
        NV012,
        { ...NV015, salary: 'hai mươi triệu', account: '334' },
        NV020,
        NV020,
      ]);
      expect(counts).toMatchObject({
        employeeCount: 1,
        // NV020 is there twice, and counts once.
        skippedCount: 3,
        entryCount: 1,
        totalAmount: 28_920_000,
      });
      const { skipped, columnTotals } = await bench.readImport(id);
      expect(
        skipped.map(({ lineNo, employeeCode, jobTitle, reasons }) => [
          lineNo,
          employeeCode,
          jobTitle,
          reasons.map(({ code, field }) => [code, field]),
        ]),
      ).toEqual([
        [
          2,
          'NV099',
          null,
          [
            [EPayrollImportSkipReason.EmployeeNotFound, 'employeeCode'],
            [EPayrollImportSkipReason.MonthMismatch, 'salaryMonth'],
            [EPayrollImportSkipReason.NetPayMismatch, 'netPay'],
          ],
        ],
        [
          4,
          'NV015',
          'Kế toán viên',
          [
            [EPayrollImportSkipReason.AmountInvalid, 'salary'],
            [EPayrollImportSkipReason.ExpenseAccountInvalid, 'expenseAccount'],
          ],
        ],
        [
          5,
          'NV020',
          'Kế toán viên',
          [[EPayrollImportSkipReason.EmployeeDuplicate, 'employeeCode']],
        ],
        [
          6,
          'NV020',
          'Kế toán viên',
          [[EPayrollImportSkipReason.EmployeeDuplicate, 'employeeCode']],
        ],
      ]);
      expect(columnTotals?.salary).toBe(20_000_000);
      expect(await bench.auditsOf(EAuditObjectType.PayrollImport, EAuditAction.Create)).toEqual([
        expect.objectContaining({
          after: {
            salaryMonth: '2025-07',
            status: EPayrollImportStatus.Draft,
            fileName: 'luong-07-2025.xlsx',
            employeeCount: 1,
            skippedCount: 3,
          },
        }),
      ]);
    });

    it('takes a formula nobody has worked out for no amount, not for 0', async () => {
      const { id, employeeCount } = await bench.importRows([
        NV012,
        { ...NV020, allowance: { value: '2*500000', type: 'Formula' } },
      ]);

      expect(employeeCount).toBe(1);
      expect((await bench.readImport(id)).skipped).toMatchObject([
        {
          lineNo: 3,
          employeeCode: 'NV020',
          reasons: [{ code: EPayrollImportSkipReason.AmountInvalid, field: 'allowance' }],
        },
      ]);
    });

    it('takes a locked expense account for no account', async () => {
      await bench.lockAccount('6421');
      const { id, employeeCount } = await bench.importRows([NV012, { ...NV015, account: '6411' }]);
      expect(employeeCount).toBe(1);
      expect((await bench.readImport(id)).skipped).toEqual([
        expect.objectContaining({
          lineNo: 2,
          reasons: [
            {
              code: EPayrollImportSkipReason.ExpenseAccountInvalid,
              field: 'expenseAccount',
              params: { accountCode: '6421' },
            },
          ],
        }),
      ]);
    });

    it('takes in the pay of somebody who left before the month', async () => {
      await app.prisma.employee.update({
        where: { companyId_code: { companyId: books.company.id, code: 'NV020' } },
        data: { resignationDate: toDateColumn('2025-06-30'), status: 'RESIGNED' },
      });
      const draft = await bench.importRows();
      expect(draft).toMatchObject({ employeeCount: 3, skippedCount: 0 });
      expect((await bench.postImport(draft)).postedCount).toBe(3);
    });

    it('keeps an import that takes nobody in, for its rows to be read', async () => {
      const { id, version, ...nobody } = await bench.importRows([{ ...NV012, code: 'NV099' }]);
      expect(nobody).toMatchObject({
        employeeCount: 0,
        skippedCount: 1,
        entryCount: 0,
        draftCount: 0,
        totalAmount: 0,
      });
      expect((await bench.readImport(id)).columnTotals?.salary).toBe(0);
      expect((await api.post(id, version)).code).toBe(EApiErrorCode.PayrollImportNotDraft);

      const good = await bench.importRows();
      expect(good.employeeCount).toBe(3);
      expect((await api.remove(id, version)).status).toBe(204);
      expect((await bench.readImport(good.id)).entryCount).toBe(3);
    });
  });

  describe('an employee paid once a month (2i, 1307-q1)', () => {
    const { EmployeeAlreadyPaid, EntryReversed } = EPayrollImportSkipReason;

    /** Whom an import left out, and why. */
    const leftOutOf = async (id: string) =>
      (await bench.readImport(id)).skipped.map(({ employeeCode, reasons }) => [
        employeeCode,
        ...reasons.map(({ code }) => code),
      ]);

    /** What another file that pays NV012 alone is told: nothing when it does. */
    const reasonOfAnother = async () => leftOutOf((await bench.importRows([NV012])).id);

    /** What the form of "Lập lại bút toán đúng" sends for an entry. */
    const composeAgain = async (entryId: string, documentNumber: string) => {
      const { lines } = await bench.entryDetail(entryId);
      return {
        ...entryOf(
          { voucherType: catalogues.documentType },
          // What the expense and NV012 are entered at first.
          lines.slice(0, 2).map((line) => ({ ...sentLineOf(line), id: undefined })),
          {
            postingDate: '2025-07-31',
            documentDate: '2025-07-31',
            documentNumberSource: EDocumentNumberSource.Manual,
            documentNumber,
          },
        ),
        copiedFromEntryId: entryId,
        copyKind: EJournalEntryCopyKind.Redo,
      };
    };

    /** "Lập lại bút toán đúng" on the page of an entry, left as a draft. */
    const makeAgain = async (entryId: string, documentNumber: string) => {
      const reply = await bench.journal.create(await composeAgain(entryId, documentNumber));
      expect(reply.status).toBe(201);
      return savedJournalEntrySchema.parse(reply.data).entry;
    };

    /** The entry of NV012, reversed on its own, whose import is cancelled or not. */
    const reversePaid = async ({ isImportCancelled = false } = {}) => {
      const paid = await bench.importRows([NV012]);
      await bench.postImport(paid);
      const entryId = await bench.firstEntryId(paid.id);
      const reversal = await bench.reverseEntry(entryId);
      if (isImportCancelled) {
        const reply = await api.cancel(paid.id, { version: 1, reason: 'Nhầm tệp' });
        expect(reply.status).toBe(200);
      }
      return { entryId, reversal };
    };

    /** How a refusal names the entry that pays the month already, and leads to it. */
    const nameHolder = async (id: string) => {
      const { status, entryNumber, postingDate } = await bench.entryDetail(id);
      return {
        holderId: id,
        holderStatus: status,
        holderNumber: entryNumber,
        holderDate: postingDate,
      };
    };

    /** Refused, when it is saved or when it is posted, for the other pay of the month alone. */
    const expectPaidAlready = async (
      reply: IReply,
      holderId: string,
      code: EApiErrorCode = EApiErrorCode.JournalEntryInvalid,
    ) => {
      expect([reply.status, reply.code]).toEqual([422, code]);
      expect(issuesRefusalSchema.parse(reply.body).details).toEqual([
        {
          code: EJournalIssueCode.EmployeePaidAlready,
          severity: 'ERROR',
          params: {
            employeeCode: 'NV012',
            salaryMonth: '2025-07',
            ...(await nameHolder(holderId)),
          },
        },
      ]);
    };

    const holdJuly = (tx: Prisma.TransactionClient) =>
      tx.$queryRaw`SELECT 1 FROM "accounting_periods" WHERE "id" = ${books.july.id} FOR UPDATE`;

    /** The entries that pay somebody in July, or will once they are posted. */
    const countInForce = () =>
      app.prisma.journalEntry.count({
        where: {
          kind: JournalEntryKind.NORMAL,
          status: { in: [JournalEntryStatus.DRAFT, JournalEntryStatus.POSTED] },
        },
      });

    it('leaves out who has a draft or an entry in the books, and takes the others in', async () => {
      const first = await bench.importRows([NV012]);
      const second = await bench.importRows();
      expect(second).toMatchObject({ employeeCount: 2, skippedCount: 1, entryCount: 2 });
      const { skipped } = await bench.readImport(second.id);
      expect(skipped).toEqual([
        {
          lineNo: 2,
          employeeCode: 'NV012',
          jobTitle: 'Kế toán viên',
          reasons: [{ code: EmployeeAlreadyPaid, field: 'employeeCode' }],
          // For a tab opened before v0.4.0, which knows two reasons.
          reason: EPayrollImportSkipReason.EmployeeNotFound,
        },
      ]);

      await bench.postImport(first);
      await bench.postImport(second);
      const third = await bench.importRows();
      expect(third).toMatchObject({ employeeCount: 0, skippedCount: 3 });
      expect(await leftOutOf(third.id)).toEqual(
        ['NV012', 'NV015', 'NV020'].map((code) => [code, EmployeeAlreadyPaid]),
      );
      expect(await bench.creditOf('3341')).toBe(43_945_000);

      const august = await bench.importRows([{ ...NV012, month: '08/2025' }], '2025-08');
      expect(august.employeeCount).toBe(1);
    });

    it('takes in again whose entry was deleted, or cancelled, on its own', async () => {
      const first = await bench.importRows([NV012, NV015]);
      const draft = await bench.entryDetail(await bench.firstEntryId(first.id));
      expect((await bench.journal.remove(draft.id, draft.version)).status).toBe(204);
      const second = await bench.importRows([NV012, NV020]);
      expect(second.employeeCount).toBe(2);

      await bench.postImport(second);
      expect((await bench.cancelEntry(await bench.firstEntryId(second.id))).status).toBe(200);
      expect((await bench.readImport(second.id)).status).toBe(EPayrollImportStatus.Posted);
      expect(await reasonOfAnother()).toEqual([]);
    });

    it('asks for a reversed entry to be made again, and counts what that made', async () => {
      const paid = await bench.importRows([NV012]);
      await bench.postImport(paid);
      const entryId = await bench.firstEntryId(paid.id);
      const reversal = await bench.reverseEntry(entryId);
      expect(await reasonOfAnother()).toEqual([['NV012', EntryReversed]]);

      const again = await makeAgain(entryId, 'PKT-L01');
      expect(await reasonOfAnother()).toEqual([['NV012', EmployeeAlreadyPaid]]);

      // Wrong in its turn, and cancelled: the first one is still to be made again.
      expect((await bench.journal.post(again.id, again.version)).status).toBe(200);
      expect((await bench.cancelEntry(again.id)).status).toBe(200);
      expect(await reasonOfAnother()).toEqual([['NV012', EntryReversed]]);
      const last = await makeAgain(entryId, 'PKT-L02');
      expect(await reasonOfAnother()).toEqual([['NV012', EmployeeAlreadyPaid]]);

      expect((await bench.journal.remove(last.id, last.version)).status).toBe(204);
      expect(await reasonOfAnother()).toEqual([['NV012', EntryReversed]]);
      expect((await bench.cancelEntry(reversal.id)).status).toBe(200);
      expect(await reasonOfAnother()).toEqual([['NV012', EmployeeAlreadyPaid]]);
    });

    it('asks again for what an entry was made again as, once that is reversed too', async () => {
      const paid = await bench.importRows([NV012]);
      await bench.postImport(paid);
      const entryId = await bench.firstEntryId(paid.id);
      await bench.reverseEntry(entryId);
      const again = await makeAgain(entryId, 'PKT-L01');
      expect((await bench.journal.post(again.id, again.version)).status).toBe(200);
      const reversal = await bench.reverseEntry(again.id, 'PKT-D02');
      expect(await reasonOfAnother()).toEqual([['NV012', EntryReversed]]);

      // What it would come back to the books as.
      expect((await bench.cancelEntry(reversal.id)).status).toBe(200);
      expect(await reasonOfAnother()).toEqual([['NV012', EmployeeAlreadyPaid]]);
    });

    it('makes no pay again for who has another one, by a file or made again before', async () => {
      const { entryId } = await reversePaid({ isImportCancelled: true });
      const other = await bench.importRows([NV012]);
      expect(other.employeeCount).toBe(1);
      const input = await composeAgain(entryId, 'PKT-L01');
      const otherEntryId = await bench.firstEntryId(other.id);
      await expectPaidAlready(await bench.journal.create(input), otherEntryId);
      await bench.postImport(other);
      await expectPaidAlready(await bench.journal.create(input), otherEntryId);

      expect((await bench.cancelEntry(otherEntryId)).status).toBe(200);
      const again = await makeAgain(entryId, 'PKT-L01');
      const oneMore = await composeAgain(entryId, 'PKT-L02');
      await expectPaidAlready(await bench.journal.create(oneMore), again.id);
      expect((await bench.journal.remove(again.id, again.version)).status).toBe(204);
      await makeAgain(entryId, 'PKT-L02');
      expect(await countInForce()).toBe(1);
    });

    it("duplicates the pay of a month as often as asked: it is nobody's until it is typed over", async () => {
      const entryId = await bench.firstEntryId((await bench.importRows([NV012])).id);
      const input = await composeAgain(entryId, 'PKT-L01');
      const copyKind = EJournalEntryCopyKind.Duplicate;
      expect((await bench.journal.create({ ...input, copyKind })).status).toBe(201);
      await expectPaidAlready(await bench.journal.create(input), entryId);
    });

    it('posts neither of two made again of one entry, saved before that was asked', async () => {
      const { entryId } = await reversePaid();
      const again = await makeAgain(entryId, 'PKT-L01');
      const input = await composeAgain(entryId, 'PKT-L02');
      // Nothing asks it of a duplicate: this one becomes what was saved then.
      const reply = await bench.journal.create({
        ...input,
        copyKind: EJournalEntryCopyKind.Duplicate,
      });
      const { id, version } = savedJournalEntrySchema.parse(reply.data).entry;
      await app.prisma.journalEntry.update({
        where: { id },
        data: { copyKind: EJournalEntryCopyKind.Redo },
      });

      const refused = EApiErrorCode.JournalEntryPostBlocked;
      await expectPaidAlready(await bench.journal.post(id, version), again.id, refused);
      await expectPaidAlready(await bench.journal.post(again.id, again.version), id, refused);
      expect((await bench.journal.remove(id, version)).status).toBe(204);
      expect((await bench.journal.post(again.id, again.version)).status).toBe(200);
      expect(await countInForce()).toBe(1);
    });

    it('keeps a reversal while what was made again of its original is there', async () => {
      const { entryId, reversal } = await reversePaid();
      const again = await makeAgain(entryId, 'PKT-L01');
      const blocked = [
        {
          code: EJournalBlockerCode.OriginalPaidAgain,
          severity: 'ERROR',
          params: {
            entryNumber: 'BT-2025-00001',
            salaryMonth: '2025-07',
            ...(await nameHolder(again.id)),
          },
        },
      ];
      const check = await bench.corrections.check(reversal.id);
      expect(amendCheckSchema.parse(check.data)).toMatchObject({
        amend: { allowed: true, blockers: [] },
        cancel: { allowed: false, blockers: blocked },
      });
      const reply = await bench.cancelEntry(reversal.id);
      expect([reply.status, reply.code]).toEqual([409, EApiErrorCode.JournalEntryAmendBlocked]);
      expect(issuesRefusalSchema.parse(reply.body).details).toEqual(blocked);

      expect((await bench.journal.remove(again.id, again.version)).status).toBe(204);
      expect((await bench.cancelEntry(reversal.id)).status).toBe(200);
      expect((await bench.entryDetail(entryId)).status).toBe(EJournalEntryStatus.Posted);
    });

    it('pays once when a file is imported while a pay is made again, whichever comes first', async () => {
      const { entryId } = await reversePaid({ isImportCancelled: true });
      const input = await composeAgain(entryId, 'PKT-L01');
      const importAgain = () => api.create([NV012]);
      const redo = () => bench.journal.create(input);

      // The file finds nobody paid, then waits for the period with the other one.
      const [made, refused] = await runInOrder(app, holdJuly, importAgain, redo);
      const imported = payrollImportSchema.parse(made.data);
      expect(imported.employeeCount).toBe(1);
      await expectPaidAlready(refused, await bench.firstEntryId(imported.id));
      expect(await countInForce()).toBe(1);

      expect((await api.remove(imported.id, imported.version)).status).toBe(204);
      const [again, late] = await runInOrder(app, holdJuly, redo, importAgain);
      expect(again.status).toBe(201);
      expect(await leftOutOf(payrollImportSchema.parse(late.data).id)).toEqual([
        ['NV012', EmployeeAlreadyPaid],
      ]);
      expect(await countInForce()).toBe(1);
    });

    it('pays once when an entry is made again twice, or its reversal cancelled, at the same time', async () => {
      const { entryId, reversal } = await reversePaid();
      const [first, second] = await Promise.all(
        ['PKT-L01', 'PKT-L02'].map((number) => composeAgain(entryId, number)),
      );
      const [made, refused] = await runInOrder(
        app,
        holdJuly,
        () => bench.journal.create(first ?? {}),
        () => bench.journal.create(second ?? {}),
      );
      expect(made.status).toBe(201);
      const { id, version } = savedJournalEntrySchema.parse(made.data).entry;
      await expectPaidAlready(refused, id);

      expect((await bench.journal.remove(id, version)).status).toBe(204);
      const [cancelled, late] = await runInOrder(
        app,
        holdJuly,
        () => bench.cancelEntry(reversal.id),
        () => bench.journal.create(second ?? {}),
      );
      expect(cancelled.status).toBe(200);
      await expectPaidAlready(late, entryId);
      expect(await countInForce()).toBe(1);
    });

    it('answers the same draft to the same "Lập lại" sent twice at once, or later', async () => {
      const { entryId } = await reversePaid();
      const input = await composeAgain(entryId, 'PKT-L01');
      const key = randomUUID();
      const send = () => bench.journal.create(input, key);
      const replies = [...(await runInOrder(app, holdJuly, send, send)), await send()];
      expect(replies.map(({ status }) => status)).toEqual([201, 201, 201]);
      const ids = replies.map(({ data }) => savedJournalEntrySchema.parse(data).entry.id);
      expect(new Set(ids).size).toBe(1);
      expect(await countInForce()).toBe(1);
    });

    it('takes everyone in again once their import is cancelled, whose entry was reversed too', async () => {
      const first = await bench.importRows();
      await bench.postImport(first);
      await bench.reverseEntry(await bench.firstEntryId(first.id));
      expect((await api.cancel(first.id, { version: 1, reason: 'Nhầm tệp' })).status).toBe(200);
      expect((await bench.importRows()).employeeCount).toBe(3);
    });

    it('pays an employee of two files once when both are imported at the same time', async () => {
      const colleague = payrollApi(
        app,
        await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, [View, Create]),
      );
      // Each finds nobody paid, then waits for the period before it saves.
      const letGo = await holdRows(
        app,
        (tx) =>
          tx.$queryRaw`SELECT 1 FROM "accounting_periods" WHERE "id" = ${books.july.id} FOR UPDATE`,
      );
      const creating = Promise.all([api.create([NV012, NV015]), colleague.create([NV015, NV020])]);
      await waitForBlocked(app, 2);
      await letGo();

      const made = (await creating).map(({ data }) => payrollImportSchema.parse(data));
      const [one, both] = made.sort((a, b) => a.employeeCount - b.employeeCount);
      expect([one?.employeeCount, both?.employeeCount]).toEqual([1, 2]);
      expect(await leftOutOf(one?.id ?? '')).toEqual([['NV015', EmployeeAlreadyPaid]]);
      expect(await leftOutOf(both?.id ?? '')).toEqual([]);
      expect(await app.prisma.journalEntry.count()).toBe(3);
      expect(await app.prisma.storedFile.count()).toBe(2);
    });

    it('takes the employees of two files that name them the other way round, in one of them', async () => {
      const colleague = payrollApi(
        app,
        await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, [View, Create]),
      );
      const letGo = await holdRows(
        app,
        (tx) =>
          tx.$queryRaw`SELECT 1 FROM "accounting_periods" WHERE "id" = ${books.july.id} FOR UPDATE`,
      );
      const creating = Promise.all([
        api.create([NV012, NV015, NV020]),
        colleague.create([NV020, NV015, NV012]),
      ]);
      await waitForBlocked(app, 2);
      await letGo();

      // Neither is cut short: one of them waits for the other, then leaves everyone out.
      const replies = await creating;
      expect(replies.map(({ status }) => status)).toEqual([201, 201]);
      const counts = replies.map(({ data }) => payrollImportSchema.parse(data).employeeCount);
      expect(counts.sort()).toEqual([0, 3]);
      expect(await app.prisma.journalEntry.count()).toBe(3);
    });

    it('answers the same import to the same request sent again, at once or later', async () => {
      const key = randomUUID();
      // The same bytes: a workbook written again carries another time, and is another file.
      const bytes = await composePayrollFile(JULY);
      const send = () => api.upload(bytes, { key });
      const replies = await Promise.all([send(), send(), send()]);
      expect(replies.map(({ status }) => status)).toEqual([201, 201, 201]);
      const later = await send();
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
        ...bench.formOf(detail),
        lines: [
          lineOf(
            bench.accountOf('6421'),
            { debit: 15_000_000 },
            { departmentId: books.departmentId, expenseItemId: expenseItemId ?? null },
          ),
          lineOf(
            bench.accountOf('3341'),
            { credit: 15_000_000 },
            { employeeId: employeeId ?? null },
          ),
        ],
        ...over,
      };
    };

    it('keep the document number typed on one, the others numbered around it', async () => {
      const { id } = await bench.importRows();
      const [, second] = await bench.entriesOf(id);
      const detail = await bench.entryDetail(second?.id ?? '');
      const saved = await bench.journal.update(
        detail.id,
        correctionOf(detail, {
          documentNumberSource: EDocumentNumberSource.Manual,
          documentNumber: 'PKT-2025-00002',
        }),
      );
      expect(saved.status).toBe(200);
      expect(savedJournalEntrySchema.parse(saved.data).entry.totalAmount).toBe(15_000_000);
      expect((await bench.readImport(id)).totalAmount).toBe(28_920_000 + 15_000_000 + 16_080_000);

      await bench.postImport(await bench.readImport(id));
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
      const audits = await bench.auditsOf(EAuditObjectType.JournalEntry, EAuditAction.Post);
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

    it('answer a correction sent again as the first', async () => {
      const { id } = await bench.importRows();
      const detail = await bench.entryDetail(await bench.firstEntryId(id));
      const correct = async () => {
        const reply = await bench.journal.update(detail.id, correctionOf(detail));
        expect(reply.status).toBe(200);
        return savedJournalEntrySchema.parse(reply.data).entry;
      };

      const first = await correct();
      expect(first.version).toBeGreaterThan(detail.version);
      expect(first.lines.map(({ payrollMasked }) => payrollMasked)).toEqual([false, false]);
      expect(await correct()).toEqual(first);
    });
  });

  describe('posting (8.6)', () => {
    it('is refused when no draft can be posted, and spends no number', async () => {
      const draft = await bench.importRows();
      await bench.lockAccount('3341');
      const reply = await api.post(draft.id, draft.version);
      expect([reply.status, reply.code]).toEqual([422, EApiErrorCode.PayrollImportPostBlocked]);
      const { details } = issuesRefusalSchema.parse(reply.body);
      const entries = await bench.entriesOf(draft.id);
      expect(new Set(details.map(({ entryId }) => entryId))).toEqual(
        new Set(entries.map(({ id }) => id)),
      );
      expect(details[0]?.params).toMatchObject({ employeeCode: 'NV012', fileLineNo: 2 });
      expect(await bench.readImport(draft.id)).toMatchObject({
        status: EPayrollImportStatus.Draft,
        version: draft.version,
        draftCount: 3,
      });
      expect(await bench.creditOf('3341')).toBe(0);

      await app.prisma.account.update({
        where: { id: bench.accountOf('3341').id },
        data: { status: 'ACTIVE' },
      });
      expect((await bench.postImport(draft)).entryNumbers.first).toBe('BT-2025-00001');
    });

    it('says of each draft that its period was locked since the import (QT-02)', async () => {
      const draft = await bench.importRows();
      await bench.lockJuly();
      const reply = await api.post(draft.id, draft.version);
      expect([reply.status, reply.code]).toEqual([422, EApiErrorCode.PayrollImportPostBlocked]);
      expect(
        issuesRefusalSchema
          .parse(reply.body)
          .details.map(({ code, params }) => [code, params?.employeeCode]),
      ).toEqual([
        [EJournalIssueCode.PeriodNotOpen, 'NV012'],
        [EJournalIssueCode.PeriodNotOpen, 'NV015'],
        [EJournalIssueCode.PeriodNotOpen, 'NV020'],
      ]);
    });

    const holdImport = (id: string) => (tx: Prisma.TransactionClient) =>
      tx.$queryRaw`SELECT 1 FROM "payroll_imports" WHERE "id" = ${id} FOR UPDATE`;

    it('posts once when two people press the button together (5c)', async () => {
      const draft = await bench.importRows();
      const colleague = payrollApi(
        app,
        await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, [View, Post]),
      );
      const [first, second] = await runInOrder(
        app,
        holdImport(draft.id),
        () => api.post(draft.id, draft.version),
        () => colleague.post(draft.id, draft.version),
      );
      expect(first.status).toBe(200);
      expect([second.status, second.code]).toEqual([409, EApiErrorCode.PayrollImportNotDraft]);
      expect(await bench.creditOf('3341')).toBe(43_945_000);
    });

    it('answers the same to the same press sent again, at once or later', async () => {
      const draft = await bench.importRows();
      const [first, second] = await runInOrder(
        app,
        holdImport(draft.id),
        () => api.post(draft.id, draft.version),
        () => api.post(draft.id, draft.version),
      );
      expect(first.status).toBe(200);
      const answer = postedPayrollImportSchema.parse(first.data);
      expect(answer.postedCount).toBe(3);
      expect(postedPayrollImportSchema.parse(second.data)).toEqual(answer);
      expect(postedPayrollImportSchema.parse((await api.post(draft.id, 0)).data)).toEqual(answer);
      expect(await bench.creditOf('3341')).toBe(43_945_000);
      expect(await bench.auditsOf(EAuditObjectType.PayrollImport, EAuditAction.Post)).toHaveLength(
        1,
      );
    });

    it('takes turns with someone deleting the import', async () => {
      const draft = await bench.importRows();
      const [posted, removed] = await runInOrder(
        app,
        holdImport(draft.id),
        () => api.post(draft.id, draft.version),
        () => api.remove(draft.id, draft.version),
      );
      expect(posted.status).toBe(200);
      expect([removed.status, removed.code]).toEqual([409, EApiErrorCode.PayrollImportNotDraft]);
      expect(await app.prisma.journalEntry.count({ where: { status: 'POSTED' } })).toBe(3);
    });

    it('refuses a version read before', async () => {
      const draft = await bench.importRows();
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
      const draft = await bench.importRows(
        [...codes].reverse().map((code) => ({ ...NV012, code })),
      );
      expect(draft.employeeCount).toBe(5_000);

      const { entryNumbers } = await bench.postImport(draft);
      expect(entryNumbers).toEqual({ first: 'BT-2025-00001', last: 'BT-2025-05000' });
      const posted = await app.prisma.journalEntry.findMany({
        where: { payrollImportId: draft.id, status: 'POSTED' },
        orderBy: { entryNumberSeq: 'asc' },
        select: { documentNumber: true, payrollEmployee: { select: { code: true } } },
      });
      expect(posted.map(({ payrollEmployee }) => payrollEmployee?.code)).toEqual(codes);
      expect(posted.at(-1)?.documentNumber).toBe('PKT-2025-05000');
      expect(await bench.creditOf('3341')).toBe(5_000 * NV012.netPay);

      // Read again a thousand at a time, the entries give the checksum a lock would keep (QT-22 g).
      const { periodId } = await app.prisma.journalEntry.findFirstOrThrow({
        where: { payrollImportId: draft.id },
        select: { periodId: true },
      });
      const locks = app.get(PeriodLockService);
      expect(await locks.recomputeChecksum(app.prisma, books.company.id, periodId)).toBe(
        await locks.computeChecksum(app.prisma, books.company.id, periodId),
      );

      const cancelled = await api.cancel(draft.id, { version: 1, reason: 'Nhầm tệp' });
      expect(cancelled.status).toBe(200);
      expect(await bench.creditOf('3341')).toBe(0);
      expect(await app.prisma.journalEntryRevision.count()).toBe(5_000);
    }, 180_000);
  });

  describe('deleting an import not posted (8.7)', () => {
    it('deletes its drafts and keeps the file, which a document once held must be', async () => {
      const { id, version } = await bench.importRows();
      expect((await api.remove(id, version)).status).toBe(204);
      expect(await app.prisma.payrollImport.count()).toBe(0);
      expect(await app.prisma.journalEntry.count()).toBe(0);
      const [file] = await app.prisma.storedFile.findMany();
      expect(file?.attachedAt).not.toBeNull();
      const kept = await app.get(FileStorageService).read(file?.storageKey ?? '');
      expect(kept.length).toBeGreaterThan(0);
      expect(await bench.auditsOf(EAuditObjectType.PayrollImport, EAuditAction.Delete)).toEqual([
        expect.objectContaining({ objectId: id }),
      ]);
      // Each draft has a line of its own.
      expect(await bench.auditsOf(EAuditObjectType.JournalEntry, EAuditAction.Delete)).toHaveLength(
        3,
      );
      expect((await api.read(id)).status).toBe(404);
      await bench.importRows();
    });

    it('is done for whoever deleted it, and tells anyone else who did (MSG-CHUNG-10)', async () => {
      const { id, version } = await bench.importRows();
      expect((await api.remove(id, version)).status).toBe(204);
      expect((await api.remove(id, version)).status).toBe(204);
      expect(
        await bench.auditsOf(EAuditObjectType.PayrollImport, EAuditAction.Delete),
      ).toHaveLength(1);

      const colleague = payrollApi(
        app,
        await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, [View, Create, Post]),
      );
      const { name } = await app.prisma.user.findUniqueOrThrow({
        where: { id: books.accountant.userId },
      });
      for (const reply of [
        await colleague.post(id, version),
        await colleague.remove(id, version),
      ]) {
        expect([reply.status, reply.code]).toEqual([409, EApiErrorCode.PayrollImportRemoved]);
        expect(mentionsSchema.parse(reply.body).mentions).toEqual([
          '2025-07',
          name,
          CompanyRole.ACCOUNTANT,
          expect.any(String),
        ]);
      }
      expect((await colleague.remove(randomUUID(), 0)).status).toBe(404);
    });

    it('refuses a stale version and a posted import', async () => {
      const draft = await bench.importRows();
      expect((await api.remove(draft.id, 5)).code).toBe(EApiErrorCode.PayrollImportStale);
      await bench.postImport(draft);
      expect((await api.remove(draft.id, 1)).code).toBe(EApiErrorCode.PayrollImportNotDraft);
      expect(await app.prisma.journalEntry.count()).toBe(3);
    });
  });

  describe('cancelling a posted import (8.8)', () => {
    const reason = 'Nhập nhầm tháng';

    it('cancels every entry, empties the books and frees the month', async () => {
      // As long as the box takes: the import, its entries and their revisions all keep it.
      const longest = 'ữ'.repeat(PAYROLL_IMPORT_CANCEL_REASON_MAX_LENGTH);
      const draft = await bench.importRows();
      await bench.postImport(draft);
      const reply = await api.cancel(draft.id, { version: 1, reason: longest });
      expect(reply.status).toBe(200);
      expect(cancelledPayrollImportSchema.parse(reply.data)).toMatchObject({
        status: EPayrollImportStatus.Cancelled,
        version: 2,
        totalAmount: 65_100_000,
        cancelledCount: 3,
      });
      expect(await bench.readImport(draft.id)).toMatchObject({
        cancelledBy: { id: books.accountant.userId },
        cancelReason: longest,
      });
      expect((await bench.entriesOf(draft.id)).map(({ status }) => status)).toEqual([
        EJournalEntryStatus.Cancelled,
        EJournalEntryStatus.Cancelled,
        EJournalEntryStatus.Cancelled,
      ]);
      for (const code of ['3341', '3335', '3383', '6421']) {
        expect(await bench.creditOf(code)).toBe(0);
      }
      const revisions = await app.prisma.journalEntryRevision.findMany();
      expect(revisions).toHaveLength(3);
      expect(await bench.auditsOf(EAuditObjectType.JournalEntry, EAuditAction.Cancel)).toHaveLength(
        3,
      );
      expect(await bench.auditsOf(EAuditObjectType.PayrollImport, EAuditAction.Cancel)).toEqual([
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
      const { entryNumbers, payrollImport } = await bench.postImport(await bench.importRows());
      expect(entryNumbers.first).toBe('BT-2025-00004');
      expect(
        (await bench.entryDetail(await bench.firstEntryId(payrollImport.id))).documentNumber,
      ).toBe('PKT-2025-00004');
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
        (await bench.entriesOf(draft.id))[0]?.employee?.name;
      await rename(record.fullName, 'Tên lúc ghi');
      const draft = await bench.importRows();
      await bench.postImport(draft);
      await rename('Tên lúc ghi', 'Tên về sau');

      expect(await nameInList()).toBe('Tên lúc ghi');
      const entryId = await bench.firstEntryId(draft.id);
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
      const named = (await bench.entryDetail(entryId)).lines.flatMap(
        ({ employee }) => employee ?? [],
      );
      expect(new Set(named.map(({ name }) => name))).toEqual(new Set(['Tên lúc ghi']));
      expect((await api.cancel(draft.id, { version: 1, reason })).status).toBe(200);
      const revision = await app.prisma.journalEntryRevision.findFirstOrThrow({
        where: { journalEntryId: entryId },
      });
      expect(JSON.stringify(revision.before)).toContain('Tên lúc ghi');
      expect(JSON.stringify(revision.before)).not.toContain('Tên về sau');
      expect(await nameInList()).toBe('Tên lúc ghi');
      // A draft of the next import goes by today's name.
      const next = await bench.importRows();
      expect((await bench.entriesOf(next.id))[0]?.employee?.name).toBe('Tên về sau');
    });

    it('P5-T02-S2: passes over the entries reversed or cancelled meanwhile (7a)', async () => {
      const draft = await bench.importRows();
      await bench.postImport(draft);
      const [first, second] = await bench.entriesOf(draft.id);
      await bench.reverseEntry(first?.id ?? '');
      expect((await bench.cancelEntry(second?.id ?? '')).status).toBe(200);

      const reply = await api.cancel(draft.id, { version: 1, reason });
      expect(cancelledPayrollImportSchema.parse(reply.data)).toMatchObject({
        status: EPayrollImportStatus.Cancelled,
        cancelledCount: 1,
      });
      expect((await bench.entriesOf(draft.id)).map(({ status }) => status)).toEqual([
        EJournalEntryStatus.Reversed,
        EJournalEntryStatus.Cancelled,
        EJournalEntryStatus.Cancelled,
      ]);
      const reasons = await app.prisma.journalEntry.findMany({
        where: { payrollImportId: draft.id },
        orderBy: { entryNumberSeq: 'asc' },
        select: { cancelReason: true },
      });
      expect(reasons.map(({ cancelReason }) => cancelReason)).toEqual([
        null,
        'Đảo nhầm bút toán',
        reason,
      ]);
      expect(await bench.creditOf('3341')).toBe(0);
      expect(await bench.compareBalances()).toEqual([]);
    });

    it('takes an entry back from its reversal while it is in force, and no longer once cancelled', async () => {
      const draft = await bench.importRows();
      await bench.postImport(draft);
      const owed = await bench.creditOf('3341');
      const entryId = await bench.firstEntryId(draft.id);

      const undone = await bench.reverseEntry(entryId);
      expect((await bench.cancelEntry(undone.id)).status).toBe(200);
      expect((await bench.entryDetail(entryId)).status).toBe(EJournalEntryStatus.Posted);
      expect(await bench.creditOf('3341')).toBe(owed);

      const reversal = await bench.reverseEntry(entryId);
      expect((await api.cancel(draft.id, { version: 1, reason })).status).toBe(200);
      const blocked = [
        {
          code: EJournalBlockerCode.OriginalImportCancelled,
          severity: 'ERROR',
          params: { entryNumber: 'BT-2025-00001', salaryMonth: '2025-07' },
        },
      ];
      const check = await bench.corrections.check(reversal.id);
      expect(amendCheckSchema.parse(check.data)).toMatchObject({
        amend: { allowed: true, blockers: [] },
        cancel: { allowed: false, blockers: blocked },
      });
      const refuseToCancel = async () => {
        const reply = await bench.cancelEntry(reversal.id);
        expect([reply.status, reply.code]).toEqual([409, EApiErrorCode.JournalEntryAmendBlocked]);
        expect(issuesRefusalSchema.parse(reply.body).details).toEqual(blocked);
      };
      await refuseToCancel();
      expect(await bench.creditOf('3341')).toBe(0);

      // Imported again: what is owed to NV012 is in the books once.
      await bench.postImport(await bench.importRows());
      await refuseToCancel();
      expect((await bench.entryDetail(entryId)).status).toBe(EJournalEntryStatus.Reversed);
      expect(await bench.creditOf('3341')).toBe(owed);
      expect(await bench.compareBalances()).toEqual([]);
    });

    it('P5-T02-S1: is not kept by the statements of a year caught up on (7e)', async () => {
      await app.prisma.fiscalYear.updateMany({
        where: { companyId: books.company.id, year: 2025 },
        data: { fsIssuedOn: toDateColumn('2026-03-20') },
      });
      const draft = await bench.importRows();
      await bench.postImport(draft);
      expect((await api.cancel(draft.id, { version: 1, reason })).status).toBe(200);
      expect(await bench.creditOf('3341')).toBe(0);
    });

    it('answers the same to the same press sent again, and to nobody else', async () => {
      const draft = await bench.importRows();
      await bench.postImport(draft);
      const first = await api.cancel(draft.id, { version: 1, reason });
      const answer = cancelledPayrollImportSchema.parse(first.data);
      const again = await api.cancel(draft.id, { version: 1, reason });
      expect(cancelledPayrollImportSchema.parse(again.data)).toEqual(answer);
      expect(
        await bench.auditsOf(EAuditObjectType.PayrollImport, EAuditAction.Cancel),
      ).toHaveLength(1);

      const other = await api.cancel(draft.id, { version: 1, reason: 'Nhầm tệp' });
      expect([other.status, other.code]).toEqual([409, EApiErrorCode.PayrollImportNotPosted]);
      const colleague = payrollApi(
        app,
        await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, [View, AmendPosted]),
      );
      expect((await colleague.cancel(draft.id, { version: 1, reason })).code).toBe(
        EApiErrorCode.PayrollImportNotPosted,
      );
    });

    it('is blocked by a locked period, said once (7c)', async () => {
      const draft = await bench.importRows();
      await bench.postImport(draft);
      await bench.lockJuly();
      const reply = await api.cancel(draft.id, { version: 1, reason });
      expect(reply.code).toBe(EApiErrorCode.PayrollImportCancelBlocked);
      expect(
        issuesRefusalSchema
          .parse(reply.body)
          .details.map(({ code, entryId, params }) => [code, entryId, params]),
      ).toEqual([[EJournalBlockerCode.PeriodLocked, undefined, { period: '2025-07' }]]);
      expect((await bench.readImport(draft.id)).status).toBe(EPayrollImportStatus.Posted);
    });

    it('asks why, for a posted import read as it is', async () => {
      const draft = await bench.importRows();
      expect((await api.cancel(draft.id, { version: 0, reason })).code).toBe(
        EApiErrorCode.PayrollImportNotPosted,
      );
      await bench.postImport(draft);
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
      const draft = await bench.importRows([NV012, NV015]);
      await bench.postImport(draft);
      const [first, last] = await bench.entriesOf(draft.id);
      expect((await bench.cancelEntry(first?.id ?? '', reason)).status).toBe(200);
      expect((await bench.readImport(draft.id)).status).toBe(EPayrollImportStatus.Posted);
      expect((await bench.cancelEntry(last?.id ?? '', reason)).status).toBe(200);
      expect(await bench.readImport(draft.id)).toMatchObject({
        status: EPayrollImportStatus.Cancelled,
        cancelReason: reason,
        version: 2,
      });
      expect(
        await bench.auditsOf(EAuditObjectType.PayrollImport, EAuditAction.Cancel),
      ).toHaveLength(1);
      await bench.importRows();
    });

    it('takes turns with an entry cancelled on its own at the same time', async () => {
      const draft = await bench.importRows([NV012]);
      await bench.postImport(draft);
      const entryId = await bench.firstEntryId(draft.id);
      const { version } = await bench.entryDetail(entryId);
      const [single, whole] = await runInOrder(
        app,
        (tx) =>
          tx.$queryRaw`SELECT 1 FROM "ledger_states" WHERE "companyId" = ${books.company.id} FOR UPDATE`,
        () => bench.corrections.cancel(entryId, { version, reason }),
        () => api.cancel(draft.id, { version: 1, reason: 'Nhầm tệp' }),
      );
      expect(single.status).toBe(200);
      expect(whole.code).toBe(EApiErrorCode.PayrollImportNotPosted);
      expect(await bench.creditOf('3341')).toBe(0);
    });
  });

  describe('who sees and does what', () => {
    it('hides whose pay it is and how much from someone who only views (QT-59 d)', async () => {
      const { id } = await bench.importRows([
        { ...NV012, account: '154', department: 'KTX' },
        { ...NV015, department: null },
        { ...NV020, netPay: 1 },
      ]);
      const viewer = payrollApi(
        app,
        await registerClerk(app, books.company, CompanyRole.REPORT_VIEWER, [View]),
      );
      const detail = payrollImportDetailSchema.parse((await viewer.read(id)).data);
      expect(detail).toMatchObject({
        employeeCount: 2,
        totalAmount: null,
        columnTotals: null,
        entryTotals: null,
        payrollMasked: true,
        // 1a: who was left out and why, without the amounts.
        skipped: [
          {
            lineNo: 4,
            employeeCode: 'NV020',
            reasons: [{ code: EPayrollImportSkipReason.NetPayMismatch, field: 'netPay' }],
          },
        ],
      });
      expect(JSON.stringify(detail.skipped)).not.toContain('10740000');
      // Each leads to one person's pay: neither whose it is nor the department of the file.
      expect(
        detail.marks.map(({ lineNo, employeeCode, code, params }) => [
          lineNo,
          employeeCode,
          code,
          params,
        ]),
      ).toEqual([
        [2, null, EPayrollImportMarkCode.DepartmentInvalid, {}],
        [3, null, EPayrollImportMarkCode.DepartmentRequired, { accountCode: '6421' }],
      ]);
      const entries = payrollImportEntrySchema.array().parse((await viewer.entries(id)).data);
      expect(entries).toHaveLength(2);
      for (const entry of entries) {
        expect(entry).toMatchObject({
          employee: null,
          // The one an import writes names nobody.
          description: 'Lương tháng 07/2025',
          amounts: null,
          totalAmount: null,
          payrollMasked: true,
        });
      }
    });

    it('asks for the cell of each step', async () => {
      const draft = await bench.importRows();
      const viewer = payrollApi(
        app,
        await registerClerk(app, books.company, CompanyRole.REPORT_VIEWER, [View]),
      );
      const replies = [
        await viewer.create(JULY),
        await viewer.post(draft.id, 0),
        await viewer.remove(draft.id, 0),
        await viewer.cancel(draft.id, { version: 0, reason: 'x' }),
        await viewer.errorRows(draft.id),
        await viewer.dismissMark(draft.id, await bench.firstEntryId(draft.id)),
      ];
      expect(replies.map(({ status }) => status)).toEqual([403, 403, 403, 403, 403, 403]);
      expect((await viewer.download('template')).status).toBe(403);
    });

    it('tells nothing of an import of another company', async () => {
      const { id } = await bench.importRows();
      const other = await createCompany(app);
      const stranger = await registerClerk(app, other, CompanyRole.CHIEF_ACCOUNTANT, [
        View,
        Create,
        Update,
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
        await theirs.post(id, 0),
        await theirs.errorRows(id),
        await theirs.dismissMark(id, await bench.firstEntryId(id)),
      ];
      expect(replies.map(({ status }) => status)).toEqual([404, 404, 404, 404, 404, 404, 404]);
      expect((await theirs.download(`${id}/file`)).status).toBe(404);
    });
  });
});
