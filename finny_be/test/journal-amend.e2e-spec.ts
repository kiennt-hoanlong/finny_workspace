import { randomUUID } from 'node:crypto';
import {
  EApiErrorCode,
  EAuditAction,
  EAuditObjectType,
  ECashFlowClassification,
  ECashFlowDirection,
  ECashFlowIndicatorSource,
  EDocumentNumberSource,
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
  ICashFlowLine,
  IJournalEntry,
  IJournalEntryLineInput,
  JOURNAL_AMEND_REASON_MAX_LENGTH,
  JOURNAL_CANCEL_REASON_MAX_LENGTH,
  WORKING_COMPANY_HEADER,
} from '@finny/shared';
import { CompanyRole, Prisma } from '@prisma/client';
import { z } from 'zod';
import { toDateColumn } from '../src/database/date-column';
import { FileStorageService } from '../src/storage/file-storage.service';
import { grantRole } from './support/actors';
import { ITestApp, startApp } from './support/app';
import { tieToCompany } from './support/cash-flow-groups';
import { resetDatabase } from './support/database';
import { UNREAL_DAYS } from './support/days';
import {
  addAccount,
  addJournalCatalogues,
  consultingLines,
  dropJournalCatalogues,
  entryOf,
  IClerk,
  IJournalBooks,
  IJournalCatalogues,
  journalApi,
  lineOf,
  openJournalBooks,
  paymentLines,
  registerClerk,
  storeEvidence,
} from './support/journal-books';
import { readChangeByCaller, readChangeByOther } from './support/journal-changes';
import {
  amendCheckSchema,
  amendedOf,
  amendedSchema,
  correctionsApi,
  evidenceOf,
  reversalOf,
  reversedSchema,
  sentLineOf,
} from './support/journal-corrections';
import {
  issuesRefusalSchema,
  journalEntryDetailSchema,
  journalEntrySchema,
  postedJournalEntrySchema,
  savedJournalEntrySchema,
} from './support/journal-schemas';
import { holdRows } from './support/overlap';
import { addHolder, readNotices } from './support/reconciliation';
import { fieldsRejectedSchema, mentionsSchema } from './support/schemas';

const { View, Create, Update, Delete, Post, AmendPosted } = EPermissionAction;

const dong = (amount: number): Prisma.Decimal => new Prisma.Decimal(amount);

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
  let g3: ReturnType<typeof correctionsApi>;

  const as = () => ({ token: corrector.token, companyId: corrector.companyId });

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

  const setChiefAccountant = (chiefAccountantId: string | null) =>
    app.prisma.company.update({ where: { id: books.company.id }, data: { chiefAccountantId } });

  const issueStatements = () =>
    app.prisma.fiscalYear.update({
      where: { id: books.year.id },
      data: { fsIssuedOn: toDateColumn('2028-03-20') },
    });

  /** Another fiscal year than the one of the books, with one period of it open. */
  const openYear = async (year: number, period: { number: number; from: string; to: string }) => {
    const { company } = books;
    const { id: fiscalYearId } = await app.prisma.fiscalYear.create({
      data: {
        companyId: company.id,
        year,
        startDate: toDateColumn(`${year}-01-01`),
        endDate: toDateColumn(`${year}-12-31`),
      },
    });
    await app.prisma.accountingPeriod.create({
      data: {
        companyId: company.id,
        fiscalYearId,
        number: period.number,
        startDate: toDateColumn(period.from),
        endDate: toDateColumn(period.to),
      },
    });
  };
  const openNextYear = () => openYear(2028, { number: 1, from: '2028-01-01', to: '2028-01-31' });

  /** The refusal of UC 4.5 4b when `corrector` made the last change of `id` (MSG-CHUNG-03). */
  const changedByCorrector = (id: string) => readChangeByCaller(app, id);

  /** The same when someone else made it, by `role`: '' when that is not told (MSG-CHUNG-02). */
  const changedByOther = (id: string, role: CompanyRole | '') => readChangeByOther(app, id, role);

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
    g3 = correctionsApi(app.api, corrector);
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
        // No earlier than the entry it turns around (1k).
        reversalPostingDateRange: { from: '2027-01-12', to: '2027-02-28' },
        reversalDescription: '',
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
      await issueStatements();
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
      // A reversal is still the way out, in any open period of the company (QT-24.1).
      expect(check.reverse).toEqual({ allowed: true, blockers: [] });
      expect(check.reversalPostingDateRange).toEqual({ from: '2027-01-12', to: '2027-02-28' });
      [amended, cancelled].forEach((reply) => {
        expect(reply.status).toBe(409);
        expect(issuesRefusalSchema.parse(reply.body)).toMatchObject({
          code: EApiErrorCode.JournalEntryAmendBlocked,
          details: blockers,
        });
      });
      expect(await app.prisma.journalEntryRevision.count()).toBe(0);
    });

    it('says one reason when there are several: the locked period first (UC 4.5)', async () => {
      const entry = await postEntry(consultingLines(books));
      await issueStatements();
      await lockPeriods([books.january.id]);

      const cancelled = await g3.cancel(entry.id, { version: entry.version, reason: 'Trùng' });

      expect(cancelled.status).toBe(409);
      const { details } = issuesRefusalSchema.parse(cancelled.body);
      expect(details.map(({ code }) => code)).toEqual([EJournalBlockerCode.PeriodLocked]);
      const check = amendCheckSchema.parse((await g3.check(entry.id)).data);
      expect([check.amend.blockers, check.cancel.blockers]).toEqual([details, details]);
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
      expect(mentionsSchema.parse(stale.body)).toMatchObject(await changedByCorrector(entry.id));

      const blank = await g3.amend(entry.id, { ...body, reason: '  ' });
      expect(blank.status).toBe(400);
      expect(fieldsRejectedSchema.parse(blank.body).fieldErrors).toEqual([
        { field: 'reason', code: EApiErrorCode.FieldRequired, mentions: [] },
      ]);
      const tooLong = await g3.amend(entry.id, { ...body, reason: 'a'.repeat(1_001) });
      expect(tooLong.status).toBe(400);
      expect(fieldsRejectedSchema.parse(tooLong.body).fieldErrors).toEqual([
        { field: 'reason', code: EApiErrorCode.FieldTooLong, mentions: ['1000'] },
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

    it('takes the longest reason, also as the one its files are attached and detached with', async () => {
      const first = await storeEvidence(app, books.company.id, corrector.userId);
      const added = await storeEvidence(app, books.company.id, corrector.userId);
      const attachmentOf = (storedFileId: string) => ({
        storedFileId,
        purpose: EJournalAttachmentPurpose.Evidence,
        fileCategory: null,
        note: null,
      });
      const entry = await postEntry(consultingLines(books), {
        attachments: [attachmentOf(first.id)],
      });
      const reason = 'ữ'.repeat(JOURNAL_AMEND_REASON_MAX_LENGTH);

      const reply = await g3.amend(entry.id, {
        version: entry.version,
        reason,
        entry: amendedOf(entry, consultingLines(books), { attachments: [attachmentOf(added.id)] }),
      });

      expect(reply.status).toBe(200);
      const links = await app.prisma.journalEntryAttachment.findMany({
        where: { journalEntryId: entry.id },
        select: { storedFileId: true, attachReason: true, detachReason: true },
      });
      expect(new Map(links.map(({ storedFileId, ...reasons }) => [storedFileId, reasons]))).toEqual(
        new Map([
          [first.id, { attachReason: null, detachReason: reason }],
          [added.id, { attachReason: reason, detachReason: null }],
        ]),
      );
      const revision = await app.prisma.journalEntryRevision.findFirstOrThrow({
        where: { journalEntryId: entry.id },
        select: { reason: true },
      });
      expect(revision.reason).toBe(reason);
    });

    it('still posts and cancels an entry saved with a longer description, but not as it is amended', async () => {
      const saved = await api.create(entryOf(books, consultingLines(books)));
      const { entry: draft } = savedJournalEntrySchema.parse(saved.data);
      // As the form took it before the limit was 255.
      const description = 'a'.repeat(300);
      await app.prisma.journalEntry.update({ where: { id: draft.id }, data: { description } });
      const posted = await api.post(draft.id, draft.version);
      expect(posted.status).toBe(200);
      const { entry } = postedJournalEntrySchema.parse(posted.data);

      const refused = await g3.amend(entry.id, {
        version: entry.version,
        reason: 'Đổi phòng ban',
        entry: amendedOf(entry, consultingLines(books), { description }),
      });
      const cancelled = await g3.cancel(entry.id, { version: entry.version, reason: 'Trùng' });

      expect(refused.status).toBe(422);
      expect(issuesRefusalSchema.parse(refused.body)).toMatchObject({
        code: EApiErrorCode.JournalEntryPostBlocked,
        details: [{ code: EJournalIssueCode.EntryTextTooLong, params: { maxLength: 255 } }],
      });
      expect(cancelled.status).toBe(200);
    });

    it('keeps what went out of use since, and refuses it where it is chosen now', async () => {
      const entry = await postEntry(paymentLines(books));
      await app.prisma.account.update({
        where: { id: books.accounts.payable.id },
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
      await app.prisma.partner.updateMany({ data: { status: 'INACTIVE' } });
      const amend = (version: number, lines: IJournalEntryLineInput[]) =>
        g3.amend(entry.id, {
          version,
          reason: 'Sửa diễn giải',
          entry: amendedOf(entry, lines, { description: 'Trả tiền Minh An' }),
        });

      const kept = await amend(entry.version, paymentLines(books));
      expect(kept.status).toBe(200);

      const { version } = amendedSchema.parse(kept.data).entry;
      const [debt, money] = paymentLines(books);
      if (debt === undefined || money === undefined) throw new Error('The entry has two lines');
      const otherPartner = { ...debt, partnerId: books.partners.songHong.id };
      const refused = await amend(version, [otherPartner, money]);
      expect(refused.status).toBe(422);
      expect(issuesRefusalSchema.parse(refused.body).details).toEqual([
        expect.objectContaining({
          code: EJournalIssueCode.LineReferenceInactive,
          lineNo: 1,
          field: 'partnerId',
          params: { reference: 'DT00150' },
        }),
      ]);
    });

    it('tells another year (4c), another numbering cycle (4d) and what is wrong in the lines at once', async () => {
      const entry = await postEntry(consultingLines(books));
      await openNextYear();
      const unbalanced = consultingLines(books).map((line) =>
        line.credit === 0 ? line : { ...line, credit: 30_000_000 },
      );

      const reply = await g3.amend(entry.id, {
        version: entry.version,
        reason: 'Sửa ngày',
        entry: amendedOf(entry, unbalanced, {
          postingDate: '2028-01-10',
          documentDate: '2026-12-31',
        }),
      });

      expect([reply.status, reply.code]).toEqual([422, EApiErrorCode.JournalEntryPostBlocked]);
      const { details } = issuesRefusalSchema.parse(reply.body);
      expect(details).toHaveLength(3);
      expect(details).toEqual(
        expect.arrayContaining([
          {
            code: EJournalBlockerCode.PostingDateOtherFiscalYear,
            severity: 'ERROR',
            field: 'postingDate',
            params: { fiscalYear: 2027, date: '2028-01-10' },
          },
          {
            code: EJournalBlockerCode.DocumentDateOtherCycle,
            severity: 'ERROR',
            field: 'documentDate',
            params: {
              cycleKey: '2027',
              date: '2026-12-31',
              documentNumber: entry.documentNumber,
            },
          },
          expect.objectContaining({ code: EJournalIssueCode.EntryUnbalanced }),
        ]),
      );
      expect(await app.prisma.journalEntryRevision.count()).toBe(0);
    });

    it('holds the due dates to a document date moved past them (9j)', async () => {
      const lines = consultingLines(books).map((line) =>
        line.credit === 0 ? line : { ...line, dueDate: '2027-01-20' },
      );
      const entry = await postEntry(lines);

      const reply = await g3.amend(entry.id, {
        version: entry.version,
        reason: 'Sửa ngày chứng từ',
        entry: amendedOf(entry, lines, { postingDate: '2027-01-25', documentDate: '2027-01-25' }),
      });

      expect(reply.status).toBe(422);
      expect(issuesRefusalSchema.parse(reply.body).details).toEqual([
        expect.objectContaining({
          code: EJournalIssueCode.LineDueDateBeforeDocumentDate,
          lineNo: 3,
          field: 'dueDate',
        }),
      ]);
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
      const again = await amend(described.entry.version, 25_000_000, 'Trả tiền Minh An');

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
      // Sent again after an answer that never came: the split to make anew is still told.
      expect(again).toEqual(resized);
    });

    it('keeps what an accountant made of a cash line, whatever number its group has now (QT-78 g)', async () => {
      const { payable, expense, bank } = books.accounts;
      const { minhAn, songHong } = books.partners;
      const { supplierPayments, otherPayments } = catalogues;
      // Of two suppliers outside the group of companies it would be one cash line (QT-78 b).
      await tieToCompany(app, songHong);
      const entry = await postEntry([
        lineOf(payable, { debit: 20_000_000 }, { partnerId: minhAn.id }),
        lineOf(payable, { debit: 5_000_000 }, { partnerId: songHong.id }),
        lineOf(expense, { debit: 1_000_000 }),
        lineOf(bank, { credit: 26_000_000 }, { fundSourceId: books.vietcombankId }),
      ]);
      const [toMinhAn, toSongHong, fee] = entry.cashFlowLines;
      const splitInto = async (line: ICashFlowLine | undefined, paid: number, left: number) => {
        const reply = await app.api.post(`/cash-flow-lines/${line?.id ?? ''}/split`, {
          ...as(),
          body: {
            current: [{ id: line?.id, version: line?.version }],
            parts: [
              {
                classification: ECashFlowClassification.Classified,
                indicatorId: supplierPayments.id,
                amount: paid,
              },
              {
                classification: ECashFlowClassification.Excluded,
                indicatorId: null,
                amount: left,
              },
            ],
            reason: null,
          },
        });
        expect(reply.status).toBe(200);
      };
      await splitInto(toMinhAn, 12_000_000, 8_000_000);
      await splitInto(toSongHong, 3_000_000, 2_000_000);
      const chosen = await app.api.patch(`/cash-flow-lines/${fee?.id ?? ''}`, {
        ...as(),
        body: {
          classification: ECashFlowClassification.Classified,
          indicatorId: otherPayments.id,
          version: fee?.version,
          reason: 'Phí chuyển tiền',
        },
      });
      expect(chosen.status).toBe(200);
      const amend = async (version: number, lines: IJournalEntryLineInput[]) => {
        const reply = await g3.amend(entry.id, {
          version,
          reason: 'Xếp lại các dòng',
          entry: amendedOf(entry, [], { lines }),
        });
        expect(reply.status).toBe(200);
        return amendedSchema.parse(reply.data);
      };
      const rowsOf = ({ cashFlowLines }: IJournalEntry) =>
        cashFlowLines.map(({ groupNo, partNo, amount, indicator, source }) => [
          groupNo,
          partNo,
          amount,
          indicator?.id ?? null,
          source,
        ]);
      const { Accountant } = ECashFlowIndicatorSource;
      const [first, second, third, last] = entry.lines.map(sentLineOf);
      if (!first || !second || !third || !last) throw new Error('The entry has four lines');

      // The fee first: each of the three groups has another number, two of them split.
      const moved = await amend(entry.version, [third, first, second, last]);

      expect(moved.notices).toEqual([]);
      expect(rowsOf(moved.entry)).toEqual([
        [1, 1, 1_000_000, otherPayments.id, Accountant],
        [2, 1, 12_000_000, supplierPayments.id, Accountant],
        [2, 2, 8_000_000, null, Accountant],
        [3, 1, 3_000_000, supplierPayments.id, Accountant],
        [3, 2, 2_000_000, null, Accountant],
      ]);

      // Without the first payment: its split is gone, the other one is not.
      const left = await amend(moved.entry.version, [
        third,
        second,
        { ...last, credit: 6_000_000 },
      ]);

      expect(left.notices).toEqual([{ code: EJournalNoticeCode.CashFlowSplitReset, lineNo: 3 }]);
      expect(rowsOf(left.entry)).toEqual([
        [1, 1, 1_000_000, otherPayments.id, Accountant],
        [2, 1, 3_000_000, supplierPayments.id, Accountant],
        [2, 2, 2_000_000, null, Accountant],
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
      const refused = replies.find(({ status }) => status === 409);
      expect(mentionsSchema.parse(refused?.body)).toMatchObject(await changedByCorrector(entry.id));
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

      // Even at the version it has now: whoever asks read it before it was cancelled.
      const again = await g3.cancel(entry.id, { version: detail.version, reason: 'Lần nữa' });
      expect(again.status).toBe(409);
      expect(mentionsSchema.parse(again.body)).toMatchObject(await changedByCorrector(entry.id));
    });

    it('takes a reason of 1.000 characters, and refuses one more at its field', async () => {
      const entry = await postEntry(consultingLines(books));
      const { version } = entry;

      const tooLong = await g3.cancel(entry.id, { version, reason: 'a'.repeat(1_001) });
      expect(tooLong.status).toBe(400);
      expect(fieldsRejectedSchema.parse(tooLong.body).fieldErrors).toEqual([
        { field: 'reason', code: EApiErrorCode.FieldTooLong, mentions: ['1000'] },
      ]);

      const reason = 'ữ'.repeat(JOURNAL_CANCEL_REASON_MAX_LENGTH);
      const reply = await g3.cancel(entry.id, { version, reason });
      expect(reply.status).toBe(200);
      expect(journalEntryDetailSchema.parse(reply.data).cancelReason).toBe(reason);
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

    it('makes and posts the reversal at once; the same key answers it again', async () => {
      const entry = await postEntry(paymentLines(books));
      const basis = await storeEvidence(app, books.company.id, corrector.userId);
      const key = randomUUID();

      const reply = await g3.reverse(entry.id, reversalOf(entry, basis.id), key);

      expect(reply.status).toBe(201);
      const { entry: reversal } = reversedSchema.parse(reply.data);
      expect(reversal).toMatchObject({
        status: EJournalEntryStatus.Posted,
        kind: EJournalEntryKind.Reversal,
        reversesEntryId: entry.id,
        entryNumber: 'BT-2027-00002',
        documentNumber: 'PKT-2027-00002',
        postingDate: '2027-02-05',
        documentDate: '2027-02-05',
        description: 'Đảo BT-2027-00001: Chi phí tư vấn tháng 1',
        reversalBasis: 'Biên bản đối chiếu công nợ số 12',
        attachments: [
          expect.objectContaining({
            storedFileId: basis.id,
            purpose: EJournalAttachmentPurpose.ReversalBasis,
          }),
        ],
      });
      expect(reversal.lines.map(({ debit, credit }) => [debit, credit])).toEqual([
        [0, 20_000_000],
        [20_000_000, 0],
      ]);
      expect(reversal.cashFlowLines).toEqual([
        expect.objectContaining({ lineNo: 2, direction: ECashFlowDirection.In }),
      ]);
      const original = journalEntryDetailSchema.parse((await api.read(entry.id)).data);
      expect(original.status).toBe(EJournalEntryStatus.Reversed);
      // BA-Q-100: none of "Sửa", "Hủy bút toán" and "Ghi đảo" is left on it.
      expect(original.allowedActions).toEqual([
        EJournalEntryAction.Print,
        EJournalEntryAction.Duplicate,
        EJournalEntryAction.Redo,
        EJournalEntryAction.Attach,
        EJournalEntryAction.EditCashFlow,
      ]);
      expect(await balanceOf(books.accounts.bank.id)).toEqual([
        { periodId: books.january.id, debit: dong(0), credit: dong(20_000_000) },
        { periodId: books.february.id, debit: dong(20_000_000), credit: dong(0) },
      ]);

      const replay = await g3.reverse(entry.id, reversalOf(entry, basis.id), key);
      expect(replay.status).toBe(201);
      expect(reversedSchema.parse(replay.data).entry.id).toBe(reversal.id);
      expect(await app.prisma.journalEntry.count()).toBe(2);

      // Asked anew, even at the version it has now: it is reversed already (BA-Q-100).
      const second = await g3.reverse(entry.id, reversalOf(original, basis.id));
      expect(second.status).toBe(409);
      expect(mentionsSchema.parse(second.body)).toMatchObject(await changedByCorrector(entry.id));
    });

    it('keeps the due date of a line when amended, then when reversed past that day (9j)', async () => {
      const dueDate = '2027-01-20';
      const loan = await addAccount(app, '1282', { dueDateSource: 'PAYMENT_TERM_MANUAL' });
      const loanLines = (amount: number) => [
        lineOf(loan, { debit: amount }, { dueDate }),
        lineOf(books.accounts.bank, { credit: amount }, { fundSourceId: books.vietcombankId }),
      ];
      const entry = await postEntry(loanLines(9_000_000));

      const amended = await g3.amend(entry.id, {
        version: entry.version,
        reason: 'Gõ nhầm số tiền',
        entry: amendedOf(entry, loanLines(8_000_000)),
      });

      expect(amended.status).toBe(200);
      const current = journalEntryDetailSchema.parse((await api.read(entry.id)).data);
      expect(current.lines).toMatchObject([{ debit: 8_000_000, dueDate }, { dueDate: null }]);
      const basis = await storeEvidence(app, books.company.id, corrector.userId);

      const reply = await g3.reverse(entry.id, reversalOf(current, basis.id));

      const reversed = reversedSchema.parse(reply.data);
      expect(reversed.postResult).toEqual({ posted: true, code: null, issues: [] });
      expect(reversed.entry).toMatchObject({
        documentDate: '2027-02-05',
        lines: [
          { debit: 0, credit: 8_000_000, dueDate },
          { debit: 8_000_000, credit: 0, dueDate: null },
        ],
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
      const { entry: reversal } = reversedSchema.parse(reply.data);
      expect(reversal.status).toBe(EJournalEntryStatus.Posted);
      expect(
        reversal.lines.map(({ account, partner, fundSource, debit, credit }) => [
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

    it('takes over a due date that has passed by the day of the reversal: 9j is of what is typed', async () => {
      const lines = consultingLines(books).map((line) =>
        line.accountId === books.accounts.payable.id ? { ...line, dueDate: '2027-01-15' } : line,
      );
      const entry = await postEntry(lines);
      const basis = await storeEvidence(app, books.company.id, corrector.userId);

      const reply = await g3.reverse(entry.id, reversalOf(entry, basis.id));

      expect(reply.status).toBe(201);
      const { entry: reversal } = reversedSchema.parse(reply.data);
      expect(reversal).toMatchObject({
        status: EJournalEntryStatus.Posted,
        documentDate: '2027-02-05',
      });
      // What was owed by that day is taken off the same day: the two come to 0 by due date as well.
      expect(reversal.lines.map(({ debit, dueDate }) => [debit, dueDate])).toEqual([
        [0, null],
        [0, null],
        [33_000_000, '2027-01-15'],
      ]);
    });

    it('refuses a key already used to reverse another entry', async () => {
      const [first, second] = [
        await postEntry(paymentLines(books)),
        await postEntry(consultingLines(books)),
      ];
      const [basis, other] = [
        await storeEvidence(app, books.company.id, corrector.userId),
        await storeEvidence(app, books.company.id, corrector.userId),
      ];
      const key = randomUUID();
      expect((await g3.reverse(first.id, reversalOf(first, basis.id), key)).status).toBe(201);

      const refused = await g3.reverse(second.id, reversalOf(second, other.id), key);

      expect([refused.status, refused.code]).toEqual([400, EApiErrorCode.ValidationFailed]);
      const kept = journalEntryDetailSchema.parse((await api.read(second.id)).data);
      expect(kept.status).toBe(EJournalEntryStatus.Posted);
    });

    it('takes its numbers back when it fails at its last step (UC 4.5 5a)', async () => {
      const entry = await postEntry(paymentLines(books));
      const basis = await storeEvidence(app, books.company.id, corrector.userId);
      const key = randomUUID();
      // The log is written last, once the reversal has its numbers: it waits here, then gives up.
      const letGo = await holdRows(
        app,
        (tx) => tx.$queryRaw`SELECT "id" FROM "audit_log_head" FOR UPDATE`,
      );

      const failed = await g3.reverse(entry.id, reversalOf(entry, basis.id), key);

      await letGo();
      expect([failed.status, failed.code]).toEqual([409, EApiErrorCode.LedgerBusy]);
      expect(await app.prisma.journalEntry.count()).toBe(1);
      expect(await app.prisma.journalEntryAttachment.count()).toBe(0);
      const original = journalEntryDetailSchema.parse((await api.read(entry.id)).data);
      expect(original).toMatchObject({ status: EJournalEntryStatus.Posted, version: 1 });

      // "Hãy thử lại": the box still open sends the same request with the same key.
      const again = await g3.reverse(entry.id, reversalOf(entry, basis.id), key);
      expect(again.status).toBe(201);
      expect(reversedSchema.parse(again.data).entry).toMatchObject({
        entryNumber: 'BT-2027-00002',
        documentNumber: 'PKT-2027-00002',
      });
    });

    it('saves nothing when it cannot be posted (UC 4.5 step 2)', async () => {
      const entry = await postEntry(paymentLines(books));
      const basis = await storeEvidence(app, books.company.id, corrector.userId);
      await setChiefAccountant(null);

      const refused = await g3.reverse(entry.id, reversalOf(entry, basis.id));

      expect(refused.status).toBe(409);
      expect(refused.code).toBe(EApiErrorCode.ChiefAccountantMissing);
      expect(await app.prisma.journalEntry.count()).toBe(1);
      expect(await app.prisma.journalEntryAttachment.count()).toBe(0);
      const original = journalEntryDetailSchema.parse((await api.read(entry.id)).data);
      expect(original).toMatchObject({
        status: EJournalEntryStatus.Posted,
        version: entry.version,
      });

      // The box still open, sent again with the same file.
      await setChiefAccountant(books.chiefAccountantId);
      const reply = await g3.reverse(entry.id, reversalOf(entry, basis.id));
      expect(reply.status).toBe(201);
      expect(reversedSchema.parse(reply.data).entry).toMatchObject({
        status: EJournalEntryStatus.Posted,
        entryNumber: 'BT-2027-00002',
        documentNumber: 'PKT-2027-00002',
      });
    });

    it('only lets a reversal left as a draft before v0.4.0 be deleted, then the entry be reversed', async () => {
      const entry = await postEntry(consultingLines(books));
      const basis = await storeEvidence(app, books.company.id, corrector.userId);
      const asked = reversalOf(entry, basis.id);
      const key = randomUUID();
      const { postingDate, reversalBasis } = asked;
      const saved = await api.create(
        entryOf(books, consultingLines(books), {
          postingDate,
          documentDate: postingDate,
          attachments: [
            { ...evidenceOf(basis.id), purpose: EJournalAttachmentPurpose.ReversalBasis },
          ],
        }),
      );
      const { entry: draft } = savedJournalEntrySchema.parse(saved.data);
      // As the version before made it, for the very request sent again below.
      await app.prisma.journalEntry.update({
        where: { id: draft.id },
        data: {
          kind: 'REVERSAL',
          reversesEntryId: entry.id,
          reversalBasis,
          idempotencyKey: key,
        },
      });

      const detail = journalEntryDetailSchema.parse((await api.read(draft.id)).data);
      const changed = await api.update(draft.id, {
        ...entryOf(books, consultingLines(books)),
        version: draft.version,
      });
      const posted = await api.post(draft.id, draft.version);

      expect(detail.allowedActions).toEqual([
        EJournalEntryAction.Print,
        EJournalEntryAction.DeleteDraft,
      ]);
      [changed, posted].forEach((reply) => {
        expect([reply.status, reply.code]).toEqual([400, EApiErrorCode.ValidationFailed]);
      });

      const check = amendCheckSchema.parse((await g3.check(entry.id)).data);
      expect([check.amend.allowed, check.cancel.allowed]).toEqual([true, true]);
      expect(check.reverse.blockers).toEqual([
        {
          code: EJournalBlockerCode.PendingReversalDraft,
          severity: 'ERROR',
          params: { reversalEntryId: draft.id },
        },
      ]);
      const blocked = await g3.reverse(entry.id, asked, key);
      expect(blocked.status).toBe(409);
      expect(issuesRefusalSchema.parse(blocked.body)).toMatchObject({
        code: EApiErrorCode.JournalEntryAmendBlocked,
        details: check.reverse.blockers,
      });

      expect((await api.remove(draft.id, draft.version)).status).toBe(204);
      expect((await g3.reverse(entry.id, asked, key)).status).toBe(201);
    });

    it('keeps the last file of the basis on a reversal', async () => {
      const entry = await postEntry(consultingLines(books));
      const [first, second] = [
        await storeEvidence(app, books.company.id, corrector.userId),
        await storeEvidence(app, books.company.id, corrector.userId),
      ];
      const { entry: reversal } = reversedSchema.parse(
        (
          await g3.reverse(
            entry.id,
            reversalOf(entry, first.id, { basisFileIds: [first.id, second.id] }),
          )
        ).data,
      );
      const linkOf = (storedFileId: string) =>
        reversal.attachments.find((file) => file.storedFileId === storedFileId)?.id ?? '';

      // Two people take one of the two each, from the same page: one of them has to be refused.
      const replies = await Promise.all(
        [first, second].map(({ id }) =>
          g3.detach(reversal.id, linkOf(id), { version: reversal.version, reason: 'Gắn nhầm' }),
        ),
      );
      expect(replies.map(({ status }) => status).sort()).toEqual([200, 409]);
      const now = journalEntryDetailSchema.parse((await api.read(reversal.id)).data);
      const [kept] = now.attachments;
      const last = await g3.detach(reversal.id, kept?.id ?? '', {
        version: now.version,
        reason: 'Gắn nhầm',
      });
      expect(last.status).toBe(400);
      expect(fieldsRejectedSchema.parse(last.body).fieldErrors).toEqual([
        { field: 'attachments', code: EApiErrorCode.FieldRequired, mentions: [] },
      ]);

      const after = journalEntryDetailSchema.parse((await api.read(reversal.id)).data);
      expect(after).toMatchObject({ version: now.version, attachments: [{ id: kept?.id }] });

      // The right file attached by itself takes the place of the wrong one.
      const right = await storeEvidence(app, books.company.id, corrector.userId);
      const attached = await g3.attach(reversal.id, {
        version: now.version,
        reason: 'Biên bản đúng',
        files: [evidenceOf(right.id)],
      });
      expect(attached.status).toBe(200);
      const replaced = await g3.detach(reversal.id, kept?.id ?? '', {
        version: now.version + 1,
        reason: 'Gắn nhầm',
      });
      expect(replaced.status).toBe(200);
      expect(attachmentsSchema.parse(replaced.data).attachments).toMatchObject([
        { storedFileId: right.id, purpose: EJournalAttachmentPurpose.ReversalBasis },
      ]);
    });

    it('asks for a basis of up to 1.000 characters and a file of it (1h, 1i)', async () => {
      const entry = await postEntry(consultingLines(books));
      const basis = await storeEvidence(app, books.company.id, corrector.userId);
      const send = (over: object) => g3.reverse(entry.id, reversalOf(entry, basis.id, over));

      const empty = await send({ reversalBasis: '  ', basisFileIds: [] });
      expect(empty.status).toBe(400);
      expect(fieldsRejectedSchema.parse(empty.body).fieldErrors).toEqual([
        { field: 'reversalBasis', code: EApiErrorCode.FieldRequired, mentions: [] },
        { field: 'basisFileIds', code: EApiErrorCode.FieldRequired, mentions: [] },
      ]);
      const tooLong = await send({ reversalBasis: 'a'.repeat(1001) });
      expect(tooLong.status).toBe(400);
      expect(fieldsRejectedSchema.parse(tooLong.body).fieldErrors).toEqual([
        { field: 'reversalBasis', code: EApiErrorCode.FieldTooLong, mentions: ['1000'] },
      ]);
      expect(await app.prisma.journalEntry.count()).toBe(1);

      const longest = await send({ reversalBasis: 'a'.repeat(1000) });
      expect(longest.status).toBe(201);
      expect(reversedSchema.parse(longest.data).entry.reversalBasis).toHaveLength(1000);
    });

    it('takes the number typed where the system gives none, up to 31/12/2026 (M-19)', async () => {
      await openYear(2026, { number: 12, from: '2026-12-01', to: '2026-12-31' });
      const entry = await postEntry(consultingLines(books), {
        postingDate: '2026-12-10',
        documentDate: '2026-12-10',
        documentNumberSource: EDocumentNumberSource.Manual,
        documentNumber: 'PKT-12-01',
      });
      const basis = await storeEvidence(app, books.company.id, corrector.userId);
      const send = (over: object) =>
        g3.reverse(entry.id, reversalOf(entry, basis.id, { postingDate: '2026-12-31', ...over }));

      // Every box left empty is told at once.
      const empty = await send({ documentNumber: ' ', reversalBasis: '', basisFileIds: [] });
      expect(empty.status).toBe(400);
      expect(fieldsRejectedSchema.parse(empty.body).fieldErrors).toEqual(
        ['documentNumber', 'reversalBasis', 'basisFileIds'].map((field) => ({
          field,
          code: EApiErrorCode.FieldRequired,
          mentions: [],
        })),
      );
      const repeated = await send({ documentNumber: 'PKT-12-01' });
      expect(repeated.status).toBe(422);
      expect(issuesRefusalSchema.parse(repeated.body)).toMatchObject({
        code: EApiErrorCode.JournalEntryPostBlocked,
        details: [{ code: EJournalIssueCode.DocumentNumberDuplicate, field: 'documentNumber' }],
      });
      expect(await app.prisma.journalEntry.count()).toBe(1);

      const reply = await send({ documentNumber: 'PKT-12-02' });
      expect(reply.status).toBe(201);
      expect(reversedSchema.parse(reply.data).entry).toMatchObject({
        entryNumber: 'BT-2026-00002',
        documentNumber: 'PKT-12-02',
        documentNumberSource: EDocumentNumberSource.Manual,
      });
    });

    it('refuses at its field a date before the entry, of another year or of a locked period', async () => {
      const entry = await postEntry(consultingLines(books));
      await openNextYear();
      const basis = await storeEvidence(app, books.company.id, corrector.userId);
      const refusalOf = async (postingDate: string) => {
        const reply = await g3.reverse(entry.id, reversalOf(entry, basis.id, { postingDate }));
        expect(reply.status).toBe(422);
        return issuesRefusalSchema.parse(reply.body);
      };
      const at = (code: string, params: object) => ({
        code: EApiErrorCode.JournalEntryInvalid,
        details: [{ code, severity: 'ERROR', field: 'postingDate', params }],
      });

      expect(await refusalOf('2027-01-11')).toMatchObject(
        at(EJournalBlockerCode.ReversalDateBeforeOriginal, { originalDate: '2027-01-12' }),
      );
      expect(await refusalOf('2028-01-10')).toMatchObject(
        at(EJournalBlockerCode.ReversalDateOtherFiscalYear, { fiscalYear: 2027 }),
      );
      await lockPeriods([books.january.id]);
      expect(await refusalOf('2027-01-20')).toMatchObject(
        at(EJournalIssueCode.PeriodNotOpen, { period: '2027-01' }),
      );
      expect(await app.prisma.journalEntry.count()).toBe(1);
    });

    it('goes to any open period once the statements of its year are issued (1f)', async () => {
      const entry = await postEntry(consultingLines(books));
      await openNextYear();
      await issueStatements();
      await lockPeriods([books.january.id, books.february.id]);
      const basis = await storeEvidence(app, books.company.id, corrector.userId);

      const check = amendCheckSchema.parse((await g3.check(entry.id)).data);
      const reply = await g3.reverse(
        entry.id,
        reversalOf(entry, basis.id, { postingDate: '2028-01-10' }),
      );

      expect(check.reverse).toEqual({ allowed: true, blockers: [] });
      expect(check.reversalPostingDateRange).toEqual({ from: '2028-01-01', to: '2028-01-31' });
      expect(reply.status).toBe(201);
      expect(reversedSchema.parse(reply.data).entry).toMatchObject({
        status: EJournalEntryStatus.Posted,
        postingDate: '2028-01-10',
        entryNumber: 'BT-2028-00001',
      });
    });
  });

  describe('an entry someone changed since the page read it (UC 4.5 4b)', () => {
    it.each([
      ['amended', 'amend'],
      ['cancelled', 'cancel'],
    ])('names who %s it, by which role and when, before any other reason', async (_done, route) => {
      const entry = await postEntry(consultingLines(books));
      const other = await registerClerk(app, books.company, CompanyRole.ACCOUNTANT, [AmendPosted]);
      // The other role they hold gives no right to correct: it is not the one named.
      await grantRole(app, other.userId, books.company.id, CompanyRole.REPORT_VIEWER);
      const amended = amendedOf(entry, consultingLines(books), { description: 'Đổi' });
      const changed = await app.api.post(`/journal-entries/${entry.id}/${route}`, {
        token: other.token,
        companyId: other.companyId,
        body: {
          version: entry.version,
          reason: 'Nhập trùng',
          ...(route === 'amend' ? { entry: amended } : {}),
        },
      });
      expect(changed.status).toBe(200);

      const replies = [
        await g3.check(entry.id, entry.version),
        await g3.amend(entry.id, {
          version: entry.version,
          reason: '',
          entry: amendedOf(entry, consultingLines(books)),
        }),
        await g3.cancel(entry.id, { version: entry.version, reason: '' }),
        await g3.reverse(entry.id, reversalOf(entry, '', { reversalBasis: '', basisFileIds: [] })),
      ];

      const refusal = await changedByOther(entry.id, CompanyRole.ACCOUNTANT);
      expect(refusal.mentions[0]).toBe('BT-2027-00001');
      replies.forEach((reply) => {
        expect(reply.status).toBe(409);
        expect(mentionsSchema.parse(reply.body)).toMatchObject(refusal);
      });
    });

    it('names who added a file since, not who amended it before them', async () => {
      const entry = await postEntry(consultingLines(books));
      const amended = await g3.amend(entry.id, {
        version: entry.version,
        reason: 'Sửa diễn giải',
        entry: amendedOf(entry, consultingLines(books), { description: 'Đổi' }),
      });
      const { version } = amendedSchema.parse(amended.data).entry;
      const other = await registerClerk(app, books.company, CompanyRole.ACCOUNTANT, [AmendPosted]);
      const file = await storeEvidence(app, books.company.id, other.userId);
      const { Evidence: purpose } = EJournalAttachmentPurpose;
      const attached = await app.api.post(`/journal-entries/${entry.id}/attachments`, {
        token: other.token,
        companyId: other.companyId,
        body: {
          version,
          reason: 'Bổ sung hóa đơn',
          files: [{ storedFileId: file.id, purpose, fileCategory: null, note: null }],
        },
      });
      expect(attached.status).toBe(200);

      const stale = await g3.check(entry.id, version);

      expect(stale.status).toBe(409);
      expect(mentionsSchema.parse(stale.body)).toMatchObject(await changedByOther(entry.id, ''));
    });

    it('is asked of 3.1 only with the version the page read', async () => {
      const entry = await postEntry(consultingLines(books));
      const amended = await g3.amend(entry.id, {
        version: entry.version,
        reason: 'Sửa diễn giải',
        entry: amendedOf(entry, consultingLines(books), { description: 'Đổi' }),
      });
      const { version } = amendedSchema.parse(amended.data).entry;

      const stale = await g3.check(entry.id, entry.version);

      expect(stale.status).toBe(409);
      expect(mentionsSchema.parse(stale.body)).toMatchObject(await changedByCorrector(entry.id));
      expect((await g3.check(entry.id, version)).status).toBe(200);
      expect((await g3.check(entry.id)).status).toBe(200);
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
