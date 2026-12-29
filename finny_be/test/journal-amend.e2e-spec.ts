import { randomUUID } from 'node:crypto';
import {
  EApiErrorCode,
  EAuditAction,
  EAuditObjectType,
  ECashFlowClassification,
  ECashFlowDirection,
  ECashFlowIndicatorSource,
  EJournalAttachmentPurpose,
  EJournalBlockerCode,
  EJournalEntryAction,
  EJournalEntryKind,
  EJournalEntryStatus,
  EJournalIssueCode,
  EJournalNoticeCode,
  EJournalRevisionKind,
  EMissingAttachmentReason,
  EPermissionAction,
  EStoredFilePurpose,
  IJournalEntry,
  IJournalEntryLineInput,
  WORKING_COMPANY_HEADER,
} from '@finny/shared';
import { CompanyRole, Prisma } from '@prisma/client';
import { z } from 'zod';
import { toDateColumn } from '../src/database/date-column';
import { FileStorageService } from '../src/storage/file-storage.service';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { UNREAL_DAYS } from './support/days';
import {
  addJournalCatalogues,
  consultingLines,
  dropJournalCatalogues,
  entryOf,
  IClerk,
  IJournalBooks,
  IJournalCatalogues,
  journalApi,
  openJournalBooks,
  paymentLines,
  registerClerk,
  storeEvidence,
} from './support/journal-books';
import {
  issuesRefusalSchema,
  journalEntryDetailSchema,
  journalEntrySchema,
  journalIssueSchema,
  postedJournalEntrySchema,
  savedJournalEntrySchema,
} from './support/journal-schemas';
import { addHolder, readNotices } from './support/reconciliation';
import { fieldsRejectedSchema, mentionsSchema } from './support/schemas';

const { View, Create, Update, Delete, Post, AmendPosted } = EPermissionAction;

const dong = (amount: number): Prisma.Decimal => new Prisma.Decimal(amount);

/** The answers of the G3 routes, as strict as the other journal answers. */
const dayRangeSchema = z.strictObject({ from: z.iso.date(), to: z.iso.date() });
const checkItemSchema = z.strictObject({
  allowed: z.boolean(),
  blockers: z.array(journalIssueSchema),
});
const amendCheckSchema = z.strictObject({
  amend: checkItemSchema,
  cancel: checkItemSchema,
  reverse: checkItemSchema,
  amendPostingDateRange: dayRangeSchema.nullable(),
  reversalPostingDateRange: dayRangeSchema.nullable(),
  reversalDescription: z.string(),
});
const amendedSchema = z.strictObject({
  entry: journalEntryDetailSchema,
  revisionNo: z.number().int().positive(),
  notices: postedJournalEntrySchema.shape.notices,
});
const postResultSchema = savedJournalEntrySchema.shape.postResult.unwrap();
const reversedSchema = z.strictObject({ entry: journalEntrySchema, postResult: postResultSchema });
const revisionSchema = z.strictObject({
  revisionNo: z.number().int().positive(),
  kind: z.enum(EJournalRevisionKind),
  actor: z.strictObject({ id: z.uuid(), name: z.string() }),
  at: z.iso.datetime(),
  reason: z.string(),
});
const snapshotSchema = journalEntrySchema.pick({
  postingDate: true,
  documentDate: true,
  documentType: true,
  documentNumber: true,
  description: true,
  currencyCode: true,
  exchangeRate: true,
  template: true,
  totalAmount: true,
  lines: true,
  attachments: true,
  cashFlowLines: true,
});
const revisionDetailSchema = revisionSchema.extend({
  before: snapshotSchema,
  after: snapshotSchema.nullable(),
});
/** What the test reads of a stored snapshot and of the log line of an amendment. */
const storedSnapshotSchema = z
  .looseObject({ schemaVersion: z.number(), totalAmount: z.number() })
  .transform(({ schemaVersion, totalAmount }) => ({ schemaVersion, totalAmount }));
const amendAuditSchema = z
  .looseObject({ reason: z.string(), revisionNo: z.number() })
  .transform(({ reason, revisionNo }) => ({ reason, revisionNo }));
const attachmentsSchema = z.strictObject({
  version: z.number().int().nonnegative(),
  attachments: journalEntrySchema.shape.attachments,
  missingAttachmentReasons: journalEntrySchema.shape.missingAttachmentReasons,
});

/**
 * FIN-13 G3 (UC 4.5, data-design 5.3 to 5.6): a posted entry amended, cancelled and reversed under
 * the locks of `LedgerWriteService.run`, with its balances, cash lines, history and files.
 */
describe('Journal entries: corrections after posting (e2e)', () => {
  let app: ITestApp;
  let catalogues: IJournalCatalogues;
  let books: IJournalBooks;
  let corrector: IClerk;
  let api: ReturnType<typeof journalApi>;

  const as = () => ({ token: corrector.token, companyId: corrector.companyId });
  const g3 = {
    check: (id: string) => app.api.get(`/journal-entries/${id}/amend-check`, as()),
    amend: (id: string, body: object) =>
      app.api.post(`/journal-entries/${id}/amend`, { ...as(), body }),
    cancel: (id: string, body: object) =>
      app.api.post(`/journal-entries/${id}/cancel`, { ...as(), body }),
    reverse: (id: string, body: object, key: string = randomUUID()) =>
      app.api.post(`/journal-entries/${id}/reversal`, {
        ...as(),
        body,
        headers: { 'Idempotency-Key': key },
      }),
    revisions: (id: string) => app.api.get(`/journal-entries/${id}/revisions`, as()),
    revision: (id: string, no: number) =>
      app.api.get(`/journal-entries/${id}/revisions/${no}`, as()),
    attach: (id: string, body: object) =>
      app.api.post(`/journal-entries/${id}/attachments`, { ...as(), body }),
    detach: (id: string, attachmentId: string, body: object) =>
      app.api.post(`/journal-entries/${id}/attachments/${attachmentId}/remove`, {
        ...as(),
        body,
      }),
    describe: (id: string, attachmentId: string, body: object) =>
      app.api.patch(`/journal-entries/${id}/attachments/${attachmentId}`, { ...as(), body }),
  };

  const postEntry = async (
    lines: IJournalEntryLineInput[],
    over: object = {},
  ): Promise<IJournalEntry> => {
    const reply = await api.create({ ...entryOf(books, lines, over), post: true });
    expect(reply.status).toBe(201);
    const saved = savedJournalEntrySchema.parse(reply.data);
    expect(saved.postResult?.posted).toBe(true);
    return saved.entry;
  };

  /** The form of an amendment: the posted entry with `lines` keeping the ids of its lines. */
  const amendedOf = (entry: IJournalEntry, lines: IJournalEntryLineInput[], over: object = {}) => ({
    postingDate: entry.postingDate,
    documentDate: entry.documentDate,
    description: entry.description,
    currencyCode: entry.currencyCode,
    exchangeRate: entry.exchangeRate,
    templateId: null,
    inputMode: entry.inputMode,
    lines: lines.map((line, index) => ({ ...line, id: entry.lines[index]?.id })),
    attachments: [],
    cashFlowOverrides: [],
    ...over,
  });

  const balanceOf = async (accountId: string) =>
    app.prisma.accountBalance.findMany({
      where: { companyId: books.company.id, accountId },
      orderBy: { period: { startDate: 'asc' } },
      select: { periodId: true, debit: true, credit: true },
    });

  const lockPeriods = (ids: string[]) =>
    app.prisma.accountingPeriod.updateMany({
      where: { id: { in: ids } },
      data: { status: 'LOCKED' },
    });

  const reversalOf = (entry: IJournalEntry, basisFileId: string, over: object = {}) => ({
    version: entry.version,
    postingDate: '2027-02-05',
    reversalBasis: 'Biên bản đối chiếu công nợ số 12',
    basisFileIds: [basisFileId],
    ...over,
  });

  beforeAll(async () => {
    app = await startApp();
    catalogues = await addJournalCatalogues(app);
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    books = await openJournalBooks(app, catalogues);
    corrector = await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, [
      View,
      Create,
      Update,
      Delete,
      Post,
      AmendPosted,
    ]);
    api = journalApi(app.api, corrector);
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await dropJournalCatalogues(app, catalogues);
    await app.close();
  });

  describe('3.1 amend-check', () => {
    it('allows the three corrections of an open entry, with the dates each may take', async () => {
      const entry = await postEntry(consultingLines(books));

      const reply = await g3.check(entry.id);

      expect(reply.status).toBe(200);
      expect(amendCheckSchema.parse(reply.data)).toEqual({
        amend: { allowed: true, blockers: [] },
        cancel: { allowed: true, blockers: [] },
        reverse: { allowed: true, blockers: [] },
        amendPostingDateRange: { from: '2027-01-01', to: '2027-02-28' },
        reversalPostingDateRange: { from: '2027-01-01', to: '2027-02-28' },
        reversalDescription: 'Đảo bút toán BT-2027-00001: Chi phí tư vấn tháng 1',
      });
    });

    it('says PERIOD_LOCKED as YYYY-MM, and REVERSAL_YEAR_HAS_NO_OPEN_PERIOD with the last period', async () => {
      const entry = await postEntry(consultingLines(books));
      await lockPeriods([books.january.id]);

      const january = amendCheckSchema.parse((await g3.check(entry.id)).data);
      expect(january.amend).toEqual({
        allowed: false,
        blockers: [
          {
            code: EJournalBlockerCode.PeriodLocked,
            severity: 'ERROR',
            params: { period: '2027-01' },
          },
        ],
      });
      expect(january.amendPostingDateRange).toBeNull();
      expect(january.reverse.allowed).toBe(true);
      expect(january.reversalPostingDateRange).toEqual({ from: '2027-02-01', to: '2027-02-28' });
      // Chốt 18/12 lệ 9: the buttons stay, 3.1 says why.
      const detail = journalEntryDetailSchema.parse((await api.read(entry.id)).data);
      expect(detail.allowedActions).toEqual(
        expect.arrayContaining([
          EJournalEntryAction.Amend,
          EJournalEntryAction.Cancel,
          EJournalEntryAction.Reverse,
        ]),
      );

      await lockPeriods([books.february.id]);
      const year = amendCheckSchema.parse((await g3.check(entry.id)).data);
      expect(year.reverse.blockers).toEqual([
        {
          code: EJournalBlockerCode.ReversalYearHasNoOpenPeriod,
          severity: 'ERROR',
          params: { fiscalYear: 2027, lastPeriod: '2027-02' },
        },
      ]);
      expect(year.reversalPostingDateRange).toBeNull();
    });

    it('says FINANCIAL_STATEMENTS_ISSUED, and amends or cancels nothing of that year (QT-25 d)', async () => {
      const entry = await postEntry(consultingLines(books));
      await app.prisma.fiscalYear.update({
        where: { id: books.year.id },
        data: { fsIssuedOn: toDateColumn('2028-03-20') },
      });
      const blockers = [
        {
          code: EJournalBlockerCode.FinancialStatementsIssued,
          severity: 'ERROR',
          params: { fiscalYear: 2027 },
        },
      ];

      const check = amendCheckSchema.parse((await g3.check(entry.id)).data);
      const amended = await g3.amend(entry.id, {
        version: entry.version,
        reason: 'Sửa diễn giải',
        entry: amendedOf(entry, consultingLines(books), { description: 'Đổi' }),
      });
      const cancelled = await g3.cancel(entry.id, { version: entry.version, reason: 'Trùng' });

      expect(check.amend).toEqual({ allowed: false, blockers });
      expect(check.cancel).toEqual({ allowed: false, blockers });
      expect(check.amendPostingDateRange).toBeNull();
      // A reversal is still the way out, in the year of today (QT-24.1).
      expect(check.reverse.blockers.map(({ code }) => code)).not.toContain(
        EJournalBlockerCode.FinancialStatementsIssued,
      );
      [amended, cancelled].forEach((reply) => {
        expect(reply.status).toBe(409);
        expect(issuesRefusalSchema.parse(reply.body)).toMatchObject({
          code: EApiErrorCode.JournalEntryAmendBlocked,
          details: blockers,
        });
      });
      expect(await app.prisma.journalEntryRevision.count()).toBe(0);
    });

    it('says HAS_SOURCE_DOCUMENT: such an entry is corrected on its voucher (QT-21 i, QT-26 c)', async () => {
      const saved = await api.create(entryOf(books, consultingLines(books)));
      const { entry: draft } = savedJournalEntrySchema.parse(saved.data);
      // As a module of Release 1 will leave it: no route makes one yet.
      await app.prisma.journalEntry.update({
        where: { id: draft.id },
        data: {
          origin: 'SOURCE_DOCUMENT',
          sourceModule: 'FIN-05',
          sourceDocumentType: 'PURCHASE_INVOICE',
          sourceDocumentId: randomUUID(),
          sourceEvent: 'POST',
        },
      });
      const posted = await api.post(draft.id, draft.version);
      const { entry } = postedJournalEntrySchema.parse(posted.data);
      const basis = await storeEvidence(app, books.company.id, corrector.userId);
      const refusal = {
        allowed: false,
        blockers: [{ code: EJournalBlockerCode.HasSourceDocument, severity: 'ERROR' }],
      };

      const check = amendCheckSchema.parse((await g3.check(entry.id)).data);
      const reversed = await g3.reverse(entry.id, reversalOf(entry, basis.id));

      expect(check).toMatchObject({ amend: refusal, cancel: refusal, reverse: refusal });
      expect(reversed.status).toBe(409);
      expect(reversed.code).toBe(EApiErrorCode.JournalEntryAmendBlocked);
      expect(await app.prisma.journalEntry.count()).toBe(1);
    });
  });

  describe('3.2 amend', () => {
    it('takes the old lines out of the balances, puts the new ones in, and keeps a revision', async () => {
      const entry = await postEntry(paymentLines(books));
      const posted = await app.prisma.journalEntry.findUniqueOrThrow({
        where: { id: entry.id },
        select: { checksum: true },
      });
      const lines = paymentLines(books).map((line) => ({
        ...line,
        debit: line.debit === 0 ? 0 : 25_000_000,
        credit: line.credit === 0 ? 0 : 25_000_000,
      }));

      const reply = await g3.amend(entry.id, {
        version: entry.version,
        reason: 'Sai số tiền theo ủy nhiệm chi',
        entry: amendedOf(entry, lines, { postingDate: '2027-02-10', documentDate: '2027-02-10' }),
      });

      expect(reply.status).toBe(200);
      const amended = amendedSchema.parse(reply.data);
      expect(amended.revisionNo).toBe(1);
      expect(amended.notices).toEqual([]);
      expect(amended.entry).toMatchObject({
        status: EJournalEntryStatus.Posted,
        entryNumber: entry.entryNumber,
        documentNumber: entry.documentNumber,
        postingDate: '2027-02-10',
        totalAmount: 25_000_000,
        revisionCount: 1,
        version: entry.version + 1,
        postedBy: { id: corrector.userId },
      });
      expect(amended.entry.lines.map(({ id }) => id)).toEqual(entry.lines.map(({ id }) => id));
      // Rebuilt in the same transaction: one cash line of 25.000.000 going out.
      expect(amended.entry.cashFlowLines).toEqual([
        expect.objectContaining({
          lineNo: 2,
          amount: 25_000_000,
          direction: ECashFlowDirection.Out,
        }),
      ]);
      expect(await balanceOf(books.accounts.payable.id)).toEqual([
        { periodId: books.january.id, debit: dong(0), credit: dong(0) },
        { periodId: books.february.id, debit: dong(25_000_000), credit: dong(0) },
      ]);
      expect(await balanceOf(books.accounts.bank.id)).toEqual([
        { periodId: books.january.id, debit: dong(0), credit: dong(0) },
        { periodId: books.february.id, debit: dong(0), credit: dong(25_000_000) },
      ]);

      const revision = await app.prisma.journalEntryRevision.findFirstOrThrow({
        where: { journalEntryId: entry.id },
        select: {
          revisionNo: true,
          kind: true,
          before: true,
          after: true,
          previousChecksum: true,
          previousPeriodId: true,
        },
      });
      expect(revision).toMatchObject({
        revisionNo: 1,
        kind: EJournalRevisionKind.Amend,
        previousChecksum: posted.checksum,
        previousPeriodId: books.january.id,
      });
      expect(storedSnapshotSchema.parse(revision.before)).toEqual({
        schemaVersion: 1,
        totalAmount: 20_000_000,
      });
      expect(storedSnapshotSchema.parse(revision.after)).toEqual({
        schemaVersion: 1,
        totalAmount: 25_000_000,
      });
      const row = await app.prisma.journalEntry.findUniqueOrThrow({
        where: { id: entry.id },
        select: { checksum: true, periodId: true },
      });
      expect(row.checksum).not.toBe(posted.checksum);
      expect(row.periodId).toBe(books.february.id);
      // The log is written last, the amendment as its last line.
      const [last] = await app.prisma.auditLog.findMany({
        orderBy: { seq: 'desc' },
        take: 1,
        select: { action: true, objectId: true, after: true },
      });
      expect(last).toMatchObject({ action: EAuditAction.AmendPosted, objectId: entry.id });
      expect(amendAuditSchema.parse(last?.after)).toEqual({
        reason: 'Sai số tiền theo ủy nhiệm chi',
        revisionNo: 1,
      });

      const history = await g3.revisions(entry.id);
      expect(z.array(revisionSchema).parse(history.data)).toEqual([
        expect.objectContaining({ revisionNo: 1, kind: EJournalRevisionKind.Amend }),
      ]);
      const snapshot = revisionDetailSchema.parse((await g3.revision(entry.id, 1)).data);
      expect(snapshot.before.totalAmount).toBe(20_000_000);
      expect(snapshot.after?.postingDate).toBe('2027-02-10');
    });

    it('refuses a stale version, an amendment that changes nothing and a blank reason', async () => {
      const entry = await postEntry(consultingLines(books));
      const body = {
        version: entry.version,
        reason: 'Sửa diễn giải',
        entry: amendedOf(entry, consultingLines(books)),
      };

      const same = await g3.amend(entry.id, body);
      expect(same.status).toBe(422);
      expect(same.code).toBe(EApiErrorCode.JournalEntryNoChange);

      const stale = await g3.amend(entry.id, { ...body, version: entry.version - 1 });
      expect(stale.status).toBe(409);
      expect(stale.code).toBe(EApiErrorCode.JournalEntryStale);

      const blank = await g3.amend(entry.id, { ...body, reason: '  ' });
      expect(blank.status).toBe(400);
      expect(fieldsRejectedSchema.parse(blank.body).fieldErrors).toEqual([
        { field: 'reason', code: EApiErrorCode.FieldRequired, mentions: [] },
      ]);

      await lockPeriods([books.january.id]);
      const locked = await g3.amend(entry.id, {
        ...body,
        entry: amendedOf(entry, consultingLines(books), { description: 'Đổi' }),
      });
      expect(locked.status).toBe(409);
      expect(issuesRefusalSchema.parse(locked.body)).toMatchObject({
        code: EApiErrorCode.JournalEntryAmendBlocked,
        details: [{ code: EJournalBlockerCode.PeriodLocked, params: { period: '2027-01' } }],
      });
      expect(await app.prisma.journalEntryRevision.count()).toBe(0);
    });

    it('undoes the split of a cash line whose amount changes, and says so (QT-79)', async () => {
      const entry = await postEntry(paymentLines(books));
      const [line] = entry.cashFlowLines;
      if (line === undefined) throw new Error('The entry has no cash line');
      const split = await app.api.post(`/cash-flow-lines/${line.id}/split`, {
        ...as(),
        body: {
          current: [{ id: line.id, version: line.version }],
          parts: [
            {
              classification: ECashFlowClassification.Classified,
              indicatorId: catalogues.supplierPayments.id,
              amount: 12_000_000,
            },
            {
              classification: ECashFlowClassification.Excluded,
              indicatorId: null,
              amount: 8_000_000,
            },
          ],
          reason: 'Một phần là tiền đặt cọc',
        },
      });
      expect(split.status).toBe(200);
      const amend = async (version: number, amount: number, description: string) => {
        const lines = paymentLines(books).map((row) => ({
          ...row,
          debit: row.debit === 0 ? 0 : amount,
          credit: row.credit === 0 ? 0 : amount,
        }));
        const reply = await g3.amend(entry.id, {
          version,
          reason: 'Sửa theo ủy nhiệm chi',
          entry: amendedOf(entry, lines, { description }),
        });
        expect(reply.status).toBe(200);
        return amendedSchema.parse(reply.data);
      };

      const described = await amend(entry.version, 20_000_000, 'Trả tiền Minh An');
      const resized = await amend(described.entry.version, 25_000_000, 'Trả tiền Minh An');

      // The same money: the parts the accountant made stay.
      expect(described.notices).toEqual([]);
      expect(described.entry.cashFlowLines.map(({ amount }) => amount)).toEqual([
        12_000_000, 8_000_000,
      ]);
      expect(resized.notices).toEqual([{ code: EJournalNoticeCode.CashFlowSplitReset, lineNo: 2 }]);
      expect(resized.entry.cashFlowLines).toMatchObject([
        {
          amount: 25_000_000,
          source: ECashFlowIndicatorSource.Auto,
          indicator: { id: catalogues.supplierPayments.id },
        },
      ]);
    });

    it('lets one of two amendments at once win; the other is stale', async () => {
      const entry = await postEntry(consultingLines(books));
      const amendTo = (description: string) =>
        g3.amend(entry.id, {
          version: entry.version,
          reason: 'Sửa diễn giải',
          entry: amendedOf(entry, consultingLines(books), { description }),
        });

      const replies = await Promise.all([amendTo('Lần một'), amendTo('Lần hai')]);

      expect(replies.map(({ status }) => status).sort()).toEqual([200, 409]);
      expect(replies.find(({ status }) => status === 409)?.code).toBe(
        EApiErrorCode.JournalEntryStale,
      );
      expect(await app.prisma.journalEntryRevision.count()).toBe(1);
      expect(await balanceOf(books.accounts.expense.id)).toEqual([
        { periodId: books.january.id, debit: dong(30_000_000), credit: dong(0) },
      ]);
    });
  });

  describe('3.3 cancel', () => {
    it('takes the entry out of the balances and keeps its number', async () => {
      const entry = await postEntry(consultingLines(books));

      const reply = await g3.cancel(entry.id, { version: entry.version, reason: 'Nhập trùng' });

      expect(reply.status).toBe(200);
      const detail = journalEntryDetailSchema.parse(reply.data);
      expect(detail).toMatchObject({
        status: EJournalEntryStatus.Cancelled,
        entryNumber: 'BT-2027-00001',
        cancelReason: 'Nhập trùng',
        cancelledBy: { id: corrector.userId },
        version: entry.version + 1,
      });
      expect(detail.allowedActions).not.toContain(EJournalEntryAction.Amend);
      expect(await balanceOf(books.accounts.expense.id)).toEqual([
        { periodId: books.january.id, debit: dong(0), credit: dong(0) },
      ]);
      const snapshot = revisionDetailSchema.parse((await g3.revision(entry.id, 1)).data);
      expect(snapshot).toMatchObject({ kind: EJournalRevisionKind.Cancel, after: null });
      expect(snapshot.before.lines).toHaveLength(3);

      const again = await g3.cancel(entry.id, { version: detail.version, reason: 'Lần nữa' });
      expect(again.status).toBe(409);
      expect(issuesRefusalSchema.parse(again.body).details).toEqual([
        { code: EJournalBlockerCode.StatusNotPosted, severity: 'ERROR' },
      ]);
    });
  });

  describe('3.4 reversal', () => {
    it('FIN-02 US-02 R57, R58: neither a reversal nor an amendment takes a day that does not exist', async () => {
      const lines = paymentLines(books);
      const entry = await postEntry(lines);
      const basis = await storeEvidence(app, books.company.id, corrector.userId);
      for (const postingDate of [...UNREAL_DAYS, '', null]) {
        const reversed = await g3.reverse(entry.id, reversalOf(entry, basis.id, { postingDate }));
        const amended = await g3.amend(entry.id, {
          version: entry.version,
          reason: 'Sửa ngày hạch toán',
          entry: amendedOf(entry, lines, { postingDate }),
        });
        expect([postingDate, reversed.status, amended.status]).toEqual([postingDate, 400, 400]);
      }
      expect(await app.prisma.journalEntry.count({ where: { companyId: books.company.id } })).toBe(
        1,
      );
      const kept = journalEntryDetailSchema.parse((await api.read(entry.id)).data);
      expect(kept).toMatchObject({
        status: EJournalEntryStatus.Posted,
        postingDate: entry.postingDate,
        version: entry.version,
      });
    });

    it('makes and posts the reversal; the same key answers it again, another key is refused', async () => {
      const entry = await postEntry(paymentLines(books));
      const basis = await storeEvidence(app, books.company.id, corrector.userId);
      const key = randomUUID();

      const reply = await g3.reverse(entry.id, reversalOf(entry, basis.id), key);

      expect(reply.status).toBe(201);
      const reversed = reversedSchema.parse(reply.data);
      expect(reversed.postResult).toEqual({ posted: true, code: null, issues: [] });
      expect(reversed.entry).toMatchObject({
        status: EJournalEntryStatus.Posted,
        kind: EJournalEntryKind.Reversal,
        reversesEntryId: entry.id,
        entryNumber: 'BT-2027-00002',
        postingDate: '2027-02-05',
        documentDate: '2027-02-05',
        description: 'Đảo bút toán BT-2027-00001: Chi phí tư vấn tháng 1',
        attachments: [
          expect.objectContaining({
            storedFileId: basis.id,
            purpose: EJournalAttachmentPurpose.ReversalBasis,
          }),
        ],
      });
      expect(reversed.entry.lines.map(({ debit, credit }) => [debit, credit])).toEqual([
        [0, 20_000_000],
        [20_000_000, 0],
      ]);
      expect(reversed.entry.cashFlowLines).toEqual([
        expect.objectContaining({ lineNo: 2, direction: ECashFlowDirection.In }),
      ]);
      const original = journalEntryDetailSchema.parse((await api.read(entry.id)).data);
      expect(original.status).toBe(EJournalEntryStatus.Reversed);
      expect(await balanceOf(books.accounts.bank.id)).toEqual([
        { periodId: books.january.id, debit: dong(0), credit: dong(20_000_000) },
        { periodId: books.february.id, debit: dong(20_000_000), credit: dong(0) },
      ]);

      const replay = await g3.reverse(entry.id, reversalOf(entry, basis.id), key);
      expect(replay.status).toBe(201);
      expect(reversedSchema.parse(replay.data).entry.id).toBe(reversed.entry.id);

      const second = await g3.reverse(entry.id, reversalOf(original, basis.id));
      expect(second.status).toBe(409);
      expect(mentionsSchema.parse(second.body)).toMatchObject({
        code: EApiErrorCode.JournalEntryReversalExists,
        mentions: [reversed.entry.id],
      });
    });

    it('tells the director once a reversal is posted, and only once (Bảng 3.1 row 3)', async () => {
      const director = await addHolder(app, books.company, CompanyRole.CEO);
      const entry = await postEntry(paymentLines(books));
      const basis = await storeEvidence(app, books.company.id, corrector.userId);
      const key = randomUUID();
      expect(await readNotices(app, director)).toEqual([]);

      await g3.reverse(entry.id, reversalOf(entry, basis.id), key);
      await g3.reverse(entry.id, reversalOf(entry, basis.id), key);

      expect(await readNotices(app, director)).toEqual([
        expect.stringMatching(
          /^Kế toán trưởng vừa đảo bút toán BT-2027-00001 của .+ bằng bút toán BT-2027-00002, kỳ 02\/2027, lúc .+\. Người lập: Kế toán trưởng\. Người ghi sổ: Kế toán trưởng\. Mở Finny để xem lý do$/,
        ),
      ]);
    });

    it('turns the entry around as it was, whatever went out of use since (UC 4.5 step 2)', async () => {
      const entry = await postEntry(paymentLines(books));
      const { payable, bank } = books.accounts;
      await app.prisma.account.update({
        where: { id: payable.id },
        data: { status: 'INACTIVE', requiresDepartment: true },
      });
      await app.prisma.account.update({
        where: { id: bank.id },
        data: { manualControlLevel: 'BLOCKED' },
      });
      await app.prisma.partner.update({
        where: { id: books.partners.minhAn.id },
        data: { status: 'INACTIVE' },
      });
      await app.prisma.cashSource.update({
        where: { id: books.vietcombankId },
        data: { status: 'INACTIVE' },
      });
      await app.prisma.voucherType.update({
        where: { id: books.voucherType.id },
        data: { status: 'INACTIVE' },
      });
      const basis = await storeEvidence(app, books.company.id, corrector.userId);

      const reply = await g3.reverse(entry.id, reversalOf(entry, basis.id));

      expect(reply.status).toBe(201);
      const reversed = reversedSchema.parse(reply.data);
      expect(reversed.postResult).toEqual({ posted: true, code: null, issues: [] });
      expect(
        reversed.entry.lines.map(({ account, partner, fundSource, debit, credit }) => [
          account.id,
          partner?.id ?? null,
          fundSource?.id ?? null,
          debit,
          credit,
        ]),
      ).toEqual([
        [payable.id, books.partners.minhAn.id, null, 0, 20_000_000],
        [bank.id, null, books.vietcombankId, 20_000_000, 0],
      ]);
    });

    it('leaves the reversal a draft when posting fails, posted later by 2.1', async () => {
      const entry = await postEntry(paymentLines(books));
      const basis = await storeEvidence(app, books.company.id, corrector.userId);
      await app.prisma.company.update({
        where: { id: books.company.id },
        data: { chiefAccountantId: null },
      });

      const reply = await g3.reverse(entry.id, reversalOf(entry, basis.id));

      expect(reply.status).toBe(201);
      const reversed = reversedSchema.parse(reply.data);
      expect(reversed.postResult).toEqual({
        posted: false,
        code: EApiErrorCode.ChiefAccountantMissing,
        issues: [],
      });
      expect(reversed.entry).toMatchObject({
        status: EJournalEntryStatus.Draft,
        kind: EJournalEntryKind.Reversal,
        entryNumber: null,
      });
      const check = amendCheckSchema.parse((await g3.check(entry.id)).data);
      expect(check.amend.blockers).toEqual([
        {
          code: EJournalBlockerCode.PendingReversalDraft,
          severity: 'ERROR',
          params: { reversalEntryId: reversed.entry.id },
        },
      ]);
      const original = journalEntryDetailSchema.parse((await api.read(entry.id)).data);
      expect(original.status).toBe(EJournalEntryStatus.Posted);
      expect(original.allowedActions).toEqual(
        expect.arrayContaining([EJournalEntryAction.Amend, EJournalEntryAction.Reverse]),
      );

      await app.prisma.company.update({
        where: { id: books.company.id },
        data: { chiefAccountantId: books.chiefAccountantId },
      });
      const posted = await api.post(reversed.entry.id, reversed.entry.version);
      expect(posted.status).toBe(200);
      expect(postedJournalEntrySchema.parse(posted.data).entry.status).toBe(
        EJournalEntryStatus.Posted,
      );
      const after = journalEntryDetailSchema.parse((await api.read(entry.id)).data);
      expect(after.status).toBe(EJournalEntryStatus.Reversed);
      expect(await balanceOf(books.accounts.payable.id)).toEqual([
        { periodId: books.january.id, debit: dong(20_000_000), credit: dong(0) },
        { periodId: books.february.id, debit: dong(0), credit: dong(20_000_000) },
      ]);
    });

    it('keeps a basis and a file of it on the draft of a reversal changed by 1.2', async () => {
      const entry = await postEntry(consultingLines(books));
      const basis = await storeEvidence(app, books.company.id, corrector.userId);
      await app.prisma.company.update({
        where: { id: books.company.id },
        data: { chiefAccountantId: null },
      });
      const reply = await g3.reverse(entry.id, reversalOf(entry, basis.id));
      const draft = reversedSchema.parse(reply.data).entry;
      const basisFile = {
        storedFileId: basis.id,
        purpose: EJournalAttachmentPurpose.ReversalBasis,
        fileCategory: null,
        note: null,
      };
      const change = (over: object) =>
        api.update(draft.id, {
          ...entryOf(books, consultingLines(books)),
          postingDate: '2027-02-06',
          attachments: [basisFile],
          version: draft.version,
          ...over,
        });

      const empty = await change({ reversalBasis: '  ', attachments: [] });
      expect(empty.status).toBe(400);
      expect(fieldsRejectedSchema.parse(empty.body).fieldErrors).toEqual([
        { field: 'reversalBasis', code: EApiErrorCode.FieldRequired, mentions: [] },
        { field: 'attachments', code: EApiErrorCode.FieldRequired, mentions: [] },
      ]);
      const evidenceOnly = await change({
        attachments: [{ ...basisFile, purpose: EJournalAttachmentPurpose.Evidence }],
      });
      expect(evidenceOnly.status).toBe(400);

      // Refused whole: the version did not move, so the same one still saves.
      const saved = await change({ reversalBasis: ' Biên bản số 13 ' });
      expect(saved.status).toBe(200);
      const after = journalEntryDetailSchema.parse((await api.read(draft.id)).data);
      expect(after).toMatchObject({
        status: EJournalEntryStatus.Draft,
        postingDate: '2027-02-06',
        reversalBasis: 'Biên bản số 13',
      });
      expect(after.attachments.map(({ purpose }) => purpose)).toEqual([
        EJournalAttachmentPurpose.ReversalBasis,
      ]);
    });

    it('keeps the last file of the basis on a reversal, as a draft and once posted', async () => {
      const [entry, other] = [
        await postEntry(consultingLines(books)),
        await postEntry(consultingLines(books)),
      ];
      const [first, second, third] = [
        await storeEvidence(app, books.company.id, corrector.userId),
        await storeEvidence(app, books.company.id, corrector.userId),
        await storeEvidence(app, books.company.id, corrector.userId),
      ];
      const posted = reversedSchema.parse(
        (
          await g3.reverse(
            entry.id,
            reversalOf(entry, first.id, { basisFileIds: [first.id, second.id] }),
          )
        ).data,
      ).entry;
      await app.prisma.company.update({
        where: { id: books.company.id },
        data: { chiefAccountantId: null },
      });
      const draft = reversedSchema.parse(
        (await g3.reverse(other.id, reversalOf(other, third.id))).data,
      ).entry;
      expect([posted.status, draft.status]).toEqual([
        EJournalEntryStatus.Posted,
        EJournalEntryStatus.Draft,
      ]);
      const linkOf = ({ attachments }: IJournalEntry, storedFileId: string) =>
        attachments.find((file) => file.storedFileId === storedFileId)?.id ?? '';
      const needsAFile = [
        { field: 'attachments', code: EApiErrorCode.FieldRequired, mentions: [] },
      ];

      const lastOfDraft = await g3.detach(draft.id, linkOf(draft, third.id), {
        version: draft.version,
        reason: null,
      });
      expect(lastOfDraft.status).toBe(400);
      expect(fieldsRejectedSchema.parse(lastOfDraft.body).fieldErrors).toEqual(needsAFile);

      // Two people take one of the two each, from the same page: one of them has to be refused.
      const replies = await Promise.all(
        [first, second].map(({ id }) =>
          g3.detach(posted.id, linkOf(posted, id), {
            version: posted.version,
            reason: 'Gắn nhầm',
          }),
        ),
      );
      expect(replies.map(({ status }) => status).sort()).toEqual([200, 409]);
      const now = journalEntryDetailSchema.parse((await api.read(posted.id)).data);
      const [kept] = now.attachments;
      const lastOfPosted = await g3.detach(posted.id, kept?.id ?? '', {
        version: now.version,
        reason: 'Gắn nhầm',
      });
      expect(lastOfPosted.status).toBe(400);
      expect(fieldsRejectedSchema.parse(lastOfPosted.body).fieldErrors).toEqual(needsAFile);

      const after = journalEntryDetailSchema.parse((await api.read(posted.id)).data);
      expect(after).toMatchObject({ version: now.version, attachments: [{ id: kept?.id }] });
    });

    it('refuses an empty basis, then a date of a locked period at its field', async () => {
      const entry = await postEntry(consultingLines(books));
      const basis = await storeEvidence(app, books.company.id, corrector.userId);

      const empty = await g3.reverse(entry.id, reversalOf(entry, basis.id, { basisFileIds: [] }));
      expect(empty.status).toBe(400);
      expect(fieldsRejectedSchema.parse(empty.body).fieldErrors).toEqual([
        { field: 'basisFileIds', code: EApiErrorCode.FieldRequired, mentions: [] },
      ]);

      await lockPeriods([books.january.id]);
      const locked = await g3.reverse(
        entry.id,
        reversalOf(entry, basis.id, { postingDate: '2027-01-20' }),
      );
      expect(locked.status).toBe(422);
      expect(issuesRefusalSchema.parse(locked.body)).toMatchObject({
        code: EApiErrorCode.JournalEntryInvalid,
        details: [
          {
            code: EJournalIssueCode.PeriodNotOpen,
            field: 'postingDate',
            params: { period: '2027-01' },
          },
        ],
      });
      expect(await app.prisma.journalEntry.count({ where: { reversesEntryId: entry.id } })).toBe(0);
    });
  });

  describe('3.7 to 3.10 files', () => {
    it('attaches with a reason, describes, opens and detaches a file of a posted entry', async () => {
      const entry = await postEntry(consultingLines(books));
      const storage = app.get(FileStorageService);
      const bytes = Buffer.from('%PDF-1.7 hoa don');
      const storageKey = await storage.save(bytes, EStoredFilePurpose.JournalEvidence);
      const file = await app.prisma.storedFile.create({
        data: {
          storageKey,
          fileName: 'Hóa đơn 01.pdf',
          contentType: 'application/pdf',
          sizeBytes: bytes.length,
          uploadedById: corrector.userId,
          companyId: books.company.id,
          purpose: 'JOURNAL_EVIDENCE',
        },
      });
      const files = [
        {
          storedFileId: file.id,
          purpose: EJournalAttachmentPurpose.Evidence,
          fileCategory: null,
          note: null,
        },
      ];
      try {
        const noReason = await g3.attach(entry.id, { version: entry.version, reason: null, files });
        expect(noReason.status).toBe(422);
        expect(noReason.code).toBe(EApiErrorCode.AttachmentReasonRequired);

        const attached = await g3.attach(entry.id, {
          version: entry.version,
          reason: 'Bổ sung hóa đơn',
          files,
        });
        expect(attached.status).toBe(200);
        const list = attachmentsSchema.parse(attached.data);
        expect(list).toMatchObject({ version: entry.version + 1, missingAttachmentReasons: [] });
        const [attachment] = list.attachments;
        if (attachment === undefined) throw new Error('No file attached');

        const described = await g3.describe(entry.id, attachment.id, {
          version: attachment.version,
          note: 'Bản gốc',
        });
        expect(described.status).toBe(200);
        expect(journalEntrySchema.shape.attachments.element.parse(described.data)).toMatchObject({
          note: 'Bản gốc',
          fileCategory: null,
          version: attachment.version + 1,
        });

        const opened = await fetch(
          `${app.baseUrl}/journal-entries/${entry.id}/attachments/${attachment.id}/file`,
          {
            headers: {
              Authorization: `Bearer ${corrector.token}`,
              [WORKING_COMPANY_HEADER]: corrector.companyId,
            },
          },
        );
        expect(opened.status).toBe(200);
        expect(opened.headers.get('content-type')).toContain('application/pdf');
        expect(Buffer.from(await opened.arrayBuffer())).toEqual(bytes);
        expect(
          await app.prisma.auditLog.count({
            where: { action: EAuditAction.Export, objectType: EAuditObjectType.StoredFile },
          }),
        ).toBe(1);

        const detached = await g3.detach(entry.id, attachment.id, {
          version: list.version,
          reason: 'Gắn nhầm',
        });
        expect(detached.status).toBe(200);
        expect(attachmentsSchema.parse(detached.data)).toMatchObject({
          attachments: [],
          missingAttachmentReasons: [EMissingAttachmentReason.DocumentType],
        });
        const link = await app.prisma.journalEntryAttachment.findUniqueOrThrow({
          where: { id: attachment.id },
          select: { detachedAt: true, detachReason: true },
        });
        expect(link.detachedAt).toBeInstanceOf(Date);
        expect(link.detachReason).toBe('Gắn nhầm');

        await lockPeriods([books.january.id]);
        const current = journalEntryDetailSchema.parse((await api.read(entry.id)).data);
        const locked = await g3.attach(entry.id, {
          version: current.version,
          reason: 'Bổ sung lại',
          files,
        });
        expect(locked.status).toBe(409);
        expect(mentionsSchema.parse(locked.body)).toMatchObject({
          code: EApiErrorCode.AttachmentPeriodLocked,
          mentions: ['2027-01'],
        });
      } finally {
        await storage.remove(storageKey);
      }
    });
  });
});
