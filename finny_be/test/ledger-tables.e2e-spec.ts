import { randomUUID } from 'node:crypto';
import {
  ECashFlowClassification,
  ECashFlowDirection,
  ECashFlowIndicatorSource,
  EDiscrepancyField,
  EDiscrepancyResolution,
  EDiscrepancyStatus,
  EDocumentNumberSource,
  EJournalAttachmentPurpose,
  EJournalEntryInputMode,
  EJournalEntryKind,
  EJournalEntryOrigin,
  EJournalEntryStatus,
  EJournalRevisionKind,
  EMisaExportSheet,
  EPayrollImportMarkCode,
  EPayrollImportSkipReason,
  EPayrollImportStatus,
  EReconciliationRunKind,
  EReconciliationRunStatus,
  EStoredFilePurpose,
  IWorkingCompany,
} from '@finny/shared';
import {
  Account,
  AccountingPeriod,
  Employee,
  FiscalYear,
  JournalEntry,
  JournalEntryLine,
  Partner,
  PayrollImport,
  Prisma,
  StoredFile,
  User,
  VoucherType,
} from '@prisma/client';
import { createCompany, createUser } from './support/actors';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';

/**
 * Voucher types, currencies and report lines survive the reset of the database: the rows of this
 * file carry this prefix and are removed by it.
 */
const OWN = 'ZT';
const CURRENCY = `${OWN}V`;

const day = (iso: string): Date => new Date(`${iso}T00:00:00.000Z`);

const POSTING_DATE = day('2027-01-12');
const AMOUNT = 1_000_000;
const CHECKSUM = 'a'.repeat(64);

interface IBooks {
  company: IWorkingCompany;
  year: FiscalYear;
  period: AccountingPeriod;
}

type TEntryData = Prisma.JournalEntryUncheckedCreateInput;
type TLineData = Prisma.JournalEntryLineUncheckedCreateInput;

/**
 * The rules of the FIN-13 tables that the database keeps by itself, whatever the code above it
 * does: each one refuses what it is there for and lets the rest through. Rows are written straight
 * through Prisma, since no service of the journal exists yet.
 */
describe('FIN-13: what the database refuses in the tables of the ledger', () => {
  let app: ITestApp;
  let user: User;
  let books: IBooks;
  /** 6427 and 1111. */
  let expense: Account;
  let cash: Account;
  let voucherType: VoucherType;
  let serial: number;

  const dropOwnCatalogues = async (): Promise<void> => {
    await app.prisma.voucherType.deleteMany({ where: { code: { startsWith: OWN } } });
    await app.prisma.currency.deleteMany({ where: { code: { startsWith: OWN } } });
    await app.prisma.reportLine.deleteMany({ where: { code: { startsWith: OWN } } });
  };

  /** A company with its fiscal year 2027 and the period of January. */
  const openBooks = async (): Promise<IBooks> => {
    const company = await createCompany(app);
    const year = await app.prisma.fiscalYear.create({
      data: {
        companyId: company.id,
        year: 2027,
        startDate: day('2027-01-01'),
        endDate: day('2027-12-31'),
      },
    });
    const period = await app.prisma.accountingPeriod.create({
      data: {
        companyId: company.id,
        fiscalYearId: year.id,
        number: 1,
        startDate: day('2027-01-01'),
        endDate: day('2027-01-31'),
      },
    });
    return { company, year, period };
  };

  const draft = (over: Partial<TEntryData> = {}, of: IBooks = books): TEntryData => ({
    companyId: of.company.id,
    status: EJournalEntryStatus.Draft,
    kind: EJournalEntryKind.Normal,
    origin: EJournalEntryOrigin.Manual,
    postingDate: POSTING_DATE,
    fiscalYearId: of.year.id,
    periodId: of.period.id,
    documentNumberSource: EDocumentNumberSource.System,
    inputMode: EJournalEntryInputMode.Line,
    currencyCode: CURRENCY,
    totalAmount: AMOUNT,
    createdById: user.id,
    updatedById: user.id,
    ...over,
  });

  /** What posting writes on a draft: its number, its document, who posted it, its checksum. */
  const posting = () => {
    serial += 1;
    const number = String(serial).padStart(5, '0');
    return {
      status: EJournalEntryStatus.Posted,
      entryNumber: `BT-2027-${number}`,
      entryNumberSeq: serial,
      postedById: user.id,
      postedAt: new Date(),
      checksum: CHECKSUM,
      checksumVersion: 1,
      documentTypeId: voucherType.id,
      documentNumber: `PKT-2027-${number}`,
      documentDate: POSTING_DATE,
      documentCycleKey: '2027',
    };
  };

  /** An entry as posting leaves it. */
  const posted = (over: Partial<TEntryData> = {}, of: IBooks = books): TEntryData =>
    draft({ ...posting(), ...over }, of);

  const lineOf = (
    entry: Pick<JournalEntry, 'id' | 'companyId' | 'postingDate'>,
    lineNo: number,
    accountId: string,
    rest: Partial<TLineData>,
  ): TLineData => ({
    journalEntryId: entry.id,
    companyId: entry.companyId,
    postingDate: entry.postingDate,
    lineNo,
    accountId,
    contraAccountText: '',
    ...rest,
  });

  /** The entry with its two lines, in one transaction: Nợ 6427, Có 1111. */
  const save = (data: TEntryData, credit: number = AMOUNT): Promise<JournalEntry> =>
    app.prisma.$transaction(async (tx) => {
      const entry = await tx.journalEntry.create({ data });
      await tx.journalEntryLine.createMany({
        data: [
          lineOf(entry, 1, expense.id, { debit: AMOUNT }),
          lineOf(entry, 2, cash.id, { credit }),
        ],
      });
      return entry;
    });

  const add = (data: TEntryData): Promise<JournalEntry> => app.prisma.journalEntry.create({ data });

  const linesOf = (entryId: string): Promise<JournalEntryLine[]> =>
    app.prisma.journalEntryLine.findMany({
      where: { journalEntryId: entryId },
      orderBy: { lineNo: 'asc' },
    });

  /** The two lines `save` wrote: the debit, then the credit. */
  const pairOf = async (entryId: string): Promise<[JournalEntryLine, JournalEntryLine]> => {
    const [debit, credit] = await linesOf(entryId);
    if (!debit || !credit) {
      throw new Error(`entry ${entryId} has no pair of lines`);
    }
    return [debit, credit];
  };

  const storeFile = (
    data: Partial<Prisma.StoredFileUncheckedCreateInput> = {},
  ): Promise<StoredFile> =>
    app.prisma.storedFile.create({
      data: {
        storageKey: randomUUID(),
        fileName: 'chung-tu.pdf',
        contentType: 'application/pdf',
        sizeBytes: 1024,
        uploadedById: user.id,
        ...data,
      },
    });

  const addPayrollImport = async (salaryMonth: string): Promise<PayrollImport> =>
    app.prisma.payrollImport.create({
      data: {
        companyId: books.company.id,
        salaryMonth: day(salaryMonth),
        status: EPayrollImportStatus.Draft,
        storedFileId: (await storeFile()).id,
        rowCount: 1,
        employeeCount: 1,
        columnTotals: {},
        createdById: user.id,
      },
    });

  const hire = async (companyId: string): Promise<Employee> => {
    const code = randomUUID().slice(0, 8);
    const department = await app.prisma.department.create({
      data: { companyId, code, name: `Department ${code}` },
    });
    return app.prisma.employee.create({
      data: { companyId, code, fullName: 'Test Employee', departmentId: department.id },
    });
  };

  const addPartner = (): Promise<Partner> =>
    app.prisma.partner.create({
      data: {
        code: `DT${randomUUID().slice(0, 8)}`,
        name: 'Công ty Thử Nghiệm',
        isSupplier: true,
        isForeign: true,
        createdById: user.id,
        updatedById: user.id,
      },
    });

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    await dropOwnCatalogues();
    serial = 0;
    user = await createUser(app);
    books = await openBooks();
    await app.prisma.currency.create({ data: { code: CURRENCY, name: 'Đồng thử', decimals: 0 } });
    voucherType = await app.prisma.voucherType.create({
      data: { code: `${OWN}-PKT`, name: 'Phiếu kế toán', retention: 'TEN_YEARS' },
    });
    const account = { level: 1, balanceNature: 'DEBIT' } as const;
    expense = await app.prisma.account.create({
      data: { ...account, code: '6427', name: 'Chi phí dịch vụ mua ngoài', type: 'EXPENSE' },
    });
    cash = await app.prisma.account.create({
      data: { ...account, code: '1111', name: 'Tiền Việt Nam', type: 'ASSET' },
    });
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await dropOwnCatalogues();
    await app.close();
  });

  describe('journal_entries', () => {
    it('keeps a draft without a number, and a posted entry with all that posting gives it', async () => {
      await expect(save(draft())).resolves.toMatchObject({ entryNumber: null });
      await expect(save(posted())).resolves.toMatchObject({ entryNumber: 'BT-2027-00001' });

      await expect(add(draft({ entryNumber: 'BT-2027-00009', entryNumberSeq: 9 }))).rejects.toThrow(
        /journal_entries_status_check/,
      );
      for (const missing of [
        { entryNumberSeq: null },
        { postedById: null },
        { postedAt: null },
        { checksum: null },
        { checksumVersion: null },
        { documentTypeId: null },
        { documentNumber: null },
        { documentDate: null },
        { documentCycleKey: null },
      ]) {
        await expect(add(posted(missing))).rejects.toThrow(/journal_entries_status_check/);
      }
    });

    it('takes a total and a rate above zero only', async () => {
      await expect(add(draft({ totalAmount: 0 }))).rejects.toThrow(/journal_entries_amounts_check/);
      await expect(add(draft({ exchangeRate: 0 }))).rejects.toThrow(
        /journal_entries_amounts_check/,
      );

      await expect(add(draft({ totalAmount: 1, exchangeRate: 25_400.5 }))).resolves.toBeDefined();
    });

    it('gives each number once per company and fiscal year', async () => {
      const other = await openBooks();
      await add(posted({ entryNumberSeq: 7, entryNumber: 'BT-2027-00007' }));

      await expect(
        add(posted({ entryNumberSeq: 7, entryNumber: 'BT-2027-00070' })),
      ).rejects.toThrow(/Unique constraint failed.*entryNumberSeq/s);
      await expect(
        add(posted({ entryNumberSeq: 70, entryNumber: 'BT-2027-00007' })),
      ).rejects.toThrow(/Unique constraint failed.*entryNumber/s);

      await expect(
        add(posted({ entryNumberSeq: 7, entryNumber: 'BT-2027-00007' }, other)),
      ).resolves.toBeDefined();
    });

    it('P1-S3.3 ties a reversal to the entry it undoes, one in force at a time, in the same company', async () => {
      const original = await add(posted());
      const reversal = {
        kind: EJournalEntryKind.Reversal,
        reversesEntryId: original.id,
        reversalBasis: 'Ghi nhầm tài khoản',
      };

      await expect(add(posted({ kind: EJournalEntryKind.Reversal }))).rejects.toThrow(
        /journal_entries_reversal_check/,
      );
      await expect(add(posted({ reversesEntryId: original.id }))).rejects.toThrow(
        /journal_entries_reversal_check/,
      );
      await expect(add(posted({ ...reversal, reversalBasis: null }))).rejects.toThrow(
        /journal_entries_reversal_check/,
      );
      await expect(add(posted({ ...reversal, documentDate: day('2027-01-13') }))).rejects.toThrow(
        /journal_entries_reversal_check/,
      );
      const id = randomUUID();
      await expect(add(posted({ ...reversal, id, reversesEntryId: id }))).rejects.toThrow(
        /journal_entries_not_own_reversal_check/,
      );
      await expect(add(posted(reversal, await openBooks()))).rejects.toThrow(
        /journal_entries_reversesEntryId_companyId_fkey/,
      );

      const first = await add(posted(reversal));
      expect(first).toMatchObject({ reversesEntryId: original.id });
      const again = /Unique constraint failed.*reversesEntryId/s;
      await expect(add(posted(reversal))).rejects.toThrow(again);
      await expect(add(draft({ ...reversal, documentDate: POSTING_DATE }))).rejects.toThrow(again);

      // Cancelled, the first gave the entry back: it can be reversed again.
      await app.prisma.journalEntry.update({
        where: { id: first.id },
        data: {
          status: EJournalEntryStatus.Cancelled,
          cancelledAt: new Date(),
          cancelReason: 'Lập nhầm',
        },
      });
      await expect(add(posted(reversal))).resolves.toMatchObject({ reversesEntryId: original.id });
      await expect(add(posted(reversal))).rejects.toThrow(again);
    });

    it('keeps when and why with a cancelled entry, and with no other', async () => {
      const cancellation = { cancelledAt: new Date(), cancelReason: 'Lập trùng' };
      const entry = await add(posted());

      await expect(
        add(posted({ status: EJournalEntryStatus.Cancelled, cancelledAt: new Date() })),
      ).rejects.toThrow(/journal_entries_cancelled_check/);
      await expect(
        add(posted({ status: EJournalEntryStatus.Cancelled, cancelReason: 'Lập trùng' })),
      ).rejects.toThrow(/journal_entries_cancelled_check/);
      await expect(add(posted(cancellation))).rejects.toThrow(/journal_entries_cancelled_check/);

      await expect(
        app.prisma.journalEntry.update({
          where: { id: entry.id },
          data: { status: EJournalEntryStatus.Cancelled, cancelledById: user.id, ...cancellation },
        }),
      ).resolves.toMatchObject({ status: EJournalEntryStatus.Cancelled });
    });

    it('fills the columns of an origin for that origin alone', async () => {
      const payrollImport = await addPayrollImport('2026-11-01');
      const employee = await hire(books.company.id);
      const ofPayroll = {
        origin: EJournalEntryOrigin.PayrollImport,
        payrollImportId: payrollImport.id,
        payrollEmployeeId: employee.id,
      };
      const ofSource = {
        origin: EJournalEntryOrigin.SourceDocument,
        sourceModule: 'FIN-05',
        sourceDocumentType: 'PAYMENT_VOUCHER',
        sourceDocumentId: randomUUID(),
        sourceEvent: 'POST',
      };

      await expect(add(draft({ origin: EJournalEntryOrigin.PayrollImport }))).rejects.toThrow(
        /journal_entries_origin_check/,
      );
      await expect(add(draft({ payrollImportId: payrollImport.id }))).rejects.toThrow(
        /journal_entries_origin_check/,
      );
      await expect(add(draft({ ...ofPayroll, payrollEmployeeId: null }))).rejects.toThrow(
        /journal_entries_origin_check/,
      );
      await expect(add(draft({ origin: EJournalEntryOrigin.SourceDocument }))).rejects.toThrow(
        /journal_entries_origin_check/,
      );
      await expect(add(draft({ ...ofSource, origin: EJournalEntryOrigin.Manual }))).rejects.toThrow(
        /journal_entries_origin_check/,
      );
      await expect(add(draft({ payrollMonth: day('2026-11-01') }))).rejects.toThrow(
        /journal_entries_payroll_month_check/,
      );
      await expect(add(draft({ sourceModule: 'FIN-05' }))).rejects.toThrow(
        /journal_entries_source_document_check/,
      );
      await expect(add(draft({ ...ofSource, sourceEvent: null }))).rejects.toThrow(
        /journal_entries_source_document_check/,
      );

      await expect(add(draft(ofPayroll))).resolves.toBeDefined();
      await expect(add(draft(ofPayroll))).rejects.toThrow(
        /Unique constraint failed.*payrollImportId.*payrollEmployeeId/s,
      );
      await expect(add(draft(ofSource))).resolves.toBeDefined();
    });

    it('gives what is made from a payroll entry the month of that pay, and nothing else one (QT-59 d)', async () => {
      const month = day('2026-11-01');
      const pay = await add(
        draft({
          origin: EJournalEntryOrigin.PayrollImport,
          payrollImportId: (await addPayrollImport('2026-11-01')).id,
          payrollEmployeeId: (await hire(books.company.id)).id,
        }),
      );
      const byHand = await add(draft());

      // Written by a backend that says nothing of it: the one before a rollback does not.
      const copy = await add(draft({ copiedFromEntryId: pay.id }));
      const copyOfCopy = await add(draft({ copiedFromEntryId: copy.id }));
      const other = await add(draft({ copiedFromEntryId: byHand.id }));
      expect(
        [pay, copy, copyOfCopy, byHand, other].map(({ payrollSourceMonth }) => payrollSourceMonth),
      ).toEqual([null, month, month, null, null]);

      await expect(add(draft({ payrollSourceMonth: month }))).rejects.toThrow(
        /journal_entries_payroll_source_check/,
      );
    });

    it('uses a document number the system gave once among the entries made by hand in the books', async () => {
      const number = { documentNumber: 'PKT-2027-00007' };
      const typed = { ...number, documentNumberSource: EDocumentNumberSource.Manual };
      const taken = /Unique constraint failed.*documentNumber/s;
      const given = await add(posted(number));

      await expect(add(posted(number))).rejects.toThrow(taken);

      // A draft, another numbering cycle and another company do not meet it.
      await expect(
        add(draft({ ...number, documentTypeId: voucherType.id, documentCycleKey: '2027' })),
      ).resolves.toBeDefined();
      await expect(add(posted({ ...number, documentCycleKey: '2028' }))).resolves.toBeDefined();
      await expect(add(posted(number, await openBooks()))).resolves.toBeDefined();

      // Nor does a typed one, which entries of different partners share: the backend checks it.
      await expect(add(posted(typed))).resolves.toBeDefined();
      await expect(add(posted(typed))).resolves.toBeDefined();

      // The number stays taken after its entry is reversed.
      await app.prisma.journalEntry.update({
        where: { id: given.id },
        data: { status: EJournalEntryStatus.Reversed },
      });
      await expect(add(posted(number))).rejects.toThrow(taken);
    });

    it('QT-18 keeps one entry in force per posting run of a source voucher', async () => {
      const source = {
        origin: EJournalEntryOrigin.SourceDocument,
        sourceModule: 'FIN-05',
        sourceDocumentType: 'PAYMENT_VOUCHER',
        sourceDocumentId: randomUUID(),
        sourceEvent: 'POST',
      };
      const again = /Unique constraint failed.*sourceDocumentId/s;
      const first = await add(posted(source));

      await expect(add(posted(source))).rejects.toThrow(again);
      await expect(add(draft(source))).rejects.toThrow(again);

      // Another run of the same voucher, and the reversal of the entry, are not the entry again.
      await expect(add(posted({ ...source, sourceEventKey: 'run-2' }))).resolves.toBeDefined();
      await app.prisma.journalEntry.update({
        where: { id: first.id },
        data: { status: EJournalEntryStatus.Reversed },
      });
      await expect(
        add(
          posted({
            ...source,
            kind: EJournalEntryKind.Reversal,
            reversesEntryId: first.id,
            reversalBasis: 'Chứng từ gốc bị hủy',
          }),
        ),
      ).resolves.toBeDefined();
      await expect(add(posted(source))).resolves.toBeDefined();
    });

    it('P1-S3.2 never deletes a numbered entry and moves its status one way only', async () => {
      const entry = await save(posted());
      const change = (data: Prisma.JournalEntryUncheckedUpdateInput) =>
        app.prisma.journalEntry.update({ where: { id: entry.id }, data });

      await expect(app.prisma.journalEntry.delete({ where: { id: entry.id } })).rejects.toThrow(
        /BT-2027-00001 is numbered and cannot be deleted/,
      );
      await expect(
        app.prisma.$executeRaw`DELETE FROM "journal_entries" WHERE "id" = ${entry.id}`,
      ).rejects.toThrow(/is numbered and cannot be deleted/);
      await expect(
        change({ status: EJournalEntryStatus.Draft, entryNumber: null, entryNumberSeq: null }),
      ).rejects.toThrow(/the status cannot go from POSTED to DRAFT/);

      await expect(change({ status: EJournalEntryStatus.Reversed })).resolves.toMatchObject({
        status: EJournalEntryStatus.Reversed,
      });
      const cancellation = {
        status: EJournalEntryStatus.Cancelled,
        cancelledAt: new Date(),
        cancelReason: 'Lập trùng',
      };
      await expect(change(cancellation)).rejects.toThrow(
        /the status cannot go from REVERSED to CANCELLED/,
      );
      await expect(app.prisma.journalEntry.count()).resolves.toBe(1);
      await change({ status: EJournalEntryStatus.Posted });
      await change(cancellation);
      for (const status of [EJournalEntryStatus.Posted, EJournalEntryStatus.Reversed]) {
        await expect(change({ status })).rejects.toThrow(/the status cannot go from CANCELLED to/);
      }
    });

    it('gives a reversed entry back to the books only once its reversal is cancelled', async () => {
      const original = await save(posted());
      const reversal = await save(
        posted({
          kind: EJournalEntryKind.Reversal,
          reversesEntryId: original.id,
          reversalBasis: 'Ghi nhầm tài khoản',
        }),
      );
      const move = (id: string, data: Prisma.JournalEntryUncheckedUpdateInput) =>
        app.prisma.journalEntry.update({ where: { id }, data });
      const restore = () => move(original.id, { status: EJournalEntryStatus.Posted });
      await move(original.id, { status: EJournalEntryStatus.Reversed });

      await expect(restore()).rejects.toThrow(/still has its reversal/);
      await move(reversal.id, {
        status: EJournalEntryStatus.Cancelled,
        cancelledAt: new Date(),
        cancelReason: 'Lập nhầm',
      });

      await expect(restore()).resolves.toMatchObject({ status: EJournalEntryStatus.Posted });
    });

    it('lets a draft be posted or deleted, and nothing else', async () => {
      const kept = await save(draft());
      const gone = await save(draft());

      await expect(
        app.prisma.journalEntry.update({
          where: { id: kept.id },
          data: { status: EJournalEntryStatus.Reversed },
        }),
      ).rejects.toThrow(/the status cannot go from DRAFT to REVERSED/);

      await app.prisma.journalEntry.delete({ where: { id: gone.id } });
      await expect(linesOf(gone.id)).resolves.toHaveLength(0);
      await expect(
        app.prisma.journalEntry.update({ where: { id: kept.id }, data: posting() }),
      ).resolves.toMatchObject({
        status: EJournalEntryStatus.Posted,
        entryNumber: 'BT-2027-00001',
      });
    });

    it('keeps what identifies an entry once it has left draft; the rest may be amended', async () => {
      const other = await openBooks();
      const entry = await save(posted());
      const change = (data: Prisma.JournalEntryUncheckedUpdateInput) =>
        app.prisma.journalEntry.update({ where: { id: entry.id }, data });

      for (const [column, data] of [
        ['entryNumber', { entryNumber: 'BT-2027-00099' }],
        ['entryNumberSeq', { entryNumberSeq: 99 }],
        ['documentNumber', { documentNumber: 'PKT-2027-00099' }],
        ['documentNumberSource', { documentNumberSource: EDocumentNumberSource.Manual }],
        ['documentCycleKey', { documentCycleKey: '2028' }],
        ['documentTypeId', { documentTypeId: null }],
        ['kind', { kind: EJournalEntryKind.Closing }],
        ['fiscalYearId', { fiscalYearId: other.year.id }],
      ] as const) {
        await expect(change(data)).rejects.toThrow(
          new RegExp(`journal_entries: ${column} cannot change once the entry has left draft`),
        );
      }
      await expect(
        change({ entryNumber: 'BT-2027-00099', documentNumber: 'PKT-2027-00099' }),
      ).rejects.toThrow(/journal_entries: entryNumber, documentNumber cannot change/);

      // An amendment (QT-29): the description, the date, the total; the lines follow the date.
      await expect(
        change({
          description: 'Thuê văn phòng tháng 1',
          postingDate: day('2027-01-20'),
          documentDate: day('2027-01-20'),
          revisionCount: { increment: 1 },
          version: { increment: 1 },
        }),
      ).resolves.toMatchObject({ revisionCount: 1 });
      await expect(linesOf(entry.id)).resolves.toMatchObject([
        { lineNo: 1, postingDate: day('2027-01-20') },
        { lineNo: 2, postingDate: day('2027-01-20') },
      ]);
    });

    it('refuses to be emptied, also by a table it points to', async () => {
      await save(posted());

      await expect(
        app.prisma.$executeRaw`TRUNCATE TABLE "journal_entries" CASCADE`,
      ).rejects.toThrow(/journal_entries: TRUNCATE is not allowed/);
      // The fiscal years take along the periods, the entries and what points to those.
      await expect(app.prisma.$executeRaw`TRUNCATE TABLE "fiscal_years" CASCADE`).rejects.toThrow(
        /TRUNCATE is not allowed/,
      );

      await expect(app.prisma.journalEntry.count()).resolves.toBe(1);
    });
  });

  describe('journal_entry_lines', () => {
    it('P1-S3.1 saves a balanced draft and refuses, at the commit, the change that unbalances it', async () => {
      const entry = await save(draft());
      const [debit, credit] = await pairOf(entry.id);
      const setCredit = (amount: number) =>
        app.prisma.journalEntryLine.update({ where: { id: credit.id }, data: { credit: amount } });

      await expect(setCredit(900_000)).rejects.toThrow(
        /is not balanced, debit 1000000 and credit 900000/,
      );
      await expect(save(draft(), 900_000)).rejects.toThrow(/is not balanced/);
      await expect(app.prisma.journalEntryLine.delete({ where: { id: debit.id } })).rejects.toThrow(
        /is not balanced, debit 0 and credit 1000000/,
      );
      await expect(
        app.prisma.journalEntryLine.create({
          data: lineOf(entry, 3, expense.id, { debit: 50_000 }),
        }),
      ).rejects.toThrow(/is not balanced/);
      await expect(linesOf(entry.id)).resolves.toMatchObject([
        { debit: new Prisma.Decimal(AMOUNT) },
        { credit: new Prisma.Decimal(AMOUNT) },
      ]);

      // Unbalanced between two statements, balanced at the commit.
      await app.prisma.$transaction([
        app.prisma.journalEntryLine.update({ where: { id: debit.id }, data: { debit: 900_000 } }),
        setCredit(900_000),
      ]);
      await expect(linesOf(entry.id)).resolves.toMatchObject([
        { debit: new Prisma.Decimal(900_000) },
        { credit: new Prisma.Decimal(900_000) },
      ]);
    });

    it('answers inside the transaction when the write asks for the checks before its commit', async () => {
      const entry = await save(draft());
      let reachedTheEnd = false;

      await expect(
        app.prisma.$transaction(async (tx) => {
          await tx.journalEntryLine.updateMany({
            where: { journalEntryId: entry.id, lineNo: 2 },
            data: { credit: 900_000 },
          });
          await tx.$executeRaw`SET CONSTRAINTS ALL IMMEDIATE`;
          reachedTheEnd = true;
        }),
      ).rejects.toThrow(/is not balanced/);

      expect(reachedTheEnd).toBe(false);
    });

    it('checks the balance again when the status changes, whatever the lines went through', async () => {
      const entry = await add(draft());
      // Lines that got in without the check of the lines, as a statement run by hand could.
      await app.prisma.$transaction([
        app.prisma
          .$executeRaw`ALTER TABLE "journal_entry_lines" DISABLE TRIGGER "journal_entry_lines_balanced"`,
        app.prisma.journalEntryLine.createMany({
          data: [
            lineOf(entry, 1, expense.id, { debit: AMOUNT }),
            lineOf(entry, 2, cash.id, { credit: 900_000 }),
          ],
        }),
        app.prisma
          .$executeRaw`ALTER TABLE "journal_entry_lines" ENABLE TRIGGER "journal_entry_lines_balanced"`,
      ]);

      await expect(
        app.prisma.journalEntry.update({ where: { id: entry.id }, data: posting() }),
      ).rejects.toThrow(/is not balanced, debit 1000000 and credit 900000/);

      await expect(
        app.prisma.journalEntry.findUniqueOrThrow({ where: { id: entry.id } }),
      ).resolves.toMatchObject({ status: EJournalEntryStatus.Draft });
    });

    it('QT-04 takes a line that is a debit or a credit, never both and never neither', async () => {
      const entry = await save(draft());
      const third = (rest: Partial<TLineData>) =>
        app.prisma.journalEntryLine.create({ data: lineOf(entry, 3, expense.id, rest) });

      await expect(third({ debit: 100, credit: 100 })).rejects.toThrow(
        /journal_entry_lines_one_side_check/,
      );
      await expect(third({})).rejects.toThrow(/journal_entry_lines_one_side_check/);
      await expect(third({ debit: -100 })).rejects.toThrow(/journal_entry_lines_one_side_check/);
      await expect(third({ debit: 100, credit: -100 })).rejects.toThrow(
        /journal_entry_lines_one_side_check/,
      );
      await expect(third({ debit: 100, foreignAmount: -1 })).rejects.toThrow(
        /journal_entry_lines_foreignAmount_check/,
      );

      // A revaluation line carries no foreign amount (QT-15 h): 0 is a value.
      await expect(
        app.prisma.journalEntryLine.updateMany({
          where: { journalEntryId: entry.id },
          data: { foreignAmount: 0 },
        }),
      ).resolves.toEqual({ count: 2 });
    });

    it('checks the line numbers at the end of the transaction: lines swap places, none is twice', async () => {
      const entry = await save(draft());
      const [first, second] = await pairOf(entry.id);
      const renumber = (id: string, lineNo: number) =>
        app.prisma.journalEntryLine.update({ where: { id }, data: { lineNo } });

      await expect(renumber(second.id, 1)).rejects.toThrow(
        /journal_entry_lines_journalEntryId_lineNo_key|Unique constraint failed.*lineNo/s,
      );

      await app.prisma.$transaction([renumber(first.id, 2), renumber(second.id, 1)]);
      await expect(linesOf(entry.id)).resolves.toMatchObject([
        { id: second.id, lineNo: 1 },
        { id: first.id, lineNo: 2 },
      ]);
    });

    it('keeps a line in the company and on the date of its entry, with people of that company', async () => {
      const other = await openBooks();
      const entry = await save(draft());
      const [line] = await pairOf(entry.id);
      const third = (rest: Partial<TLineData>) =>
        app.prisma.journalEntryLine.create({
          data: lineOf(entry, 3, expense.id, { debit: 100, ...rest }),
        });
      const assign = (data: Prisma.JournalEntryLineUncheckedUpdateInput) =>
        app.prisma.journalEntryLine.update({ where: { id: line.id }, data });
      const [own, foreign] = [await hire(books.company.id), await hire(other.company.id)];

      await expect(third({ companyId: other.company.id })).rejects.toThrow(
        /journal_entry_lines_journalEntryId_companyId_postingDate_fkey/,
      );
      await expect(third({ postingDate: day('2027-01-13') })).rejects.toThrow(
        /journal_entry_lines_journalEntryId_companyId_postingDate_fkey/,
      );
      await expect(assign({ employeeId: foreign.id })).rejects.toThrow(
        /journal_entry_lines_companyId_employeeId_fkey/,
      );
      await expect(assign({ departmentId: foreign.departmentId })).rejects.toThrow(
        /journal_entry_lines_companyId_departmentId_fkey/,
      );

      await expect(
        assign({ employeeId: own.id, departmentId: own.departmentId }),
      ).resolves.toMatchObject({ employeeId: own.id, departmentId: own.departmentId });
    });
  });

  describe('journal_entry_attachments', () => {
    it('attaches a file to an entry once at a time; detached, it may be attached again', async () => {
      const entry = await save(posted());
      const file = await storeFile({
        companyId: books.company.id,
        purpose: EStoredFilePurpose.JournalEvidence,
      });
      const attach = (storedFileId: string) =>
        app.prisma.journalEntryAttachment.create({
          data: {
            journalEntryId: entry.id,
            storedFileId,
            purpose: EJournalAttachmentPurpose.Evidence,
            attachedById: user.id,
            attachedAt: new Date(),
          },
        });
      const first = await attach(file.id);

      await expect(attach(file.id)).rejects.toThrow(
        /Unique constraint failed.*journalEntryId.*storedFileId/s,
      );
      await expect(attach((await storeFile()).id)).resolves.toBeDefined();

      await app.prisma.journalEntryAttachment.update({
        where: { id: first.id },
        data: { detachedById: user.id, detachedAt: new Date(), detachReason: 'Đính nhầm tệp' },
      });
      await expect(attach(file.id)).resolves.toBeDefined();
      await expect(
        app.prisma.journalEntryAttachment.count({ where: { storedFileId: file.id } }),
      ).resolves.toBe(2);
    });

    it('goes with the draft that is deleted', async () => {
      const entry = await save(draft());
      const file = await storeFile();
      await app.prisma.journalEntryAttachment.create({
        data: {
          journalEntryId: entry.id,
          storedFileId: file.id,
          purpose: EJournalAttachmentPurpose.Evidence,
          attachedById: user.id,
          attachedAt: new Date(),
        },
      });

      await app.prisma.journalEntry.delete({ where: { id: entry.id } });

      await expect(app.prisma.journalEntryAttachment.count()).resolves.toBe(0);
      await expect(app.prisma.storedFile.count()).resolves.toBe(1);
    });
  });

  describe('journal_entry_revisions', () => {
    it('P1-S3.6 is append only: no update, no delete, no truncate', async () => {
      const entry = await save(posted());
      const revision = await app.prisma.journalEntryRevision.create({
        data: {
          journalEntryId: entry.id,
          revisionNo: 1,
          kind: EJournalRevisionKind.Amend,
          before: { schemaVersion: 1, description: 'Thuê văn phòng' },
          after: { schemaVersion: 1, description: 'Thuê văn phòng tháng 1' },
          previousChecksum: CHECKSUM,
          previousTotalAmount: AMOUNT,
          previousPostedById: user.id,
          previousPostedAt: new Date(),
          previousPeriodId: books.period.id,
          editedById: user.id,
          editedAt: new Date(),
          reason: 'Bổ sung diễn giải',
        },
      });

      await expect(
        app.prisma.journalEntryRevision.update({
          where: { id: revision.id },
          data: { reason: 'Lý do khác' },
        }),
      ).rejects.toThrow(/journal_entry_revisions is append only: UPDATE is not allowed/);
      await expect(
        app.prisma.journalEntryRevision.delete({ where: { id: revision.id } }),
      ).rejects.toThrow(/journal_entry_revisions is append only: DELETE is not allowed/);
      await expect(
        app.prisma.$executeRaw`TRUNCATE TABLE "journal_entry_revisions"`,
      ).rejects.toThrow(/journal_entry_revisions is append only: TRUNCATE is not allowed/);

      await expect(
        app.prisma.journalEntryRevision.findUniqueOrThrow({ where: { id: revision.id } }),
      ).resolves.toMatchObject({ revisionNo: 1, reason: 'Bổ sung diễn giải' });
    });
  });

  describe('cash_flow_lines', () => {
    it('has an indicator exactly when classified, and an editor exactly when the accountant chose', async () => {
      const other = await openBooks();
      const entry = await save(draft());
      const [, cashLine] = await pairOf(entry.id);
      const indicator = await app.prisma.reportLine.create({
        data: {
          template: 'B03',
          code: `${OWN}02`,
          name: 'Tiền chi trả cho người cung cấp',
          sortOrder: 9902,
        },
      });
      const part = (groupNo: number, rest: Partial<Prisma.CashFlowLineUncheckedCreateInput> = {}) =>
        app.prisma.cashFlowLine.create({
          data: {
            companyId: books.company.id,
            journalEntryId: entry.id,
            journalLineId: cashLine.id,
            groupNo,
            direction: ECashFlowDirection.Out,
            amount: AMOUNT,
            contraAccountIds: [expense.id],
            contraAccountText: '6427',
            classification: ECashFlowClassification.Unclassified,
            source: ECashFlowIndicatorSource.Auto,
            autoClassification: ECashFlowClassification.Unclassified,
            sources: [],
            ...rest,
          },
        });
      const classified = {
        classification: ECashFlowClassification.Classified,
        indicatorId: indicator.id,
      };
      const chosen = { source: ECashFlowIndicatorSource.Accountant, editedById: user.id };

      await expect(part(1)).resolves.toMatchObject({ partNo: 1, indicatorId: null });
      await expect(
        part(2, { ...classified, ...chosen, editedAt: new Date() }),
      ).resolves.toBeDefined();

      await expect(part(1)).rejects.toThrow(/Unique constraint failed.*journalLineId.*groupNo/s);
      await expect(part(3, { amount: 0 })).rejects.toThrow(/cash_flow_lines_amount_check/);
      await expect(part(3, { ...classified, indicatorId: null })).rejects.toThrow(
        /cash_flow_lines_indicator_check/,
      );
      await expect(part(3, { indicatorId: indicator.id })).rejects.toThrow(
        /cash_flow_lines_indicator_check/,
      );
      await expect(part(3, { ...chosen, editedById: null })).rejects.toThrow(
        /cash_flow_lines_edited_check/,
      );
      await expect(part(3, { editedById: user.id })).rejects.toThrow(
        /cash_flow_lines_edited_check/,
      );
      await expect(part(3, { companyId: other.company.id })).rejects.toThrow(
        /cash_flow_lines_journalEntryId_companyId_fkey/,
      );

      // Rebuilt with the lines of a draft, gone with the draft.
      await app.prisma.journalEntry.delete({ where: { id: entry.id } });
      await expect(app.prisma.cashFlowLine.count()).resolves.toBe(0);
    });
  });

  describe('journal_number_accepted_gaps', () => {
    it('accepts a missing number of a counter that exists', async () => {
      const gap = {
        companyId: books.company.id,
        fiscalYearId: books.year.id,
        seq: 4,
        incidentId: randomUUID(),
        acceptedAt: new Date(),
      };

      await expect(app.prisma.journalNumberAcceptedGap.create({ data: gap })).rejects.toThrow(
        /journal_number_accepted_gaps_companyId_fiscalYearId_fkey/,
      );

      await app.prisma.journalNumberCounter.create({
        data: { companyId: books.company.id, fiscalYearId: books.year.id, lastSeq: 5 },
      });
      await expect(
        app.prisma.journalNumberAcceptedGap.create({ data: gap }),
      ).resolves.toMatchObject({ seq: 4 });
    });
  });

  describe('account_party_balances', () => {
    it('QT-35 is of one partner or one employee, named again by its key', async () => {
      const [partner, employee] = [await addPartner(), await hire(books.company.id)];
      const keep = (rest: Partial<Prisma.AccountPartyBalanceUncheckedCreateInput>) =>
        app.prisma.accountPartyBalance.create({
          data: {
            companyId: books.company.id,
            periodId: books.period.id,
            accountId: expense.id,
            currencyCode: CURRENCY,
            partyKey: '-',
            debit: AMOUNT,
            ...rest,
          },
        });
      const ofPartner = { partnerId: partner.id, partyKey: `P:${partner.id}` };
      const ofEmployee = { employeeId: employee.id, partyKey: `E:${employee.id}` };

      await expect(keep(ofPartner)).resolves.toMatchObject({ credit: new Prisma.Decimal(0) });
      await expect(keep(ofEmployee)).resolves.toBeDefined();

      await expect(keep({})).rejects.toThrow(/account_party_balances_one_party_check/);
      await expect(keep({ ...ofPartner, employeeId: employee.id })).rejects.toThrow(
        /account_party_balances_one_party_check/,
      );
      await expect(keep({ ...ofPartner, partyKey: `E:${partner.id}` })).rejects.toThrow(
        /account_party_balances_partyKey_check/,
      );
      await expect(keep({ ...ofEmployee, partyKey: `P:${employee.id}` })).rejects.toThrow(
        /account_party_balances_partyKey_check/,
      );
      await expect(keep(ofPartner)).rejects.toThrow(/Unique constraint failed.*partyKey/s);
    });
  });

  describe('balance_reconciliation_runs', () => {
    const start = (
      companyId: string,
      rest: Partial<Prisma.BalanceReconciliationRunUncheckedCreateInput> = {},
    ) =>
      app.prisma.balanceReconciliationRun.create({
        data: {
          companyId,
          kind: EReconciliationRunKind.Recalculation,
          status: EReconciliationRunStatus.Running,
          startedAt: new Date(),
          ...rest,
        },
      });

    it('P1-S3.4 lets a company have one recalculation running at a time', async () => {
      const other = await openBooks();
      const running = await start(books.company.id);

      await expect(start(books.company.id)).rejects.toThrow(/Unique constraint failed.*companyId/s);

      await expect(start(other.company.id)).resolves.toBeDefined();
      await expect(
        start(books.company.id, { kind: EReconciliationRunKind.PeriodLock }),
      ).resolves.toBeDefined();
      await app.prisma.balanceReconciliationRun.update({
        where: { id: running.id },
        data: { status: EReconciliationRunStatus.Done, finishedAt: new Date() },
      });
      await expect(start(books.company.id)).resolves.toBeDefined();
    });

    it('holds one nightly run per company and day', async () => {
      const nightly = (scheduledFor: Date, status: EReconciliationRunStatus) =>
        start(books.company.id, { kind: EReconciliationRunKind.Nightly, scheduledFor, status });
      await nightly(day('2027-01-12'), EReconciliationRunStatus.Done);

      await expect(nightly(day('2027-01-12'), EReconciliationRunStatus.Running)).rejects.toThrow(
        /Unique constraint failed.*scheduledFor/s,
      );

      await expect(
        nightly(day('2027-01-13'), EReconciliationRunStatus.Running),
      ).resolves.toBeDefined();
    });
  });

  describe('balance_discrepancies', () => {
    it('QT-58 keeps how and when with a resolved line, and with no other', async () => {
      const run = await app.prisma.balanceReconciliationRun.create({
        data: {
          companyId: books.company.id,
          kind: EReconciliationRunKind.Nightly,
          status: EReconciliationRunStatus.Done,
          scheduledFor: POSTING_DATE,
        },
      });
      const find = (
        accountId: string,
        rest: Partial<Prisma.BalanceDiscrepancyUncheckedCreateInput> = {},
      ) =>
        app.prisma.balanceDiscrepancy.create({
          data: {
            runId: run.id,
            companyId: books.company.id,
            periodId: books.period.id,
            accountId,
            partyKey: '-',
            mismatchedFields: [EDiscrepancyField.Debit, EDiscrepancyField.Closing],
            storedDebit: AMOUNT,
            recomputedDebit: 900_000,
            storedCredit: 0,
            recomputedCredit: 0,
            storedClosing: AMOUNT,
            recomputedClosing: 900_000,
            status: EDiscrepancyStatus.Open,
            ...rest,
          },
        });
      const resolved = {
        status: EDiscrepancyStatus.Resolved,
        resolution: EDiscrepancyResolution.Manual,
        resolvedAt: new Date(),
      };
      const open = await find(expense.id);

      await expect(find(expense.id)).rejects.toThrow(/Unique constraint failed.*partyKey/s);
      await expect(find(cash.id, { ...resolved, resolution: null })).rejects.toThrow(
        /balance_discrepancies_resolved_check/,
      );
      await expect(find(cash.id, { ...resolved, resolvedAt: null })).rejects.toThrow(
        /balance_discrepancies_resolved_check/,
      );
      await expect(find(cash.id, { ...resolved, status: EDiscrepancyStatus.Open })).rejects.toThrow(
        /balance_discrepancies_resolved_check/,
      );

      await expect(
        app.prisma.balanceDiscrepancy.update({
          where: { id: open.id },
          data: { ...resolved, resolvedById: user.id, note: 'Đã đối chiếu với sổ phụ' },
        }),
      ).resolves.toMatchObject({ status: EDiscrepancyStatus.Resolved });

      // The evidence of the marking: a file once per line.
      const file = await storeFile({ purpose: EStoredFilePurpose.ReconciliationEvidence });
      const attach = () =>
        app.prisma.balanceDiscrepancyAttachment.create({
          data: {
            discrepancyId: open.id,
            storedFileId: file.id,
            attachedById: user.id,
            attachedAt: new Date(),
          },
        });
      await expect(attach()).resolves.toBeDefined();
      await expect(attach()).rejects.toThrow(/Unique constraint failed.*discrepancyId/s);
    });
  });

  describe('payroll_imports', () => {
    const bring = async (
      companyId: string,
      rest: Partial<Prisma.PayrollImportUncheckedCreateInput> = {},
    ) =>
      app.prisma.payrollImport.create({
        data: {
          companyId,
          salaryMonth: day('2026-11-01'),
          status: EPayrollImportStatus.Draft,
          storedFileId: (await storeFile({ purpose: EStoredFilePurpose.PayrollImport })).id,
          rowCount: 3,
          employeeCount: 3,
          columnTotals: {},
          createdById: user.id,
          ...rest,
        },
      });

    it('P1-S3.5 pays an employee once a salary month, whatever the import', async () => {
      const inForce = /Unique constraint failed.*payrollMonth/s;
      const employee = await hire(books.company.id);
      /** The pay of the employee, in an import of its own. */
      const payOf = async (over: Partial<TEntryData> = {}): Promise<Partial<TEntryData>> => ({
        origin: EJournalEntryOrigin.PayrollImport,
        payrollImportId: (await bring(books.company.id)).id,
        payrollEmployeeId: employee.id,
        payrollMonth: day('2026-11-01'),
        ...over,
      });
      const first = await save(draft(await payOf()));
      const change = (data: Prisma.JournalEntryUncheckedUpdateInput) =>
        app.prisma.journalEntry.update({ where: { id: first.id }, data });

      await expect(save(draft(await payOf()))).rejects.toThrow(inForce);
      await expect(save(posted(await payOf()))).rejects.toThrow(inForce);

      const { id: payrollEmployeeId } = await hire(books.company.id);
      await expect(save(draft(await payOf({ payrollEmployeeId })))).resolves.toBeDefined();
      await expect(
        save(draft(await payOf({ payrollMonth: day('2026-12-01') }))),
      ).resolves.toBeDefined();

      // Reversed, it may come back to the books.
      await change(posting());
      await change({ status: EJournalEntryStatus.Reversed });
      await expect(save(draft(await payOf()))).rejects.toThrow(inForce);

      // Cancelled, or with its import cancelled, which empties the month, it does not.
      await change({ payrollMonth: null });
      const second = await save(posted(await payOf()));
      await app.prisma.journalEntry.update({
        where: { id: second.id },
        data: {
          status: EJournalEntryStatus.Cancelled,
          cancelledAt: new Date(),
          cancelReason: 'Sai tệp',
        },
      });
      await expect(save(draft(await payOf()))).resolves.toBeDefined();
    });

    it('counts the employees it left out as its list holds them, when it has one', async () => {
      const skipped = {
        lineNo: 4,
        employeeCode: 'NV0004',
        jobTitle: null,
        reason: EPayrollImportSkipReason.EmployeeNotFound,
      };

      await expect(
        bring(books.company.id, { skippedCount: 2, skippedRows: [skipped] }),
      ).rejects.toThrow(/payroll_imports_skipped_check/);
      await expect(bring(books.company.id, { skippedRows: [skipped] })).rejects.toThrow(
        /payroll_imports_skipped_check/,
      );
      await expect(bring(books.company.id, { skippedRows: {} })).rejects.toThrow(
        /payroll_imports_skipped_check/,
      );

      await expect(
        bring(books.company.id, { skippedCount: 1, skippedRows: [skipped] }),
      ).resolves.toMatchObject({ skippedCount: 1 });
      // Since v0.4.0 the list is in the rows of the file.
      await expect(
        bring(books.company.id, { salaryMonth: day('2026-12-01'), skippedCount: 1 }),
      ).resolves.toMatchObject({ skippedRows: [] });
    });

    describe('what is kept of the rows of its file', () => {
      const taken = { salary: 20_000_000, netPay: 20_000_000 };
      const reasons = [{ code: EPayrollImportSkipReason.EmployeeNotFound }];
      let importId: string;

      beforeEach(async () => {
        importId = (await bring(books.company.id)).id;
      });

      const keep = (rest: Partial<Prisma.PayrollImportRowUncheckedCreateInput>) =>
        app.prisma.payrollImportRow.create({
          data: { payrollImportId: importId, lineNo: 2, employeeCode: 'NV0004', ...rest },
        });

      it('is its amounts or why it was left out, once a row', async () => {
        const check = /payroll_import_rows_taken_check/;
        await expect(keep({})).rejects.toThrow(check);
        await expect(keep({ amounts: taken, skipReasons: reasons })).rejects.toThrow(check);
        await expect(keep({ amounts: taken, skipReasons: {} })).rejects.toThrow(check);

        await expect(keep({ amounts: taken })).resolves.toBeDefined();
        await expect(keep({ skipReasons: reasons })).rejects.toThrow(
          /Unique constraint failed.*lineNo/s,
        );
        await expect(keep({ lineNo: 3, skipReasons: reasons })).resolves.toBeDefined();
      });

      it('names the draft of a row taken in, and stays without it once that is deleted', async () => {
        const entry = await save(draft());
        await expect(keep({ skipReasons: reasons, journalEntryId: entry.id })).rejects.toThrow(
          /payroll_import_rows_entry_check/,
        );

        const row = await keep({ amounts: taken, journalEntryId: entry.id });
        await app.prisma.journalEntry.delete({ where: { id: entry.id } });
        await expect(
          app.prisma.payrollImportRow.findUniqueOrThrow({ where: { id: row.id } }),
        ).resolves.toMatchObject({ journalEntryId: null, amounts: taken });

        await app.prisma.payrollImport.delete({ where: { id: importId } });
        expect(await app.prisma.payrollImportRow.count({ where: { id: row.id } })).toBe(0);
      });

      it('says who dismissed a mark together with when, and goes with its line', async () => {
        const entry = await save(draft());
        const line = await app.prisma.journalEntryLine.findFirstOrThrow({
          where: { journalEntryId: entry.id },
        });
        const mark = (rest: Partial<Prisma.PayrollImportMarkUncheckedCreateInput> = {}) =>
          app.prisma.payrollImportMark.create({
            data: {
              journalEntryId: entry.id,
              lineId: line.id,
              code: EPayrollImportMarkCode.DepartmentInvalid,
              ...rest,
            },
          });
        const check = /payroll_import_marks_dismissed_check/;
        await expect(mark({ dismissedAt: new Date() })).rejects.toThrow(check);
        await expect(mark({ dismissedById: user.id })).rejects.toThrow(check);

        const { id } = await mark({ dismissedById: user.id, dismissedAt: new Date() });
        await expect(mark()).rejects.toThrow(/Unique constraint failed.*lineId/s);
        await app.prisma.journalEntryLine.deleteMany({ where: { journalEntryId: entry.id } });
        expect(await app.prisma.payrollImportMark.count({ where: { id } })).toBe(0);
      });
    });
  });

  describe('misa_exports', () => {
    it('FIN-02 QT-89 g is never deleted nor emptied', async () => {
      const entry = await save(posted());
      const file = await storeFile({ purpose: EStoredFilePurpose.MisaExport });
      const make = (exportNo: number) =>
        app.prisma.misaExport.create({
          data: {
            companyId: books.company.id,
            exportNo,
            periodId: books.period.id,
            onlyNew: false,
            entryCount: 1,
            lineCount: 2,
            manualEntryCount: 0,
            storedFileId: file.id,
            exportedById: user.id,
            exportedAt: new Date(),
          },
        });
      const made = await make(1);
      await app.prisma.misaExportEntry.create({
        data: {
          misaExportId: made.id,
          journalEntryId: entry.id,
          sheet: EMisaExportSheet.Main,
          checksumAtExport: CHECKSUM,
          statusAtExport: EJournalEntryStatus.Posted,
        },
      });
      const empty = await make(2);

      await expect(make(2)).rejects.toThrow(/Unique constraint failed.*exportNo/s);
      await expect(app.prisma.misaExport.delete({ where: { id: empty.id } })).rejects.toThrow(
        /misa_exports: DELETE is not allowed, an export is never deleted/,
      );
      await expect(app.prisma.$executeRaw`TRUNCATE TABLE "misa_exports" CASCADE`).rejects.toThrow(
        /misa_exports: TRUNCATE is not allowed, an export is never deleted/,
      );

      await expect(app.prisma.misaExport.count()).resolves.toBe(2);
    });
  });

  describe('stored_files', () => {
    it('keeps a file with or without its company, its purpose and its hash', async () => {
      // As the backend before FIN-13 writes it.
      await expect(storeFile()).resolves.toMatchObject({
        companyId: null,
        purpose: null,
        contentHash: null,
      });
      await expect(
        storeFile({
          companyId: books.company.id,
          purpose: EStoredFilePurpose.JournalEvidence,
          contentHash: CHECKSUM,
        }),
      ).resolves.toMatchObject({ purpose: EStoredFilePurpose.JournalEvidence });

      await expect(storeFile({ companyId: randomUUID() })).rejects.toThrow(
        /stored_files_companyId_fkey/,
      );
    });
  });

  describe('the search by a part of a description', () => {
    it('has pg_trgm at hand', async () => {
      await expect(
        app.prisma.$queryRaw`
          SELECT similarity('thue van phong', 'thue van phong thang 1') > 0.5 AS "close"`,
      ).resolves.toEqual([{ close: true }]);
    });
  });

  describe('resetDatabase', () => {
    it('empties the tables that refuse it, and leaves them refusing', async () => {
      const entry = await save(posted());
      const file = await storeFile();
      await app.prisma.journalEntryRevision.create({
        data: {
          journalEntryId: entry.id,
          revisionNo: 1,
          kind: EJournalRevisionKind.Cancel,
          before: { schemaVersion: 1 },
          previousChecksum: CHECKSUM,
          previousTotalAmount: AMOUNT,
          previousPostedById: user.id,
          previousPostedAt: new Date(),
          previousPeriodId: books.period.id,
          editedById: user.id,
          editedAt: new Date(),
          reason: 'Lập trùng',
        },
      });
      await app.prisma.misaExport.create({
        data: {
          companyId: books.company.id,
          exportNo: 1,
          periodId: books.period.id,
          onlyNew: true,
          entryCount: 1,
          lineCount: 2,
          manualEntryCount: 0,
          storedFileId: file.id,
          exportedById: user.id,
          exportedAt: new Date(),
        },
      });

      await resetDatabase(app.prisma);

      await expect(
        Promise.all([
          app.prisma.journalEntry.count(),
          app.prisma.journalEntryLine.count(),
          app.prisma.journalEntryRevision.count(),
          app.prisma.misaExport.count(),
          app.prisma.storedFile.count(),
        ]),
      ).resolves.toEqual([0, 0, 0, 0, 0]);
      for (const table of ['journal_entries', 'journal_entry_revisions', 'misa_exports']) {
        await expect(
          app.prisma.$executeRawUnsafe(`TRUNCATE TABLE "${table}" CASCADE`),
        ).rejects.toThrow(/TRUNCATE is not allowed/);
      }
    });
  });
});
