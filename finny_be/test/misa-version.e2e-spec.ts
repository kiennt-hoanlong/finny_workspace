import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  ECompanyRole,
  EJournalAttachmentPurpose,
  EJournalEntryStatus,
  EJournalIssueCode,
  EMisaEntryAction,
  EMisaEntryLabel,
  EMisaEntryState,
  EPermissionAction,
  EStoredFilePurpose,
  IJournalEntry,
  IJournalEntryLineInput,
  IMisaEntryDetail,
} from '@finny/shared';
import { CompanyRole } from '@prisma/client';
import { PROJECT_COST_EXPENSE_ITEM_CODE } from '../src/modules/journal/ledger-catalog.rules';
import { FileStorageService } from '../src/storage/file-storage.service';
import { allow, createCompany } from './support/actors';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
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
  OWN,
  paymentLines,
  registerClerk,
  storeEvidence,
} from './support/journal-books';
import {
  issuesRefusalSchema,
  journalEntryDetailSchema,
  savedJournalEntrySchema,
} from './support/journal-schemas';
import {
  editOf,
  misaEntryDetailSchema,
  misaEntryHistorySchema,
  misaEntryTakenSchema,
  misaVersionApi,
  readOf,
} from './support/misa-version';
import { runInOrder } from './support/overlap';
import { mentionsSchema } from './support/schemas';

const { View, Create, Update, Delete, Post, AmendPosted } = EPermissionAction;
const { Edit, Keep, TakeOriginal } = EMisaEntryAction;
const { Edited, OriginalChanged, NeedsReexport } = EMisaEntryLabel;

/**
 * FIN-13 UC 4.18 and 4.20 (TASK-1304): an entry of the books in their MISA version, edited there,
 * then kept or taken again once its original changes. The original books never move with it.
 */
describe('MISA version of the entries (e2e)', () => {
  let app: ITestApp;
  let catalogues: IJournalCatalogues;
  let books: IJournalBooks;
  /** Two people who may amend posted entries: the one who reads, the one who gets there first. */
  let chief: IClerk;
  let deputy: IClerk;

  const misa = (clerk: IClerk = chief) => misaVersionApi(app, clerk);

  const post = async (
    lines: IJournalEntryLineInput[],
    over: object = {},
  ): Promise<IJournalEntry> => {
    const reply = await journalApi(app.api, chief).create({
      ...entryOf(books, lines, over),
      post: true,
    });
    expect(reply.status).toBe(201);
    const saved = savedJournalEntrySchema.parse(reply.data);
    expect(saved.postResult?.posted).toBe(true);
    return saved.entry;
  };

  const read = async (id: string, clerk: IClerk = chief): Promise<IMisaEntryDetail> => {
    const reply = await misa(clerk).read(id);
    expect(reply.status).toBe(200);
    return misaEntryDetailSchema.parse(reply.data);
  };

  const readOriginal = async (id: string) =>
    journalEntryDetailSchema.parse((await journalApi(app.api, chief).read(id)).data);

  /** An edit that goes through: the consulting fee on another day, under another number. */
  const edit = async (
    detail: IMisaEntryDetail,
    over: Parameters<typeof editOf>[1] = { description: 'Chi phí tư vấn, theo MISA' },
    clerk: IClerk = chief,
  ): Promise<IMisaEntryDetail> => {
    const reply = await misa(clerk).edit(detail.entry.id, editOf(detail, over));
    expect(reply.status).toBe(200);
    return misaEntryDetailSchema.parse(reply.data);
  };

  /** "Sửa" of the original (UC 4.5), by whoever is given. */
  const amendOriginal = async (id: string, over: object, clerk: IClerk = chief): Promise<void> => {
    const { entry } = editOf({ ...(await read(id)), entry: await readOriginal(id) });
    const reply = await app.api.post(`/journal-entries/${id}/amend`, {
      token: clerk.token,
      companyId: clerk.companyId,
      body: {
        version: (await readOriginal(id)).version,
        reason: 'Sai nội dung',
        entry: {
          postingDate: entry.postingDate,
          documentDate: entry.documentDate,
          description: entry.description,
          currencyCode: entry.currencyCode,
          exchangeRate: entry.exchangeRate,
          inputMode: entry.inputMode,
          lines: entry.lines,
          attachments: entry.attachments,
          templateId: null,
          cashFlowOverrides: [],
          ...over,
        },
      },
    });
    expect(reply.status).toBe(200);
  };

  const cancelOriginal = async (id: string, clerk: IClerk = chief): Promise<void> => {
    const reply = await app.api.post(`/journal-entries/${id}/cancel`, {
      token: clerk.token,
      companyId: clerk.companyId,
      body: { version: (await readOriginal(id)).version, reason: 'Ghi trùng' },
    });
    expect(reply.status).toBe(200);
  };

  /** What the books hold of an entry besides its page: none of it may move. */
  const readBooks = async (id: string) => ({
    entry: await app.prisma.journalEntry.findUniqueOrThrow({
      where: { id },
      include: { lines: { orderBy: { lineNo: 'asc' } }, attachments: true, cashFlowLines: true },
    }),
    balances: await app.prisma.accountBalance.findMany({
      where: { companyId: books.company.id },
      orderBy: [{ periodId: 'asc' }, { accountId: 'asc' }],
    }),
    partyBalances: await app.prisma.accountPartyBalance.findMany({
      where: { companyId: books.company.id },
      orderBy: { id: 'asc' },
    }),
  });

  const lockJanuary = () =>
    app.prisma.accountingPeriod.update({
      where: { id: books.january.id },
      data: { status: 'LOCKED' },
    });

  /** The entry as an export of the period left it. */
  const markExported = async (id: string): Promise<void> => {
    const file = await app.prisma.storedFile.create({
      data: {
        storageKey: `misa/${id}`,
        fileName: 'xuat.xlsx',
        contentType: 'application/octet-stream',
        sizeBytes: 1,
        uploadedById: chief.userId,
        companyId: books.company.id,
        purpose: 'MISA_EXPORT',
      },
    });
    const { checksum } = await app.prisma.journalEntry.findUniqueOrThrow({ where: { id } });
    await app.prisma.misaExport.create({
      data: {
        companyId: books.company.id,
        exportNo: 1,
        periodId: books.january.id,
        onlyNew: false,
        entryCount: 1,
        lineCount: 3,
        manualEntryCount: 0,
        storedFileId: file.id,
        exportedById: chief.userId,
        exportedAt: new Date(),
        entries: {
          create: {
            journalEntryId: id,
            sheet: 'MAIN',
            checksumAtExport: checksum ?? '',
            statusAtExport: 'POSTED',
          },
        },
      },
    });
  };

  const markClosed = (id: string, originalChanges = 0) =>
    app.prisma.misaVersionEntry.upsert({
      where: { journalEntryId: id },
      create: {
        journalEntryId: id,
        companyId: books.company.id,
        originalChanges,
        isClosed: true,
        closedById: chief.userId,
        closedAt: new Date(),
      },
      update: {
        originalChanges,
        isClosed: true,
        isLeftOpen: false,
        closedById: chief.userId,
        closedAt: new Date(),
      },
    });

  beforeAll(async () => {
    app = await startApp();
    catalogues = await addJournalCatalogues(app);
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    books = await openJournalBooks(app, catalogues);
    const cells = [View, Create, Update, Post, AmendPosted];
    chief = await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, cells);
    deputy = await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, cells);
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await dropJournalCatalogues(app, catalogues);
    await app.close();
  });

  describe('an entry nobody touched', () => {
    it('is in the version as its original says, open, for everyone who reads the books', async () => {
      const entry = await post(consultingLines(books));

      const detail = await read(entry.id);

      expect(detail).toMatchObject({
        version: 0,
        originalChanges: 0,
        standing: { state: EMisaEntryState.Open, labels: [] },
        original: null,
        allowedActions: [Edit],
      });
      // The cash lines and the buttons are those of the original books alone.
      expect(detail.entry).toEqual({
        ...(await readOriginal(entry.id)),
        cashFlowLines: [],
        allowedActions: [],
      });
      // The accountant posts entries, but does not amend posted ones.
      expect((await read(entry.id, books.accountant)).allowedActions).toEqual([]);
      expect(await app.prisma.misaVersionEntry.count()).toBe(0);
    });

    it('is not there as a draft, nor for another company', async () => {
      const draft = savedJournalEntrySchema.parse(
        (await journalApi(app.api, chief).create(entryOf(books, consultingLines(books)))).data,
      );
      const reply = await misa().read(draft.entry.id);
      expect([reply.status, reply.code]).toEqual([404, EApiErrorCode.JournalEntryNotFound]);

      const entry = await post(consultingLines(books));
      const stranger = await registerClerk(
        app,
        await createCompany(app),
        CompanyRole.CHIEF_ACCOUNTANT,
        [View],
      );
      const elsewhere = await misa(stranger).read(entry.id);
      expect([elsewhere.status, elsewhere.code]).toEqual([404, EApiErrorCode.JournalEntryNotFound]);
    });
  });

  describe('"Sửa" (UC 4.18)', () => {
    it('changes the entry there, in a locked period too, and nothing of the original books', async () => {
      const entry = await post(consultingLines(books));
      await lockJanuary();
      const before = await readBooks(entry.id);
      const detail = await read(entry.id);
      const [expense, vat] = detail.entry.lines;

      const edited = await edit(detail, {
        postingDate: '2027-01-20',
        documentNumber: 'HD-77',
        description: 'Chi phí tư vấn, theo MISA',
        lines: [
          lineOf(books.accounts.expense, { debit: 31_000_000 }, { id: expense?.id }),
          lineOf(books.accounts.vat, { debit: 3_100_000 }, { id: vat?.id }),
          lineOf(
            books.accounts.payable,
            { credit: 34_100_000 },
            { partnerId: books.partners.minhAn.id },
          ),
        ],
      });

      expect(edited).toMatchObject({
        version: 1,
        standing: { state: EMisaEntryState.Open, labels: [Edited] },
        original: null,
        allowedActions: [Edit, TakeOriginal],
        entry: {
          entryNumber: 'BT-2027-00001',
          status: EJournalEntryStatus.Posted,
          postingDate: '2027-01-20',
          documentNumber: 'HD-77',
          description: 'Chi phí tư vấn, theo MISA',
          totalAmount: 34_100_000,
          updatedBy: { id: chief.userId },
        },
      });
      expect(
        edited.entry.lines.map(({ lineNo, account, debit, credit, partner, contraAccountText }) => [
          lineNo,
          account.code,
          debit,
          credit,
          partner?.id ?? null,
          contraAccountText,
        ]),
      ).toEqual([
        [1, '6427', 31_000_000, 0, null, '331'],
        [2, '133', 3_100_000, 0, null, '331'],
        [3, '331', 0, 34_100_000, books.partners.minhAn.id, '133, 6427'],
      ]);
      expect(await read(entry.id)).toEqual(edited);
      expect(await readBooks(entry.id)).toEqual(before);
    });

    it('keeps the code a partner had when posted, until the line names another one', async () => {
      const entry = await post(consultingLines(books));
      await app.prisma.partner.update({
        where: { id: books.partners.songHong.id },
        data: { code: 'DT99150' },
      });

      const edited = await edit(await read(entry.id));
      const [kept] = await app.prisma.misaVersionLine.findMany({
        where: { journalEntryId: entry.id, partnerId: { not: null } },
      });
      await edit(edited, {
        lines: edited.entry.lines.map((line) => ({
          ...lineOf(books.accounts.expense, { debit: line.debit, credit: line.credit }),
          id: line.id,
          accountId: line.account.id,
          partnerId: line.partner === null ? null : books.partners.minhAn.id,
        })),
      });
      const [changed] = await app.prisma.misaVersionLine.findMany({
        where: { journalEntryId: entry.id, partnerId: { not: null } },
      });

      expect(kept?.partnerCodeAtPosting).toBe('DT00150');
      expect(changed?.partnerCodeAtPosting).toBe(books.partners.minhAn.code);
    });

    it('says everything wrong at once, and keeps nothing of it (4a to 4c)', async () => {
      const entry = await post(consultingLines(books));
      const detail = await read(entry.id);

      const reply = await misa().edit(
        entry.id,
        editOf(detail, {
          postingDate: '2027-02-01',
          documentNumber: null,
          lines: [
            lineOf(books.accounts.expense, { debit: 30_000_000 }),
            lineOf(books.accounts.payable, { credit: 33_000_000 }),
          ],
        }),
      );

      expect([reply.status, reply.code]).toEqual([422, EApiErrorCode.JournalEntryPostBlocked]);
      const { details } = issuesRefusalSchema.parse(reply.body);
      expect(details).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            code: EJournalIssueCode.PostingDateOutsidePeriod,
            field: 'postingDate',
            params: { period: '2027-01', from: '2027-01-01', to: '2027-01-31' },
          }),
          expect.objectContaining({
            code: EJournalIssueCode.EntryUnbalanced,
            params: { difference: 3_000_000 },
          }),
          expect.objectContaining({
            code: EJournalIssueCode.DocumentInfoMissing,
            params: { missing: ['documentNumber'] },
          }),
          expect.objectContaining({ code: EJournalIssueCode.LinePartyRequired, lineNo: 2 }),
        ]),
      );
      expect(details).toHaveLength(4);
      expect(details.every(({ severity }) => severity === 'ERROR')).toBe(true);
      expect(await read(entry.id)).toEqual(detail);
    });

    it('takes a number another document has, and a kept account that is out of use', async () => {
      const first = await post(consultingLines(books));
      const second = await post(paymentLines(books));
      await app.prisma.account.update({
        where: { id: books.accounts.payable.id },
        data: { status: 'INACTIVE' },
      });

      const edited = await edit(await read(second.id), { documentNumber: first.documentNumber });

      expect(edited.entry.documentNumber).toBe(first.documentNumber);
      expect(edited.entry.missingAttachmentReasons).not.toEqual([]);
    });

    it('refuses a save that changes nothing, and a line that is not of the entry', async () => {
      const entry = await post(consultingLines(books));
      const other = await post(paymentLines(books));
      const detail = await read(entry.id);

      const same = await misa().edit(entry.id, editOf(detail));
      expect([same.status, same.code]).toEqual([422, EApiErrorCode.JournalEntryNoChange]);
      const [line] = other.lines;
      const foreign = await misa().edit(
        entry.id,
        editOf(detail, {
          lines: editOf(detail).entry.lines.map((row, index) =>
            index === 0 ? { ...row, id: line?.id } : row,
          ),
        }),
      );
      expect([foreign.status, foreign.code]).toEqual([400, EApiErrorCode.ValidationFailed]);
      expect(await read(entry.id)).toEqual(detail);
    });

    it('names who changed the entry since it was read, there or in the original books (4d)', async () => {
      const entry = await post(consultingLines(books));
      const detail = await read(entry.id);
      await edit(detail, { description: 'Người đến trước' }, deputy);

      const late = await misa().edit(entry.id, editOf(detail, { description: 'Đến sau' }));
      expect([late.status, late.code]).toEqual([409, EApiErrorCode.MisaEntryChanged]);
      const { mentions } = mentionsSchema.parse(late.body);
      expect(mentions.slice(0, 3)).toEqual([
        'BT-2027-00001',
        'Test User',
        ECompanyRole.ChiefAccountant,
      ]);
      expect(Number.isNaN(Date.parse(mentions[3] ?? ''))).toBe(false);

      const own = await misa(deputy).edit(entry.id, editOf(detail, { description: 'Thẻ cũ' }));
      expect([own.status, own.code]).toEqual([409, EApiErrorCode.MisaEntryChangedByYou]);
      expect(mentionsSchema.parse(own.body).mentions[0]).toBe('BT-2027-00001');

      const other = await post(paymentLines(books));
      const seen = await read(other.id);
      await amendOriginal(other.id, { description: 'Trả tiền Minh An' }, deputy);
      const behind = await misa().edit(other.id, editOf(seen, { description: 'Theo bản cũ' }));
      expect([behind.status, behind.code]).toEqual([409, EApiErrorCode.MisaEntryChanged]);
    });

    it('lets one of two edits sent at once through', async () => {
      const entry = await post(consultingLines(books));
      const detail = await read(entry.id);
      const send = (clerk: IClerk, description: string) => () =>
        misa(clerk).edit(entry.id, editOf(detail, { description }));

      const [first, second] = await runInOrder(
        app,
        (tx) => tx.$queryRaw`SELECT 1 FROM "journal_entries" WHERE "id" = ${entry.id} FOR UPDATE`,
        send(chief, 'Người thứ nhất'),
        send(deputy, 'Người thứ hai'),
      );

      expect(first.status).toBe(200);
      expect([second.status, second.code]).toEqual([409, EApiErrorCode.MisaEntryChanged]);
      expect((await read(entry.id)).entry.description).toBe('Người thứ nhất');
    });

    it('opens a closed entry again, and marks one that was exported', async () => {
      const entry = await post(consultingLines(books));
      await markExported(entry.id);
      await markClosed(entry.id);
      const closed = await read(entry.id);
      expect(closed.standing).toEqual({ state: EMisaEntryState.Closed, labels: [] });
      const { updatedAt } = await readOriginal(entry.id);

      const edited = await edit(closed);

      expect(edited.standing).toEqual({
        state: EMisaEntryState.Open,
        labels: [Edited, NeedsReexport],
      });
      expect((await readOriginal(entry.id)).updatedAt).toBe(updatedAt);
    });

    it('has files of its own, opened by their own route', async () => {
      const storage = app.get(FileStorageService);
      const fileOf = async (text: string, name: string) => {
        const { id } = await storeEvidence(app, books.company.id, chief.userId);
        const storageKey = await storage.save(
          Buffer.from(text),
          EStoredFilePurpose.JournalEvidence,
        );
        return app.prisma.storedFile.update({
          where: { id },
          data: { storageKey, fileName: name },
        });
      };
      const invoice = await fileOf('hóa đơn', 'hoa-don.pdf');
      const contract = await fileOf('hợp đồng', 'hop-dong.pdf');
      const attached = ({ id }: { id: string }) => ({
        storedFileId: id,
        purpose: EJournalAttachmentPurpose.Evidence,
        fileCategory: null,
        note: null,
      });
      const entry = await post(consultingLines(books), { attachments: [attached(invoice)] });
      const detail = await read(entry.id);

      const edited = await edit(detail, { attachments: [attached(contract)] });

      expect(edited.entry.attachments.map(({ fileName }) => fileName)).toEqual(['hop-dong.pdf']);
      expect((await readOriginal(entry.id)).attachments.map(({ fileName }) => fileName)).toEqual([
        'hoa-don.pdf',
      ]);
      const own = await misa().openFile(entry.id, edited.entry.attachments[0]?.id ?? '');
      expect([own.status, await own.text()]).toEqual([200, 'hợp đồng']);
      const ofOriginal = await misa().openFile(entry.id, detail.entry.attachments[0]?.id ?? '');
      expect([ofOriginal.status, await ofOriginal.text()]).toEqual([200, 'hóa đơn']);
      expect(
        await app.prisma.auditLog.count({
          where: { objectType: EAuditObjectType.StoredFile, action: EAuditAction.Export },
        }),
      ).toBe(2);

      // A file someone else uploaded is not theirs to attach.
      const strange = await storeEvidence(app, books.company.id, deputy.userId);
      const refused = await misa().edit(
        entry.id,
        editOf(edited, { attachments: [attached(strange)] }),
      );
      expect([refused.status, refused.code]).toEqual([422, EApiErrorCode.AttachmentFileNotAllowed]);
    });

    it('is for whoever may amend a posted entry, at an active company', async () => {
      const entry = await post(consultingLines(books));
      const detail = await read(entry.id);
      const clerk = misa(books.accountant);

      expect((await clerk.edit(entry.id, editOf(detail, { description: 'Khác' }))).status).toBe(
        403,
      );
      expect((await clerk.keep(entry.id, readOf(detail))).status).toBe(403);
      expect((await clerk.takeOriginal(entry.id, readOf(detail))).status).toBe(403);

      await app.prisma.company.update({
        where: { id: books.company.id },
        data: { status: 'INACTIVE' },
      });
      expect((await read(entry.id)).allowedActions).toEqual([]);
      const refused = await misa().edit(entry.id, editOf(detail, { description: 'Khác' }));
      expect(refused.code).toBe(EApiErrorCode.CompanyInactive);
    });

    it('hides the pay of the entry from whoever may not see it, who does not edit it (QT-59 d)', async () => {
      const salaries = await app.prisma.account.create({
        data: {
          code: '334',
          name: 'Phải trả người lao động',
          level: 1,
          type: 'LIABILITY',
          balanceNature: 'CREDIT',
        },
      });
      const entry = await post(consultingLines(books));
      await edit(await read(entry.id), {
        lines: [
          lineOf(books.accounts.expense, { debit: 50_000_000 }),
          lineOf(salaries, { credit: 30_000_000 }, { description: 'Lương anh An' }),
          lineOf(salaries, { credit: 20_000_000 }, { description: 'Lương chị Bình' }),
        ],
      });
      const viewer = await registerClerk(app, books.company, CompanyRole.REPORT_VIEWER, [
        View,
        AmendPosted,
      ]);

      const masked = await read(entry.id, viewer);

      expect(
        masked.entry.lines.map(({ account, credit, description, payrollMasked }) => [
          account.code,
          credit,
          description,
          payrollMasked,
        ]),
      ).toEqual([
        ['6427', 0, null, false],
        ['334', 50_000_000, null, true],
      ]);
      // Sent back, the total would stand in place of the two lines.
      expect(masked.allowedActions).toEqual([TakeOriginal]);
      const refused = await misa(viewer).edit(entry.id, editOf(masked, { description: 'Khác' }));
      expect([refused.status, refused.code]).toEqual([403, EApiErrorCode.PermissionDenied]);
      expect((await read(entry.id)).entry.lines).toHaveLength(3);
      const other = await post(paymentLines(books));
      expect((await read(other.id, viewer)).allowedActions).toEqual([Edit]);
    });

    it('leaves a line in the log and in the history of the entry', async () => {
      const entry = await post(consultingLines(books));
      const edited = await edit(await read(entry.id));
      await misa(deputy).takeOriginal(entry.id, readOf(edited));

      const history = misaEntryHistorySchema.parse((await misa().history(entry.id)).data);
      expect(history.map(({ action, actor }) => [action, actor?.id])).toEqual([
        [TakeOriginal, deputy.userId],
        [Edit, chief.userId],
      ]);
      const [line] = await app.prisma.auditLog.findMany({
        where: { objectType: EAuditObjectType.MisaVersionEntry, objectId: entry.id },
        orderBy: { seq: 'asc' },
      });
      expect(line).toMatchObject({
        action: EAuditAction.Update,
        companyId: books.company.id,
        before: { description: 'Chi phí tư vấn tháng 1' },
        after: { step: Edit, description: 'Chi phí tư vấn, theo MISA' },
      });
    });
  });

  describe('when the original changes (UC 4.20)', () => {
    it('follows an amendment as long as the entry was not edited there, and opens it again', async () => {
      const entry = await post(consultingLines(books));
      await markClosed(entry.id);

      await amendOriginal(entry.id, { postingDate: '2027-02-03', description: 'Tư vấn tháng 2' });

      expect(await read(entry.id)).toMatchObject({
        version: 0,
        originalChanges: 1,
        standing: { state: EMisaEntryState.Open, labels: [] },
        entry: { postingDate: '2027-02-03', description: 'Tư vấn tháng 2' },
        original: null,
        allowedActions: [Edit],
      });
    });

    it('asks which content goes on once both changed, and does not edit before that', async () => {
      const entry = await post(consultingLines(books));
      const edited = await edit(await read(entry.id));
      await amendOriginal(entry.id, { postingDate: '2027-02-03', description: 'Tư vấn tháng 2' });

      const detail = await read(entry.id);

      expect(detail).toMatchObject({
        version: edited.version,
        originalChanges: 1,
        standing: { state: EMisaEntryState.Open, labels: [Edited, OriginalChanged] },
        allowedActions: [Keep, TakeOriginal],
        // Its own content goes on until then, in its own period.
        entry: {
          postingDate: '2027-01-12',
          description: 'Chi phí tư vấn, theo MISA',
          period: { id: books.january.id },
        },
        original: { postingDate: '2027-02-03', description: 'Tư vấn tháng 2' },
      });
      const refused = await misa().edit(entry.id, editOf(detail, { description: 'Sửa tiếp' }));
      expect([refused.status, refused.code]).toEqual([409, EApiErrorCode.MisaEntryNeedsReview]);
      expect(mentionsSchema.parse(refused.body).mentions).toEqual(['BT-2027-00001']);
      expect((await read(entry.id, books.accountant)).allowedActions).toEqual([]);
    });

    it('"Giữ bản đã sửa" keeps the content, and lets it be edited again', async () => {
      const entry = await post(consultingLines(books));
      await edit(await read(entry.id));
      await amendOriginal(entry.id, { description: 'Tư vấn tháng 2' });
      const detail = await read(entry.id);

      const reply = await misa().keep(entry.id, readOf(detail));

      expect(reply.status).toBe(200);
      const kept = misaEntryDetailSchema.parse(reply.data);
      expect(kept).toMatchObject({
        version: 2,
        originalChanges: 1,
        standing: { state: EMisaEntryState.Open, labels: [Edited] },
        original: null,
        allowedActions: [Edit, TakeOriginal],
        entry: { description: 'Chi phí tư vấn, theo MISA' },
      });
      // Someone else chose already: there is no label left (3c). The one who did is told so.
      const late = await misa(deputy).keep(entry.id, readOf(detail));
      expect([late.status, late.code]).toEqual([409, EApiErrorCode.MisaEntryHandled]);
      const own = await misa().keep(entry.id, readOf(detail));
      expect([own.status, own.code]).toEqual([409, EApiErrorCode.MisaEntryChangedByYou]);
      const again = await misa().keep(entry.id, readOf(kept));
      expect([again.status, again.code]).toEqual([409, EApiErrorCode.MisaEntryHandled]);
      expect((await edit(kept, { description: 'Sửa tiếp' })).version).toBe(3);
    });

    it('is asked again when the original changed under the choice (3b)', async () => {
      const entry = await post(consultingLines(books));
      await edit(await read(entry.id));
      await amendOriginal(entry.id, { description: 'Lần một' });
      const detail = await read(entry.id);
      await amendOriginal(entry.id, { description: 'Lần hai' }, deputy);

      for (const choose of [misa().keep, misa().takeOriginal]) {
        const reply = await choose(entry.id, readOf(detail));
        expect([reply.status, reply.code]).toEqual([409, EApiErrorCode.MisaEntryChanged]);
      }
      expect((await read(entry.id)).original?.description).toBe('Lần hai');
    });

    it('"Lấy theo version gốc" gives the entry back to its original, label and all', async () => {
      const entry = await post(consultingLines(books));
      await markExported(entry.id);
      await edit(await read(entry.id));
      await app.prisma.journalEntry.update({
        where: { id: entry.id },
        data: { needsMisaReexport: false },
      });
      const detail = await read(entry.id);

      const reply = await misa().takeOriginal(entry.id, readOf(detail));

      expect(reply.status).toBe(200);
      const taken = misaEntryTakenSchema.parse(reply.data).detail;
      expect(taken).toMatchObject({
        version: 2,
        standing: { state: EMisaEntryState.Open, labels: [NeedsReexport] },
        allowedActions: [Edit],
        entry: { description: 'Chi phí tư vấn tháng 1' },
      });
      expect(await app.prisma.misaVersionLine.count()).toBe(0);
      const late = await misa(deputy).takeOriginal(entry.id, readOf(detail));
      expect([late.status, late.code]).toEqual([409, EApiErrorCode.MisaEntryHandled]);
    });

    it('leaves the version with a cancelled original, once an edited entry is let go', async () => {
      const untouched = await post(consultingLines(books));
      const entry = await post(paymentLines(books));
      const seen = await read(untouched.id);
      await edit(await read(entry.id), { description: 'Theo MISA' });
      await cancelOriginal(untouched.id, deputy);
      await cancelOriginal(entry.id, deputy);

      const gone = await misa().read(untouched.id);
      expect([gone.status, gone.code]).toEqual([404, EApiErrorCode.MisaEntryNotFound]);
      expect(mentionsSchema.parse(gone.body).mentions).toEqual(['BT-2027-00001']);
      const late = await misa().edit(untouched.id, editOf(seen, { description: 'Khác' }));
      expect([late.status, late.code]).toEqual([404, EApiErrorCode.MisaEntryNotFound]);

      const detail = await read(entry.id);
      expect(detail).toMatchObject({
        standing: { labels: [Edited, OriginalChanged] },
        allowedActions: [TakeOriginal],
        entry: { description: 'Theo MISA' },
        original: {
          status: EJournalEntryStatus.Cancelled,
          cancelReason: 'Ghi trùng',
          cancelledBy: { id: deputy.userId },
        },
      });
      const kept = await misa().keep(entry.id, readOf(detail));
      expect([kept.status, kept.code]).toEqual([409, EApiErrorCode.MisaEntryHandled]);

      const taken = await misa().takeOriginal(entry.id, readOf(detail));
      expect(misaEntryTakenSchema.parse(taken.data)).toEqual({ detail: null });
      expect((await misa().read(entry.id)).code).toBe(EApiErrorCode.MisaEntryNotFound);
      const again = await misa(deputy).takeOriginal(entry.id, readOf(detail));
      expect([again.status, again.code]).toEqual([409, EApiErrorCode.MisaEntryHandled]);
    });

    it('goes on through a reversal: the original, then its reversal beside it', async () => {
      const entry = await post(consultingLines(books));
      await markClosed(entry.id);
      const basis = await storeEvidence(app, books.company.id, chief.userId);
      const reversed = await app.api.post(`/journal-entries/${entry.id}/reversal`, {
        token: chief.token,
        companyId: chief.companyId,
        body: {
          version: (await readOriginal(entry.id)).version,
          postingDate: '2027-02-05',
          reversalBasis: 'Biên bản đối chiếu công nợ số 12',
          basisFileIds: [basis.id],
        },
        headers: { 'Idempotency-Key': entry.id },
      });
      expect(reversed.status).toBe(201);
      const reversal = await app.prisma.journalEntry.findFirstOrThrow({
        where: { reversesEntryId: entry.id },
      });

      const detail = await read(entry.id);
      expect(detail).toMatchObject({
        standing: { state: EMisaEntryState.Closed, labels: [] },
        allowedActions: [Edit],
        entry: { status: EJournalEntryStatus.Reversed },
      });
      await edit(detail, { description: 'Sửa bút toán đã đảo' });
      const edited = await edit(await read(reversal.id), { description: 'Sửa bút toán đảo' });
      expect(edited.entry).toMatchObject({
        reversesEntryId: entry.id,
        description: 'Sửa bút toán đảo',
      });
    });
  });

  it('names rows of the catalogues, which cannot be deleted any more (FIN-02 QT-02)', async () => {
    const { Fin02, Fin03 } = EAuditModule;
    await allow(app, CompanyRole.CHIEF_ACCOUNTANT, [
      [Fin02, View],
      [Fin02, Delete],
      [Fin03, View],
      [Fin03, Delete],
    ]);
    const itemOf = (code: string, parentId: string | null) =>
      app.prisma.expenseItem.create({
        data: {
          code,
          name: `Khoản mục ${code}`,
          nameFold: code.toLowerCase(),
          parentId,
          level: parentId === null ? 1 : 2,
          nature: 'DIRECT_SERVICE',
          status: 'ACTIVE',
        },
      });
    const costs = await itemOf('CP', null);
    const account = await app.prisma.account.create({
      data: { code: '6428', name: 'Chi khác', level: 1, type: 'EXPENSE', balanceNature: 'DEBIT' },
    });
    const type = await app.prisma.voucherType.create({
      data: { code: `${OWN}-UNC`, name: 'Ủy nhiệm chi', retention: 'TEN_YEARS' },
    });
    const item = await itemOf(PROJECT_COST_EXPENSE_ITEM_CODE, costs.id);
    const project = await app.prisma.project.create({
      data: {
        companyId: books.company.id,
        code: 'DA-01',
        name: 'Dự án một',
        customerPartnerId: books.partners.songHong.id,
        subItems: {
          create: {
            code: 'GD',
            name: 'Giao diện',
            nameFold: 'giao dien',
            costTypeId: (await itemOf('DV-NGOAI', costs.id)).id,
          },
        },
      },
      include: { subItems: true },
    });
    const entry = await post(consultingLines(books));
    await edit(await read(entry.id), {
      documentTypeId: type.id,
      lines: [
        lineOf(
          account,
          { debit: 5_000_000 },
          {
            expenseItemId: item.id,
            projectId: project.id,
            projectItemId: project.subItems[0]?.id ?? null,
          },
        ),
        lineOf(
          books.accounts.payable,
          { credit: 5_000_000 },
          { partnerId: books.partners.minhAn.id },
        ),
      ],
    });

    const refusals: Record<string, string | undefined> = {};
    for (const path of [
      `/projects/${project.id}/sub-items/${project.subItems[0]?.id ?? ''}`,
      `/projects/${project.id}`,
      `/expense-items/${item.id}`,
      `/voucher-types/${type.id}`,
      `/partners/${books.partners.minhAn.id}`,
      `/accounts/${account.id}`,
    ]) {
      const reply = await app.api.delete(path, { token: chief.token, companyId: chief.companyId });
      refusals[
        path
          .split('/')
          .slice(1, 4)
          .filter((_, index) => index !== 1)
          .join(' ')
      ] = reply.code;
    }

    expect(refusals).toEqual({
      'projects sub-items': EApiErrorCode.ProjectSubItemInUse,
      projects: EApiErrorCode.ProjectInUse,
      'expense-items': EApiErrorCode.ExpenseItemInUse,
      'voucher-types': EApiErrorCode.VoucherTypeInUse,
      partners: EApiErrorCode.PartnerHasEntries,
      accounts: EApiErrorCode.AccountInUse,
    });
  });

  describe('the tables', () => {
    const rowOf = (id: string) => ({ journalEntryId: id, companyId: books.company.id });

    it('hold a closing with who and when, and no content without an edit', async () => {
      const { id } = await post(consultingLines(books));
      const create = (data: object) =>
        app.prisma.misaVersionEntry.create({ data: { ...rowOf(id), originalChanges: 0, ...data } });

      await expect(create({ isClosed: true })).rejects.toThrow('misa_version_entries_closed_check');
      await expect(
        create({
          isClosed: true,
          isLeftOpen: true,
          closedById: chief.userId,
          closedAt: new Date(),
        }),
      ).rejects.toThrow('misa_version_entries_closed_check');
      await expect(create({ documentNumber: 'HD-1' })).rejects.toThrow(
        'misa_version_entries_content_check',
      );
      await expect(create({ isEdited: true })).rejects.toThrow(
        'misa_version_entries_content_check',
      );
    });

    it('hold no edited entry that is out of balance', async () => {
      const { id } = await post(consultingLines(books));
      await edit(await read(id));

      await expect(
        app.prisma.misaVersionLine.deleteMany({ where: { journalEntryId: id, lineNo: 2 } }),
      ).rejects.toThrow('is not balanced');
      await expect(
        app.prisma.misaVersionEntry.update({
          where: { journalEntryId: id },
          data: { totalAmount: 1 },
        }),
      ).rejects.toThrow('is not balanced');
      expect(await app.prisma.misaVersionLine.count({ where: { journalEntryId: id } })).toBe(3);
    });
  });
});
