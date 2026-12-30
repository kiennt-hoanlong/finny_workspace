import { randomUUID } from 'node:crypto';
import {
  EApiErrorCode,
  EAuditAction,
  EEntryImportAskCode,
  EEntryImportColumn,
  EEntryImportFaultCode,
  EEntryImportFileIssueCode,
  EEntryImportMarkCode,
  EEntryImportMergeRefusal,
  EEntryImportReminderCode,
  EEntryImportUnkeptReason,
  EEntrySide,
  ENTRY_IMPORT_FILE_FIELD,
  ENTRY_IMPORT_MAX_FILE_BYTES,
  ENTRY_IMPORT_MAX_ROWS,
  ENTRY_IMPORT_ROW_CHOICES_MAX,
  EPermissionAction,
  IEntryImportChoices,
  IEntryImportReview,
  IJournalEntry,
} from '@finny/shared';
import { CompanyRole, StoredFilePurpose } from '@prisma/client';
import writeXlsxFile from 'write-excel-file/node';
import { RetentionJobService } from '../src/modules/scheduler/retention-job.service';
import { readWorkbook } from '../src/storage/workbook-reader';
import { createCompany } from './support/actors';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { BLANK_PDF, composeCompoundFile, composeWorkbookZip } from './support/documents';
import {
  entryFileRefusalSchema,
  entryImportCheckAnswerSchema,
  entryImportCheckRefSchema,
} from './support/entry-import-schemas';
import {
  addFundSource,
  composeEntryFile,
  composeEntrySheet,
  entryImportApi,
  HD00001,
  IEntryImportBooks,
  NO_CHOICES,
  openEntryCheck,
  openEntryImportBooks,
  PC00001,
  TEntryCells,
  typePayment,
} from './support/entry-imports';
import { IClerk, registerClerk, storeEvidence } from './support/journal-books';
import { addEmployees } from './support/payroll-imports';
import { fieldsRejectedSchema, mentionsSchema } from './support/schemas';
import { SWELLING_WORKBOOK } from './support/workbooks';

const { View, Create, Post } = EPermissionAction;

/** Measured at 0.3 s for the file, and 1 s for its check with every choice made. */
const HEAVY_TEST_MS = 120_000;

/** FIN-13 UC 4.17: the check of a file of catch-up entries, before anything is made of it. */
describe('Entry imports: the check of a file (e2e)', () => {
  let app: ITestApp;
  let books: IEntryImportBooks;
  let api: ReturnType<typeof entryImportApi>;

  beforeAll(async () => {
    app = await startApp();
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await app.close();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    books = await openEntryImportBooks(app);
    api = entryImportApi(app, books.accountant);
  });

  const accountIdOf = (code: string): string => {
    const account = books.accounts.get(code);
    if (account === undefined) throw new Error(`no account ${code}`);
    return account.id;
  };

  const openCheck = (rows: readonly TEntryCells[], sender = api): Promise<string> =>
    openEntryCheck(sender, rows);

  const readReview = async (
    checkId: string,
    choices: Partial<IEntryImportChoices> = {},
    reader = api,
  ): Promise<IEntryImportReview> => {
    const reply = await reader.review(checkId, { ...NO_CHOICES, ...choices });
    if (reply.status !== 200) {
      throw new Error(`the check answered ${reply.status}: ${JSON.stringify(reply.body)}`);
    }
    const { review } = entryImportCheckAnswerSchema.parse(reply.data);
    if (review === null) throw new Error('an import has been made of the file');
    return review;
  };

  const check = async (
    rows: readonly TEntryCells[],
    choices?: Partial<IEntryImportChoices>,
  ): Promise<IEntryImportReview> => readReview(await openCheck(rows), choices);

  const lockMonth = (month: string) =>
    app.prisma.accountingPeriod.update({
      where: { id: books.periods.get(month)?.id },
      data: { status: 'LOCKED' },
    });

  /** What "Lập bút toán Nháp" leaves of a file, without its drafts. */
  const makeImportOf = (checkId: string) =>
    app.prisma.entryImport.create({
      data: {
        companyId: books.company.id,
        storedFileId: checkId,
        rowCount: 1,
        documentCount: 1,
        entryCount: 0,
        createdById: books.accountant.userId,
      },
    });

  /** Someone of the company with these FIN-13 cells, in a role that sees nobody's pay. */
  const openCashier = (actions: readonly EPermissionAction[]): Promise<IClerk> =>
    registerClerk(app, books.company, CompanyRole.CASHIER, actions);

  describe('the file', () => {
    it('is kept as it was sent, for a check that makes nothing', async () => {
      const bytes = await composeEntryFile([PC00001]);

      const reply = await api.upload(bytes, 'so-nhat-ky-chung-07-2025.xlsx');

      expect(reply.status).toBe(201);
      const { id, fileName } = entryImportCheckRefSchema.parse(reply.data);
      expect(fileName).toBe('so-nhat-ky-chung-07-2025.xlsx');
      expect(await app.prisma.storedFile.findUniqueOrThrow({ where: { id } })).toMatchObject({
        fileName,
        sizeBytes: bytes.length,
        companyId: books.company.id,
        uploadedById: books.accountant.userId,
        purpose: StoredFilePurpose.ENTRY_IMPORT,
        attachedAt: null,
      });
      const sideOf = (code: string, side: EEntrySide) => ({
        misaAccountCode: code,
        accountName: expect.any(String) as string,
        account: { id: accountIdOf(code), code, name: books.accounts.get(code)?.name },
        rows: [{ rowNo: 2, side, documentNumber: 'PC00001', amount: 20_000_000, account: null }],
      });
      expect(await readReview(id)).toEqual({
        id,
        fileName,
        fromMonth: '2025-07',
        toMonth: '2025-07',
        rowCount: 1,
        documentCount: 1,
        entryCount: 1,
        asks: [],
        matches: [sideOf('1121', EEntrySide.Credit), sideOf('331', EEntrySide.Debit)],
        duplicates: [],
        duplicatesKey: expect.any(String) as string,
        reminders: [],
        unkeptChoices: [],
        unusedValues: [],
        marks: [],
        skipped: [],
      });
      expect([await app.prisma.entryImport.count(), await app.prisma.journalEntry.count()]).toEqual(
        [0, 0],
      );
    });

    it('fits the template given out, which has no row of its own', async () => {
      const response = await api.template();

      expect([response.status, response.headers.get('content-disposition')]).toEqual([
        200,
        expect.stringContaining('mau-but-toan-nhap-bu.xlsx'),
      ]);
      const bytes = Buffer.from(await response.arrayBuffer());
      const { sheets } = await readWorkbook(bytes, { maxFilledRows: 10 });
      expect(sheets?.map(({ name, rows }) => [name, rows?.[0]?.length])).toEqual([
        ['Bút toán nhập bù', 19],
      ]);
      expect(entryFileRefusalSchema.parse((await api.upload(bytes)).body)).toMatchObject({
        code: EApiErrorCode.EntryImportFileInvalid,
        details: [{ code: EEntryImportFileIssueCode.NoRows }],
      });
    });

    it('is asked for when there is none (1b)', async () => {
      const reply = await api.upload(null);

      expect(reply.status).toBe(400);
      expect(fieldsRejectedSchema.parse(reply.body).fieldErrors).toEqual([
        { field: ENTRY_IMPORT_FILE_FIELD, code: EApiErrorCode.FieldRequired, mentions: [] },
      ]);
    });

    it.each([
      ['of another type', EApiErrorCode.UploadFileTypeNotAllowed, 'so-nhat-ky.pdf', BLANK_PDF],
      ['of another type under its name', EApiErrorCode.UploadFileInvalid, 'a.xlsx', BLANK_PDF],
      ['of old Excel', EApiErrorCode.UploadFileTypeNotAllowed, 'a.xls', Buffer.from('x')],
      ['made to swell', EApiErrorCode.UploadWorkbookTooHeavy, 'a.xlsx', SWELLING_WORKBOOK],
      [
        'without its sheets',
        EApiErrorCode.UploadWorkbookUnreadable,
        'a.xlsx',
        composeWorkbookZip('xlsx'),
      ],
      [
        'a password opens',
        EApiErrorCode.UploadWorkbookLocked,
        'a.xlsx',
        composeCompoundFile('EncryptedPackage'),
      ],
    ])('is refused when it is one %s, and kept nowhere (2a)', async (_what, code, name, bytes) => {
      const reply = await api.upload(bytes, name);

      expect([reply.status, mentionsSchema.parse(reply.body)]).toMatchObject([
        400,
        { code, mentions: [name] },
      ]);
      expect(await app.prisma.storedFile.count()).toBe(0);
    });

    it('is refused over 10 MB', async () => {
      const reply = await api.upload(Buffer.alloc(ENTRY_IMPORT_MAX_FILE_BYTES + 1));

      expect([reply.status, reply.code]).toEqual([413, EApiErrorCode.UploadFileTooLarge]);
      expect(await app.prisma.storedFile.count()).toBe(0);
    });

    it.each([
      [
        'of two sheets',
        { code: EEntryImportFileIssueCode.NotOneSheet },
        async () =>
          writeXlsxFile([
            { sheet: 'Tháng 7', data: composeEntrySheet([PC00001]) },
            { sheet: 'Tháng 8', data: composeEntrySheet([PC00001]) },
          ]).toBuffer(),
      ],
      [
        'without a column',
        { code: EEntryImportFileIssueCode.ColumnsMissing, params: { columns: ['Số tiền'] } },
        async () =>
          writeXlsxFile([
            {
              sheet: 'Tháng 7',
              data: composeEntrySheet(
                [PC00001],
                [
                  EEntryImportColumn.Amount,
                  // The first template did not have these two.
                  EEntryImportColumn.DueDate,
                  EEntryImportColumn.PostingDate,
                ],
              ),
            },
          ]).toBuffer(),
      ],
    ])('is refused when it is one %s (2a)', async (_what, issue, compose) => {
      const reply = await api.upload(await compose());

      expect(reply.status).toBe(422);
      expect(entryFileRefusalSchema.parse(reply.body)).toMatchObject({
        code: EApiErrorCode.EntryImportFileInvalid,
        details: [issue],
      });
      expect(await app.prisma.storedFile.count()).toBe(0);
    });

    it('goes a day later when no import was made of it, and stays with the one that was', async () => {
      const [unused, used] = [await openCheck([PC00001]), await openCheck([PC00001])];
      await makeImportOf(used);

      await app.get(RetentionJobService).run(new Date(Date.now() + 2 * 24 * 60 * 60 * 1000));

      expect(await app.prisma.storedFile.findMany({ select: { id: true } })).toEqual([
        { id: used },
      ]);
      const gone = await api.review(unused);
      expect([gone.status, gone.code]).toEqual([404, EApiErrorCode.EntryImportCheckNotFound]);
    });

    it.each([
      ['a list left out', { misaAccounts: [], accounts: [], rows: [] }],
      [
        'an account by its code',
        { ...NO_CHOICES, accounts: [{ accountCode: '333', accountId: '33311' }] },
      ],
      [
        'a side there is none of',
        { ...NO_CHOICES, rows: [{ rowNo: 2, side: 'BOTH', accountId: randomUUID() }] },
      ],
      ['something else beside', { ...NO_CHOICES, isAdmin: true }],
    ])('is not checked with choices that have %s', async (_what, choices) => {
      const checkId = await openCheck([PC00001]);

      expect((await api.review(checkId, choices)).status).toBe(400);
    });

    it(
      'takes 10,000 rows with a choice for each of their sides, and not one more of either',
      async () => {
        // An account no line takes on both sides, so that all of them ask.
        const row: TEntryCells = { ...PC00001, misaDebitAccount: '333', misaCreditAccount: '334' };
        const rows = Array.from({ length: ENTRY_IMPORT_MAX_ROWS }, (_row, index) => ({
          ...row,
          documentNumber: `PC${String(index + 1).padStart(5, '0')}`,
        }));
        const choices = rows.flatMap((_row, index) => [
          { rowNo: index + 2, side: EEntrySide.Debit, accountId: accountIdOf('33311') },
          { rowNo: index + 2, side: EEntrySide.Credit, accountId: accountIdOf('3341') },
        ]);
        expect(choices).toHaveLength(ENTRY_IMPORT_ROW_CHOICES_MAX);

        const checkId = await openCheck(rows);

        expect(await readReview(checkId)).toMatchObject({ rowCount: 10_000, entryCount: 0 });
        expect(await readReview(checkId, { rows: choices })).toMatchObject({
          rowCount: 10_000,
          documentCount: 10_000,
          entryCount: 10_000,
        });
        const over = await api.review(checkId, {
          ...NO_CHOICES,
          rows: [...choices, ...choices.slice(0, 1)],
        });
        expect(over.status).toBe(400);
        const longer = await api.upload(await composeEntryFile([...rows, row]));
        expect(entryFileRefusalSchema.parse(longer.body).details).toEqual([
          { code: EEntryImportFileIssueCode.TooManyRows, params: { rowCount: 10_001 } },
        ]);
      },
      HEAVY_TEST_MS,
    );
  });

  describe('the rows', () => {
    it('S1: go by the posting date, whatever is locked at the document date', async () => {
      await lockMonth('2025-12');

      const review = await check([
        {
          ...PC00001,
          documentNumber: 'PC00020',
          documentDate: '30/12/2025',
          postingDate: '02/01/2026',
        },
      ]);

      expect(review).toMatchObject({
        fromMonth: '2026-01',
        toMonth: '2026-01',
        entryCount: 1,
        skipped: [],
      });
    });

    it('S2: leave out a document with no period and one of a locked period, not the next', async () => {
      await lockMonth('2025-08');

      const review = await check([
        { ...PC00001, documentNumber: 'PC00021', documentDate: '05/03/2026' },
        { ...PC00001, documentNumber: 'PC00022', documentDate: '05/12/2025' },
        { ...PC00001, documentNumber: 'PC00023', documentDate: '05/08/2025' },
      ]);

      expect(review).toMatchObject({ documentCount: 3, entryCount: 1 });
      expect(review.skipped).toEqual([
        {
          documentNumber: 'PC00021',
          rowNos: [2],
          faults: [
            {
              rowNo: 2,
              code: EEntryImportFaultCode.PeriodNotFound,
              params: { date: '2026-03-05' },
            },
          ],
          totalAmount: 20_000_000,
        },
        {
          documentNumber: 'PC00023',
          rowNos: [4],
          faults: [
            { rowNo: 4, code: EEntryImportFaultCode.PeriodLocked, params: { period: '2025-08' } },
          ],
          totalAmount: 20_000_000,
        },
      ]);
    });

    it('leave out a document with a formula the file does not say the value of, not the next', async () => {
      const review = await check([
        { ...PC00001, amount: { value: '2*10000000', type: 'Formula' } },
        {
          ...PC00001,
          documentNumber: 'PC00002',
          documentDate: { value: new Date('2025-08-05'), type: Date, format: 'dd/mm/yyyy' },
        },
      ]);

      expect(review).toMatchObject({ documentCount: 2, entryCount: 1, toMonth: '2025-08' });
      expect(review.skipped).toEqual([
        {
          documentNumber: 'PC00001',
          rowNos: [2],
          faults: [
            {
              rowNo: 2,
              code: EEntryImportFaultCode.FormulaWithoutValue,
              params: { column: 'Số tiền' },
            },
          ],
          totalAmount: null,
        },
      ]);
    });

    it('S3: move money between two sources or two parties on one account', async () => {
      const review = await check([
        {
          documentDate: '05/07/2025',
          documentNumber: 'CT00001',
          voucherType: 'Phiếu chuyển tiền',
          description: 'Chuyển tiền giữa hai ngân hàng',
          misaDebitAccount: '1121',
          misaCreditAccount: '1121',
          amount: 50_000_000,
          debitFundSource: 'TCB-MD',
          creditFundSource: 'VCB-MD',
        },
        {
          documentDate: '06/07/2025',
          documentNumber: 'PKT00001',
          voucherType: 'Phiếu kế toán',
          description: 'Nhân viên trả hộ',
          misaDebitAccount: '331',
          misaCreditAccount: '331',
          amount: 2_000_000,
          debitParty: 'DT00125',
          creditParty: 'NV012',
        },
      ]);

      expect(review).toMatchObject({ entryCount: 2, asks: [], marks: [], skipped: [] });
    });

    it('S5: leave out a document whose amount is too long', async () => {
      const review = await check([
        { ...PC00001, documentNumber: 'PC00006', amount: '1234567890123456' },
      ]);

      expect(review).toMatchObject({ documentCount: 1, entryCount: 0 });
      expect(review.skipped).toEqual([
        {
          documentNumber: 'PC00006',
          rowNos: [2],
          faults: [
            {
              rowNo: 2,
              code: EEntryImportFaultCode.AmountTooLong,
              params: { digits: 16, max: 15 },
            },
          ],
          totalAmount: null,
        },
      ]);
    });

    it('are marked for what they lack, by the catalogues of the company alone', async () => {
      const other = await createCompany(app);
      const department = await app.prisma.department.create({
        data: { companyId: other.id, code: 'KD', name: 'Phòng Kinh doanh' },
      });
      await addEmployees(app, { companyId: other.id, departmentId: department.id }, ['NV099']);
      await addFundSource(
        app,
        { companyId: other.id, custodianUserId: books.accountant.userId },
        { code: 'ACB-MD', currencyCode: 'VND', accountId: accountIdOf('1121') },
      );

      const { entryCount, marks } = await check([
        { ...PC00001, voucherType: 'Phiếu lạ', debitParty: 'NV099', creditFundSource: 'ACB-MD' },
        {
          ...PC00001,
          documentNumber: 'PC00002',
          debitAccount: '6427',
          debitParty: undefined,
          department: 'KD',
          expenseItem: 'thuê  văn phòng',
        },
      ]);

      expect(entryCount).toBe(2);
      expect(marks.map(({ rowNo, code, params }) => [rowNo, code, params])).toEqual([
        [2, EEntryImportMarkCode.VoucherTypeUnusable, { name: 'Phiếu lạ' }],
        [2, EEntryImportMarkCode.PartyUnusable, { partyCode: 'NV099' }],
        [2, EEntryImportMarkCode.FundSourceUnusable, { fundSourceCode: 'ACB-MD' }],
        [3, EEntryImportMarkCode.DepartmentUnusable, { departmentCode: 'KD' }],
      ]);
    });
  });

  describe('the accounts', () => {
    it('2e: ask for the one of an old one the lookup table has none for, until it is chosen', async () => {
      const checkId = await openCheck(HD00001);

      const before = await readReview(checkId);

      expect(before).toMatchObject({ documentCount: 1, entryCount: 0, skipped: [] });
      expect(before.asks).toEqual([
        {
          code: EEntryImportAskCode.MisaAccountUnmapped,
          accountCode: '333',
          accountName: 'Thuế và các khoản phải nộp Nhà nước',
          suggestedCode: null,
          account: null,
          rows: [
            {
              rowNo: 3,
              side: EEntrySide.Credit,
              documentNumber: 'HD00001',
              amount: 1_000_000,
              account: null,
            },
          ],
          isAnswered: false,
        },
      ]);

      const after = await readReview(checkId, {
        misaAccounts: [{ misaAccountCode: '333', accountId: accountIdOf('33311') }],
      });

      expect(after).toMatchObject({ entryCount: 1, unkeptChoices: [] });
      expect(after.asks).toMatchObject([
        {
          isAnswered: true,
          account: { code: '33311', name: 'Thuế GTGT đầu ra' },
          rows: [{ account: null }],
        },
      ]);
    });

    it('take another one than that of the lookup table for this import alone (1426-q1)', async () => {
      const misaAccounts = [{ misaAccountCode: '331', accountId: accountIdOf('3388') }];
      const checkId = await openCheck([PC00001]);

      const { matches, unkeptChoices } = await readReview(checkId, { misaAccounts });
      const made = await api.create(checkId, { ...NO_CHOICES, misaAccounts });

      expect(
        matches.map(({ misaAccountCode, account }) => [misaAccountCode, account.code]),
      ).toEqual([
        ['1121', '1121'],
        ['331', '3388'],
      ]);
      expect(unkeptChoices).toEqual([
        {
          reason: EEntryImportUnkeptReason.LookupKept,
          misaAccountCode: '331',
          accountCode: '3388',
          companyName: null,
        },
      ]);
      expect(made.status).toBe(201);
      const lines = await app.prisma.journalEntryLine.findMany({
        orderBy: { lineNo: 'asc' },
        select: { misaAccountCode: true, account: { select: { code: true } } },
      });
      expect(lines.map(({ misaAccountCode, account }) => [misaAccountCode, account.code])).toEqual([
        ['331', '3388'],
        ['1121', '1121'],
      ]);
      const kept = await app.prisma.misaAccount.findUniqueOrThrow({ where: { code: '331' } });
      expect(kept.finnyAccountId).toBe(accountIdOf('331'));
    });

    it('S7: ask again for a Finny account no line takes, naming the first under it that does', async () => {
      const { asks } = await check([
        { ...PC00001, creditAccount: '112' },
        { ...HD00001[1], creditAccount: '333' },
        { ...HD00001[1], documentNumber: 'HD00002', creditAccount: '99999' },
      ]);

      expect(
        asks.map(({ code, accountCode, suggestedCode }) => [code, accountCode, suggestedCode]),
      ).toEqual([
        [EEntryImportAskCode.AccountUnusable, '112', '1121'],
        [EEntryImportAskCode.AccountUnusable, '333', '33311'],
        [EEntryImportAskCode.AccountUnusable, '99999', null],
      ]);
    });

    it('2s: take one of the company alone, which the lookup table is told not to keep', async () => {
      const add = (code: string, companyId: string) =>
        app.prisma.account.create({
          data: {
            code,
            name: `Tài khoản riêng ${code}`,
            companyId,
            parentId: accountIdOf('3331'),
            level: 3,
            type: 'LIABILITY',
          },
        });
      const own = await add('33319', books.company.id);
      const foreign = await add('33318', (await createCompany(app)).id);
      const checkId = await openCheck(HD00001);

      const chosen = await readReview(checkId, {
        misaAccounts: [{ misaAccountCode: '333', accountId: own.id }],
      });
      const refused = await readReview(checkId, {
        misaAccounts: [{ misaAccountCode: '333', accountId: foreign.id }],
      });

      expect(chosen).toMatchObject({
        entryCount: 1,
        unkeptChoices: [
          {
            reason: EEntryImportUnkeptReason.OwnAccount,
            misaAccountCode: '333',
            accountCode: '33319',
            companyName: 'Mindra',
          },
        ],
      });
      expect(refused).toMatchObject({
        entryCount: 0,
        asks: [{ isAnswered: false }],
        unkeptChoices: [],
      });
    });

    it('2i: remind of one of the file that is not the one of the lookup table', async () => {
      const { entryCount, reminders } = await check([{ ...PC00001, debitAccount: '3388' }]);

      expect(entryCount).toBe(1);
      expect(reminders).toEqual([
        {
          rowNo: 2,
          code: EEntryImportReminderCode.AccountNotInLookup,
          params: { accountCode: '3388', misaAccountCode: '331' },
        },
      ]);
    });
  });

  describe('S4: a partner by a code it has had', () => {
    const addPartner = (code: string, over: { mergedIntoId?: string } = {}) =>
      app.prisma.partner.create({
        data: {
          code,
          name: `Đối tác ${code}`,
          isSupplier: true,
          createdById: books.accountant.userId,
          updatedById: books.accountant.userId,
          ...(over.mergedIntoId && {
            status: 'MERGED',
            mergedIntoId: over.mergedIntoId,
          }),
        },
      });

    const marksOf = async (debitParty: string) =>
      (await check([{ ...PC00001, debitParty }])).marks.map(({ code, params }) => [code, params]);

    it('takes one changed, imported or merged away', async () => {
      const partnerId = books.partnerIds.get('DT00125') ?? '';
      await app.prisma.partnerCodeChange.create({
        data: {
          partnerId,
          oldCode: 'DT00131',
          newCode: 'DT00125',
          reason: 'Đổi mã',
          approverCompanyId: books.company.id,
          status: 'APPROVED',
          submittedById: books.accountant.userId,
          closedAt: new Date(),
        },
      });
      await app.prisma.partnerImportedCode.create({
        data: { code: 'NCC-07', partnerId, createdById: books.accountant.userId },
      });
      await addPartner('DT00132', { mergedIntoId: partnerId });

      expect([await marksOf('dt00131'), await marksOf('NCC-07'), await marksOf('DT00132')]).toEqual(
        [[], [], []],
      );
    });

    it('marks one taken off, one only asked for, and one nobody has', async () => {
      const partnerId = books.partnerIds.get('DT00125') ?? '';
      await app.prisma.partnerImportedCode.create({
        data: {
          code: 'NCC-08',
          partnerId,
          createdById: books.accountant.userId,
          removedAt: new Date(),
        },
      });
      await app.prisma.partnerCodeChange.create({
        data: {
          partnerId,
          oldCode: 'DT00125',
          newCode: 'DT00999',
          reason: 'Đổi mã',
          approverCompanyId: books.company.id,
          submittedById: books.accountant.userId,
        },
      });

      expect([await marksOf('NCC-08'), await marksOf('DT00999'), await marksOf('DT00777')]).toEqual(
        ['NCC-08', 'DT00999', 'DT00777'].map((partyCode) => [
          [EEntryImportMarkCode.PartyUnusable, { partyCode }],
        ]),
      );
    });
  });

  describe('2k: a number the books have', () => {
    const paymentVoucherId = async (): Promise<string> =>
      (await app.prisma.voucherType.findUniqueOrThrow({ where: { code: 'PC' } })).id;

    const typeByHand = (
      over?: Parameters<typeof typePayment>[2],
      debitCode?: string,
    ): Promise<IJournalEntry> => typePayment(app, books, over, debitCode);

    it('tells the draft, and adds the rows to it when chosen', async () => {
      const draft = await typeByHand();
      const checkId = await openCheck([PC00001]);

      const separate = await readReview(checkId);
      const merged = await readReview(checkId, {
        merges: [{ rowNo: 2, journalEntryId: draft.id }],
      });

      expect(separate).toMatchObject({ entryCount: 1 });
      expect(separate.duplicates).toEqual([
        {
          rowNo: 2,
          documentNumber: 'PC00001',
          voucherTypeName: 'Phiếu chi',
          year: 2025,
          documentDate: '2025-07-05',
          postingDate: '2025-07-05',
          postedEntryNumbers: [],
          drafts: [
            {
              id: draft.id,
              importFileName: null,
              documentDate: '2025-08-01',
              postingDate: '2025-08-02',
              totalAmount: 5_000_000,
              refusal: null,
            },
          ],
          mergedInto: null,
        },
      ]);
      expect(merged).toMatchObject({ entryCount: 0, duplicates: [{ mergedInto: draft.id }] });
    });

    it('does not add to a draft of a locked period', async () => {
      const draft = await typeByHand();
      await lockMonth('2025-08');

      const review = await check([PC00001], {
        merges: [{ rowNo: 2, journalEntryId: draft.id }],
      });

      expect(review).toMatchObject({
        entryCount: 1,
        duplicates: [
          { drafts: [{ refusal: EEntryImportMergeRefusal.PeriodLocked }], mergedInto: null },
        ],
      });
    });

    it('tells the entry posted, and nothing of another year, type or company', async () => {
      const elsewhere = await typeByHand();
      await app.prisma.journalEntry.update({
        where: { id: elsewhere.id },
        data: { companyId: (await createCompany(app)).id },
      });
      await typeByHand({ post: true });
      await typeByHand({ documentDate: '2026-01-05', postingDate: '2026-01-05' });
      await app.prisma.journalEntry.updateMany({
        where: { documentDate: new Date('2026-01-05') },
        data: { documentTypeId: await paymentVoucherId() },
      });
      const receipt = await app.prisma.voucherType.findUniqueOrThrow({ where: { code: 'PT' } });
      await typeByHand({ documentTypeId: receipt.id });

      const { duplicates } = await check([PC00001]);

      expect(duplicates).toMatchObject([{ postedEntryNumbers: ['BT-2025-00001'], drafts: [] }]);
    });

    it('takes a number given up by its entry, cancelled or reversed, for a free one', async () => {
      const { id: cancelledId } = await typeByHand({ post: true });
      await app.prisma.journalEntry.update({
        where: { id: cancelledId },
        data: { status: 'CANCELLED', cancelledAt: new Date(), cancelReason: 'Nhập trùng' },
      });
      const { id: reversedId } = await typeByHand({ post: true });
      await app.prisma.journalEntry.update({
        where: { id: reversedId },
        data: { status: 'REVERSED' },
      });

      expect((await check([PC00001])).duplicates).toEqual([]);
    });

    it('says nothing of a draft no rows go into: a reversal, or one of another module', async () => {
      const posted = await typeByHand({ documentNumber: 'PC00009', post: true });
      const [reversal, payment] = [await typeByHand(), await typeByHand()];
      await app.prisma.journalEntry.update({
        where: { id: reversal.id },
        data: {
          kind: 'REVERSAL',
          reversesEntryId: posted.id,
          reversalBasis: 'Biên bản đối chiếu công nợ số 12',
          documentDate: new Date(reversal.postingDate),
        },
      });
      await app.prisma.journalEntry.update({
        where: { id: payment.id },
        data: {
          origin: 'SOURCE_DOCUMENT',
          sourceModule: 'FIN-05',
          sourceDocumentType: 'PAYMENT',
          sourceDocumentId: randomUUID(),
          sourceEvent: 'POST',
        },
      });

      expect((await check([PC00001])).duplicates).toEqual([]);
    });

    it.each([
      ['on 334', () => typeByHand({}, '3341')],
      [
        'made from the pay of a month, whatever its lines say since',
        async () => {
          const [draft, source] = [await typeByHand(), await typeByHand({ documentNumber: 'PC9' })];
          await app.prisma.journalEntry.update({
            where: { id: draft.id },
            data: { copiedFromEntryId: source.id, payrollSourceMonth: new Date('2025-07-01') },
          });
        },
      ],
    ])('hides the total of a draft %s from who may not see pay (QT-59 d)', async (_case, type) => {
      await type();
      const cashier = await openCashier([View, Create]);
      const checkId = await openCheck([PC00001], entryImportApi(app, cashier));

      const totalAs = async (clerk: IClerk) =>
        (await readReview(checkId, {}, entryImportApi(app, clerk))).duplicates.flatMap(
          ({ drafts }) => drafts.map(({ totalAmount }) => totalAmount),
        );

      expect([await totalAs(cashier), await totalAs(books.accountant)]).toEqual([
        [null],
        [5_000_000],
      ]);
    });
  });

  describe('who may see it', () => {
    it('takes a file from who may create, and shows its check to who may post too', async () => {
      const viewer = entryImportApi(app, await openCashier([View]));
      const poster = entryImportApi(
        app,
        await registerClerk(app, books.company, CompanyRole.REPORT_VIEWER, [View, Post]),
      );
      const checkId = await openCheck([PC00001]);
      const bytes = await composeEntryFile([PC00001]);

      const statusesOf = async (clerk: typeof api) => [
        (await clerk.template()).status,
        (await clerk.upload(bytes)).status,
        (await clerk.review(checkId)).status,
      ];

      expect([await statusesOf(viewer), await statusesOf(poster)]).toEqual([
        [403, 403, 403],
        [403, 403, 200],
      ]);
    });

    it('keeps a file about pay to its sender and to who sees pay (QT-59 d)', async () => {
      const cashier = await openCashier([View, Create]);
      const colleague = await openCashier([View, Create]);
      const checkId = await openCheck(
        [{ ...PC00001, misaDebitAccount: '334', debitAccount: '3341', debitParty: 'NV012' }],
        entryImportApi(app, cashier),
      );

      const answers = [cashier, books.accountant, colleague].map((clerk) =>
        entryImportApi(app, clerk).review(checkId),
      );

      expect((await Promise.all(answers)).map(({ status, code }) => [status, code])).toEqual([
        [200, undefined],
        [200, undefined],
        [403, EApiErrorCode.PermissionDenied],
      ]);
      expect(
        await app.prisma.auditLog.findMany({
          where: { action: EAuditAction.Rejected },
          select: { actorId: true, companyId: true },
        }),
      ).toEqual([{ actorId: colleague.userId, companyId: books.company.id }]);
    });

    it('knows nothing of a check of another company, of another file, or of none', async () => {
      const elsewhere = entryImportApi(
        app,
        await registerClerk(app, await createCompany(app), CompanyRole.ACCOUNTANT, [View, Create]),
      );
      const checkId = await openCheck([PC00001]);
      const evidence = await storeEvidence(app, books.company.id, books.accountant.userId);

      const answers = [
        await elsewhere.review(checkId),
        await api.review(evidence.id),
        await api.review(randomUUID()),
      ];

      expect(answers.map(({ status, code }) => [status, code])).toEqual(
        answers.map(() => [404, EApiErrorCode.EntryImportCheckNotFound]),
      );
    });

    it('leads to the import made of the file, and to nothing once that is deleted', async () => {
      const checkId = await openCheck([PC00001]);
      await app.prisma.storedFile.update({
        where: { id: checkId },
        data: { attachedAt: new Date() },
      });
      const { id } = await makeImportOf(checkId);

      const made = await api.review(checkId);
      await app.prisma.entryImport.delete({ where: { id } });
      const deleted = await api.review(checkId);

      expect(made.data).toEqual({ entryImportId: id, review: null });
      expect([deleted.status, deleted.code]).toEqual([404, EApiErrorCode.EntryImportCheckNotFound]);
    });
  });
});
