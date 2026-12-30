import { randomUUID } from 'node:crypto';
import {
  ACCOUNTING_CURRENCY,
  EApiErrorCode,
  EAuditAction,
  EAuditObjectType,
  ECashFlowClassification,
  ECashFlowDirection,
  EJournalEntryAction,
  EJournalEntryStatus,
  EJournalIssueCode,
  EJournalIssueSeverity,
  EJournalNoticeCode,
  EMissingAttachmentReason,
  EPermissionAction,
  IJournalEntry,
  IJournalIssue,
} from '@finny/shared';
import { CompanyRole, Prisma } from '@prisma/client';
import { sortJournalIssues } from '../src/modules/journal/journal-issue.rules';
import { JournalPostingService } from '../src/modules/journal/journal-posting.service';
import { LedgerBalanceService } from '../src/modules/journal/ledger-balance.service';
import { createUser } from './support/actors';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import {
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
} from './support/journal-books';
import { correctionsApi, sentBack } from './support/journal-corrections';
import {
  issuesRefusalSchema,
  journalEntryDetailSchema,
  postedJournalEntrySchema,
  savedJournalEntrySchema,
} from './support/journal-schemas';
import { addProjectCost } from './support/project-costs';
import { mentionsSchema } from './support/schemas';

const { View, Create, Update, Post, AmendPosted } = EPermissionAction;

const dong = (amount: number): Prisma.Decimal => new Prisma.Decimal(amount);

/**
 * FIN-13 route 2.1 and "Lưu và ghi sổ" (data-design 5.2, 5.3): every check on rows read under the
 * locks of `LedgerWriteService.run`, numbers and balances in the transaction that posts, scenarios
 * P1-S1 and P1-S2 of the master plan.
 */
describe('Journal entries: posting (e2e)', () => {
  let app: ITestApp;
  let catalogues: IJournalCatalogues;
  let books: IJournalBooks;
  let api: ReturnType<typeof journalApi>;

  const createDraft = async (body: object = entryOf(books, consultingLines(books))) => {
    const reply = await api.create(body);
    expect(reply.status).toBe(201);
    return savedJournalEntrySchema.parse(reply.data).entry;
  };

  const balanceOf = (accountId: string) =>
    app.prisma.accountBalance.findMany({
      where: { companyId: books.company.id, accountId },
      select: { periodId: true, currencyCode: true, debit: true, credit: true },
    });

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

  it('P1-S1: "Lưu và ghi sổ" gives BT-2027-00001 and PKT-2027-00001, and says a file is missing', async () => {
    const reply = await api.create({ ...entryOf(books, consultingLines(books)), post: true });

    expect(reply.status).toBe(201);
    const saved = savedJournalEntrySchema.parse(reply.data);
    expect(saved.postResult).toEqual({ posted: true, code: null, issues: [] });
    expect(saved.issues).toEqual([]);
    expect(saved.entry).toMatchObject({
      status: EJournalEntryStatus.Posted,
      entryNumber: 'BT-2027-00001',
      documentNumber: 'PKT-2027-00001',
      expectedDocumentNumber: null,
      postedBy: { id: books.accountant.userId },
      version: 1,
      missingAttachmentReasons: [EMissingAttachmentReason.DocumentType],
    });
    expect(saved.notices).toEqual([
      {
        code: EJournalNoticeCode.MissingAttachment,
        params: { reasons: [EMissingAttachmentReason.DocumentType], accountCodes: [] },
      },
    ]);

    const row = await app.prisma.journalEntry.findUniqueOrThrow({
      where: { id: saved.entry.id },
      select: {
        checksum: true,
        checksumVersion: true,
        documentCycleKey: true,
        lines: { orderBy: { lineNo: 'asc' }, select: { partnerCodeAtPosting: true } },
      },
    });
    expect(row.checksum).toMatch(/^[0-9a-f]{64}$/);
    expect(row).toMatchObject({ checksumVersion: 1, documentCycleKey: '2027' });
    expect(row.lines.map(({ partnerCodeAtPosting }) => partnerCodeAtPosting)).toEqual([
      null,
      null,
      'DT00150',
    ]);
    expect(await balanceOf(books.accounts.expense.id)).toEqual([
      {
        periodId: books.january.id,
        currencyCode: ACCOUNTING_CURRENCY,
        debit: dong(30_000_000),
        credit: dong(0),
      },
    ]);
    expect(await balanceOf(books.accounts.payable.id)).toEqual([
      expect.objectContaining({ debit: dong(0), credit: dong(33_000_000) }),
    ]);
    const partyRows = await app.prisma.accountPartyBalance.findMany({
      where: { companyId: books.company.id, accountId: books.accounts.payable.id },
      select: { partnerId: true, credit: true },
    });
    expect(partyRows).toEqual([
      { partnerId: books.partners.songHong.id, credit: dong(33_000_000) },
    ]);
    // The audit line of the posting is the last one written (data-design 5.2 step 14).
    const last = await app.prisma.auditLog.findFirstOrThrow({
      orderBy: { seq: 'desc' },
      select: { action: true, objectType: true, objectId: true, after: true },
    });
    expect(last).toMatchObject({
      action: EAuditAction.Post,
      objectType: EAuditObjectType.JournalEntry,
      objectId: saved.entry.id,
      after: {
        entryNumber: 'BT-2027-00001',
        missingAttachment: true,
        manualDocumentNumber: null,
        sensitiveAccounts: [],
      },
    });
  });

  it('keeps whether each cost is deductible: that of a project, as its sub-item says (4.2 field 8)', async () => {
    const { item, project, subItem } = await addProjectCost(
      app,
      { companyId: books.company.id, userId: books.accountant.userId },
      { isDeductible: false },
    );
    const { expense, payable } = books.accounts;
    const ofProject = { expenseItemId: item.id, projectId: project.id };
    const linesOf = (projectItemId: string | null) => [
      lineOf(expense, { debit: 2_000_000 }, { ...ofProject, projectItemId: subItem.id }),
      lineOf(expense, { debit: 1_000_000 }, { ...ofProject, projectItemId }),
      lineOf(payable, { credit: 3_000_000 }, { partnerId: books.partners.songHong.id }),
    ];
    const readKept = async (journalEntryId: string) =>
      (
        await app.prisma.journalEntryLine.findMany({
          where: { journalEntryId },
          orderBy: { lineNo: 'asc' },
          select: { deductibleAtPosting: true },
        })
      ).map(({ deductibleAtPosting }) => deductibleAtPosting);

    const reply = await api.create({ ...entryOf(books, linesOf(null)), post: true });
    const { entry } = savedJournalEntrySchema.parse(reply.data);
    // Without a sub-item nothing says it yet, whatever "Chi phí cho dự án" itself has.
    expect(await readKept(entry.id)).toEqual([false, null, null]);

    const corrector = await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, [
      View,
      AmendPosted,
    ]);
    const amended = await correctionsApi(app.api, corrector).amend(entry.id, {
      version: entry.version,
      reason: 'Thiếu hạng mục con',
      entry: sentBack(entry, {
        lines: linesOf(subItem.id).map((line, index) => ({ ...line, id: entry.lines[index]?.id })),
      }),
    });
    expect(amended.status).toBe(200);
    expect(await readKept(entry.id)).toEqual([false, false, null]);

    // Changed since: the page shows a posted line as it was posted, and a draft as it is now.
    await app.prisma.expenseItem.update({
      where: { id: subItem.costTypeId },
      data: { isDeductible: true },
    });
    const readShown = async (id: string) =>
      journalEntryDetailSchema
        .parse((await api.read(id)).data)
        .lines.map(({ isDeductible }) => isDeductible);
    expect(await readShown(entry.id)).toEqual([false, false, null]);
    const draft = await createDraft(entryOf(books, linesOf(null)));
    expect(await readShown(draft.id)).toEqual([true, null, null]);
  });

  it('P1-S2: posting a saved draft gives BT-2027-00002, leaves 112 at 780.000.000, one cash line out', async () => {
    // What 112 held before January's payments: 800.000.000.
    await app.prisma.accountBalance.create({
      data: {
        companyId: books.company.id,
        periodId: books.january.id,
        accountId: books.accounts.bank.id,
        currencyCode: ACCOUNTING_CURRENCY,
        debit: 800_000_000,
      },
    });
    await api.create({ ...entryOf(books, consultingLines(books)), post: true });
    const draft = await createDraft(
      entryOf(books, paymentLines(books), {
        postingDate: '2027-01-15',
        documentDate: '2027-01-15',
        description: 'Trả tiền Minh An',
      }),
    );

    const reply = await api.post(draft.id, draft.version);

    expect(reply.status).toBe(200);
    const { entry, notices } = postedJournalEntrySchema.parse(reply.data);
    expect(entry).toMatchObject({
      status: EJournalEntryStatus.Posted,
      entryNumber: 'BT-2027-00002',
      documentNumber: 'PKT-2027-00002',
    });
    const [bank] = await balanceOf(books.accounts.bank.id);
    expect(bank?.debit.minus(bank.credit)).toEqual(dong(780_000_000));
    expect(entry.cashFlowLines).toEqual([
      expect.objectContaining({
        lineNo: 2,
        groupNo: 1,
        direction: ECashFlowDirection.Out,
        amount: 20_000_000,
        classification: ECashFlowClassification.Classified,
        indicator: {
          id: catalogues.supplierPayments.id,
          code: catalogues.supplierPayments.code,
          name: catalogues.supplierPayments.name,
        },
      }),
    ]);
    expect(notices).toEqual([
      {
        code: EJournalNoticeCode.MissingAttachment,
        params: {
          reasons: [
            EMissingAttachmentReason.DocumentType,
            EMissingAttachmentReason.SensitiveAccount,
          ],
          accountCodes: ['112'],
        },
      },
    ]);

    const detail = journalEntryDetailSchema.parse((await api.read(entry.id)).data);
    expect(detail.allowedActions).toEqual([
      EJournalEntryAction.Print,
      EJournalEntryAction.Duplicate,
      EJournalEntryAction.Reverse,
      EJournalEntryAction.EditCashFlow,
    ]);
  });

  it('keeps the indicator chosen on a draft with its money, however the mapping cuts it by then (QT-78)', async () => {
    const { expense, vat, payable, bank } = books.accounts;
    const { supplierPayments, otherPayments } = catalogues;
    const lines = [
      lineOf(expense, { debit: 10_000_000 }),
      lineOf(vat, { debit: 1_000_000 }),
      lineOf(payable, { debit: 5_000_000 }, { partnerId: books.partners.minhAn.id }),
      lineOf(bank, { credit: 16_000_000 }, { fundSourceId: books.vietcombankId }),
    ];
    const cashFlowOverrides = [
      { lineNo: 4, groupNo: 2, contraAccountText: '331', indicatorId: otherPayments.id },
    ];
    const draft = await createDraft(entryOf(books, lines, { cashFlowOverrides }));
    const rowsOf = ({ cashFlowLines }: IJournalEntry) =>
      cashFlowLines.map(({ groupNo, amount, indicator }) => [
        groupNo,
        amount,
        indicator?.id ?? null,
      ]);
    expect(rowsOf(draft)).toEqual([
      [1, 11_000_000, null],
      [2, 5_000_000, otherPayments.id],
    ]);
    // The tax has a line of its own on B03 by the posting: the payment is the third group.
    await app.prisma.cashFlowMapping.create({
      data: {
        direction: 'OUTFLOW',
        contraAccountId: vat.id,
        reportLineId: supplierPayments.id,
      },
    });

    const reply = await api.post(draft.id, draft.version);

    expect(reply.status).toBe(200);
    expect(rowsOf(postedJournalEntrySchema.parse(reply.data).entry)).toEqual([
      [1, 10_000_000, null],
      [2, 1_000_000, supplierPayments.id],
      [3, 5_000_000, otherPayments.id],
    ]);
  });

  it('names the number of an entry someone else has posted already (UC 4.4 8b)', async () => {
    const draft = await createDraft();
    const other = await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, [
      View,
      Post,
    ]);

    expect((await journalApi(app.api, other).post(draft.id, draft.version)).status).toBe(200);
    const late = await api.post(draft.id, draft.version);

    expect(late.status).toBe(409);
    expect(late.code).toBe(EApiErrorCode.JournalEntryNotDraft);
    expect(mentionsSchema.parse(late.body).mentions).toEqual([
      EJournalEntryStatus.Posted,
      'BT-2027-00001',
    ]);
  });

  it('gathers every issue at once, sorted, and gives no number back (JOURNAL_ENTRY_POST_BLOCKED)', async () => {
    const draft = await createDraft(
      entryOf(books, consultingLines(books), { documentTypeId: null, documentDate: null }),
    );
    await app.prisma.account.updateMany({
      where: { id: { in: [books.accounts.vat.id, books.accounts.payable.id] } },
      data: { status: 'INACTIVE' },
    });
    // Its partner stopped since is no reason to refuse it (FIN-03 QT-11).
    await app.prisma.partner.update({
      where: { id: books.partners.songHong.id },
      data: { status: 'INACTIVE' },
    });

    const reply = await api.post(draft.id, draft.version);

    expect(reply.status).toBe(422);
    const { code, details } = issuesRefusalSchema.parse(reply.body);
    expect(code).toBe(EApiErrorCode.JournalEntryPostBlocked);
    expect(details.map((issue) => [issue.code, issue.severity, issue.lineNo])).toEqual([
      [EJournalIssueCode.DocumentInfoMissing, EJournalIssueSeverity.Error, undefined],
      [EJournalIssueCode.LineAccountNotPostable, EJournalIssueSeverity.Error, 2],
      [EJournalIssueCode.LineAccountNotPostable, EJournalIssueSeverity.Error, 3],
    ]);
    // The issues come back in the order of `sortJournalIssues`, the one of the form.
    const issues = details as IJournalIssue[];
    expect(issues).toEqual(sortJournalIssues(issues));
    const untouched = await app.prisma.journalEntry.findUniqueOrThrow({
      where: { id: draft.id },
      select: { status: true, entryNumber: true, version: true },
    });
    expect(untouched).toEqual({ status: EJournalEntryStatus.Draft, entryNumber: null, version: 0 });
    expect(await app.prisma.journalNumberCounter.count()).toBe(0);
  });

  it('refuses what went out of use since the draft was saved, each where it is (UC 4.4 6j)', async () => {
    const department = await app.prisma.department.create({
      data: { companyId: books.company.id, code: 'KHO', name: 'Kho' },
    });
    const [advice, ...others] = consultingLines(books);
    if (advice === undefined) throw new Error('The entry has three lines');
    const draft = await createDraft(
      entryOf(books, [{ ...advice, departmentId: department.id }, ...others]),
    );
    await app.prisma.department.update({
      where: { id: department.id },
      data: { status: 'INACTIVE' },
    });
    await app.prisma.voucherType.update({
      where: { id: books.voucherType.id },
      data: { status: 'INACTIVE' },
    });

    const reply = await api.post(draft.id, draft.version);

    expect(reply.status).toBe(422);
    const { code, details } = issuesRefusalSchema.parse(reply.body);
    expect(code).toBe(EApiErrorCode.JournalEntryPostBlocked);
    expect(details).toEqual([
      {
        code: EJournalIssueCode.EntryReferenceInactive,
        severity: EJournalIssueSeverity.Error,
        field: 'documentTypeId',
        params: { reference: books.voucherType.code },
      },
      {
        lineNo: 1,
        code: EJournalIssueCode.LineReferenceInactive,
        severity: EJournalIssueSeverity.Error,
        field: 'departmentId',
        params: { reference: 'KHO' },
      },
    ]);
  });

  it('"Lưu và ghi sổ" refused at posting keeps the draft saved, with postResult (5.3)', async () => {
    const reply = await api.create({
      ...entryOf(books, consultingLines(books), { documentTypeId: null, documentDate: null }),
      post: true,
    });

    expect(reply.status).toBe(201);
    const saved = savedJournalEntrySchema.parse(reply.data);
    expect(saved.entry).toMatchObject({ status: EJournalEntryStatus.Draft, entryNumber: null });
    expect(saved.issues).toEqual([
      expect.objectContaining({
        code: EJournalIssueCode.DocumentInfoMissing,
        severity: EJournalIssueSeverity.Warning,
      }),
    ]);
    expect(saved.postResult).toEqual({
      posted: false,
      code: EApiErrorCode.JournalEntryPostBlocked,
      issues: [
        expect.objectContaining({
          code: EJournalIssueCode.DocumentInfoMissing,
          severity: EJournalIssueSeverity.Error,
        }),
      ],
    });
  });

  it('"Lưu và ghi sổ" that fails half-way keeps the draft, says so, and posts it when pressed again (8d)', async () => {
    const key = randomUUID();
    const press = async () => {
      const reply = await api.create(
        { ...entryOf(books, consultingLines(books)), post: true },
        key,
      );
      expect(reply.status).toBe(201);
      return savedJournalEntrySchema.parse(reply.data);
    };
    jest
      .spyOn(app.get(LedgerBalanceService), 'applyEntries')
      .mockRejectedValueOnce(new Error('the database went away'));

    const failed = await press();

    expect(failed.postResult).toEqual({ posted: false, code: EApiErrorCode.Internal, issues: [] });
    expect(failed.notices).toEqual([]);
    expect(failed.entry).toMatchObject({
      status: EJournalEntryStatus.Draft,
      entryNumber: null,
      documentNumber: null,
    });
    expect(await balanceOf(books.accounts.expense.id)).toEqual([]);

    // The numbers it had taken were given back.
    const posted = await press();
    expect(posted.postResult).toEqual({ posted: true, code: null, issues: [] });
    expect(posted.entry).toMatchObject({
      id: failed.entry.id,
      entryNumber: 'BT-2027-00001',
      documentNumber: 'PKT-2027-00001',
    });
  });

  it('"Lưu và ghi sổ" that fails only after its commit answers that the entry is posted', async () => {
    const posting = app.get(JournalPostingService);
    const post = posting.post.bind(posting);
    jest.spyOn(posting, 'post').mockImplementationOnce(async (...ask) => {
      await post(...ask);
      throw new Error('the answer of the commit was lost');
    });

    const reply = await api.create({ ...entryOf(books, consultingLines(books)), post: true });

    expect(reply.status).toBe(201);
    const saved = savedJournalEntrySchema.parse(reply.data);
    expect(saved.postResult).toEqual({ posted: true, code: null, issues: [] });
    expect(saved.entry).toMatchObject({
      status: EJournalEntryStatus.Posted,
      entryNumber: 'BT-2027-00001',
    });
    expect(saved.notices).toEqual([
      expect.objectContaining({ code: EJournalNoticeCode.MissingAttachment }),
    ]);
  });

  it('stops at once without the chief accountant (QT-65), then on a locked period (QT-02)', async () => {
    const draft = await createDraft();
    await app.prisma.accountingPeriod.update({
      where: { id: books.january.id },
      data: { status: 'LOCKED' },
    });
    await app.prisma.company.update({
      where: { id: books.company.id },
      data: { chiefAccountantId: null },
    });

    const noChief = await api.post(draft.id, draft.version);
    expect(noChief.status).toBe(409);
    expect(noChief.code).toBe(EApiErrorCode.ChiefAccountantMissing);

    // Declared, but no longer holding the role at the company.
    const former = await createUser(app);
    await app.prisma.company.update({
      where: { id: books.company.id },
      data: { chiefAccountantId: former.id },
    });
    expect((await api.post(draft.id, draft.version)).code).toBe(
      EApiErrorCode.ChiefAccountantMissing,
    );

    await app.prisma.company.update({
      where: { id: books.company.id },
      data: { chiefAccountantId: books.chiefAccountantId },
    });
    const locked = await api.post(draft.id, draft.version);
    expect(locked.status).toBe(409);
    expect(locked.code).toBe(EApiErrorCode.PeriodLocked);
    expect(mentionsSchema.parse(locked.body).mentions).toEqual(['2027-01']);
  });

  it('refuses without Ghi sổ, and answers 404 for an entry of another company', async () => {
    const draft = await createDraft();
    const editor = journalApi(
      app.api,
      await registerClerk(app, books.company, CompanyRole.CASHIER, [View, Create, Update]),
    );

    const refused = await editor.post(draft.id, draft.version);
    expect(refused.status).toBe(403);
    expect(refused.code).toBe(EApiErrorCode.PermissionDenied);

    const missing = await api.post(randomUUID(), 0);
    expect(missing.status).toBe(404);
    expect(missing.code).toBe(EApiErrorCode.JournalEntryNotFound);
  });

  it('gives two people posting at the same time consecutive numbers', async () => {
    const other = journalApi(
      app.api,
      await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, [View, Create, Post]),
    );
    const first = await createDraft();
    const secondReply = await other.create(entryOf(books, consultingLines(books)));
    const second = savedJournalEntrySchema.parse(secondReply.data).entry;

    const replies = await Promise.all([
      api.post(first.id, first.version),
      other.post(second.id, second.version),
    ]);

    expect(replies.map(({ status }) => status)).toEqual([200, 200]);
    const posted = replies.map(({ data }) => postedJournalEntrySchema.parse(data).entry);
    expect(posted.map(({ entryNumber }) => entryNumber).sort()).toEqual([
      'BT-2027-00001',
      'BT-2027-00002',
    ]);
    expect(posted.map(({ documentNumber }) => documentNumber).sort()).toEqual([
      'PKT-2027-00001',
      'PKT-2027-00002',
    ]);
  });
});
