import {
  EApiErrorCode,
  EAuditAction,
  EAuditObjectType,
  EEntryImportFaultCode,
  EEntryImportMarkCode,
  EEntryImportStatus,
  EJournalEntryInputMode,
  EJournalEntryOrigin,
  EJournalEntryStatus,
  EPermissionAction,
  IEntryImportDetail,
  IJournalEntry,
  IJournalEntryDetail,
} from '@finny/shared';
import { CompanyRole } from '@prisma/client';
import { LedgerWriteService } from '../src/modules/journal/ledger-write.service';
import { createCompany } from './support/actors';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import {
  entryImportCheckAnswerSchema,
  entryImportDetailSchema,
  entryImportErrorFileSchema,
  entryImportListEntrySchema,
  entryImportSchema,
  madeEntryImportSchema,
} from './support/entry-import-schemas';
import {
  composeEntryFile,
  entryImportApi,
  HD00001,
  IEntryImportBooks,
  makeEntryImport,
  NO_CHOICES,
  openEntryCheck,
  openEntryImportBooks,
  PC00001,
  TEntryCells,
  TEntryImportApi,
  typePayment,
} from './support/entry-imports';
import { IClerk, journalApi, registerClerk } from './support/journal-books';
import { sentBack } from './support/journal-corrections';
import { journalEntryDetailSchema } from './support/journal-schemas';
import { runInOrder } from './support/overlap';
import {
  NV012,
  payrollApi,
  payrollImportDetailSchema,
  payrollImportSchema,
} from './support/payroll-imports';

const { View, Create, Update, Post } = EPermissionAction;

const FILE_NAME = 'so-nhat-ky-chung-07-2025.xlsx';

/** The pay of NV012 for July, owed: Nợ 6421 / Có 3341. */
const PAY: TEntryCells = {
  documentDate: '31/07/2025',
  documentNumber: 'PKT00001',
  voucherType: 'Phiếu kế toán',
  description: 'Lương tháng 7 của NV012',
  debitAccount: '6421',
  creditAccount: '3341',
  amount: 20_000_000,
  creditParty: 'NV012',
  department: 'KT',
  expenseItem: 'Lương và các khoản trích theo lương',
};

/** FIN-13 UC 4.17 from "Lập bút toán Nháp" on: the drafts of a file, and the pages of an import. */
describe('Entry imports: the drafts made of a file (e2e)', () => {
  let app: ITestApp;
  let books: IEntryImportBooks;
  let api: TEntryImportApi;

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

  /** What 2e asks for on row 4 of the example, answered. */
  const chooseVat = () => ({
    misaAccounts: [{ misaAccountCode: '333', accountId: accountIdOf('33311') }],
  });

  const readImport = async (id: string, reader = api): Promise<IEntryImportDetail> =>
    entryImportDetailSchema.parse((await reader.read(id)).data);

  const readEntry = async (id: string): Promise<IJournalEntryDetail> =>
    journalEntryDetailSchema.parse((await journalApi(app.api, books.accountant).read(id)).data);

  /** The drafts of an import, in the order of the file. */
  const readDrafts = async (entryImportId: string): Promise<IJournalEntryDetail[]> => {
    const drafts = await app.prisma.journalEntry.findMany({
      where: { entryImportId },
      orderBy: { entryImportRow: 'asc' },
      select: { id: true },
    });
    return Promise.all(drafts.map(({ id }) => readEntry(id)));
  };

  const linesOf = ({ lines }: Pick<IJournalEntry, 'lines'>) =>
    lines.map(({ account, debit, credit }) => [account.code, debit, credit]);

  const readAudit = () =>
    app.prisma.auditLog.findMany({
      where: {
        objectType: {
          in: [
            EAuditObjectType.EntryImport,
            EAuditObjectType.JournalEntry,
            EAuditObjectType.MisaAccount,
          ],
        },
      },
      orderBy: { seq: 'asc' },
      select: { action: true, objectType: true, objectId: true },
    });

  const lookedUp = async (code: string): Promise<string | null> =>
    (await app.prisma.misaAccount.findUniqueOrThrow({ where: { code } })).finnyAccountId;

  /** Someone else of the company with these FIN-13 cells, who sees nobody's pay. */
  const openCashier = (actions: readonly EPermissionAction[]): Promise<IClerk> =>
    registerClerk(app, books.company, CompanyRole.CASHIER, actions);

  describe('"Lập bút toán Nháp"', () => {
    it('makes a draft of each entry of the file, with the lines its rows have', async () => {
      const made = await makeEntryImport(api, [PC00001, ...HD00001], chooseVat());

      expect(made).toMatchObject({
        fileName: FILE_NAME,
        entryCount: 2,
        mergedCount: 0,
        skippedCount: 0,
      });
      const [payment, invoice] = await readDrafts(made.id);
      expect(payment).toMatchObject({
        status: EJournalEntryStatus.Draft,
        origin: EJournalEntryOrigin.EntryImport,
        inputMode: EJournalEntryInputMode.Pair,
        entryNumber: null,
        documentType: { code: 'PC' },
        documentNumber: 'PC00001',
        documentDate: '2025-07-05',
        postingDate: '2025-07-05',
        description: 'Trả tiền hàng tháng 7',
        currencyCode: 'VND',
        totalAmount: 20_000_000,
        createdBy: { id: books.accountant.userId },
        lines: [
          {
            pairNo: 1,
            account: { code: '331' },
            debit: 20_000_000,
            partner: { code: 'DT00125' },
            contraAccountText: '1121',
          },
          {
            pairNo: 1,
            account: { code: '1121' },
            credit: 20_000_000,
            fundSource: { code: 'VCB-MD' },
            contraAccountText: '331',
          },
        ],
      });
      expect(payment?.entryImport?.lines).toEqual(
        payment?.lines.map(({ id, account }) => ({
          lineId: id,
          rowNo: 2,
          misaAccountCode: account.code,
        })),
      );
      expect(invoice).toMatchObject({ documentNumber: 'HD00001', totalAmount: 11_000_000 });
      expect(invoice && linesOf(invoice)).toEqual([
        ['131', 10_000_000, 0],
        ['5111', 0, 10_000_000],
        ['131', 1_000_000, 0],
        ['33311', 0, 1_000_000],
      ]);
      expect(
        invoice?.entryImport?.lines.map(({ rowNo, misaAccountCode }) => [rowNo, misaAccountCode]),
      ).toEqual([
        [3, '131'],
        [3, '5111'],
        [4, '131'],
        [4, '333'],
      ]);
    });

    it('writes one audit line for the import, and one for each choice the lookup keeps', async () => {
      const made = await makeEntryImport(api, [PC00001, ...HD00001], chooseVat());

      expect(await lookedUp('333')).toBe(accountIdOf('33311'));
      expect(await readAudit()).toMatchObject([
        {
          action: EAuditAction.Create,
          objectType: EAuditObjectType.EntryImport,
          objectId: made.id,
        },
        { action: EAuditAction.Update, objectType: EAuditObjectType.MisaAccount },
      ]);
    });

    it('leaves the lookup as it was for a choice "Lưu vào bảng tra" is unticked of', async () => {
      await makeEntryImport(api, HD00001, { ...chooseVat(), isLookupSaved: false });

      expect(await lookedUp('333')).toBeNull();
    });

    it('keeps the file when every document is left out, 2j among the reasons', async () => {
      const made = await makeEntryImport(api, [{ ...PC00001, amount: -5 }, ...HD00001]);

      expect(made).toMatchObject({ entryCount: 0, skippedCount: 2 });
      const detail = await readImport(made.id);
      expect(detail).toMatchObject({
        status: EEntryImportStatus.Draft,
        fromMonth: '2025-07',
        toMonth: '2025-07',
        rowCount: 3,
        documentCount: 2,
        entryCount: 0,
        totalAmount: 0,
        merged: [],
      });
      expect(
        detail.skipped.map(({ documentNumber, rowNos, faults, totalAmount }) => [
          documentNumber,
          rowNos,
          faults.map(({ code }) => code),
          totalAmount,
        ]),
      ).toEqual([
        ['PC00001', [2], [EEntryImportFaultCode.AmountInvalid], null],
        ['HD00001', [3, 4], [EEntryImportFaultCode.MisaAccountUnmapped], 11_000_000],
      ]);
    });

    it('goes by how things are when it is pressed, not when the check was shown', async () => {
      const checkId = await openEntryCheck(api, [PC00001]);
      expect((await api.review(checkId)).data).toMatchObject({ review: { entryCount: 1 } });
      await app.prisma.accountingPeriod.update({
        where: { id: books.periods.get('2025-07')?.id },
        data: { status: 'LOCKED' },
      });

      const reply = await api.create(checkId);

      expect(reply.data).toMatchObject({ entryCount: 0, skippedCount: 1 });
      const { id } = madeEntryImportSchema.parse(reply.data);
      expect((await readImport(id)).skipped).toMatchObject([
        { faults: [{ code: EEntryImportFaultCode.PeriodLocked }] },
      ]);
    });

    it('answers its maker the same again, and anyone else that it was done (3b, 3c)', async () => {
      const colleague = entryImportApi(app, await openCashier([View, Create]));
      const checkId = await openEntryCheck(api, [PC00001]);

      const first = await api.create(checkId);
      const again = await api.create(checkId);
      const other = await colleague.create(checkId);

      expect([first.status, again.status]).toEqual([201, 201]);
      expect(again.data).toEqual(first.data);
      expect([other.status, other.code]).toEqual([409, EApiErrorCode.EntryImportStale]);
      expect([await app.prisma.entryImport.count(), await app.prisma.journalEntry.count()]).toEqual(
        [1, 1],
      );
    });

    it('makes one import when two people press at once', async () => {
      const colleague = entryImportApi(app, await openCashier([View, Create]));
      const checkId = await openEntryCheck(api, [PC00001]);

      const [first, second] = await runInOrder(
        app,
        (tx) => tx.$queryRaw`SELECT "id" FROM "stored_files" WHERE "id" = ${checkId} FOR UPDATE`,
        () => api.create(checkId),
        () => colleague.create(checkId),
      );

      expect([first.status, second.status, second.code]).toEqual([
        201,
        409,
        EApiErrorCode.EntryImportStale,
      ]);
      expect([await app.prisma.entryImport.count(), await app.prisma.journalEntry.count()]).toEqual(
        [1, 1],
      );
    });
  });

  describe('2k: a number that gets an entry of its own while the check is open', () => {
    const readKey = async (checkId: string): Promise<string> => {
      const { review } = entryImportCheckAnswerSchema.parse((await api.review(checkId)).data);
      if (review === null) throw new Error('the file has made its import');
      return review.duplicatesKey;
    };

    it('makes nothing until the page has told of it', async () => {
      const colleague = entryImportApi(app, await openCashier([View, Create]));
      const checkId = await openEntryCheck(api, [PC00001]);
      const shown = await readKey(checkId);
      // The same file, taken in by a colleague.
      await makeEntryImport(colleague, [PC00001]);

      const late = await api.create(checkId, NO_CHOICES, shown);

      expect([late.status, late.code]).toEqual([409, EApiErrorCode.EntryImportStale]);
      expect(await app.prisma.entryImport.count()).toBe(1);

      const told = await api.create(checkId, NO_CHOICES, await readKey(checkId));

      expect(told.status).toBe(201);
      expect(await app.prisma.journalEntry.count()).toBe(2);
    });

    it('makes the drafts of one upload alone when two of a file are pressed at once', async () => {
      const colleague = entryImportApi(app, await openCashier([View, Create]));
      const own = await openEntryCheck(api, [PC00001]);
      const theirs = await openEntryCheck(colleague, [PC00001]);
      const [ownKey, theirKey] = [await readKey(own), await readKey(theirs)];

      const [first, second] = await runInOrder(
        app,
        (tx) => app.get(LedgerWriteService).lockEntryImports(tx, books.company.id),
        () => api.create(own, NO_CHOICES, ownKey),
        () => colleague.create(theirs, NO_CHOICES, theirKey),
      );

      expect([first.status, second.status, second.code]).toEqual([
        201,
        409,
        EApiErrorCode.EntryImportStale,
      ]);
      expect([await app.prisma.entryImport.count(), await app.prisma.journalEntry.count()]).toEqual(
        [1, 1],
      );
    });

    it('goes on when a draft the page told of was posted meanwhile', async () => {
      const typed = await typePayment(app, books);
      const checkId = await openEntryCheck(api, [PC00001]);
      const shown = await readKey(checkId);
      const { status } = await journalApi(app.api, books.accountant).post(typed.id, typed.version);
      expect(status).toBe(200);

      expect((await api.create(checkId, NO_CHOICES, shown)).status).toBe(201);
    });
  });

  describe('2k: "Gộp vào bút toán Nháp đó"', () => {
    const into = ({ id }: { id: string }) => ({ merges: [{ rowNo: 2, journalEntryId: id }] });

    /** What the form of a draft sends when nothing but `over` was typed. */
    const sentAgain = (draft: IJournalEntry, over: object = {}) => ({
      ...sentBack(draft),
      documentTypeId: draft.documentType?.id ?? null,
      documentNumberSource: draft.documentNumberSource,
      documentNumber: draft.documentNumber,
      expectedDocumentNumber: null,
      version: draft.version,
      ...over,
    });

    /** Holds the draft: whoever changes it, or adds rows to it, waits. */
    const hold =
      ({ id }: { id: string }) =>
      (tx: Parameters<Parameters<typeof runInOrder>[1]>[0]) =>
        tx.$queryRaw`SELECT "id" FROM "journal_entries" WHERE "id" = ${id} FOR UPDATE`;

    it('adds the rows to the draft, which stays the entry of whoever typed it', async () => {
      const draft = await typePayment(app, books);

      const made = await makeEntryImport(api, [PC00001], into(draft));

      expect(made).toMatchObject({ entryCount: 0, mergedCount: 1, skippedCount: 0 });
      const merged = await readEntry(draft.id);
      expect(merged).toMatchObject({
        origin: EJournalEntryOrigin.Manual,
        postingDate: '2025-08-02',
        documentDate: '2025-08-01',
        description: draft.description,
        totalAmount: 25_000_000,
        version: draft.version + 1,
      });
      expect(linesOf(merged)).toEqual([
        ['331', 5_000_000, 0],
        ['1121', 0, 5_000_000],
        ['331', 20_000_000, 0],
        ['1121', 0, 20_000_000],
      ]);
      expect(merged.entryImport?.lines.map(({ lineId, rowNo }) => [lineId, rowNo])).toEqual(
        merged.lines.slice(2).map(({ id }) => [id, 2]),
      );
      expect(merged.cashFlowLines.reduce((sum, { amount }) => sum + amount, 0)).toBe(25_000_000);
      expect(await readImport(made.id)).toMatchObject({
        status: EEntryImportStatus.Draft,
        entryCount: 0,
        merged: [
          {
            documentNumber: 'PC00001',
            rowNos: [2],
            totalAmount: 20_000_000,
            entry: { id: draft.id, documentNumber: 'PC00001', status: EJournalEntryStatus.Draft },
          },
        ],
      });
      expect((await readAudit()).slice(-2)).toEqual([
        {
          action: EAuditAction.Create,
          objectType: EAuditObjectType.EntryImport,
          objectId: made.id,
        },
        {
          action: EAuditAction.Update,
          objectType: EAuditObjectType.JournalEntry,
          objectId: draft.id,
        },
      ]);
    });

    it('marks a line in the draft, naming the file it came from', async () => {
      const draft = await typePayment(app, books);

      await makeEntryImport(api, [{ ...PC00001, debitParty: 'DT00999' }], into(draft));

      expect((await readEntry(draft.id)).entryImport?.marks).toMatchObject([
        {
          code: EEntryImportMarkCode.PartyUnusable,
          params: { partyCode: 'DT00999' },
          rowNo: 2,
          fileName: FILE_NAME,
          canBeDismissed: false,
        },
      ]);
    });

    it('asks for "Sửa" too', async () => {
      const draft = await typePayment(app, books);
      const creator = entryImportApi(app, await openCashier([View, Create]));
      const checkId = await openEntryCheck(creator, [PC00001]);

      const refused = await creator.create(checkId, { ...NO_CHOICES, ...into(draft) });
      const apart = await creator.create(checkId);

      expect([refused.status, refused.code]).toEqual([403, EApiErrorCode.PermissionDenied]);
      expect([apart.status, apart.data]).toMatchObject([201, { entryCount: 1, mergedCount: 0 }]);
    });

    it('says on the page of the import that the draft was deleted since', async () => {
      const draft = await typePayment(app, books);
      const made = await makeEntryImport(api, [PC00001], into(draft));

      await journalApi(app.api, books.accountant).remove(draft.id, draft.version + 1);

      expect((await readImport(made.id)).merged).toMatchObject([{ entry: null }]);
    });

    it('adds the rows to what somebody saved just before', async () => {
      const draft = await typePayment(app, books);
      const checkId = await openEntryCheck(api, [PC00001]);

      const [saved, made] = await runInOrder(
        app,
        hold(draft),
        () =>
          journalApi(app.api, books.accountant).update(
            draft.id,
            sentAgain(draft, { description: 'Trả tiền hàng, đã sửa' }),
          ),
        () => api.create(checkId, { ...NO_CHOICES, ...into(draft) }),
      );

      expect([saved.status, made.status]).toEqual([200, 201]);
      expect(await readEntry(draft.id)).toMatchObject({
        description: 'Trả tiền hàng, đã sửa',
        totalAmount: 25_000_000,
        version: draft.version + 2,
      });
    });

    it('keeps the rows from being saved away by who had the draft open', async () => {
      const draft = await typePayment(app, books);
      const colleague = await openCashier([View, Update]);
      const checkId = await openEntryCheck(api, [PC00001]);

      const [made, saved] = await runInOrder(
        app,
        hold(draft),
        () => api.create(checkId, { ...NO_CHOICES, ...into(draft) }),
        () => journalApi(app.api, colleague).update(draft.id, sentAgain(draft)),
      );

      expect([made.status, saved.status, saved.code]).toEqual([
        201,
        409,
        EApiErrorCode.JournalEntryChanged,
      ]);
      expect(await readEntry(draft.id)).toMatchObject({ totalAmount: 25_000_000 });
    });

    it.each(['post', 'remove'] as const)('makes nothing at all after a %s of it', async (act) => {
      const draft = await typePayment(app, books);
      const checkId = await openEntryCheck(api, [PC00001, { ...PC00001, documentNumber: 'PC2' }]);

      const [, made] = await runInOrder(
        app,
        hold(draft),
        () => journalApi(app.api, books.accountant)[act](draft.id, draft.version),
        () => api.create(checkId, { ...NO_CHOICES, ...into(draft) }),
      );

      expect([made.status, made.code]).toEqual([409, EApiErrorCode.EntryImportStale]);
      expect(await app.prisma.entryImport.count()).toBe(0);
      expect(
        await app.prisma.storedFile.findUniqueOrThrow({ where: { id: checkId } }),
      ).toMatchObject({ attachedAt: null });
    });
  });

  describe('the pages of an import', () => {
    it('list the imports of the company, the newest first', async () => {
      const older = await makeEntryImport(api, [PC00001]);
      const newer = await makeEntryImport(
        api,
        [
          { ...PC00001, documentDate: '05/08/2025' },
          { ...PC00001, documentNumber: 'PC00002' },
        ],
        { fileName: 'so-08-2025.xlsx' },
      );
      const elsewhere = entryImportApi(
        app,
        await registerClerk(app, await createCompany(app), CompanyRole.ACCOUNTANT, [View]),
      );

      const reply = await api.list();

      expect(entryImportSchema.array().parse(reply.data)).toMatchObject([
        {
          id: newer.id,
          fileName: 'so-08-2025.xlsx',
          fromMonth: '2025-07',
          toMonth: '2025-08',
          createdBy: { id: books.accountant.userId },
          status: EEntryImportStatus.Draft,
          entryCount: 2,
          draftCount: 2,
          postedCount: 0,
          version: 0,
        },
        { id: older.id, fileName: FILE_NAME, entryCount: 1 },
      ]);
      expect((await elsewhere.list()).data).toEqual([]);
      const [page, entries] = [await elsewhere.read(older.id), await elsewhere.entries(older.id)];
      expect([page, entries].map(({ status, code }) => [status, code])).toEqual([
        [404, EApiErrorCode.EntryImportNotFound],
        [404, EApiErrorCode.EntryImportNotFound],
      ]);
    });

    it('show the entries in the order of the file, a page at a time', async () => {
      const rows = Array.from({ length: 51 }, (_, index) => ({
        ...PC00001,
        documentNumber: `PC${String(index + 1).padStart(5, '0')}`,
        // The later the row, the earlier its day.
        documentDate: index < 25 ? '20/07/2025' : '05/07/2025',
      }));
      const { id } = await makeEntryImport(api, rows);

      const first = entryImportListEntrySchema.array().parse((await api.entries(id)).data);
      const second = entryImportListEntrySchema.array().parse((await api.entries(id, 2)).data);

      expect([...first, ...second].map(({ rowNo }) => rowNo)).toEqual(
        rows.map((_, index) => index + 2),
      );
      expect(second).toMatchObject([
        {
          rowNo: 52,
          documentNumber: 'PC00051',
          entryNumber: null,
          postingDate: '2025-07-05',
          totalAmount: 20_000_000,
          status: EJournalEntryStatus.Draft,
        },
      ]);
      expect(await readImport(id)).toMatchObject({ entryCount: 51, totalAmount: 1_020_000_000 });
    });

    it('hide what tells of pay from who may not see any (QT-59 d)', async () => {
      const cashier = entryImportApi(app, await openCashier([View]));
      const { id } = await makeEntryImport(api, [
        PC00001,
        PAY,
        { ...PAY, documentNumber: 'PKT00002', currency: 'USD', foreignAmount: 100.555 },
      ]);

      const [masked, whole] = [await readImport(id, cashier), await readImport(id)];

      expect(masked).toMatchObject({
        payrollMasked: true,
        totalAmount: null,
        skipped: [{ totalAmount: null, faults: [{ params: { value: null } }] }],
      });
      expect(whole).toMatchObject({
        payrollMasked: false,
        totalAmount: 40_000_000,
        skipped: [{ totalAmount: 20_000_000, faults: [{ params: { value: '100.555' } }] }],
      });
      const amountsFor = async (reader: TEntryImportApi) =>
        entryImportListEntrySchema
          .array()
          .parse((await reader.entries(id)).data)
          .map(({ totalAmount }) => totalAmount);
      expect([await amountsFor(cashier), await amountsFor(api)]).toEqual([
        [20_000_000, null],
        [20_000_000, 20_000_000],
      ]);
    });

    it('say that the month has a payroll import already, and so does the page of that one', async () => {
      const { id } = await makeEntryImport(api, [PAY]);
      const payrolls = payrollApi(app, books.accountant);
      const makePayroll = async (month: string): Promise<string> => {
        const fileMonth = `${month.slice(5)}/${month.slice(0, 4)}`;
        const reply = await payrolls.create([{ ...NV012, month: fileMonth }], { month });
        expect(reply.status).toBe(201);
        return payrollImportSchema.parse(reply.data).id;
      };
      const isRepeated = async (payrollId: string): Promise<boolean> =>
        payrollImportDetailSchema.parse((await payrolls.read(payrollId)).data).hasEntryImport;
      expect((await readImport(id)).hasPayrollImport).toBe(false);

      const [july, august] = [await makePayroll('2025-07'), await makePayroll('2025-08')];

      expect((await readImport(id)).hasPayrollImport).toBe(true);
      expect([await isRepeated(july), await isRepeated(august)]).toEqual([true, false]);

      const { version, draftCount } = await readImport(id);
      await api.remove(id, { version, draftCount, takenInCount: 0, keptInCount: 0 });

      expect(await isRepeated(july)).toBe(false);
    });
  });

  describe('what leaves Finny', () => {
    const readExports = () =>
      app.prisma.auditLog.findMany({
        where: { action: EAuditAction.Export },
        orderBy: { seq: 'asc' },
        select: { objectType: true, objectId: true, actorId: true, after: true },
      });

    it('is the file as it was sent, for who may import or post, and is logged', async () => {
      const poster = await openCashier([View, Post]);
      const bytes = await composeEntryFile([PC00001]);
      const { data } = await api.upload(bytes, FILE_NAME);
      const reply = await api.create((data as { id: string }).id);
      const { id } = madeEntryImportSchema.parse(reply.data);

      const response = await entryImportApi(app, poster).file(id);

      expect(response.status).toBe(200);
      expect(Buffer.from(await response.arrayBuffer()).equals(bytes)).toBe(true);
      expect(await readExports()).toEqual([
        {
          objectType: EAuditObjectType.EntryImport,
          objectId: id,
          actorId: poster.userId,
          after: { fileName: FILE_NAME },
        },
      ]);
    });

    it('is not for who may only look', async () => {
      const viewer = entryImportApi(
        app,
        await registerClerk(app, books.company, CompanyRole.REPORT_VIEWER, [View]),
      );
      const { id } = await makeEntryImport(api, [{ ...PC00001, amount: -5 }]);

      const replies = [await viewer.file(id), await viewer.importErrorRows(id)];

      expect(replies.map(({ status }) => status)).toEqual([403, 403]);
      expect(await readExports()).toEqual([]);
    });

    it('is every row of the documents left out, from the check as from the import', async () => {
      const rows = [PC00001, { ...HD00001[0], amount: -5 }, HD00001[1] ?? {}];
      const checkId = await openEntryCheck(api, rows);

      const checked = await api.errorRows(checkId, { ...NO_CHOICES, ...chooseVat() });
      const { data } = await api.create(checkId, { ...NO_CHOICES, ...chooseVat() });
      const { id } = madeEntryImportSchema.parse(data);
      const kept = await api.importErrorRows(id);

      const file = entryImportErrorFileSchema.parse(checked.data);
      expect(file).toMatchObject({
        fileName: FILE_NAME,
        skipped: [{ documentNumber: 'HD00001', rowNos: [3, 4], faults: [{ rowNo: 3 }] }],
        rows: [{ rowNo: 3 }, { rowNo: 4 }],
      });
      expect(kept.data).toEqual(checked.data);
      expect((await readExports()).map(({ objectId }) => objectId)).toEqual([checkId, id]);
    });
  });

  describe('"Đã kiểm, bỏ dấu"', () => {
    const makeMarked = async () => {
      const made = await makeEntryImport(api, [{ ...PC00001, currency: 'XYZ', foreignAmount: 10 }]);
      const [draft] = await readDrafts(made.id);
      const mark = draft?.entryImport?.marks.find(
        ({ code }) => code === EEntryImportMarkCode.CurrencyUnusable,
      );
      if (draft === undefined || mark === undefined) throw new Error('the draft has no mark');
      return { draft, mark };
    };

    it('takes the mark away, and leaves the draft as whoever has it open knows it', async () => {
      const { draft, mark } = await makeMarked();
      expect(mark).toMatchObject({
        params: { currencyCode: 'XYZ' },
        lineId: null,
        fileName: null,
        canBeDismissed: true,
      });

      const reply = await api.dismissMark(mark.id);
      const again = await api.dismissMark(mark.id);

      expect([reply.status, again.status]).toEqual([204, 204]);
      expect(await readEntry(draft.id)).toMatchObject({
        version: draft.version,
        entryImport: { marks: [] },
      });
      expect((await readAudit()).slice(1)).toEqual([
        {
          action: EAuditAction.Update,
          objectType: EAuditObjectType.JournalEntry,
          objectId: draft.id,
        },
      ]);
    });

    it('is for who may change entries, on a mark that only looking can settle', async () => {
      const { mark } = await makeMarked();
      const creator = entryImportApi(app, await openCashier([View, Create]));
      const made = await makeEntryImport(api, [
        { ...PC00001, documentNumber: 'PC00002', debitParty: 'DT00999' },
      ]);
      const [draft] = await readDrafts(made.id);
      const [partyMark] = draft?.entryImport?.marks ?? [];

      const [denied, refused] = [
        await creator.dismissMark(mark.id),
        await api.dismissMark(partyMark?.id ?? ''),
      ];

      expect([denied, refused].map(({ status, code }) => [status, code])).toEqual([
        [403, EApiErrorCode.PermissionDenied],
        [400, EApiErrorCode.ValidationFailed],
      ]);
    });

    it('is over once the line of the mark is gone', async () => {
      const made = await makeEntryImport(api, [{ ...PC00001, debitParty: 'DT00999' }]);
      const [draft] = await readDrafts(made.id);
      const [mark] = draft?.entryImport?.marks ?? [];
      await journalApi(app.api, books.accountant).remove(draft?.id ?? '', draft?.version ?? 0);

      const reply = await api.dismissMark(mark?.id ?? '');

      expect([reply.status, reply.code]).toEqual([409, EApiErrorCode.EntryImportStale]);
    });
  });
});
