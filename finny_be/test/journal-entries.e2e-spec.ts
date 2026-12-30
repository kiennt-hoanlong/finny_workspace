import { randomUUID } from 'node:crypto';
import {
  EAccountPostingBlock,
  EApiErrorCode,
  EAuditAction,
  EAuditObjectType,
  EAuditSource,
  ECashFlowClassification,
  ECashFlowDirection,
  ECashFlowIndicatorSource,
  EJournalAttachmentPurpose,
  EJournalEntryAction,
  EJournalEntryStatus,
  EJournalIssueCode,
  EJournalIssueSeverity,
  EMissingAttachmentReason,
  EPermissionAction,
  IJournalEntry,
  IJournalEntryLineInput,
  JOURNAL_AMOUNT_MAX,
  JOURNAL_DESCRIPTION_MAX_LENGTH,
  JOURNAL_LINE_DESCRIPTION_MAX_LENGTH,
  JOURNAL_LINES_MAX,
} from '@finny/shared';
import { CompanyRole } from '@prisma/client';
import { composeSystemAuditContext } from '../src/common/decorators/audit-context.decorator';
import { toDateColumn } from '../src/database/date-column';
import { LedgerWriteService } from '../src/modules/journal/ledger-write.service';
import { RetentionJobService } from '../src/modules/scheduler/retention-job.service';
import { createCompany, grantRole } from './support/actors';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { UNREAL_DAYS } from './support/days';
import {
  addAccount,
  addJournalCatalogues,
  consultingLines,
  dropJournalCatalogues,
  entryOf,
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
  issuesRefusalSchema,
  journalEntryDetailSchema,
  journalEntryPreviewSchema,
  nextDocumentNumberSchema,
  savedJournalEntrySchema,
} from './support/journal-schemas';
import { accountingOverviewSchema, mentionsSchema } from './support/schemas';

const { View, Create, Update, Delete, Post } = EPermissionAction;

/**
 * FIN-13 routes 1.1 to 1.4, 1.6 and 4.3: the draft made, changed, deleted, checked, and the page
 * of one entry, against the real database (data-design 5.1).
 */
describe('Journal entries: drafts (e2e)', () => {
  let app: ITestApp;
  let catalogues: IJournalCatalogues;
  let books: IJournalBooks;
  let api: ReturnType<typeof journalApi>;

  const countEntries = () =>
    app.prisma.journalEntry.count({ where: { companyId: books.company.id } });

  const createDraft = async (body: object = entryOf(books, consultingLines(books))) => {
    const reply = await api.create(body);
    expect(reply.status).toBe(201);
    return savedJournalEntrySchema.parse(reply.data).entry;
  };

  /** A draft of another company, on the shared accounts of the books. */
  const createForeignDraft = async (): Promise<string> => {
    const other = await createCompany(app);
    const year = await app.prisma.fiscalYear.create({
      data: {
        companyId: other.id,
        year: 2027,
        startDate: toDateColumn('2027-01-01'),
        endDate: toDateColumn('2027-12-31'),
      },
    });
    const period = await app.prisma.accountingPeriod.create({
      data: {
        companyId: other.id,
        fiscalYearId: year.id,
        number: 1,
        startDate: toDateColumn('2027-01-01'),
        endDate: toDateColumn('2027-01-31'),
      },
    });
    const entry = await app.prisma.$transaction(async (tx) => {
      const created = await tx.journalEntry.create({
        data: {
          companyId: other.id,
          status: 'DRAFT',
          kind: 'NORMAL',
          origin: 'MANUAL',
          postingDate: toDateColumn('2027-01-12'),
          fiscalYearId: year.id,
          periodId: period.id,
          documentNumberSource: 'SYSTEM',
          inputMode: 'LINE',
          totalAmount: 5,
          createdById: books.accountant.userId,
          updatedById: books.accountant.userId,
        },
      });
      await tx.journalEntryLine.createMany({
        data: [
          { accountId: books.accounts.expense.id, debit: 5, lineNo: 1 },
          { accountId: books.accounts.vat.id, credit: 5, lineNo: 2 },
        ].map((line) => ({
          ...line,
          journalEntryId: created.id,
          companyId: other.id,
          postingDate: created.postingDate,
          contraAccountText: '',
        })),
      });
      return created;
    });
    return entry.id;
  };

  beforeAll(async () => {
    app = await startApp();
    catalogues = await addJournalCatalogues(app);
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    books = await openJournalBooks(app, catalogues);
    api = journalApi(app.api, books.accountant);
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await dropJournalCatalogues(app, catalogues);
    await app.close();
  });

  it('FIN-02 US-02 R57, R58: saves no day that does not exist, and keeps the ones it has', async () => {
    const draft = await createDraft();
    const lines = consultingLines(books);
    const withDueDate = (dueDate: string) => lines.map((line) => ({ ...line, dueDate }));
    const wrong = [
      ...[...UNREAL_DAYS, ''].flatMap((day) => [
        { postingDate: day },
        { documentDate: day },
        { lines: withDueDate(day) },
      ]),
      { postingDate: null },
    ];
    for (const over of wrong) {
      const body = { ...entryOf(books, lines), ...over };
      const replies = [
        await api.create(body),
        await api.update(draft.id, { ...body, version: draft.version }),
        await api.validate(body),
      ];
      expect([over, ...replies.map(({ status }) => status)]).toEqual([over, 400, 400, 400]);
    }
    expect(await countEntries()).toBe(1);
    const kept = journalEntryDetailSchema.parse((await api.read(draft.id)).data);
    expect(kept).toMatchObject({
      postingDate: draft.postingDate,
      documentDate: draft.documentDate,
      version: draft.version,
    });
  });

  describe('1.1 POST /journal-entries', () => {
    it('saves a draft without numbers, its warnings in issues[], and replays the same key', async () => {
      const key = randomUUID();
      const body = entryOf(books, consultingLines(books), {
        documentTypeId: null,
        documentDate: null,
      });

      const reply = await api.create(body, key);

      expect(reply.status).toBe(201);
      const saved = savedJournalEntrySchema.parse(reply.data);
      expect(saved.entry).toMatchObject({
        status: EJournalEntryStatus.Draft,
        entryNumber: null,
        documentNumber: null,
        totalAmount: 33_000_000,
        version: 0,
        postedBy: null,
        createdBy: { id: books.accountant.userId },
        updatedBy: { id: books.accountant.userId },
        exchangeRate: '1.000000',
      });
      expect(
        saved.entry.lines.map(({ lineNo, contraAccountText }) => [lineNo, contraAccountText]),
      ).toEqual([
        [1, '331'],
        [2, '331'],
        [3, '133, 6427'],
      ]);
      expect(saved.issues).toEqual([
        expect.objectContaining({
          code: EJournalIssueCode.DocumentInfoMissing,
          severity: EJournalIssueSeverity.Warning,
        }),
      ]);
      expect(saved.postResult).toBeNull();

      const replay = await api.create(body, key);
      expect(replay.status).toBe(201);
      expect(savedJournalEntrySchema.parse(replay.data).entry.id).toBe(saved.entry.id);
      expect(await countEntries()).toBe(1);
      const logged = await app.prisma.auditLog.findMany({
        where: { objectId: saved.entry.id },
        select: { action: true, objectType: true },
      });
      expect(logged).toEqual([
        { action: EAuditAction.Create, objectType: EAuditObjectType.JournalEntry },
      ]);
    });

    it('takes an entry of the most lines there can be, past the 100 KB of other routes', async () => {
      const description = 'ữ'.repeat(JOURNAL_LINE_DESCRIPTION_MAX_LENGTH);
      const half = JOURNAL_LINES_MAX / 2;
      const lines = Array.from({ length: half }, () => [
        lineOf(books.accounts.expense, { debit: 1_000 }, { description }),
        lineOf(books.accounts.vat, { credit: 1_000 }, { description }),
      ]).flat();
      const body = entryOf(books, lines);
      expect(Buffer.byteLength(JSON.stringify(body))).toBeGreaterThan(100 * 1024);

      const saved = await createDraft(body);

      expect(saved.lines).toHaveLength(JOURNAL_LINES_MAX);
      const changed = await api.update(saved.id, { ...body, version: saved.version });
      expect(changed.status).toBe(200);
    });

    it('keeps the longest texts, and every dong of the largest amounts (BA-Q-089, BA-Q-090)', async () => {
      const description = 'ữ'.repeat(JOURNAL_DESCRIPTION_MAX_LENGTH);
      const lines = Array.from({ length: 11 }, () => [
        lineOf(books.accounts.expense, { debit: JOURNAL_AMOUNT_MAX }),
        lineOf(books.accounts.vat, { credit: JOURNAL_AMOUNT_MAX }),
      ]).flat();

      const saved = await createDraft(entryOf(books, lines, { description }));

      expect(saved.description).toBe(description);
      expect(new Set(saved.lines.map(({ debit, credit }) => debit + credit))).toEqual(
        new Set([999_999_999_999_999]),
      );
      const { totalAmount } = await app.prisma.journalEntry.findUniqueOrThrow({
        where: { id: saved.id },
        select: { totalAmount: true },
      });
      // Past what a number holds: added up as one, it would end in 88.
      expect(totalAmount.toFixed()).toBe('10999999999999989');
    });

    it('refuses longer ones at their fields, all at once, and saves nothing (MSG-CHUNG-21)', async () => {
      const amount = JOURNAL_AMOUNT_MAX + 1;

      const reply = await api.create(
        entryOf(
          books,
          [
            lineOf(books.accounts.expense, { debit: amount }, { description: 'a'.repeat(256) }),
            lineOf(books.accounts.vat, { credit: amount }),
          ],
          { description: 'a'.repeat(300) },
        ),
      );

      expect(reply.status).toBe(422);
      const refusal = issuesRefusalSchema.parse(reply.body);
      expect(refusal.code).toBe(EApiErrorCode.JournalEntryInvalid);
      expect(
        refusal.details.map(({ code, lineNo, field, params }) => [code, lineNo, field, params]),
      ).toEqual([
        [EJournalIssueCode.EntryTextTooLong, undefined, 'description', { maxLength: 255 }],
        [EJournalIssueCode.LineAmountTooLong, 1, 'debit', { maxDigits: 15 }],
        [EJournalIssueCode.LineTextTooLong, 1, 'description', { maxLength: 255 }],
        [EJournalIssueCode.LineAmountTooLong, 2, 'credit', { maxDigits: 15 }],
      ]);
      expect(await countEntries()).toBe(0);
    });

    it('answers a number that is no amount at all as malformed, not with an error of its own', async () => {
      const body = entryOf(
        books,
        [
          lineOf(books.accounts.expense, { debit: 1e308, credit: 1e308 }, { foreignAmount: '1' }),
          lineOf(books.accounts.vat, { credit: 1e308 }),
        ],
        { currencyCode: 'USD' },
      );

      const replies = [await api.create(body), await api.validate(body)];

      expect(replies.map(({ status, code }) => [status, code])).toEqual([
        [400, EApiErrorCode.ValidationFailed],
        [400, EApiErrorCode.ValidationFailed],
      ]);
    });

    it('keeps the due date typed where the account has a payment term, and only there', async () => {
      const dueDate = '2027-06-30';
      const partnerId = books.partners.songHong.id;
      const loan = await addAccount(app, '1282', { dueDateSource: 'PAYMENT_TERM_MANUAL' });
      const deposit = await addAccount(app, '344', {
        type: 'LIABILITY',
        balanceNature: 'CREDIT',
        tracksPartner: true,
        dueDateSource: 'PAYMENT_TERM_MANUAL',
      });
      const capital = await addAccount(app, '411', {
        type: 'EQUITY',
        balanceNature: 'CREDIT',
        tracksPartner: true,
      });

      const body = entryOf(books, [
        lineOf(loan, { debit: 9_000_000 }, { dueDate }),
        lineOf(deposit, { credit: 4_000_000 }, { partnerId }),
        lineOf(capital, { credit: 5_000_000 }, { partnerId, dueDate }),
      ]);
      const draft = await createDraft(body);
      const readDueDates = async () => {
        const { lines } = journalEntryDetailSchema.parse((await api.read(draft.id)).data);
        return lines.map((line) => [line.account.code, line.dueDate]);
      };
      const kept = [
        ['1282', dueDate],
        ['344', null],
        ['411', null],
      ];
      expect(await readDueDates()).toEqual(kept);

      const changed = await api.update(draft.id, {
        ...body,
        description: 'Cho vay và nhận ký cược',
        lines: body.lines.map((line, index) => ({ ...line, id: draft.lines[index]?.id })),
        version: draft.version,
      });

      expect(changed.status).toBe(200);
      expect(await readDueDates()).toEqual(kept);
    });

    it('refuses a draft with every error at once, and saves nothing (UC 4.2 step 9)', async () => {
      await app.prisma.partner.update({
        where: { id: books.partners.minhAn.id },
        data: { status: 'INACTIVE' },
      });

      const reply = await api.create(
        entryOf(books, [
          lineOf(books.accounts.expense, { debit: 30_000_000 }),
          lineOf(
            books.accounts.payable,
            { credit: 33_000_000 },
            { partnerId: books.partners.minhAn.id },
          ),
        ]),
      );

      expect(reply.status).toBe(422);
      const refusal = issuesRefusalSchema.parse(reply.body);
      expect(refusal.code).toBe(EApiErrorCode.JournalEntryInvalid);
      expect(refusal.details.map(({ code }) => code)).toEqual(
        expect.arrayContaining([
          EJournalIssueCode.EntryUnbalanced,
          EJournalIssueCode.LineReferenceInactive,
        ]),
      );
      expect(refusal.details.every(({ severity }) => severity === 'ERROR')).toBe(true);
      expect(await countEntries()).toBe(0);
    });

    it("links the caller's voucher file, and refuses one somebody else uploaded", async () => {
      const own = await storeEvidence(app, books.company.id, books.accountant.userId);
      const attachment = {
        storedFileId: own.id,
        purpose: EJournalAttachmentPurpose.Evidence,
        fileCategory: 'HĐ GTGT',
        note: null,
      };

      const entry = await createDraft(
        entryOf(books, consultingLines(books), { attachments: [attachment] }),
      );

      expect(entry.attachments).toEqual([
        expect.objectContaining({
          storedFileId: own.id,
          fileName: 'hoa-don.pdf',
          fileCategory: 'HĐ GTGT',
        }),
      ]);
      expect(entry.missingAttachmentReasons).toEqual([]);

      const foreign = await storeEvidence(app, books.company.id, books.chiefAccountantId);
      const refused = await api.create(
        entryOf(books, consultingLines(books), {
          attachments: [{ ...attachment, storedFileId: foreign.id }],
        }),
      );
      expect(refused.status).toBe(422);
      expect(refused.code).toBe(EApiErrorCode.AttachmentFileNotAllowed);
      expect(await countEntries()).toBe(1);
    });

    it('saves while another write holds the lock of the books: a draft never takes it (5.1)', async () => {
      const ledger = app.get(LedgerWriteService);
      let release = (): void => undefined;
      const released = new Promise<void>((resolve) => {
        release = resolve;
      });
      let held = (): void => undefined;
      const isHeld = new Promise<void>((resolve) => {
        held = resolve;
      });
      const holder = ledger.run(
        books.company.id,
        { audit: composeSystemAuditContext(EAuditSource.Schedule) },
        async () => {
          held();
          await released;
          return { result: null, auditEntries: [] };
        },
      );
      await isHeld;

      const reply = await api.create(entryOf(books, consultingLines(books)));

      release();
      await holder;
      expect(reply.status).toBe(201);
      expect(savedJournalEntrySchema.parse(reply.data).entry.entryNumber).toBeNull();
    });
  });

  describe('1.2 PUT /journal-entries/:id', () => {
    it('changes a sent line in place, adds a line without id, deletes the rest (D-14)', async () => {
      const draft = await createDraft();
      const [expense, vat, payable] = draft.lines;

      const reply = await api.update(draft.id, {
        ...entryOf(books, [
          lineOf(books.accounts.expense, { debit: 31_000_000 }, { id: expense?.id }),
          lineOf(books.accounts.vat, { debit: 2_000_000 }),
          lineOf(
            books.accounts.payable,
            { credit: 33_000_000 },
            { id: payable?.id, partnerId: books.partners.songHong.id },
          ),
        ]),
        version: draft.version,
      });

      expect(reply.status).toBe(200);
      const saved = savedJournalEntrySchema.parse(reply.data).entry;
      expect(saved.version).toBe(1);
      expect(
        saved.lines.map(({ id, lineNo, debit, credit }) => [id, lineNo, debit, credit]),
      ).toEqual([
        [expense?.id, 1, 31_000_000, 0],
        [expect.not.stringMatching(vat?.id ?? ''), 2, 2_000_000, 0],
        [payable?.id, 3, 0, 33_000_000],
      ]);
      expect(await app.prisma.journalEntryLine.count({ where: { id: vat?.id } })).toBe(0);

      const stale = await api.update(draft.id, {
        ...entryOf(books, consultingLines(books)),
        version: draft.version,
      });
      expect(stale.status).toBe(409);
      expect(mentionsSchema.parse(stale.body)).toMatchObject(
        await readChangeByCaller(app, draft.id),
      );
    });

    it('leaves an indicator with the money it was chosen for as the lines change (Bảng 4.2b row 18)', async () => {
      const { expense, payable, bank } = books.accounts;
      const { otherPayments } = catalogues;
      const owed = lineOf(payable, { debit: 5_000_000 }, { partnerId: books.partners.minhAn.id });
      const paid = (credit: number) =>
        lineOf(bank, { credit }, { fundSourceId: books.vietcombankId });
      // As the form was shown it at first. It sends it as it is, whatever the lines are by then.
      const chosenOn = (lineNo: number) => ({
        cashFlowOverrides: [
          { lineNo, groupNo: 2, contraAccountText: '331', indicatorId: otherPayments.id },
        ],
      });
      const rowsOf = ({ cashFlowLines }: IJournalEntry) =>
        cashFlowLines.map(({ groupNo, contraAccountText, indicator }) => [
          groupNo,
          contraAccountText,
          indicator?.id ?? null,
        ]);
      const draft = await createDraft(
        entryOf(
          books,
          [lineOf(expense, { debit: 10_000_000 }), owed, paid(15_000_000)],
          chosenOn(3),
        ),
      );
      expect(rowsOf(draft)).toEqual([
        [1, '6427', null],
        [2, '331', otherPayments.id],
      ]);
      const change = async (version: number, first: IJournalEntryLineInput) => {
        const lines = [first, paid(5_000_000)];
        const reply = await api.update(draft.id, {
          ...entryOf(books, lines, chosenOn(2)),
          version,
        });
        expect(reply.status).toBe(200);
        return rowsOf(savedJournalEntrySchema.parse(reply.data).entry);
      };

      expect(await change(0, owed)).toEqual([[1, '331', otherPayments.id]]);
      expect(await change(1, lineOf(expense, { debit: 5_000_000 }))).toEqual([[1, '6427', null]]);
    });

    it('names who saved or posted the draft since, by which role and when (MSG-CHUNG-02)', async () => {
      const draft = await createDraft();
      const other = await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, [
        View,
        Update,
        Post,
      ]);
      // The other role they hold gives no right to it: it is not the one named.
      await grantRole(app, other.userId, books.company.id, CompanyRole.REPORT_VIEWER);
      const theirs = journalApi(app.api, other);
      const body = entryOf(books, consultingLines(books));
      const refusals = async () => {
        const replies = [
          await api.update(draft.id, { ...body, version: draft.version }),
          await api.remove(draft.id, draft.version),
        ];
        expect(replies.map(({ status }) => status)).toEqual([409, 409]);
        return replies.map((reply) => mentionsSchema.parse(reply.body));
      };

      expect((await theirs.update(draft.id, { ...body, version: draft.version })).status).toBe(200);
      const saved = await readChangeByOther(app, draft.id, CompanyRole.CHIEF_ACCOUNTANT);
      expect(saved.mentions[0]).toBe('');
      expect(await refusals()).toEqual([
        expect.objectContaining(saved),
        expect.objectContaining(saved),
      ]);

      expect((await theirs.post(draft.id, draft.version + 1)).status).toBe(200);
      const posted = await readChangeByOther(app, draft.id, CompanyRole.CHIEF_ACCOUNTANT);
      expect(posted.mentions[0]).toBe('BT-2027-00001');
      expect(await refusals()).toEqual([
        expect.objectContaining(posted),
        expect.objectContaining(posted),
      ]);
    });

    it('answers a save sent again by whoever made it, and writes it once (FIN-01 mục 6 dòng 7)', async () => {
      const file = await storeEvidence(app, books.company.id, books.accountant.userId);
      const draft = await createDraft();
      const body = entryOf(books, paymentLines(books), {
        description: '  Trả tiền Minh An ',
        attachments: [
          {
            storedFileId: file.id,
            purpose: EJournalAttachmentPurpose.Evidence,
            fileCategory: null,
            note: null,
          },
        ],
      });
      const readLog = () =>
        app.prisma.auditLog.findMany({
          where: { objectType: EAuditObjectType.JournalEntry, objectId: draft.id },
          orderBy: { seq: 'asc' },
          select: { action: true },
        });
      const saveTwice = async (over: object) => {
        const first = await api.update(draft.id, { ...body, ...over });
        const second = await api.update(draft.id, { ...body, ...over });
        expect([first.status, second.status]).toEqual([200, 200]);
        return [first, second].map(({ data }) => savedJournalEntrySchema.parse(data));
      };

      const [saved, savedAgain] = await saveTwice({ version: draft.version });
      expect(savedAgain).toEqual(saved);
      expect(await readLog()).toHaveLength(2);

      const version = draft.version + 1;
      const [posted, postedAgain] = await saveTwice({ version, post: true });
      expect(posted?.entry.entryNumber).toBe('BT-2027-00001');
      expect(postedAgain).toEqual(posted);
      expect((await readLog()).map(({ action }) => action)).toEqual([
        EAuditAction.Create,
        EAuditAction.Update,
        EAuditAction.Update,
        EAuditAction.Post,
      ]);

      // Posted since, it is no longer the draft "Lưu nháp" saves; nor with another content.
      const refused = [
        await api.update(draft.id, { ...body, version }),
        await api.update(draft.id, { ...body, version, post: true, description: 'Trả tiền' }),
      ];
      const change = await readChangeByCaller(app, draft.id);
      expect(refused.map(({ status }) => status)).toEqual([409, 409]);
      expect(refused.map((reply) => mentionsSchema.parse(reply.body))).toEqual([
        expect.objectContaining(change),
        expect.objectContaining(change),
      ]);
    });

    it('asks to choose again what went out of use, but not a partner (UC 4.2 4a, 4e)', async () => {
      const { payable } = books.accounts;
      const draft = await createDraft(entryOf(books, paymentLines(books)));
      const saveAsItIs = async () => {
        const { version } = await app.prisma.journalEntry.findUniqueOrThrow({
          where: { id: draft.id },
          select: { version: true },
        });
        const lines = paymentLines(books).map((line, index) => ({
          ...line,
          id: draft.lines[index]?.id,
        }));
        return api.update(draft.id, { ...entryOf(books, lines), version });
      };
      await app.prisma.partner.update({
        where: { id: books.partners.minhAn.id },
        data: { status: 'INACTIVE' },
      });

      const kept = await saveAsItIs();
      expect(kept.status).toBe(200);
      expect(savedJournalEntrySchema.parse(kept.data).issues).toEqual([]);

      await app.prisma.account.update({ where: { id: payable.id }, data: { status: 'INACTIVE' } });
      await app.prisma.cashSource.update({
        where: { id: books.vietcombankId },
        data: { status: 'INACTIVE' },
      });
      await app.prisma.voucherType.update({
        where: { id: books.voucherType.id },
        data: { status: 'INACTIVE' },
      });

      const refused = await saveAsItIs();
      expect(refused.status).toBe(422);
      expect(issuesRefusalSchema.parse(refused.body).details).toEqual([
        {
          code: EJournalIssueCode.EntryReferenceInactive,
          severity: EJournalIssueSeverity.Error,
          field: 'documentTypeId',
          params: { reference: books.voucherType.code },
        },
        {
          lineNo: 1,
          code: EJournalIssueCode.LineAccountNotPostable,
          severity: EJournalIssueSeverity.Error,
          field: 'accountId',
          params: {
            accountCode: '331',
            reason: EAccountPostingBlock.Inactive,
            substituteCode: null,
          },
        },
        {
          lineNo: 2,
          code: EJournalIssueCode.LineReferenceInactive,
          severity: EJournalIssueSeverity.Error,
          field: 'fundSourceId',
          params: { reference: 'VCB' },
        },
      ]);
    });

    it('takes a fund source of the account or of one above it, no other (UC 4.2 4f)', async () => {
      const addCash = (code: string, parentId: string | null) =>
        app.prisma.account.create({
          data: {
            code,
            name: `Tài khoản ${code}`,
            level: parentId === null ? 1 : 2,
            parentId,
            type: 'ASSET',
            balanceNature: 'DEBIT',
            requiresCashSource: true,
          },
        });
      const dong = await addCash('1121', books.accounts.bank.id);
      const cash = await addCash('111', null);
      const paidFrom = (account: typeof cash) =>
        api.create(
          entryOf(books, [
            lineOf(books.accounts.expense, { debit: 5_000 }),
            lineOf(account, { credit: 5_000 }, { fundSourceId: books.vietcombankId }),
          ]),
        );

      expect((await paidFrom(dong)).status).toBe(201);

      const refused = await paidFrom(cash);
      expect(refused.status).toBe(422);
      expect(issuesRefusalSchema.parse(refused.body).details).toEqual([
        {
          lineNo: 2,
          code: EJournalIssueCode.LineFundSourceOtherAccount,
          severity: EJournalIssueSeverity.Error,
          field: 'fundSourceId',
          params: { reference: 'VCB', accountCode: '111' },
        },
      ]);
    });

    it('refuses a line of another entry, and an entry of another company with 404', async () => {
      const first = await createDraft();
      const second = await createDraft();
      const [foreignLine] = second.lines;

      const reply = await api.update(first.id, {
        ...entryOf(books, [
          { ...lineOf(books.accounts.expense, { debit: 5 }), id: foreignLine?.id },
          lineOf(books.accounts.vat, { credit: 5 }),
        ]),
        version: first.version,
      });
      expect(reply.status).toBe(400);
      expect(reply.code).toBe(EApiErrorCode.ValidationFailed);

      const foreignId = await createForeignDraft();
      const notFound = await api.update(foreignId, {
        ...entryOf(books, consultingLines(books)),
        version: 0,
      });
      expect(notFound.status).toBe(404);
      expect(notFound.code).toBe(EApiErrorCode.JournalEntryNotFound);
    });
  });

  describe('1.3 DELETE /journal-entries/:id', () => {
    it('is one draft less on the "Kế toán" page', async () => {
      const readDraftCount = async () => {
        const reply = await app.api.get('/accounting/overview', { token: books.accountant.token });
        return accountingOverviewSchema.parse(reply.data).draftCount;
      };
      const draft = await createDraft();
      await createDraft();
      await createForeignDraft();
      expect(await readDraftCount()).toBe(2);

      expect((await api.remove(draft.id, draft.version)).status).toBe(204);

      expect(await readDraftCount()).toBe(1);
    });

    it('leaves the 02:00 job only the files no entry ever took (FIN-21 QT-22)', async () => {
      const store = () => storeEvidence(app, books.company.id, books.accountant.userId);
      const held = await store();
      const takenOff = await store();
      const ofDeleted = await store();
      const linkedBefore = await store();
      const { id: neverAttachedId } = await store();
      // A key as the storage makes them: the job removes the bytes too.
      await app.prisma.storedFile.update({
        where: { id: neverAttachedId },
        data: { storageKey: randomUUID() },
      });
      const withFiles = (...files: { id: string }[]) =>
        entryOf(books, consultingLines(books), {
          attachments: files.map(({ id }) => ({
            storedFileId: id,
            purpose: EJournalAttachmentPurpose.Evidence,
            fileCategory: null,
            note: null,
          })),
        });
      const draft = await createDraft(withFiles(held, takenOff, linkedBefore));
      const saved = await api.update(draft.id, {
        ...withFiles(held, linkedBefore),
        version: draft.version,
      });
      expect(saved.status).toBe(200);
      const deleted = await createDraft(withFiles(ofDeleted));
      expect((await api.remove(deleted.id, deleted.version)).status).toBe(204);
      // Linked by a release that did not keep `attachedAt`: the link alone is enough.
      await app.prisma.storedFile.update({
        where: { id: linkedBefore.id },
        data: { attachedAt: null },
      });

      await app.get(RetentionJobService).run(new Date(Date.now() + 2 * 24 * 60 * 60 * 1000));

      const left = await app.prisma.storedFile.findMany({ select: { id: true } });
      expect(left.map(({ id }) => id).sort()).toEqual(
        [held.id, takenOff.id, ofDeleted.id, linkedBefore.id].sort(),
      );
      expect(left.map(({ id }) => id)).not.toContain(neverAttachedId);
    });

    it('deletes a draft with its file links at the version read (QT-20)', async () => {
      const file = await storeEvidence(app, books.company.id, books.accountant.userId);
      const draft = await createDraft(
        entryOf(books, consultingLines(books), {
          attachments: [
            {
              storedFileId: file.id,
              purpose: EJournalAttachmentPurpose.Evidence,
              fileCategory: null,
              note: null,
            },
          ],
        }),
      );

      const stale = await api.remove(draft.id, draft.version + 1);
      expect(stale.status).toBe(409);
      expect(mentionsSchema.parse(stale.body)).toMatchObject(
        await readChangeByCaller(app, draft.id),
      );

      const reply = await api.remove(draft.id, draft.version);
      expect(reply.status).toBe(204);
      expect(reply.body).toBeUndefined();
      expect(await countEntries()).toBe(0);
      const logged = await app.prisma.auditLog.findMany({
        where: { action: EAuditAction.Delete },
        orderBy: { seq: 'asc' },
        select: { objectType: true, traceId: true },
      });
      expect(logged.map(({ objectType }) => objectType)).toEqual([
        EAuditObjectType.JournalEntry,
        EAuditObjectType.JournalEntryAttachment,
      ]);
      expect(logged[0]?.traceId).toBe(logged[1]?.traceId);

      // Asked again by whoever deleted it: done, and logged once (FIN-01 mục 6 dòng 7).
      expect((await api.remove(draft.id, draft.version)).status).toBe(204);
      expect(await app.prisma.auditLog.count({ where: { action: EAuditAction.Delete } })).toBe(2);
      expect((await api.remove(randomUUID(), 1)).status).toBe(404);
    });

    it('tells who deleted a draft that is still open elsewhere (MSG-CHUNG-10)', async () => {
      const draft = await createDraft();
      const clerk = await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, [
        View,
        Update,
        Delete,
      ]);
      const other = journalApi(app.api, clerk);
      expect((await other.remove(draft.id, draft.version)).status).toBe(204);
      const { occurredAt, actor } = await app.prisma.auditLog.findFirstOrThrow({
        where: { action: EAuditAction.Delete, objectId: draft.id },
        select: { occurredAt: true, actor: { select: { name: true } } },
      });

      const replies = [
        await api.remove(draft.id, draft.version),
        await api.update(draft.id, {
          ...entryOf(books, consultingLines(books)),
          version: draft.version,
        }),
      ];

      for (const { status, body } of replies) {
        expect(status).toBe(409);
        expect(mentionsSchema.parse(body)).toMatchObject({
          code: EApiErrorCode.JournalEntryRemoved,
          mentions: [actor?.name, CompanyRole.CHIEF_ACCOUNTANT, occurredAt.toISOString()],
        });
      }
    });

    it('refuses a posted entry', async () => {
      const reply = await api.create({ ...entryOf(books, consultingLines(books)), post: true });
      const { entry } = savedJournalEntrySchema.parse(reply.data);

      const refused = await api.remove(entry.id, entry.version);

      expect(refused.status).toBe(409);
      const refusal = await readChangeByCaller(app, entry.id);
      expect(refusal.mentions[0]).toBe('BT-2027-00001');
      expect(mentionsSchema.parse(refused.body)).toMatchObject(refusal);
    });
  });

  describe('1.4 POST /journal-entries/validate', () => {
    it('answers what saving would find, with the cash lines and the files asked, and saves nothing', async () => {
      const reply = await api.validate(entryOf(books, paymentLines(books)));

      expect(reply.status).toBe(200);
      const preview = journalEntryPreviewSchema.parse(reply.data);
      expect(preview.issues).toEqual([]);
      expect(preview.lines).toEqual([
        {
          lineNo: 1,
          debit: 20_000_000,
          credit: 0,
          contraAccountText: '112',
          suggestedBookRate: null,
          roundingAdjusted: false,
        },
        {
          lineNo: 2,
          debit: 0,
          credit: 20_000_000,
          contraAccountText: '331',
          suggestedBookRate: null,
          roundingAdjusted: false,
        },
      ]);
      expect(preview.cashFlowLines).toEqual([
        {
          lineNo: 2,
          groupNo: 1,
          partNo: 1,
          direction: ECashFlowDirection.Out,
          amount: 20_000_000,
          contraAccountText: '331',
          classification: ECashFlowClassification.Classified,
          indicator: {
            id: catalogues.supplierPayments.id,
            code: catalogues.supplierPayments.code,
            name: catalogues.supplierPayments.name,
          },
          source: ECashFlowIndicatorSource.Auto,
        },
      ]);
      expect(preview.missingAttachmentReasons).toEqual([
        EMissingAttachmentReason.DocumentType,
        EMissingAttachmentReason.SensitiveAccount,
      ]);
      expect(await countEntries()).toBe(0);
    });

    it('lists the errors too', async () => {
      const reply = await api.validate(
        entryOf(books, [
          lineOf(books.accounts.expense, { debit: 7 }),
          lineOf(books.accounts.vat, { credit: 5 }),
        ]),
      );

      expect(reply.status).toBe(200);
      expect(journalEntryPreviewSchema.parse(reply.data).issues).toEqual([
        expect.objectContaining({
          code: EJournalIssueCode.EntryUnbalanced,
          severity: EJournalIssueSeverity.Error,
        }),
      ]);
    });
  });

  describe('1.6 GET /journal-entries/next-document-number', () => {
    it('gives the number the next posting takes, without taking it (QT-10)', async () => {
      const first = await api.nextNumber(books.voucherType.id, '2027-01-12');
      expect(first.status).toBe(200);
      expect(nextDocumentNumberSchema.parse(first.data)).toEqual({
        number: 'PKT-2027-00001',
        cycleKey: '2027',
        sequenceClosed: false,
        lastIssuedNumber: null,
      });
      expect(
        nextDocumentNumberSchema.parse(
          (await api.nextNumber(books.voucherType.id, '2027-01-12')).data,
        ).number,
      ).toBe('PKT-2027-00001');

      await api.create({ ...entryOf(books, consultingLines(books)), post: true });

      expect(
        nextDocumentNumberSchema.parse(
          (await api.nextNumber(books.voucherType.id, '2027-02-01')).data,
        ),
      ).toMatchObject({ number: 'PKT-2027-00002', lastIssuedNumber: 'PKT-2027-00001' });
    });
  });

  describe('permissions (column "Quyền" of the catalogue)', () => {
    it('refuses whoever lacks the cell; 1.4 opens to Tạo, Sửa or Sửa hủy, 1.6 to Ghi sổ too', async () => {
      const draft = await createDraft();
      const viewer = journalApi(
        app.api,
        await registerClerk(app, books.company, CompanyRole.REPORT_VIEWER, [View]),
      );
      const editor = journalApi(
        app.api,
        await registerClerk(app, books.company, CompanyRole.MANAGER, [View, Update]),
      );
      const poster = journalApi(
        app.api,
        await registerClerk(app, books.company, CompanyRole.CASHIER, [View, Post]),
      );
      const body = entryOf(books, consultingLines(books));

      expect((await viewer.create(body)).code).toBe(EApiErrorCode.PermissionDenied);
      expect((await viewer.validate(body)).status).toBe(403);
      expect((await viewer.nextNumber(books.voucherType.id, '2027-01-12')).status).toBe(403);
      expect((await viewer.update(draft.id, { ...body, version: 0 })).status).toBe(403);
      expect((await viewer.remove(draft.id, 0)).status).toBe(403);
      expect((await viewer.read(draft.id)).status).toBe(200);

      expect((await editor.validate(body)).status).toBe(200);
      expect((await editor.nextNumber(books.voucherType.id, '2027-01-12')).status).toBe(200);
      expect((await editor.create(body)).status).toBe(403);

      // Whoever posts may reverse: the dialog asks for the number of the reversal.
      expect((await poster.nextNumber(books.voucherType.id, '2027-01-12')).status).toBe(200);
      expect((await poster.validate(body)).status).toBe(403);
    });

    it('refuses "Lưu và ghi sổ" without Ghi sổ before saving anything', async () => {
      const creator = journalApi(
        app.api,
        await registerClerk(app, books.company, CompanyRole.CASHIER, [View, Create]),
      );

      const reply = await creator.create({ ...entryOf(books, consultingLines(books)), post: true });

      expect(reply.status).toBe(403);
      expect(reply.code).toBe(EApiErrorCode.PermissionDenied);
      expect(await countEntries()).toBe(0);
    });
  });

  describe('4.3 GET /journal-entries/:id', () => {
    it('answers the page of a draft with the buttons the reader may use', async () => {
      const draft = await createDraft();

      const reply = await api.read(draft.id);

      expect(reply.status).toBe(200);
      const detail = journalEntryDetailSchema.parse(reply.data);
      expect(detail).toMatchObject({
        id: draft.id,
        period: {
          id: books.january.id,
          fiscalYear: 2027,
          startDate: '2027-01-01',
          endDate: '2027-01-31',
          isLocked: false,
        },
        needsMisaReexport: false,
        related: [],
        payrollImport: null,
        missingAttachmentReasons: [EMissingAttachmentReason.DocumentType],
      });
      expect(detail.allowedActions).toEqual([
        EJournalEntryAction.Print,
        EJournalEntryAction.Duplicate,
        EJournalEntryAction.EditDraft,
        EJournalEntryAction.DeleteDraft,
        EJournalEntryAction.Post,
      ]);
    });

    it('answers 404 for an entry of another company', async () => {
      const reply = await api.read(await createForeignDraft());

      expect(reply.status).toBe(404);
      expect(reply.code).toBe(EApiErrorCode.JournalEntryNotFound);
    });
  });
});
