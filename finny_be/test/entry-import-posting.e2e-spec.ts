import { randomUUID } from 'node:crypto';
import {
  EApiErrorCode,
  EAuditAction,
  EAuditObjectType,
  EEntryImportMarkCode,
  EEntryImportStatus,
  EJournalEntryStatus,
  EJournalIssueCode,
  EPermissionAction,
  IEntryImportDetail,
  IJournalEntry,
  IJournalEntryDetail,
} from '@finny/shared';
import { CompanyRole, Prisma } from '@prisma/client';
import { z } from 'zod';
import { toDateColumn } from '../src/database/date-column';
import { BalanceComparisonService } from '../src/modules/journal/balance-comparison.service';
import { EXPORTED_ENTRY_SELECT, toPeriodEntry } from '../src/modules/journal/misa-export.view';
import { createCompany } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import {
  entryImportDetailSchema,
  entryImportIssueSchema,
  postedEntryImportSchema,
} from './support/entry-import-schemas';
import {
  entryImportApi,
  HD00001,
  IEntryImportBooks,
  makeEntryImport,
  openEntryImportBooks,
  PC00001,
  TEntryCells,
  TEntryImportApi,
  typePayment,
} from './support/entry-imports';
import { IClerk, journalApi, lineOf, registerClerk, storeEvidence } from './support/journal-books';
import {
  amendedSchema,
  correctionsApi,
  reversedSchema,
  sentBack,
  sentLineOf,
} from './support/journal-corrections';
import {
  journalEntryDetailSchema,
  journalEntryPreviewSchema,
  journalIssueSchema,
} from './support/journal-schemas';
import { editOf, misaEntryDetailSchema, misaVersionApi } from './support/misa-version';
import { runInOrder } from './support/overlap';
import { nightOf, runNight } from './support/reconciliation';
import { runMigrations, SEED_MIGRATIONS } from './support/seed-catalogs';

const { View, Create, Post } = EPermissionAction;
const { Draft, Posted } = EJournalEntryStatus;

/** 10 million sold to DT00200 on 10/07/2025, with nothing left to choose. */
const SALE: TEntryCells = HD00001[0] ?? {};

/** The rent of July, whose cost asks for a department the file does not say. */
const RENT: TEntryCells = {
  documentDate: '31/07/2025',
  documentNumber: 'PC00008',
  voucherType: 'Phiếu chi',
  description: 'Thuê văn phòng tháng 7',
  debitAccount: '6427',
  creditAccount: '1121',
  amount: 12_000_000,
  creditFundSource: 'VCB-MD',
  expenseItem: 'Thuê văn phòng',
};

/** A loan paid back in dollars on one document: the principal, then the interest. */
const LOAN: readonly TEntryCells[] = [
  { debitAccount: '3411', amount: 25_000_000, foreignAmount: 1000 },
  { debitAccount: '635', amount: 1_250_000, foreignAmount: 50 },
].map((row) => ({
  documentDate: '31/07/2025',
  documentNumber: 'PC00050',
  voucherType: 'Phiếu chi',
  description: 'Trả gốc và lãi vay tháng 7',
  creditAccount: '1122',
  creditFundSource: 'VCB-USD',
  currency: 'USD',
  ...row,
}));

/** By line of `LOAN` in the books: a row is a debit, then its credit. */
const LOAN_CONTRAS = ['1122', '3411', '1122', '635'];
/** Amount, contra accounts, line of B03. */
const LOAN_FLOWS = [
  [25_000_000, '3411', '34'],
  [1_250_000, '635', '04'],
];

const refusalSchema = z.looseObject({ code: z.string(), details: z.array(journalIssueSchema) });

/** FIN-13 UC 4.17 bước 5 to 7: "Ghi sổ lần nhập", and a draft of it posted by itself (5d). */
describe('Entry imports: posting the drafts (e2e)', () => {
  let app: ITestApp;
  let books: IEntryImportBooks;
  let api: TEntryImportApi;
  let journal: ReturnType<typeof journalApi>;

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
    journal = journalApi(app.api, books.accountant);
  });

  const readImport = async (id: string): Promise<IEntryImportDetail> =>
    entryImportDetailSchema.parse((await api.read(id)).data);

  /** "Ghi sổ lần nhập" on the page of the import as it is now. */
  const postAsShown = async (id: string, poster = api): Promise<IReply> => {
    const { version, draftCount, takenIn } = await readImport(id);
    return poster.post(id, { version, draftCount, takenInCount: takenIn.length });
  };

  const postedOf = ({ status, data, body }: IReply) => {
    if (status !== 200) throw new Error(`answered ${status}: ${JSON.stringify(body)}`);
    return postedEntryImportSchema.parse(data);
  };

  const listIssues = async (id: string, page = 1) =>
    entryImportIssueSchema.array().parse((await api.issues(id, page)).data);

  const describeIssue = ({
    documentNumber,
    rowNo,
    issue,
  }: z.infer<typeof entryImportIssueSchema>) => [documentNumber, rowNo, issue.code];

  const readEntry = async (id: string): Promise<IJournalEntryDetail> =>
    journalEntryDetailSchema.parse((await journal.read(id)).data);

  /** The entries of an import, in the order of the file. */
  const readEntries = async (entryImportId: string): Promise<IJournalEntryDetail[]> => {
    const rows = await app.prisma.journalEntry.findMany({
      where: { entryImportId },
      orderBy: { entryImportRow: 'asc' },
      select: { id: true },
    });
    return Promise.all(rows.map(({ id }) => readEntry(id)));
  };

  /** The entry of a file that makes one. */
  const readOnlyEntry = async (entryImportId: string): Promise<IJournalEntryDetail> => {
    const [entry, ...others] = await readEntries(entryImportId);
    if (entry === undefined || others.length > 0) throw new Error('the file makes one entry');
    return entry;
  };

  const contraTextsOf = ({ lines }: Pick<IJournalEntry, 'lines'>): string[] =>
    lines.map(({ contraAccountText }) => contraAccountText);

  /** Amount, contra accounts, line of B03. */
  const flowsOf = ({ cashFlowLines }: Pick<IJournalEntry, 'cashFlowLines'>) =>
    cashFlowLines.map(({ amount, contraAccountText, indicator }) => [
      amount,
      contraAccountText,
      indicator?.code,
    ]);

  const numbersOf = async (entryImportId: string) =>
    (await readEntries(entryImportId)).map(({ documentNumber, entryNumber, status }) => [
      documentNumber,
      entryNumber,
      status,
    ]);

  /** What the form of a draft sends with `over` typed in it. */
  const typedOver = (draft: IJournalEntryDetail, over: object = {}) => ({
    ...sentBack(draft),
    documentTypeId: draft.documentType?.id ?? null,
    documentNumberSource: draft.documentNumberSource,
    documentNumber: draft.documentNumber,
    expectedDocumentNumber: null,
    ...over,
  });

  /** The lines of an entry in dollars, as its form sends them. */
  const sentInDollars = ({ lines }: Pick<IJournalEntry, 'lines'>) =>
    lines.map((line) => ({
      ...sentLineOf(line),
      foreignAmount: line.foreignAmount,
      rateType: line.rateType,
    }));

  /** Saves a draft as its form would, with `over` typed in it. */
  const save = async (draft: IJournalEntryDetail | undefined, over: object = {}): Promise<void> => {
    if (draft === undefined) throw new Error('there is no such draft');
    const reply = await journal.update(draft.id, {
      version: draft.version,
      ...typedOver(draft, over),
    });
    if (reply.status !== 200) {
      throw new Error(`the save answered ${reply.status}: ${JSON.stringify(reply.body)}`);
    }
  };

  const lockPeriod = (month: string) =>
    app.prisma.accountingPeriod.update({
      where: { id: books.periods.get(month)?.id },
      data: { status: 'LOCKED' },
    });

  const openJanuary2027 = async (): Promise<void> => {
    const { id: fiscalYearId } = await app.prisma.fiscalYear.create({
      data: {
        companyId: books.company.id,
        year: 2027,
        startDate: toDateColumn('2027-01-01'),
        endDate: toDateColumn('2027-12-31'),
      },
    });
    await app.prisma.accountingPeriod.create({
      data: {
        companyId: books.company.id,
        fiscalYearId,
        number: 1,
        startDate: toDateColumn('2027-01-01'),
        endDate: toDateColumn('2027-01-31'),
      },
    });
  };

  /** The balances are those of the lines, and the checksums those the nightly check finds again. */
  const expectSoundBooks = async (): Promise<void> => {
    const differences = await app.prisma.$transaction((tx) =>
      app
        .get(BalanceComparisonService)
        .compare(tx, { companyId: books.company.id, day: '2026-01-31' }),
    );
    expect(differences).toEqual([]);
    await runNight(app, nightOf(25));
    expect(await app.prisma.ledgerIntegrityFinding.count()).toBe(0);
  };

  const openPoster = (): Promise<IClerk> =>
    registerClerk(app, books.company, CompanyRole.CASHIER, [View, Post]);

  describe('"Ghi sổ lần nhập"', () => {
    it('posts every draft by its posting date, under the numbers of the file (S6)', async () => {
      const { id } = await makeEntryImport(api, [SALE, PC00001]);

      const reply = await api.post(id, { version: 0, draftCount: 2, takenInCount: 0 });

      const entryNumbers = [{ first: 'BT-2025-00001', last: 'BT-2025-00002' }];
      expect(postedOf(reply)).toMatchObject({
        entryImport: {
          id,
          status: EEntryImportStatus.Posted,
          entryCount: 2,
          draftCount: 0,
          postedCount: 2,
          version: 1,
        },
        posting: { postedCount: 2, entryNumbers },
      });
      expect(await numbersOf(id)).toEqual([
        ['HD00001', 'BT-2025-00002', Posted],
        ['PC00001', 'BT-2025-00001', Posted],
      ]);
      expect(await readImport(id)).toMatchObject({
        lastPostedBy: { id: books.accountant.userId },
        lastPosting: { postedCount: 2, entryNumbers },
      });
      expect(await listIssues(id)).toEqual([]);
      await expectSoundBooks();
    });

    it('logs each entry, then the import, and sends no notice', async () => {
      const { id } = await makeEntryImport(api, [PC00001, SALE]);
      await postAsShown(id);

      const lines = await app.prisma.auditLog.findMany({
        where: { action: EAuditAction.Post },
        orderBy: { seq: 'asc' },
        select: { objectType: true, objectId: true, after: true },
      });
      expect(lines.map(({ objectType }) => objectType)).toEqual([
        EAuditObjectType.JournalEntry,
        EAuditObjectType.JournalEntry,
        EAuditObjectType.EntryImport,
      ]);
      expect(lines[2]).toMatchObject({
        objectId: id,
        after: {
          entryCount: 2,
          entryNumbers: [{ first: 'BT-2025-00001', last: 'BT-2025-00002' }],
        },
      });
      expect(lines[0]?.after).toMatchObject({ missingAttachment: false });
      expect(await app.prisma.notificationOutbox.count()).toBe(0);
    });

    it('counts the numbers of each year apart, by the posting date (S1)', async () => {
      await lockPeriod('2025-12');
      const { id, skippedCount } = await makeEntryImport(api, [
        PC00001,
        {
          ...PC00001,
          documentNumber: 'PC00020',
          documentDate: '30/12/2025',
          postingDate: '02/01/2026',
        },
        { ...SALE, documentNumber: 'HD00021', documentDate: '05/01/2026' },
      ]);
      expect(skippedCount).toBe(0);

      const { posting } = postedOf(await postAsShown(id));

      expect(posting).toEqual({
        postedCount: 3,
        entryNumbers: [
          { first: 'BT-2025-00001', last: 'BT-2025-00001' },
          { first: 'BT-2026-00001', last: 'BT-2026-00002' },
        ],
      });
      expect((await numbersOf(id))[1]).toEqual(['PC00020', 'BT-2026-00001', Posted]);
      const january = await app.prisma.accountBalance.findMany({
        where: { periodId: books.periods.get('2026-01')?.id, account: { code: '331' } },
        select: { debit: true },
      });
      expect(january.map(({ debit }) => debit.toNumber())).toEqual([20_000_000]);
    });

    it('keeps a draft that lacks something, says what, and goes on once it has it (5a)', async () => {
      const { id } = await makeEntryImport(api, [PC00001, RENT]);
      const before = await listIssues(id);
      expect(before.map(describeIssue)).toEqual([
        ['PC00008', 3, EJournalIssueCode.LineDimensionRequired],
      ]);
      expect(before[0]).toMatchObject({
        fileName: null,
        issue: { lineNo: 1, params: { accountCode: '6427', dimension: 'DEPARTMENT' } },
      });

      const first = postedOf(await postAsShown(id));

      expect(first).toMatchObject({
        entryImport: { status: EEntryImportStatus.PartlyPosted, draftCount: 1, postedCount: 1 },
        posting: { postedCount: 1 },
      });
      expect(await listIssues(id)).toEqual(before);

      const department = await app.prisma.department.findFirstOrThrow({ where: { code: 'KT' } });
      const rent = (await readEntries(id))[1];
      await save(rent, {
        lines: sentBack(rent as IJournalEntryDetail).lines.map((line, index) =>
          index === 0 ? { ...line, departmentId: department.id } : line,
        ),
      });
      const second = postedOf(await postAsShown(id));

      expect(second).toMatchObject({
        entryImport: { status: EEntryImportStatus.Posted, version: 2 },
        posting: {
          postedCount: 1,
          entryNumbers: [{ first: 'BT-2025-00002', last: 'BT-2025-00002' }],
        },
      });
      await expectSoundBooks();
    });

    it('changes nothing when no draft can be posted', async () => {
      const { id } = await makeEntryImport(api, [RENT]);

      const answer = postedOf(await postAsShown(id));

      expect(answer).toMatchObject({
        entryImport: { status: EEntryImportStatus.Draft, draftCount: 1, version: 0 },
        posting: null,
      });
      expect(await readImport(id)).toMatchObject({ lastPostedAt: null, lastPosting: null });
      expect(await app.prisma.journalNumberCounter.count()).toBe(0);
      expect(await app.prisma.accountBalance.count()).toBe(0);
    });

    it('keeps the drafts of a period locked since, and no other', async () => {
      const { id } = await makeEntryImport(api, [
        PC00001,
        { ...PC00001, documentNumber: 'PC00002', documentDate: '02/08/2025' },
      ]);
      await lockPeriod('2025-07');

      const { posting } = postedOf(await postAsShown(id));

      expect(posting?.postedCount).toBe(1);
      expect(await numbersOf(id)).toEqual([
        ['PC00001', null, Draft],
        ['PC00002', 'BT-2025-00001', Posted],
      ]);
      expect(await listIssues(id)).toMatchObject([
        {
          rowNo: 2,
          issue: { code: EJournalIssueCode.PeriodNotOpen, params: { period: '2025-07' } },
        },
      ]);
    });

    it('is refused as a whole without a chief accountant, and the page still says what is missing', async () => {
      const { id } = await makeEntryImport(api, [PC00001, RENT]);
      await app.prisma.company.update({
        where: { id: books.company.id },
        data: { chiefAccountantId: null },
      });

      const reply = await postAsShown(id);

      expect([reply.status, reply.code]).toEqual([409, EApiErrorCode.ChiefAccountantMissing]);
      expect((await listIssues(id)).map(describeIssue)).toEqual([
        ['PC00008', 3, EJournalIssueCode.LineDimensionRequired],
      ]);
    });

    it('is for who may post, on an import of their company', async () => {
      const { id } = await makeEntryImport(api, [PC00001]);
      const creator = entryImportApi(
        app,
        await registerClerk(app, books.company, CompanyRole.REPORT_VIEWER, [View, Create]),
      );
      const elsewhere = entryImportApi(
        app,
        await registerClerk(app, await createCompany(app), CompanyRole.ACCOUNTANT, [View, Post]),
      );
      const shown = { version: 0, draftCount: 1, takenInCount: 0 };

      const replies = [
        await creator.post(id, shown),
        await elsewhere.post(id, shown),
        await elsewhere.issues(id),
      ];

      expect(replies.map(({ status, code }) => [status, code])).toEqual([
        [403, EApiErrorCode.PermissionDenied],
        [404, EApiErrorCode.EntryImportNotFound],
        [404, EApiErrorCode.EntryImportNotFound],
      ]);
      expect((await numbersOf(id))[0]?.[2]).toBe(Draft);
    });

    it('names nobody of a line about pay to who may not see it (QT-59 d)', async () => {
      const cashier = await registerClerk(app, books.company, CompanyRole.CASHIER, [View]);
      const { id } = await makeEntryImport(api, [
        { ...RENT, department: 'KTX', expenseItem: 'Lương và các khoản trích theo lương' },
        { ...RENT, documentNumber: 'PC00009', department: 'KTY' },
      ]);
      const paramsFor = async (reader: TEntryImportApi) =>
        entryImportIssueSchema
          .array()
          .parse((await reader.issues(id)).data)
          .map(({ rowNo, issue }) => [rowNo, issue.params?.departmentCode]);

      expect(await paramsFor(api)).toEqual([
        [2, 'KTX'],
        [3, 'KTY'],
      ]);
      expect(await paramsFor(entryImportApi(app, cashier))).toEqual([
        [2, undefined],
        [3, 'KTY'],
      ]);
    });

    it('lists what is missing 50 a page', async () => {
      const rows = Array.from({ length: 51 }, (_, index) => ({
        ...RENT,
        documentNumber: `PC${String(index + 1).padStart(5, '0')}`,
      }));
      const { id } = await makeEntryImport(api, rows);

      const reply = await api.issues(id);

      expect(reply.body).toMatchObject({ meta: { total: 51, totalPages: 2, page: 1 } });
      expect((await listIssues(id, 2)).map(({ rowNo }) => rowNo)).toEqual([52]);
    });
  });

  describe('who presses, and when (5c)', () => {
    it('tells whoever posted it the same again, and anyone else that it was done', async () => {
      const { id } = await makeEntryImport(api, [PC00001, RENT]);
      const colleague = entryImportApi(app, await openPoster());
      const shown = { version: 0, draftCount: 2, takenInCount: 0 };

      const first = postedOf(await api.post(id, shown));
      const again = postedOf(await api.post(id, shown));
      const other = await colleague.post(id, shown);

      expect(again).toEqual(first);
      expect([other.status, other.code]).toEqual([409, EApiErrorCode.EntryImportStale]);
      expect((await numbersOf(id)).map(([, entryNumber]) => entryNumber)).toEqual([
        'BT-2025-00001',
        null,
      ]);
    });

    it('says so when the drafts are no longer those the dialog counted', async () => {
      const { id } = await makeEntryImport(api, [PC00001, SALE]);
      const [payment] = await readEntries(id);
      await journal.remove(payment?.id ?? '', payment?.version ?? 0);

      const reply = await api.post(id, { version: 0, draftCount: 2, takenInCount: 0 });

      expect([reply.status, reply.code]).toEqual([409, EApiErrorCode.EntryImportStale]);
      expect(
        postedOf(await api.post(id, { version: 0, draftCount: 1, takenInCount: 0 })).posting
          ?.postedCount,
      ).toBe(1);
    });

    it('says so when rows of another file were added to a draft since', async () => {
      const { id } = await makeEntryImport(api, [PC00001]);
      const [draft] = await readEntries(id);
      const shown = { version: 0, draftCount: 1, takenInCount: 0 };
      await makeEntryImport(api, [{ ...PC00001, amount: 2_000_000 }], {
        fileName: 'bo-sung.xlsx',
        merges: [{ rowNo: 2, journalEntryId: draft?.id ?? '' }],
      });

      const unaware = await api.post(id, shown);

      expect([unaware.status, unaware.code]).toEqual([409, EApiErrorCode.EntryImportStale]);
      expect(postedOf(await postAsShown(id)).posting?.postedCount).toBe(1);
      expect((await readEntries(id)).map(({ totalAmount }) => totalAmount)).toEqual([22_000_000]);
    });

    /** The books of the company, which every posting waits for. */
    const holdBooks = async () => {
      const { id: companyId } = books.company;
      await app.prisma.ledgerState.upsert({
        where: { companyId },
        update: {},
        create: { companyId },
      });
      return (tx: Prisma.TransactionClient) =>
        tx.$queryRaw`SELECT 1 FROM "ledger_states" WHERE "companyId" = ${companyId} FOR UPDATE`;
    };

    it('posts once when two people press at once', async () => {
      const { id } = await makeEntryImport(api, [PC00001, SALE]);
      const colleague = entryImportApi(app, await openPoster());
      const shown = { version: 0, draftCount: 2, takenInCount: 0 };

      const [first, second] = await runInOrder(
        app,
        await holdBooks(),
        () => api.post(id, shown),
        () => colleague.post(id, shown),
      );

      expect([first.status, second.status, second.code]).toEqual([
        200,
        409,
        EApiErrorCode.EntryImportStale,
      ]);
      expect((await numbersOf(id)).map(([, entryNumber]) => entryNumber)).toEqual([
        'BT-2025-00001',
        'BT-2025-00002',
      ]);
      await expectSoundBooks();
    });

    it('and one of its drafts posted by itself never go over each other', async () => {
      const made = await makeEntryImport(api, [PC00001, SALE]);
      const [payment] = await readEntries(made.id);
      const alone = () => journal.post(payment?.id ?? '', payment?.version ?? 0);
      const whole = () => api.post(made.id, { version: 0, draftCount: 2, takenInCount: 0 });

      const [single, late] = await runInOrder(app, await holdBooks(), alone, whole);

      expect([single.status, late.status, late.code]).toEqual([
        200,
        409,
        EApiErrorCode.EntryImportStale,
      ]);

      const other = await makeEntryImport(api, [{ ...PC00001, documentNumber: 'PC00003' }, SALE]);
      const [draft] = await readEntries(other.id);
      // Whoever posted the import would be told of the draft again: this is somebody else.
      const colleague = journalApi(app.api, await openPoster());
      const [first, after] = await runInOrder(
        app,
        await holdBooks(),
        () => api.post(other.id, { version: 0, draftCount: 2, takenInCount: 0 }),
        () => colleague.post(draft?.id ?? '', draft?.version ?? 0),
      );

      expect([first.status, after.status, after.code]).toEqual([
        200,
        409,
        EApiErrorCode.JournalEntryNotDraft,
      ]);
      await expectSoundBooks();
    });
  });

  describe('what the file left out (5a, 5d)', () => {
    it('keeps a draft with a value of the file nobody answered for, and quotes it once', async () => {
      const { id } = await makeEntryImport(api, [{ ...PC00001, debitParty: 'DT00999' }]);
      const [draft] = await readEntries(id);

      const posted = postedOf(await postAsShown(id));
      const alone = await journal.post(draft?.id ?? '', draft?.version ?? 0);

      expect(posted.posting).toBeNull();
      const mark = {
        code: EJournalIssueCode.ImportMarkStanding,
        lineNo: 1,
        field: 'partnerId',
        params: { partyCode: 'DT00999', mark: EEntryImportMarkCode.PartyUnusable },
      };
      expect(await listIssues(id)).toMatchObject([
        { documentNumber: 'PC00001', rowNo: 2, issue: mark },
      ]);
      expect([alone.status, alone.code]).toEqual([422, EApiErrorCode.JournalEntryPostBlocked]);
      const { details } = refusalSchema.parse(alone.body);
      expect(details).toHaveLength(1);
      expect(details).toMatchObject([mark]);
    });

    it('says on the page of a draft what its import lists of it, and counts as many (2m, 2n)', async () => {
      const { id } = await makeEntryImport(api, [
        { ...RENT, department: 'KTX', expenseItem: undefined },
        { ...PC00001, documentNumber: undefined, debitParty: undefined },
        { ...SALE, dueDate: '32/08/2025' },
      ]);

      const drafts = await readEntries(id);

      const listed = await listIssues(id);
      const countOf = (entryId: string) => listed.filter((row) => row.entryId === entryId).length;
      expect(drafts.map((draft) => draft.entryImport?.openCount)).toEqual([2, 2, 0]);
      expect(drafts.map((draft) => countOf(draft.id))).toEqual([2, 2, 0]);
      const { LineDimensionRequired, DocumentInfoMissing, LinePartyRequired } = EJournalIssueCode;
      // By the line of the draft, `undefined` for the whole of it.
      expect(
        drafts.map(({ lines, entryImport }) =>
          entryImport?.issues.map(({ lineId, rowNo, issue }) => [
            lines.find((line) => line.id === lineId)?.lineNo,
            rowNo,
            issue.code,
          ]),
        ),
      ).toEqual([
        [[1, 2, LineDimensionRequired]],
        [
          [undefined, 3, DocumentInfoMissing],
          [1, 3, LinePartyRequired],
        ],
        [],
      ]);
      // What the file got wrong is told by its mark. One on a due date keeps nothing back.
      expect(drafts.map(({ entryImport }) => entryImport?.marks.map(({ code }) => code))).toEqual([
        [EEntryImportMarkCode.DepartmentUnusable],
        [],
        [EEntryImportMarkCode.DueDateInvalid],
      ]);
    });

    it('tells the draft of somebody else of the rows it took, and of nothing typed in it', async () => {
      const typed = await typePayment(app, books);
      await app.prisma.journalEntryLine.updateMany({
        where: { journalEntryId: typed.id },
        data: { fundSourceId: null },
      });
      await makeEntryImport(api, [{ ...PC00001, debitParty: undefined }], {
        fileName: 'bo-sung.xlsx',
        merges: [{ rowNo: 2, journalEntryId: typed.id }],
      });

      const { lines, entryImport } = await readEntry(typed.id);

      expect(entryImport).toMatchObject({
        issues: [
          {
            lineId: lines[2]?.id,
            rowNo: 2,
            fileName: 'bo-sung.xlsx',
            issue: { code: EJournalIssueCode.LinePartyRequired },
          },
        ],
        openCount: 1,
      });
    });

    it('lets it be posted once somebody says that the draft is right without it', async () => {
      const { id } = await makeEntryImport(api, [
        { ...PC00001, currency: 'XYZ', foreignAmount: 10 },
      ]);
      const [draft] = await readEntries(id);
      expect(postedOf(await postAsShown(id)).posting).toBeNull();

      await api.dismissMark(draft?.entryImport?.marks[0]?.id ?? '');

      expect(await listIssues(id)).toEqual([]);
      expect(postedOf(await postAsShown(id)).posting?.postedCount).toBe(1);
    });

    it('works out the due dates it left out, and takes their marks off (QT-83)', async () => {
      await app.prisma.partner.update({
        where: { id: books.partnerIds.get('DT00125') },
        data: {
          payableCreditDays: 45,
          companySettings: { create: { companyId: books.company.id, payableCreditDays: 30 } },
        },
      });
      const { id } = await makeEntryImport(api, [
        // Before its document: marked, and left empty.
        { ...PC00001, dueDate: '01/07/2025' },
        SALE,
        { ...SALE, documentNumber: 'HD00002', dueDate: '31/08/2025' },
      ]);
      const [marked] = await readEntries(id);
      expect(marked?.entryImport?.marks).toMatchObject([
        { code: EEntryImportMarkCode.DueDateBeforeDocumentDate },
      ]);
      expect(await listIssues(id)).toEqual([]);

      await postAsShown(id);

      const entries = await readEntries(id);
      expect(entries.map(({ lines }) => lines.map(({ dueDate }) => dueDate))).toEqual([
        // The terms of the company, from the posting date on.
        ['2025-08-04', null],
        // No terms: the posting date.
        ['2025-07-10', null],
        ['2025-08-31', null],
      ]);
      expect(entries[0]?.entryImport?.marks).toEqual([]);
      await expectSoundBooks();
    });

    it('works one out too for a line added by hand to a draft of the file (QT-83)', async () => {
      const { id } = await makeEntryImport(api, [PC00001]);
      const [draft] = await readEntries(id);
      const { lines } = sentBack(draft as IJournalEntryDetail);
      // The payment once more, as a second pair of the form.
      const added = lines.map((line) => ({ ...line, id: undefined, pairNo: 2 }));
      await save(draft, { lines: [...lines, ...added] });

      await postAsShown(id);

      const [posted] = await readEntries(id);
      expect(posted?.lines.map(({ dueDate }) => dueDate)).toEqual([
        '2025-07-05',
        null,
        '2025-07-05',
        null,
      ]);
      await expectSoundBooks();
    });

    it('leaves the due date of a line typed in Finny alone', async () => {
      const typed = await typePayment(app, books);
      await makeEntryImport(api, [PC00001], { merges: [{ rowNo: 2, journalEntryId: typed.id }] });
      const draft = await readEntry(typed.id);

      const reply = await journal.post(draft.id, draft.version);

      expect(reply.status).toBe(200);
      expect((await readEntry(draft.id)).lines.map(({ dueDate }) => dueDate)).toEqual([
        null,
        null,
        // Of the rows added: the posting date of the draft that took them.
        '2025-08-02',
        null,
      ]);
      await expectSoundBooks();
    });

    it('names the file of a row that another import added', async () => {
      const first = await makeEntryImport(api, [PC00001]);
      const [draft] = await readEntries(first.id);
      await makeEntryImport(api, [{ ...PC00001, debitParty: 'DT00999' }], {
        fileName: 'bo-sung.xlsx',
        merges: [{ rowNo: 2, journalEntryId: draft?.id ?? '' }],
      });

      expect(await listIssues(first.id)).toMatchObject([
        { rowNo: 2, fileName: 'bo-sung.xlsx', issue: { lineNo: 3 } },
      ]);
    });
  });

  describe('the number of a document (bước 6; 1426-q7)', () => {
    it('is the one of the file, whatever else has it', async () => {
      const typed = await typePayment(app, books, { post: true });
      expect(typed.status).toBe(Posted);
      const { id } = await makeEntryImport(api, [PC00001]);

      const { posting } = postedOf(await postAsShown(id));

      expect(posting?.postedCount).toBe(1);
      expect((await numbersOf(id))[0]).toEqual(['PC00001', 'BT-2025-00002', Posted]);
    });

    it('is not told of on the form of the draft, nor an account closed to entries by hand', async () => {
      await typePayment(app, books, { post: true });
      const { id } = await makeEntryImport(api, [PC00001]);
      await app.prisma.account.updateMany({
        where: { code: '331' },
        data: { manualControlLevel: 'BLOCKED' },
      });
      const draft = await readOnlyEntry(id);
      const findIssues = async (entryId?: string) =>
        journalEntryPreviewSchema
          .parse((await journal.validate({ ...typedOver(draft), entryId })).data)
          .issues.map(({ code }) => code);

      // What the same entry would be told of, typed by hand.
      expect(await findIssues()).toEqual(
        expect.arrayContaining([
          EJournalIssueCode.DocumentNumberDuplicate,
          EJournalIssueCode.LineAccountManualBlocked,
        ]),
      );
      expect(await findIssues(draft.id)).toEqual([]);
      const unknown = await journal.validate({ ...typedOver(draft), entryId: randomUUID() });
      expect([unknown.status, unknown.code]).toEqual([404, EApiErrorCode.JournalEntryNotFound]);
    });

    it('is checked as one typed by hand on a document dated after the old books', async () => {
      await openJanuary2027();
      const in2027 = { postingDate: '2027-01-05', documentDate: '2027-01-05' };
      await typePayment(app, books, { ...in2027, documentNumber: 'UNC-77', post: true });
      const { id } = await makeEntryImport(
        api,
        ['A1', 'A2', 'A3'].map((documentNumber) => ({ ...PC00001, documentNumber })),
      );
      const drafts = await readEntries(id);
      // The second and the third have one number, which neither has in the books yet.
      for (const [index, documentNumber] of ['UNC-77', 'UNC-78', 'UNC-78'].entries()) {
        await save(drafts[index], { ...in2027, documentNumber });
      }

      const { posting } = postedOf(await postAsShown(id));

      expect(posting?.postedCount).toBe(1);
      expect((await numbersOf(id)).map(([, entryNumber]) => entryNumber)).toEqual([
        null,
        'BT-2027-00002',
        null,
      ]);
      expect((await listIssues(id)).map(describeIssue)).toEqual([
        ['UNC-77', 2, EJournalIssueCode.DocumentNumberDuplicate],
        ['UNC-78', 4, EJournalIssueCode.DocumentNumberDuplicate],
      ]);
    });

    it('is kept from an entry typed by hand after that', async () => {
      await openJanuary2027();
      const in2027 = {
        postingDate: '2027-01-05',
        documentDate: '2027-01-05',
        documentNumber: 'UNC-80',
      };
      const { id } = await makeEntryImport(api, [PC00001]);
      await save((await readEntries(id))[0], in2027);
      await postAsShown(id);

      // "Lưu và ghi sổ": saved, and not posted.
      const typed = await typePayment(app, books, { ...in2027, post: true });

      expect((await numbersOf(id))[0]).toEqual(['UNC-80', 'BT-2027-00001', Posted]);
      expect(typed).toMatchObject({ status: Draft, documentNumber: 'UNC-80' });
    });
  });

  describe('a draft posted by itself (5d)', () => {
    it('moves its import on, and takes the next number', async () => {
      const { id } = await makeEntryImport(api, [PC00001, SALE]);
      const [payment, sale] = await readEntries(id);

      const first = await journal.post(sale?.id ?? '', sale?.version ?? 0);

      expect(first.status).toBe(200);
      expect(await readImport(id)).toMatchObject({
        status: EEntryImportStatus.PartlyPosted,
        draftCount: 1,
        version: 0,
        lastPosting: null,
      });
      expect(postedOf(await postAsShown(id)).posting?.entryNumbers).toEqual([
        { first: 'BT-2025-00002', last: 'BT-2025-00002' },
      ]);
      expect((await readEntry(payment?.id ?? '')).entryNumber).toBe('BT-2025-00002');
      expect((await readImport(id)).status).toBe(EEntryImportStatus.Posted);
    });
  });

  describe('an entry of a file in the books', () => {
    it('has no "Thiếu tệp" mark, and is learnt from', async () => {
      const { id } = await makeEntryImport(api, [PC00001]);
      await postAsShown(id);

      const [entry] = await readEntries(id);

      // Both accounts are sensitive, and "Phiếu chi" may ask for the original.
      expect(entry?.missingAttachmentReasons).toEqual([]);
      const { token, companyId } = books.accountant;
      const missing = await app.api.get(
        `/general-journal?periodId=${books.periods.get('2025-07')?.id}&missingAttachment=true`,
        { token, companyId },
      );
      expect([missing.status, missing.data]).toEqual([200, []]);
      const stats = await app.prisma.postingSuggestionStat.findMany({
        select: { useCount: true, partnerId: true },
      });
      expect(stats).toEqual([{ useCount: 1, partnerId: books.partnerIds.get('DT00125') }]);
    });

    it('has its money within the group told by whom the other line names', async () => {
      const elsewhere = await createCompany(app, { name: 'Hoàn Long' });
      await app.prisma.partner.update({
        where: { id: books.partnerIds.get('DT00125') },
        data: { internalCompanyId: elsewhere.id },
      });
      const lent = { ...PC00001, documentNumber: 'PC00030', misaDebitAccount: '1388' };
      const { id } = await makeEntryImport(api, [
        { ...lent, amount: 5_000_000 },
        { ...lent, amount: 3_000_000, debitParty: 'DT00200' },
      ]);

      await postAsShown(id);

      const lines = await app.prisma.cashFlowLine.findMany({
        orderBy: { journalLine: { lineNo: 'asc' } },
        select: { amount: true, contraPartner: { select: { internalCompanyId: true } } },
      });
      expect(
        lines.map(({ amount, contraPartner }) => [
          amount.toNumber(),
          contraPartner?.internalCompanyId ?? null,
        ]),
      ).toEqual([
        [5_000_000, elsewhere.id],
        [3_000_000, null],
      ]);
    });

    it('has each row of a document in dollars answer itself alone (QT-16, QT-78)', async () => {
      runMigrations([SEED_MIGRATIONS.reportLines, SEED_MIGRATIONS.cashFlowMappings]);
      const asMade = await makeEntryImport(api, LOAN);
      const savedAgain = await makeEntryImport(api, LOAN, { fileName: 'da-xem.xlsx' });
      // Its contra accounts and its cash lines are worked out from what the form sends back.
      const draft = await readOnlyEntry(savedAgain.id);
      const typed = { description: 'Trả gốc và lãi vay, đã xem', lines: sentInDollars(draft) };
      const shown = journalEntryPreviewSchema.parse(
        (await journal.validate({ ...typedOver(draft, typed), entryId: draft.id })).data,
      );
      expect(shown.lines.map(({ contraAccountText }) => contraAccountText)).toEqual(LOAN_CONTRAS);
      expect(shown.cashFlowLines.map(({ indicator }) => indicator?.code)).toEqual(['34', '04']);
      await save(draft, typed);

      for (const { id } of [asMade, savedAgain]) {
        expect(postedOf(await postAsShown(id)).posting?.postedCount).toBe(1);

        const entry = await readOnlyEntry(id);
        expect(contraTextsOf(entry)).toEqual(LOAN_CONTRAS);
        expect(flowsOf(entry)).toEqual(LOAN_FLOWS);
      }
      await expectSoundBooks();
    });

    it('splits a row changed on its form with what was typed beside it, the others left', async () => {
      runMigrations([SEED_MIGRATIONS.reportLines, SEED_MIGRATIONS.cashFlowMappings]);
      const { id } = await makeEntryImport(api, LOAN);
      const draft = await readOnlyEntry(id);
      const prepaid = books.accounts.get('242');
      if (prepaid === undefined) throw new Error('the chart has no account 242');
      const [principal, principalPaid, interest, interestPaid] = sentInDollars(draft);

      // The bank took 30 USD more than the interest.
      await save(draft, {
        lines: [
          principal,
          principalPaid,
          interest,
          { ...interestPaid, credit: 2_000_000, foreignAmount: '80' },
          lineOf(prepaid, { debit: 750_000 }),
        ],
      });

      const saved = await readOnlyEntry(id);
      expect(
        saved.lines.map(({ account, contraAccountText }) => [account.code, contraAccountText]),
      ).toEqual([
        ['3411', '1122'],
        ['1122', '3411'],
        ['635', '1122'],
        ['1122', '242, 635'],
        ['242', '1122'],
      ]);
      expect(flowsOf(saved)).toEqual([
        [25_000_000, '3411', '34'],
        // Beside another account, 635 goes with it (QT-78 b, case 2).
        [2_000_000, '242', '02'],
      ]);
    });

    it('is turned around row by row, and stays so once its reversal is amended (QT-78 f)', async () => {
      runMigrations([SEED_MIGRATIONS.reportLines, SEED_MIGRATIONS.cashFlowMappings]);
      const { id } = await makeEntryImport(api, LOAN);
      await postAsShown(id);
      const { id: originalId, version } = await readOnlyEntry(id);
      const corrections = correctionsApi(app.api, books.accountant);
      const basis = await storeEvidence(app, books.company.id, books.accountant.userId);
      const reply = await corrections.reverse(originalId, {
        version,
        postingDate: '2025-08-31',
        reversalBasis: 'Biên bản số 12',
        basisFileIds: [basis.id],
        documentNumber: 'PKT-D01',
      });
      const reversal = reversedSchema.parse(reply.data).entry;
      const amend = (entry: IJournalEntry, over: object = {}): Promise<IReply> =>
        corrections.amend(entry.id, {
          version: entry.version,
          reason: 'Sửa theo biên bản',
          entry: sentBack(entry, { lines: sentInDollars(entry), ...over }),
        });
      const amendAs = async (entry: IJournalEntry, over: object): Promise<IJournalEntry> =>
        amendedSchema.parse((await amend(entry, over)).data).entry;

      // The form sent back as it was opened: there is nothing to save (3b).
      const same = await amend(reversal);
      expect([same.status, same.code]).toEqual([422, EApiErrorCode.JournalEntryNoChange]);

      const described = await amendAs(reversal, { description: 'Đảo khoản trả gốc và lãi vay' });
      const [principal, ...others] = sentInDollars(described);
      // Another partner: the cash lines are worked out again.
      const named = await amendAs(described, {
        lines: [{ ...principal, partnerId: books.partnerIds.get('DT00200') }, ...others],
      });

      for (const entry of [reversal, described, named]) {
        expect(contraTextsOf(entry)).toEqual(LOAN_CONTRAS);
        expect(flowsOf(entry)).toEqual(LOAN_FLOWS);
      }
      await expectSoundBooks();
    });

    it('keeps its rows apart through each edit in the MISA version (UC 4.18)', async () => {
      const { id } = await makeEntryImport(api, LOAN);
      await postAsShown(id);
      const { id: entryId } = await readOnlyEntry(id);
      const misa = misaVersionApi(app, books.accountant);
      const edit = async (over: Parameters<typeof editOf>[1]): Promise<IReply> => {
        const shown = misaEntryDetailSchema.parse((await misa.read(entryId)).data);
        return misa.edit(entryId, editOf(shown, over));
      };

      // An edit makes the lines of that version anew: the second one starts from those.
      for (const description of ['Trả nợ vay, theo MISA', 'Trả nợ vay, theo MISA lần hai']) {
        const { entry } = misaEntryDetailSchema.parse((await edit({ description })).data);
        expect([entry.description, contraTextsOf(entry)]).toEqual([description, LOAN_CONTRAS]);
      }
      const same = await edit({});
      expect([same.status, same.code]).toEqual([422, EApiErrorCode.JournalEntryNoChange]);

      // And a row of the file is a row of the file for MISA still.
      const exported = await app.prisma.journalEntry.findUniqueOrThrow({
        where: { id: entryId },
        select: EXPORTED_ENTRY_SELECT,
      });
      expect(toPeriodEntry(exported).lines.map(({ pairNo }) => pairNo)).toEqual([1, 1, 2, 2]);
    });

    it('is learnt from by its rows, also in dollars', async () => {
      const inDollars: TEntryCells = {
        documentDate: '05/07/2025',
        documentNumber: 'PC00051',
        voucherType: 'Phiếu chi',
        description: 'Trả tiền hàng, trích lãi',
        currency: 'USD',
      };
      const { id } = await makeEntryImport(api, [
        {
          ...inDollars,
          debitAccount: '331',
          debitParty: 'DT00125',
          creditAccount: '1122',
          creditFundSource: 'VCB-USD',
          amount: 25_000_000,
          foreignAmount: 1000,
        },
        { ...inDollars, debitAccount: '635', creditAccount: '335', amount: 300_000 },
      ]);

      await postAsShown(id);

      const stats = await app.prisma.postingSuggestionStat.findMany({
        select: {
          debitAccount: { select: { code: true } },
          creditAccount: { select: { code: true } },
        },
      });
      expect(
        stats
          .map(({ debitAccount, creditAccount }) => [debitAccount.code, creditAccount.code])
          .sort(),
      ).toEqual([
        ['331', '1122'],
        ['635', '335'],
      ]);
    });

    it('has the cash lines it would have posted by itself', async () => {
      const usd = { currency: 'USD', misaCreditAccount: '1122', creditFundSource: 'VCB-USD' };
      const rows: TEntryCells[] = [
        PC00001,
        // Two suppliers on one document.
        { ...PC00001, documentNumber: 'PC00040', amount: 7_000_000 },
        { ...PC00001, documentNumber: 'PC00040', amount: 4_000_000, debitParty: 'DT00200' },
        { ...PC00001, ...usd, documentNumber: 'UNT0001', amount: 25_000_000, foreignAmount: 1000 },
        // A fund revalued: money of the exchange rate alone.
        {
          documentDate: '31/07/2025',
          documentNumber: 'DGL0001',
          voucherType: 'Phiếu kế toán',
          description: 'Đánh giá lại tiền gửi ngoại tệ',
          debitAccount: '1122',
          creditAccount: '515',
          debitFundSource: 'VCB-USD',
          amount: 400_000,
          currency: 'USD',
          foreignAmount: 0,
        },
      ];
      const together = await makeEntryImport(api, rows);
      const apart = await makeEntryImport(api, rows, { fileName: 'tung-but-toan.xlsx' });
      // One saved again has cash lines before it is posted.
      for (const { id } of [together, apart]) {
        await save((await readEntries(id))[0], { description: 'Trả tiền hàng, đã xem' });
      }

      expect(postedOf(await postAsShown(together.id)).posting?.postedCount).toBe(4);
      for (const draft of await readEntries(apart.id)) {
        expect((await journal.post(draft.id, draft.version)).status).toBe(200);
      }

      const readCashLines = (entryImportId: string) =>
        app.prisma.cashFlowLine.findMany({
          where: { journalEntry: { entryImportId } },
          orderBy: [
            { journalEntry: { entryImportRow: 'asc' } },
            { journalLine: { lineNo: 'asc' } },
            { groupNo: 'asc' },
          ],
          select: {
            journalEntry: { select: { documentNumber: true } },
            journalLine: { select: { lineNo: true } },
            groupNo: true,
            partNo: true,
            direction: true,
            amount: true,
            contraAccountText: true,
            contraPartnerId: true,
            classification: true,
            indicatorId: true,
            source: true,
            autoClassification: true,
            autoIndicatorId: true,
            sources: true,
          },
        });
      const lines = await readCashLines(together.id);
      expect(lines.length).toBeGreaterThanOrEqual(5);
      expect(lines).toEqual(await readCashLines(apart.id));
    });
  });
});
