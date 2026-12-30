import { randomUUID } from 'node:crypto';
import {
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EDocumentNumberSource,
  EExchangeRateType,
  EJournalAttachmentPurpose,
  EJournalEntryCopyKind,
  EJournalEntryKind,
  EJournalEntryOrigin,
  EJournalEntryStatus,
  EPermissionAction,
  IJournalAttachmentInput,
  IJournalEntry,
} from '@finny/shared';
import { Account, CompanyRole, StoredFile } from '@prisma/client';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { openDollarBank } from './support/dollar-bank';
import {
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
import { postedJournalEntrySchema, savedJournalEntrySchema } from './support/journal-schemas';

const { View, Create, Update, Delete, Post, AmendPosted } = EPermissionAction;
const { JournalEntry, JournalEntryAttachment } = EAuditObjectType;

/**
 * Data-design section 6 (FIN-21 QT-02): each write of the general journal leaves one line in the
 * log for every record it changed, with what the monthly report of exceptions reads (QT-71 b).
 */
describe('Journal entries: the audit log (e2e)', () => {
  let app: ITestApp;
  let catalogues: IJournalCatalogues;
  let books: IJournalBooks;
  let clerk: IClerk;
  let api: ReturnType<typeof journalApi>;
  let file: StoredFile;
  /** The last line of the log the test has read. */
  let readUpTo: number;

  const send = (path: string, body: object) =>
    app.api.post(`/journal-entries/${path}`, {
      token: clerk.token,
      companyId: clerk.companyId,
      headers: { 'Idempotency-Key': randomUUID() },
      body,
    });

  const evidence = (over: Partial<IJournalAttachmentInput> = {}): IJournalAttachmentInput => ({
    storedFileId: file.id,
    purpose: EJournalAttachmentPurpose.Evidence,
    fileCategory: null,
    note: null,
    ...over,
  });

  /** The lines written since the last call, oldest first. */
  const readNewLines = async () => {
    const rows = await app.prisma.auditLog.findMany({
      where: { seq: { gt: readUpTo }, module: EAuditModule.Fin13 },
      orderBy: { seq: 'asc' },
    });
    readUpTo = rows.at(-1)?.seq ?? readUpTo;
    // One request, one trace: the lines of a write are found together (FIN-21 QT-02).
    expect(new Set(rows.map(({ traceId }) => traceId)).size).toBe(1);
    rows.forEach((row) => {
      expect(row).toMatchObject({ actorId: clerk.userId, companyId: books.company.id });
    });
    return rows.map(({ action, objectType, objectId, before, after }) => ({
      action,
      objectType,
      objectId,
      before,
      after,
    }));
  };

  /** What was written to set the test up. */
  const skipLines = async () => {
    readUpTo = await app.prisma.auditLog.count();
  };

  const saveDraft = async (body: object): Promise<IJournalEntry> => {
    const reply = await api.create(body);
    expect(reply.status).toBe(201);
    return savedJournalEntrySchema.parse(reply.data).entry;
  };

  const postDraft = async (draft: IJournalEntry): Promise<IJournalEntry> => {
    const reply = await api.post(draft.id, draft.version);
    expect(reply.status).toBe(200);
    return postedJournalEntrySchema.parse(reply.data).entry;
  };

  const linkOf = async (entryId: string) => {
    const link = await app.prisma.journalEntryAttachment.findFirstOrThrow({
      where: { journalEntryId: entryId },
      select: { id: true },
    });
    return link.id;
  };

  beforeAll(async () => {
    app = await startApp();
    catalogues = await addJournalCatalogues(app);
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    books = await openJournalBooks(app, catalogues);
    clerk = await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, [
      View,
      Create,
      Update,
      Delete,
      Post,
      AmendPosted,
    ]);
    api = journalApi(app.api, clerk);
    file = await storeEvidence(app, books.company.id, clerk.userId);
    readUpTo = 0;
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await dropJournalCatalogues(app, catalogues);
    await app.close();
  });

  it('a draft: made, copied, changed with its files, and deleted', async () => {
    const draft = await saveDraft(
      entryOf(books, consultingLines(books), { attachments: [evidence()] }),
    );
    const linkId = await linkOf(draft.id);
    expect(await readNewLines()).toMatchObject([
      {
        action: EAuditAction.Create,
        objectType: JournalEntry,
        objectId: draft.id,
        before: null,
        after: { totalAmount: 33_000_000 },
      },
      {
        action: EAuditAction.Create,
        objectType: JournalEntryAttachment,
        objectId: linkId,
        before: null,
        after: { journalEntryId: draft.id, storedFileId: file.id, fileCategory: null },
      },
    ]);

    const copy = await saveDraft({
      ...entryOf(books, consultingLines(books)),
      copiedFromEntryId: draft.id,
      copyKind: EJournalEntryCopyKind.Duplicate,
    });
    expect(await readNewLines()).toMatchObject([
      {
        action: EAuditAction.Create,
        objectId: copy.id,
        after: {
          copiedFromEntryId: draft.id,
          copyKind: EJournalEntryCopyKind.Duplicate,
        },
      },
    ]);

    // Another payment, and the file described: a line for each.
    const changed = await api.update(draft.id, {
      ...entryOf(books, paymentLines(books), {
        attachments: [evidence({ fileCategory: 'Hóa đơn', note: 'Bản gốc' })],
      }),
      version: draft.version,
    });
    expect(changed.status).toBe(200);
    expect(await readNewLines()).toMatchObject([
      {
        action: EAuditAction.Update,
        objectId: draft.id,
        before: { totalAmount: 33_000_000 },
        after: { totalAmount: 20_000_000 },
      },
      {
        action: EAuditAction.Update,
        objectType: JournalEntryAttachment,
        objectId: linkId,
        before: { fileCategory: null, note: null },
        after: { fileCategory: 'Hóa đơn', note: 'Bản gốc' },
      },
    ]);

    expect((await api.remove(draft.id, draft.version + 1)).status).toBe(204);
    expect(await readNewLines()).toMatchObject([
      {
        action: EAuditAction.Delete,
        objectType: JournalEntry,
        objectId: draft.id,
        after: null,
      },
      {
        action: EAuditAction.Delete,
        objectType: JournalEntryAttachment,
        objectId: linkId,
        after: null,
      },
    ]);
  });

  it('a posting: who, which kind, and every flag the report of exceptions reads', async () => {
    const draft = await saveDraft(
      entryOf(books, paymentLines(books), {
        documentNumberSource: EDocumentNumberSource.Manual,
        documentNumber: 'UNC-77',
      }),
    );
    await skipLines();

    const posted = await postDraft(draft);

    expect(await readNewLines()).toEqual([
      {
        action: EAuditAction.Post,
        objectType: JournalEntry,
        objectId: draft.id,
        before: { status: EJournalEntryStatus.Draft, version: draft.version },
        after: {
          status: EJournalEntryStatus.Posted,
          entryNumber: posted.entryNumber,
          documentNumber: 'UNC-77',
          kind: EJournalEntryKind.Normal,
          origin: EJournalEntryOrigin.Manual,
          reversesEntryId: null,
          reversalBasis: null,
          initiatedBy: clerk.userId,
          missingAttachment: true,
          manualDocumentNumber: { number: 'UNC-77', documentTypeId: books.voucherType.id },
          sensitiveAccounts: ['112'],
          bookRateOverridden: null,
        },
      },
    ]);
  });

  it('dollars paid out: the dong typed over the ones at the book rate, never those of a reversal', async () => {
    const bank = await openDollarBank(app, {
      companyId: books.company.id,
      bankId: catalogues.bankId,
      custodianUserId: clerk.userId,
    });
    const partnerId = books.partners.songHong.id;
    const move = (from: Account, to: Account, dollars: string, dong: number) => {
      const lineIn = (account: Account, side: object) =>
        lineOf(account, side, {
          foreignAmount: dollars,
          rateType: account === from ? EExchangeRateType.Book : EExchangeRateType.Actual,
          ...(account === bank.account ? { fundSourceId: bank.fundSourceId } : { partnerId }),
        });
      return entryOf(books, [lineIn(to, { debit: dong }), lineIn(from, { credit: dong })], {
        currencyCode: 'USD',
      });
    };
    const { payable } = books.accounts;
    // 2.000 USD at 25.400, then 600 USD out: 15.240.000 filled in, 15.300.000 typed.
    await postDraft(await saveDraft(move(payable, bank.account, '2000', 50_800_000)));
    const draft = await saveDraft(move(bank.account, payable, '600', 15_300_000));
    const overridden = {
      lineNo: 2,
      suggestedBookRate: '25400.000000',
      suggestedAmount: 15_240_000,
      lineExchangeRate: '25500.000000',
      amount: 15_300_000,
    };
    await skipLines();

    const entry = await postDraft(draft);
    expect(await readNewLines()).toMatchObject([
      { action: EAuditAction.Post, after: { bookRateOverridden: [overridden] } },
    ]);

    const amend = async (version: number, dong: number) => {
      const { lines, ...header } = move(bank.account, payable, '600', dong);
      const reply = await send(`${entry.id}/amend`, {
        version,
        reason: 'Sửa số tiền',
        entry: {
          postingDate: header.postingDate,
          documentDate: header.documentDate,
          description: header.description,
          currencyCode: header.currencyCode,
          templateId: null,
          inputMode: header.inputMode,
          lines: lines.map((line, index) => ({ ...line, id: entry.lines[index]?.id })),
          attachments: [],
          cashFlowOverrides: [],
        },
      });
      expect(reply.status).toBe(200);
    };
    // The entry amended is left out of the balance: the rate is still the one of the 2.000 USD.
    await amend(entry.version, 15_600_000);
    expect(await readNewLines()).toMatchObject([
      {
        action: EAuditAction.AmendPosted,
        after: {
          bookRateOverridden: [
            { ...overridden, lineExchangeRate: '26000.000000', amount: 15_600_000 },
          ],
        },
      },
    ]);

    await amend(entry.version + 1, 15_240_000);
    expect(await readNewLines()).toMatchObject([
      { action: EAuditAction.AmendPosted, after: { bookRateOverridden: null } },
    ]);

    const reversed = await send(`${entry.id}/reversal`, {
      version: entry.version + 2,
      postingDate: '2027-02-05',
      reversalBasis: 'Biên bản số 12',
      basisFileIds: [file.id],
    });
    expect(reversed.status).toBe(201);
    const posting = (await readNewLines()).find(({ action }) => action === EAuditAction.Post);
    expect(posting).toMatchObject({
      after: { kind: EJournalEntryKind.Reversal, bookRateOverridden: null },
    });
  });

  it('a posted entry: its files, then amended, then cancelled, each with its reason', async () => {
    const entry = await postDraft(await saveDraft(entryOf(books, consultingLines(books))));
    await skipLines();

    const attached = await send(`${entry.id}/attachments`, {
      version: entry.version,
      reason: 'Bổ sung hóa đơn',
      files: [evidence({ fileCategory: 'Hóa đơn' })],
    });
    expect(attached.status).toBe(200);
    const linkId = await linkOf(entry.id);
    expect(await readNewLines()).toEqual([
      {
        action: EAuditAction.Create,
        objectType: JournalEntryAttachment,
        objectId: linkId,
        before: null,
        after: {
          journalEntryId: entry.id,
          storedFileId: file.id,
          fileCategory: 'Hóa đơn',
          reason: 'Bổ sung hóa đơn',
        },
      },
    ]);

    const detached = await send(`${entry.id}/attachments/${linkId}/remove`, {
      version: entry.version + 1,
      reason: 'Gắn nhầm',
    });
    expect(detached.status).toBe(200);
    // The entry is left without the voucher its type asks for.
    expect(await readNewLines()).toMatchObject([
      {
        action: EAuditAction.Update,
        objectType: JournalEntryAttachment,
        objectId: linkId,
        after: { reason: 'Gắn nhầm', missingAttachment: true },
      },
    ]);

    const amended = await send(`${entry.id}/amend`, {
      version: entry.version + 2,
      reason: 'Sai diễn giải',
      entry: {
        postingDate: entry.postingDate,
        documentDate: entry.documentDate,
        description: 'Chi phí tư vấn đã sửa',
        currencyCode: entry.currencyCode,
        templateId: null,
        inputMode: entry.inputMode,
        lines: consultingLines(books).map((line, index) => ({
          ...line,
          id: entry.lines[index]?.id,
        })),
        attachments: [],
        cashFlowOverrides: [],
      },
    });
    expect(amended.status).toBe(200);
    expect(await readNewLines()).toMatchObject([
      {
        action: EAuditAction.AmendPosted,
        objectType: JournalEntry,
        objectId: entry.id,
        after: {
          reason: 'Sai diễn giải',
          revisionNo: 1,
          missingAttachment: true,
          sensitiveAccounts: [],
          bookRateOverridden: null,
        },
      },
    ]);

    const cancelled = await send(`${entry.id}/cancel`, {
      version: entry.version + 3,
      reason: 'Nhập trùng',
    });
    expect(cancelled.status).toBe(200);
    expect(await readNewLines()).toMatchObject([
      {
        action: EAuditAction.Cancel,
        objectType: JournalEntry,
        objectId: entry.id,
        after: {
          status: EJournalEntryStatus.Cancelled,
          reason: 'Nhập trùng',
          revisionNo: 2,
          payrollImportId: null,
        },
      },
    ]);
  });

  it('a reversal: made with its basis, then posted with a line for the entry it undoes', async () => {
    const entry = await postDraft(await saveDraft(entryOf(books, consultingLines(books))));
    await skipLines();

    const reply = await send(`${entry.id}/reversal`, {
      version: entry.version,
      postingDate: '2027-02-05',
      reversalBasis: 'Biên bản số 12',
      basisFileIds: [file.id],
    });

    expect(reply.status).toBe(201);
    const reversal = await app.prisma.journalEntry.findFirstOrThrow({
      where: { reversesEntryId: entry.id },
      select: { id: true, entryNumber: true },
    });
    expect(await readNewLines()).toMatchObject([
      {
        action: EAuditAction.Create,
        objectType: JournalEntry,
        objectId: reversal.id,
        after: {
          kind: EJournalEntryKind.Reversal,
          reversesEntryId: entry.id,
          reversalBasis: 'Biên bản số 12',
        },
      },
      {
        action: EAuditAction.Create,
        objectType: JournalEntryAttachment,
        objectId: await linkOf(reversal.id),
      },
      {
        action: EAuditAction.Post,
        objectType: JournalEntry,
        objectId: reversal.id,
        after: {
          entryNumber: reversal.entryNumber,
          kind: EJournalEntryKind.Reversal,
          reversesEntryId: entry.id,
          reversalBasis: 'Biên bản số 12',
          initiatedBy: clerk.userId,
        },
      },
      {
        action: EAuditAction.Reverse,
        objectType: JournalEntry,
        objectId: entry.id,
        after: { status: EJournalEntryStatus.Reversed, reversalEntryId: reversal.id },
      },
    ]);
  });
});
