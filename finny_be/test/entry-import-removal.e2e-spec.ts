import {
  EApiErrorCode,
  EAuditAction,
  EAuditObjectType,
  EEntryImportStatus,
  EJournalBlockerCode,
  EJournalEntryStatus,
  EMergedRowsState,
  ENTRY_IMPORT_CANCEL_REASON_MAX_LENGTH,
  EPermissionAction,
  IDeleteEntryImportInput,
  IEntryImportDetail,
  IJournalEntry,
  IJournalEntryDetail,
} from '@finny/shared';
import { CompanyRole, Prisma } from '@prisma/client';
import { z } from 'zod';
import { BalanceComparisonService } from '../src/modules/journal/balance-comparison.service';
import { createCompany } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import {
  cancelledEntryImportSchema,
  entryImportDetailSchema,
  entryImportSchema,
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
import { IClerk, journalApi, registerClerk, storeEvidence } from './support/journal-books';
import { amendCheckSchema, correctionsApi, reversedSchema } from './support/journal-corrections';
import { journalEntryDetailSchema, journalIssueSchema } from './support/journal-schemas';
import { runInOrder } from './support/overlap';
import { nightOf, runNight } from './support/reconciliation';
import { fieldsRejectedSchema } from './support/schemas';

const { View, Create, Post, AmendPosted } = EPermissionAction;
const { Draft, Posted, Reversed, Cancelled } = EJournalEntryStatus;

const FILE_NAME = 'so-nhat-ky-chung-07-2025.xlsx';
const OTHER_FILE_NAME = 'so-nhat-ky-chung-07-2025-2.xlsx';
const REASON = 'Nhập nhầm tệp của Orbis';

/** 10 million sold to DT00200 on 10/07/2025, with nothing left to choose. */
const SALE: TEntryCells = HD00001[0] ?? {};

/** The rent of July, whose cost asks for a department the file does not say: it stays a draft. */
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

const refusalSchema = z.looseObject({ code: z.string(), mentions: z.array(z.string()) });
/** The refusal that lists the entries in the way. */
const blockedSchema = refusalSchema.extend({ details: z.array(journalIssueSchema) });

/** FIN-13 UC 4.17, 5b "Xóa lần nhập" and 7a "Hủy lần nhập". */
describe('Entry imports: taking a whole import back (e2e)', () => {
  let app: ITestApp;
  let books: IEntryImportBooks;
  let api: TEntryImportApi;
  let journal: ReturnType<typeof journalApi>;
  let corrections: ReturnType<typeof correctionsApi>;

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
    corrections = correctionsApi(app.api, books.accountant);
  });

  const readImport = async (id: string): Promise<IEntryImportDetail> =>
    entryImportDetailSchema.parse((await api.read(id)).data);

  /** What the dialog of the page says of the import as it is now. */
  const shownOf = async (id: string) => {
    const { version, draftCount, postedCount, takenIn, merged } = await readImport(id);
    const keptIn = merged.flatMap(({ entry, rowsState }) =>
      entry !== null && rowsState === EMergedRowsState.Kept ? [entry.id] : [],
    );
    return {
      version,
      draftCount,
      postedCount,
      takenInCount: takenIn.length,
      keptInCount: new Set(keptIn).size,
    };
  };

  const toDelete = ({
    version,
    draftCount,
    takenInCount,
    keptInCount,
  }: IDeleteEntryImportInput) => ({ version, draftCount, takenInCount, keptInCount });

  const removeAsShown = async (id: string, by = api): Promise<IReply> =>
    by.remove(id, toDelete(await shownOf(id)));

  const cancelAsShown = async (id: string, reason = REASON, by = api): Promise<IReply> =>
    by.cancel(id, { ...(await shownOf(id)), reason });

  const cancelledOf = ({ status, data, body }: IReply) => {
    if (status !== 200) throw new Error(`answered ${status}: ${JSON.stringify(body)}`);
    return cancelledEntryImportSchema.parse(data);
  };

  const postImport = async (id: string): Promise<void> => {
    const { version, draftCount, takenIn } = await readImport(id);
    const reply = await api.post(id, { version, draftCount, takenInCount: takenIn.length });
    if (reply.status !== 200) throw new Error(`the posting answered ${reply.status}`);
  };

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

  const statusesOf = async (entryImportId: string): Promise<EJournalEntryStatus[]> =>
    (await readEntries(entryImportId)).map(({ status }) => status);

  const linesOf = ({ lines }: Pick<IJournalEntry, 'lines'>) =>
    lines.map(({ lineNo, account, debit, credit }) => [lineNo, account.code, debit, credit]);

  /** Row 2 of the file goes into that draft. */
  const into = ({ id }: { id: string }) => ({ merges: [{ rowNo: 2, journalEntryId: id }] });

  const readAudit = (action: EAuditAction) =>
    app.prisma.auditLog.findMany({
      where: { action },
      orderBy: { seq: 'asc' },
      select: { objectType: true, objectId: true, before: true, after: true },
    });

  const lockPeriod = (month: string) =>
    app.prisma.accountingPeriod.update({
      where: { id: books.periods.get(month)?.id },
      data: { status: 'LOCKED' },
    });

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

  /** The entry turned around on its own, in August. */
  const reverseEntry = async ({ id, version }: IJournalEntryDetail): Promise<IJournalEntry> => {
    const basis = await storeEvidence(app, books.company.id, books.accountant.userId);
    const reply = await corrections.reverse(id, {
      version,
      postingDate: '2025-08-31',
      reversalBasis: 'Biên bản số 12',
      basisFileIds: [basis.id],
      documentNumber: 'PKT-D01',
    });
    return reversedSchema.parse(reply.data).entry;
  };

  const openClerk = (actions: readonly EPermissionAction[]): Promise<IClerk> =>
    registerClerk(app, books.company, CompanyRole.CASHIER, actions);

  const entryOfFile = async (id: string, index: number): Promise<IJournalEntryDetail> => {
    const entry = (await readEntries(id))[index];
    if (entry === undefined) throw new Error(`the import has no entry ${index}`);
    return entry;
  };

  describe('"Xóa lần nhập" (5b)', () => {
    it('deletes the import and its drafts, and keeps the file in the store', async () => {
      const { id } = await makeEntryImport(api, [PC00001, SALE]);
      const drafts = await readEntries(id);
      const { storedFileId } = await app.prisma.entryImport.findUniqueOrThrow({ where: { id } });

      expect(
        (await api.remove(id, { version: 0, draftCount: 2, takenInCount: 0, keptInCount: 0 }))
          .status,
      ).toBe(204);

      expect(await app.prisma.journalEntry.count()).toBe(0);
      expect([(await api.read(id)).status, (await api.list()).data]).toEqual([404, []]);
      expect(await app.prisma.storedFile.count({ where: { id: storedFileId } })).toBe(1);
      const lines = await readAudit(EAuditAction.Delete);
      expect(lines.map(({ objectType, objectId }) => [objectType, objectId])).toEqual([
        [EAuditObjectType.EntryImport, id],
        ...drafts.map((draft) => [EAuditObjectType.JournalEntry, draft.id]),
      ]);
      expect(lines[0]).toMatchObject({
        before: {
          fileName: FILE_NAME,
          status: EEntryImportStatus.Draft,
          deletedDraftCount: 2,
          keptIn: [],
        },
        after: null,
      });

      // The file can be imported again.
      expect(await makeEntryImport(api, [PC00001, SALE])).toMatchObject({ entryCount: 2 });
    });

    it('deletes an import with no entry at all (3a, and drafts deleted one by one)', async () => {
      const skipped = await makeEntryImport(api, [{ ...PC00001, amount: 0 }]);
      const { id } = await makeEntryImport(api, [SALE]);
      const draft = await entryOfFile(id, 0);
      await journal.remove(draft.id, draft.version);

      expect((await removeAsShown(skipped.id)).status).toBe(204);
      expect((await removeAsShown(id)).status).toBe(204);

      expect(await app.prisma.entryImport.count()).toBe(0);
    });

    it('is refused once one of its entries was posted, and changes nothing', async () => {
      const { id } = await makeEntryImport(api, [PC00001, SALE]);
      const shown = toDelete(await shownOf(id));
      const payment = await entryOfFile(id, 0);
      await journal.post(payment.id, payment.version);

      const late = await api.remove(id, shown);
      const asItIs = await removeAsShown(id);

      expect([late.code, asItIs.code]).toEqual([
        EApiErrorCode.EntryImportStale,
        EApiErrorCode.EntryImportStale,
      ]);
      expect(await statusesOf(id)).toEqual([Posted, Draft]);
    });

    it('is done for whoever did it, and tells anyone else who did (5c, d10 k)', async () => {
      const { id } = await makeEntryImport(api, [PC00001]);
      const shown = toDelete(await shownOf(id));
      const colleague = entryImportApi(app, await openClerk([View, Create]));

      expect((await api.remove(id, shown)).status).toBe(204);
      const again = await api.remove(id, shown);
      const late = await colleague.remove(id, shown);

      expect(again.status).toBe(204);
      expect([late.status, late.code]).toEqual([409, EApiErrorCode.EntryImportRemoved]);
      const [fileName, , role, at] = refusalSchema.parse(late.body).mentions;
      expect([fileName, role]).toEqual([FILE_NAME, CompanyRole.ACCOUNTANT]);
      expect(at).toMatch(/^\d{4}-\d{2}-\d{2}T/);
      expect(await readAudit(EAuditAction.Delete)).toHaveLength(2);
    });

    it('is for who may create, on an import of their company', async () => {
      const { id } = await makeEntryImport(api, [PC00001]);
      const shown = toDelete(await shownOf(id));
      const reader = entryImportApi(app, await openClerk([View, Post]));
      const elsewhere = await createCompany(app, { name: 'Orbis' });
      const stranger = entryImportApi(
        app,
        await registerClerk(app, elsewhere, CompanyRole.ACCOUNTANT, [View, Create]),
      );

      const replies = [await reader.remove(id, shown), await stranger.remove(id, shown)];

      expect(replies.map(({ status, code }) => [status, code])).toEqual([
        [403, EApiErrorCode.PermissionDenied],
        [404, EApiErrorCode.EntryImportNotFound],
      ]);
      expect(await statusesOf(id)).toEqual([Draft]);
    });
  });

  describe('the rows it added to drafts of others (2k, d11)', () => {
    it('go out of them, without the right to change entries', async () => {
      const typed = await typePayment(app, books);
      const { id } = await makeEntryImport(
        api,
        [{ ...PC00001, debitParty: 'DT00999' }],
        into(typed),
      );
      expect((await readImport(id)).merged).toMatchObject([
        { rowsState: EMergedRowsState.Removable, entry: { id: typed.id } },
      ]);
      const creator = entryImportApi(app, await openClerk([View, Create]));

      expect((await removeAsShown(id, creator)).status).toBe(204);

      const draft = await readEntry(typed.id);
      expect(draft).toMatchObject({
        totalAmount: 5_000_000,
        version: typed.version + 2,
        entryImport: null,
      });
      expect(linesOf(draft)).toEqual([
        [1, '331', 5_000_000, 0],
        [2, '1121', 0, 5_000_000],
      ]);
      expect(draft.lines.map(({ contraAccountText }) => contraAccountText)).toEqual([
        '1121',
        '331',
      ]);
      expect(draft.cashFlowLines.reduce((sum, { amount }) => sum + amount, 0)).toBe(5_000_000);
      expect(await app.prisma.entryImportMark.count()).toBe(0);
      expect((await readAudit(EAuditAction.Update)).at(-1)).toMatchObject({
        objectType: EAuditObjectType.JournalEntry,
        objectId: typed.id,
        before: { totalAmount: 25_000_000 },
        after: { totalAmount: 5_000_000 },
      });
    });

    it('leave the pairs after them numbered without a gap', async () => {
      const first = await makeEntryImport(api, [PC00001]);
      const target = await entryOfFile(first.id, 0);
      const second = await makeEntryImport(api, [{ ...PC00001, amount: 2_000_000 }], {
        ...into(target),
        fileName: OTHER_FILE_NAME,
      });
      await makeEntryImport(api, [{ ...PC00001, amount: 3_000_000 }], into(target));

      expect((await removeAsShown(second.id)).status).toBe(204);

      const left = await readEntry(target.id);
      expect(linesOf(left)).toEqual([
        [1, '331', 20_000_000, 0],
        [2, '1121', 0, 20_000_000],
        [3, '331', 3_000_000, 0],
        [4, '1121', 0, 3_000_000],
      ]);
      expect(left.lines.map(({ pairNo }) => pairNo)).toEqual([1, 1, 2, 2]);
      expect(left.totalAmount).toBe(23_000_000);
    });

    it('stay in an entry posted since, and in a draft that would not balance without them', async () => {
      const typed = await typePayment(app, books);
      const { id } = await makeEntryImport(api, [PC00001], into(typed));
      const posted = await journal.post(typed.id, typed.version + 1);
      expect(posted.status).toBe(200);
      expect((await readImport(id)).merged).toMatchObject([
        { rowsState: EMergedRowsState.Kept, entry: { entryNumber: 'BT-2025-00001' } },
      ]);

      expect((await removeAsShown(id)).status).toBe(204);

      expect(await readEntry(typed.id)).toMatchObject({ status: Posted, totalAmount: 25_000_000 });
      expect((await readAudit(EAuditAction.Delete)).at(0)).toMatchObject({
        before: { keptIn: ['BT-2025-00001'] },
      });

      // Every line of the draft came from the file: there would be nothing left of it.
      const other = await makeEntryImport(api, [{ ...PC00001, documentNumber: 'PC00002' }]);
      const target = await entryOfFile(other.id, 0);
      const added = await makeEntryImport(api, [{ ...PC00001, documentNumber: 'PC00002' }], {
        ...into(target),
        fileName: OTHER_FILE_NAME,
      });
      await app.prisma.journalEntryLine.deleteMany({
        where: { journalEntryId: target.id, entryImportId: other.id },
      });

      expect((await readImport(added.id)).merged).toMatchObject([
        { rowsState: EMergedRowsState.Kept },
      ]);
      expect((await removeAsShown(added.id)).status).toBe(204);
      expect(await readEntry(target.id)).toMatchObject({ status: Draft });
      await expectSoundBooks();
    });

    it('do not stay behind without the question saying so', async () => {
      const typed = await typePayment(app, books);
      const { id } = await makeEntryImport(api, [PC00001], into(typed));
      const shown = toDelete(await shownOf(id));
      // Somebody posts the draft while the question is open: the rows are in the books from now on.
      expect((await journal.post(typed.id, typed.version + 1)).status).toBe(200);

      const unaware = await api.remove(id, shown);

      expect([unaware.status, unaware.code]).toEqual([409, EApiErrorCode.EntryImportStale]);
      expect((await removeAsShown(id)).status).toBe(204);
    });

    it('of another file go with its drafts, once the question said so (1426-q6)', async () => {
      const first = await makeEntryImport(api, [PC00001]);
      const shown = toDelete(await shownOf(first.id));
      const second = await makeEntryImport(api, [PC00001], {
        ...into(await entryOfFile(first.id, 0)),
        fileName: OTHER_FILE_NAME,
      });
      expect((await readImport(first.id)).takenIn).toEqual([
        { documentNumber: 'PC00001', fileName: OTHER_FILE_NAME },
      ]);

      const unaware = await api.remove(first.id, shown);
      expect([unaware.status, unaware.code]).toEqual([409, EApiErrorCode.EntryImportStale]);
      expect((await removeAsShown(first.id)).status).toBe(204);

      // The other import still says what its file had.
      expect((await readImport(second.id)).merged).toMatchObject([
        { documentNumber: 'PC00001', entry: null, rowsState: EMergedRowsState.TakenOut },
      ]);
    });
  });

  describe('"Hủy lần nhập" (7a)', () => {
    it('cancels the entries in the books and deletes the drafts left', async () => {
      const { id } = await makeEntryImport(api, [PC00001, SALE, RENT]);
      const rent = await entryOfFile(id, 2);
      await postImport(id);

      const reply = await cancelAsShown(id, `  ${REASON}  `);

      expect(cancelledOf(reply)).toMatchObject({
        entryImport: {
          id,
          status: EEntryImportStatus.Cancelled,
          entryCount: 2,
          draftCount: 0,
          postedCount: 0,
          version: 2,
        },
        cancelledCount: 2,
      });
      expect(await statusesOf(id)).toEqual([Cancelled, Cancelled]);
      expect((await journal.read(rent.id)).status).toBe(404);
      expect(await readImport(id)).toMatchObject({
        cancelledBy: { id: books.accountant.userId },
        cancelReason: REASON,
      });
      const kept = await app.prisma.journalEntry.findMany({
        where: { entryImportId: id },
        select: { cancelReason: true, cancelledById: true },
      });
      expect(kept).toEqual(
        [0, 1].map(() => ({ cancelReason: REASON, cancelledById: books.accountant.userId })),
      );
      const lines = await readAudit(EAuditAction.Cancel);
      expect(lines.map(({ objectType }) => objectType)).toEqual([
        EAuditObjectType.JournalEntry,
        EAuditObjectType.JournalEntry,
        EAuditObjectType.EntryImport,
      ]);
      expect(lines[0]).toMatchObject({ after: { entryImportId: id } });
      expect(lines[2]).toMatchObject({
        objectId: id,
        before: { status: EEntryImportStatus.PartlyPosted, version: 1 },
        after: {
          status: EEntryImportStatus.Cancelled,
          reason: REASON,
          cancelledEntryCount: 2,
          deletedDraftCount: 1,
        },
      });
      expect(await app.prisma.notificationOutbox.count()).toBe(0);
      await expectSoundBooks();

      // Its numbers are taken for good, and its file can be imported again.
      const again = await makeEntryImport(api, [PC00001]);
      await postImport(again.id);
      expect(await entryOfFile(again.id, 0)).toMatchObject({ entryNumber: 'BT-2025-00003' });
    });

    it('passes over the entries reversed or cancelled on their own', async () => {
      const third = { ...PC00001, documentNumber: 'PC00003' };
      const { id } = await makeEntryImport(api, [PC00001, SALE, third]);
      await postImport(id);
      await reverseEntry(await entryOfFile(id, 0));
      const sale = await entryOfFile(id, 1);
      await corrections.cancel(sale.id, { version: sale.version, reason: 'Ghi nhầm khách' });

      expect(cancelledOf(await cancelAsShown(id)).cancelledCount).toBe(1);

      expect(await statusesOf(id)).toEqual([Reversed, Cancelled, Cancelled]);
      expect(
        await app.prisma.journalEntry.findUniqueOrThrow({
          where: { id: sale.id },
          select: { cancelReason: true },
        }),
      ).toEqual({ cancelReason: 'Ghi nhầm khách' });
      await expectSoundBooks();
    });

    it('cancels nothing while a period of one of its entries is locked, and names each (7c)', async () => {
      const august = { ...PC00001, documentDate: '05/08/2025', documentNumber: 'PC00002' };
      const december = { ...PC00001, documentDate: '05/12/2025', documentNumber: 'PC00003' };
      const { id } = await makeEntryImport(api, [PC00001, SALE, august, december]);
      await postImport(id);
      await lockPeriod('2025-08');
      await lockPeriod('2025-07');

      const reply = await cancelAsShown(id);

      expect([reply.status, reply.code]).toEqual([409, EApiErrorCode.EntryImportCancelBlocked]);
      const { mentions, details } = blockedSchema.parse(reply.body);
      expect(mentions).toEqual([FILE_NAME]);
      expect(details.map(({ code, params }) => [code, params?.period])).toEqual([
        [EJournalBlockerCode.PeriodLocked, '2025-07'],
        [EJournalBlockerCode.PeriodLocked, '2025-08'],
      ]);
      expect(await statusesOf(id)).toEqual([Posted, Posted, Posted, Posted]);
      expect(await readImport(id)).toMatchObject({
        status: EEntryImportStatus.Posted,
        version: 1,
        cancelledAt: null,
      });
    });

    it('asks for a reason, of 1,000 characters at most (7d)', async () => {
      const { id } = await makeEntryImport(api, [PC00001]);
      await postImport(id);

      const tooLong = 'x'.repeat(ENTRY_IMPORT_CANCEL_REASON_MAX_LENGTH + 1);
      const replies = [await cancelAsShown(id, '   '), await cancelAsShown(id, tooLong)];

      expect(replies.map(({ status }) => status)).toEqual([400, 400]);
      expect(replies.map(({ body }) => fieldsRejectedSchema.parse(body).fieldErrors)).toEqual([
        [{ field: 'reason', code: EApiErrorCode.FieldRequired, mentions: [] }],
        [{ field: 'reason', code: EApiErrorCode.FieldTooLong, mentions: ['1000'] }],
      ]);
      expect(await statusesOf(id)).toEqual([Posted]);
    });

    it('answers whoever cancelled it the same again, and anyone else that it was done', async () => {
      const { id } = await makeEntryImport(api, [PC00001, SALE]);
      await postImport(id);
      const shown = { ...(await shownOf(id)), reason: REASON };
      const colleague = entryImportApi(app, await openClerk([View, AmendPosted]));

      const first = cancelledOf(await api.cancel(id, shown));
      const again = cancelledOf(await api.cancel(id, shown));
      const late = [
        await colleague.cancel(id, shown),
        await api.cancel(id, { ...shown, reason: 'Vì lý do khác' }),
      ];

      expect(again).toEqual(first);
      expect(late.map(({ status, code }) => [status, code])).toEqual([
        [409, EApiErrorCode.EntryImportStale],
        [409, EApiErrorCode.EntryImportStale],
      ]);
      expect(await readAudit(EAuditAction.Cancel)).toHaveLength(3);
    });

    it('is for an import with an entry that was posted, and for who may cancel one', async () => {
      const { id } = await makeEntryImport(api, [PC00001, SALE]);
      const early = await cancelAsShown(id);
      await postImport(id);
      const poster = entryImportApi(app, await openClerk([View, Post]));

      const refused = await cancelAsShown(id, REASON, poster);

      expect([early.status, early.code]).toEqual([409, EApiErrorCode.EntryImportStale]);
      expect([refused.status, refused.code]).toEqual([403, EApiErrorCode.PermissionDenied]);
      expect(await statusesOf(id)).toEqual([Posted, Posted]);
    });

    it('takes its rows out of the drafts of others, and says so on its page', async () => {
      const typed = await typePayment(app, books);
      const { id } = await makeEntryImport(api, [PC00001, SALE], into(typed));
      await postImport(id);

      expect(cancelledOf(await cancelAsShown(id)).cancelledCount).toBe(1);

      expect(await readEntry(typed.id)).toMatchObject({ status: Draft, totalAmount: 5_000_000 });
      expect((await readImport(id)).merged).toMatchObject([
        { entry: { id: typed.id }, rowsState: EMergedRowsState.TakenOut },
      ]);
    });

    it('keeps the original of a reversal out of the books for good (d11 e)', async () => {
      const { id } = await makeEntryImport(api, [PC00001, SALE]);
      await postImport(id);
      const original = await entryOfFile(id, 0);
      const reversal = await reverseEntry(original);
      await cancelAsShown(id);

      const { cancel } = amendCheckSchema.parse((await corrections.check(reversal.id)).data);
      const { version } = await readEntry(reversal.id);
      const reply = await corrections.cancel(reversal.id, { version, reason: 'Đảo nhầm' });

      expect(cancel).toMatchObject({
        allowed: false,
        blockers: [
          {
            code: EJournalBlockerCode.OriginalEntryImportCancelled,
            params: { entryNumber: original.entryNumber, fileName: FILE_NAME },
          },
        ],
      });
      expect([reply.status, reply.code]).toEqual([409, EApiErrorCode.JournalEntryAmendBlocked]);
      expect(await readEntry(original.id)).toMatchObject({ status: Reversed });
      await expectSoundBooks();
    });
  });

  describe('its entries taken away one by one (1307-q2)', () => {
    const cancelAlone = async ({ id }: IJournalEntryDetail, reason: string): Promise<void> => {
      const { version } = await readEntry(id);
      const reply = await corrections.cancel(id, { version, reason });
      if (reply.status !== 200) throw new Error(`the cancellation answered ${reply.status}`);
    };

    it('cancel the import with the last of them, for its reason', async () => {
      const { id } = await makeEntryImport(api, [PC00001, SALE]);
      await postImport(id);
      const [payment, sale] = await readEntries(id);
      if (!payment || !sale) throw new Error('the import has two entries');

      await cancelAlone(payment, 'Trùng phiếu chi');
      expect(await readImport(id)).toMatchObject({
        status: EEntryImportStatus.Posted,
        cancelledAt: null,
      });
      await cancelAlone(sale, 'Trùng hóa đơn');

      expect(await readImport(id)).toMatchObject({
        status: EEntryImportStatus.Cancelled,
        cancelledBy: { id: books.accountant.userId },
        cancelReason: 'Trùng hóa đơn',
        version: 2,
      });
      expect((await readAudit(EAuditAction.Cancel)).at(-1)).toMatchObject({
        objectType: EAuditObjectType.EntryImport,
        objectId: id,
        after: { cancelledEntryCount: 1, deletedDraftCount: 0 },
      });
      expect((await cancelAsShown(id)).code).toBe(EApiErrorCode.EntryImportStale);
      await expectSoundBooks();
    });

    it('leave it posted while one of them is reversed, which may come back', async () => {
      const { id } = await makeEntryImport(api, [PC00001, SALE]);
      await postImport(id);
      const [payment, sale] = await readEntries(id);
      if (!payment || !sale) throw new Error('the import has two entries');

      await reverseEntry(payment);
      await cancelAlone(sale, 'Trùng hóa đơn');

      expect(await readImport(id)).toMatchObject({ status: EEntryImportStatus.Posted });
      expect(cancelledOf(await cancelAsShown(id)).cancelledCount).toBe(0);
    });

    it('leave it posted in part while a draft is left, and cancel it with that draft', async () => {
      const { id } = await makeEntryImport(api, [PC00001, RENT]);
      await postImport(id);
      const [payment, rent] = await readEntries(id);
      if (!payment || !rent) throw new Error('the import has two entries');

      await cancelAlone(payment, 'Trùng phiếu chi');
      expect((await readImport(id)).status).toBe(EEntryImportStatus.PartlyPosted);
      expect((await journal.remove(rent.id, rent.version)).status).toBe(204);

      expect(await readImport(id)).toMatchObject({
        status: EEntryImportStatus.Cancelled,
        entryCount: 1,
        cancelReason: null,
      });
    });

    it('leave it to "Hủy lần nhập" to take its rows out of a draft that was there', async () => {
      const typed = await typePayment(app, books);
      const { id } = await makeEntryImport(api, [PC00001, SALE], into(typed));
      await postImport(id);

      await cancelAlone(await entryOfFile(id, 0), 'Trùng hóa đơn');

      expect((await readImport(id)).status).toBe(EEntryImportStatus.Posted);
      expect(cancelledOf(await cancelAsShown(id)).cancelledCount).toBe(0);
      expect(await readEntry(typed.id)).toMatchObject({ totalAmount: 5_000_000 });
    });

    it('leave it posted while an entry in the books has rows of its file', async () => {
      const typed = await typePayment(app, books);
      const { id } = await makeEntryImport(api, [PC00001, SALE], into(typed));
      await postImport(id);
      expect((await journal.post(typed.id, typed.version + 1)).status).toBe(200);

      await cancelAlone(await entryOfFile(id, 0), 'Trùng hóa đơn');

      expect((await readImport(id)).status).toBe(EEntryImportStatus.Posted);
      expect(cancelledOf(await cancelAsShown(id)).cancelledCount).toBe(0);
      expect((await readAudit(EAuditAction.Cancel)).at(-1)).toMatchObject({
        objectType: EAuditObjectType.EntryImport,
        after: { keptIn: ['BT-2025-00002'] },
      });
      expect(await readEntry(typed.id)).toMatchObject({ status: Posted, totalAmount: 25_000_000 });
    });

    it('leave an import nothing of which was posted a draft one, with none left too', async () => {
      const { id } = await makeEntryImport(api, [PC00001]);
      const draft = await entryOfFile(id, 0);

      await journal.remove(draft.id, draft.version);

      expect(await readImport(id)).toMatchObject({ status: EEntryImportStatus.Draft, version: 0 });
    });

    it('cancel it once when the last two are taken at once', async () => {
      const { id } = await makeEntryImport(api, [PC00001, RENT]);
      await postImport(id);
      const [payment, rent] = await readEntries(id);
      if (!payment || !rent) throw new Error('the import has two entries');
      const { version } = await readEntry(payment.id);

      const [cancellation, deletion] = await runInOrder(
        app,
        (tx) => tx.$queryRaw`SELECT "id" FROM "entry_imports" WHERE "id" = ${id} FOR UPDATE`,
        () => corrections.cancel(payment.id, { version, reason: REASON }),
        () => journal.remove(rent.id, rent.version),
      );

      expect([cancellation.status, deletion.status]).toEqual([200, 204]);
      expect(await readImport(id)).toMatchObject({
        status: EEntryImportStatus.Cancelled,
        version: 2,
      });
    });
  });

  describe('two people at once (5c)', () => {
    /** The row of the import, which whatever is done to a whole one waits for. */
    const hold = (id: string) => (tx: Prisma.TransactionClient) =>
      tx.$queryRaw`SELECT "id" FROM "entry_imports" WHERE "id" = ${id} FOR UPDATE`;

    it('delete it once', async () => {
      const { id } = await makeEntryImport(api, [PC00001, SALE]);
      const shown = toDelete(await shownOf(id));
      const colleague = entryImportApi(app, await openClerk([View, Create]));

      const [first, second] = await runInOrder(
        app,
        hold(id),
        () => api.remove(id, shown),
        () => colleague.remove(id, shown),
      );

      expect([first.status, second.status, second.code]).toEqual([
        204,
        409,
        EApiErrorCode.EntryImportRemoved,
      ]);
      expect(await app.prisma.journalEntry.count()).toBe(0);
    });

    it('never post what the other deletes', async () => {
      const { id } = await makeEntryImport(api, [PC00001, SALE]);
      const shown = toDelete(await shownOf(id));
      const colleague = entryImportApi(app, await openClerk([View, Create]));

      const [posting, removal] = await runInOrder(
        app,
        hold(id),
        () => api.post(id, { version: 0, draftCount: 2, takenInCount: 0 }),
        () => colleague.remove(id, shown),
      );

      expect([posting.status, removal.status, removal.code]).toEqual([
        200,
        409,
        EApiErrorCode.EntryImportStale,
      ]);
      expect(await statusesOf(id)).toEqual([Posted, Posted]);
      await expectSoundBooks();
    });
  });

  it('answers with the import as its list has it', async () => {
    const { id } = await makeEntryImport(api, [PC00001]);
    await postImport(id);

    const { entryImport } = cancelledOf(await cancelAsShown(id));

    expect(entryImportSchema.array().parse((await api.list()).data)).toEqual([entryImport]);
  });
});
