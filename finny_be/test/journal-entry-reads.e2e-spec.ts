import { randomUUID } from 'node:crypto';
import {
  EApiErrorCode,
  EAuditAction,
  EDocumentNumberSource,
  EJournalAttachmentPurpose,
  EJournalEntryCopyKind,
  EJournalEntryInputMode,
  EJournalEntryKind,
  EJournalEntryOrigin,
  EJournalEntryStatus,
  EPermissionAction,
  EPostingSuggestionKind,
  JOURNAL_ATTACHMENT_FILE_FIELD,
  JOURNAL_ATTACHMENT_MAX_BYTES,
  PARTNER_TERMS_MAX,
  WORKING_COMPANY_HEADER,
} from '@finny/shared';
import { Account, CompanyRole, EmployeeStatus, ExpenseItem, Prisma } from '@prisma/client';
import { z } from 'zod';
import { calendarDateOf } from '../src/common/rules/calendar';
import { toDateColumn } from '../src/database/date-column';
import { PostingSuggestionStatsService } from '../src/modules/journal/posting-suggestion-stats.service';
import { FileStorageService } from '../src/storage/file-storage.service';
import { createCompany, createEmployee, createUser } from './support/actors';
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
  registerClerk,
} from './support/journal-books';
import {
  bookRateSchema,
  journalEntryCopySchema,
  journalEntryListItemSchema,
  journalHistorySchema,
  partnerTermsSchema,
  postingSuggestionsSchema,
  uploadedJournalFileSchema,
} from './support/journal-read-schemas';
import { savedJournalEntrySchema } from './support/journal-schemas';
import { pageMetaSchema } from './support/schemas';

/** Rows this file adds to the tables the reset of the database keeps. */
const OWN = 'ZR';
/** A currency of the fund source in a foreign currency: `currencies` survives the reset. */
const FOREIGN = `${OWN}U`;
const CHECKSUM = 'a'.repeat(64);

const { View, Create } = EPermissionAction;

const listSchema = z.strictObject({
  success: z.literal(true),
  data: z.array(journalEntryListItemSchema),
  meta: pageMetaSchema,
});

/**
 * FIN-13 routes 1.5, 1.7, 1.8, 1.9, 4.2 and 4.4: what fills the form of an entry, the upload of a
 * voucher file, the entries off the books and the history of an entry.
 */
describe('Journal entries: reads around the form (e2e)', () => {
  let app: ITestApp;
  let catalogues: IJournalCatalogues;
  let books: IJournalBooks;
  let api: ReturnType<typeof journalApi>;

  const get = (path: string, clerk: IClerk = books.accountant) =>
    app.api.get(path, { token: clerk.token, companyId: clerk.companyId });

  /** Saves an entry, posted when `post`, and gives its id and version. */
  const save = async (body: object, post = false) => {
    const reply = await api.create({ ...body, post });
    expect(reply.status).toBe(201);
    return savedJournalEntrySchema.parse(reply.data).entry;
  };

  /** What route 3.3, written by another file, leaves on a posted entry (QT-28). */
  const cancel = (id: string) =>
    app.prisma.journalEntry.update({
      where: { id },
      data: {
        status: EJournalEntryStatus.Cancelled,
        cancelledById: books.accountant.userId,
        cancelledAt: new Date(),
        cancelReason: 'Sai số tiền',
      },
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
    await app.prisma.currency.deleteMany({ where: { code: { startsWith: OWN } } });
    await dropJournalCatalogues(app, catalogues);
    await app.close();
  });

  describe('1.7 posting suggestions', () => {
    let item: ExpenseItem;

    const suggest = async (query: string, clerk?: IClerk) => {
      const reply = await get(`/journal-entries/posting-suggestions?${query}`, clerk);
      expect(reply.status).toBe(200);
      return postingSuggestionsSchema.parse(reply.data);
    };

    const pairsOf = (suggestions: z.infer<typeof postingSuggestionsSchema>['suggestions']) =>
      suggestions.map((suggestion) =>
        suggestion.kind === EPostingSuggestionKind.History
          ? `${suggestion.debitAccount.code}/${suggestion.creditAccount.code} x${suggestion.useCount}`
          : `template ${suggestion.template.code}`,
      );

    beforeEach(async () => {
      item = await app.prisma.expenseItem.create({
        data: {
          code: `${OWN}TV`,
          name: 'Chi phí tư vấn',
          nameFold: `${OWN.toLowerCase()} chi phi tu van`,
          level: 1,
          nature: 'ADMIN',
          status: 'ACTIVE',
        },
      });
    });

    /** P1-S1 with the expense item on 6427, its first line. */
    const consultingWithItem = () =>
      entryOf(
        books,
        consultingLines(books).map((line, index) =>
          index === 0 ? { ...line, expenseItemId: item.id } : line,
        ),
      );

    it('counts each pair of a posted entry, and suggests them for the same words another month', async () => {
      await save(consultingWithItem(), true);
      await save(consultingWithItem(), true);
      // A draft counts for nothing.
      await save(consultingWithItem());

      const stats = await app.prisma.postingSuggestionStat.findMany({
        where: { companyId: books.company.id },
        select: { normalizedDescription: true, dimensionKey: true, useCount: true },
      });
      const byDescription = await suggest(
        `description=${encodeURIComponent('Chi phí tư vấn tháng 2')}`,
      );
      const byPartner = await suggest(`partnerId=${books.partners.songHong.id}`);
      const byItem = await suggest(`expenseItemId=${item.id}`);

      expect(stats).toEqual([
        {
          normalizedDescription: 'chi phi tu van thang',
          dimensionKey: `${books.partners.songHong.id}:${item.id}`,
          useCount: 2,
        },
        expect.objectContaining({ useCount: 2 }),
      ]);
      expect(pairsOf(byDescription.suggestions)).toEqual(['133/331 x2', '6427/331 x2']);
      expect(byDescription.lastExpenseItem).toMatchObject({ id: item.id, code: `${OWN}TV` });
      expect(pairsOf(byPartner.suggestions)).toEqual(['133/331 x2', '6427/331 x2']);
      expect(byPartner.lastExpenseItem).toMatchObject({ id: item.id });
      expect(pairsOf(byItem.suggestions)).toEqual(['133/331 x2', '6427/331 x2']);
    });

    it('asks every criterion at once, and finds nothing for another partner', async () => {
      await save(consultingWithItem(), true);

      const other = await suggest(
        `description=${encodeURIComponent('Chi phí tư vấn tháng 5')}&partnerId=${books.partners.minhAn.id}`,
      );
      const otherWords = await suggest(`description=${encodeURIComponent('Tiền điện')}`);

      expect(other.suggestions).toEqual([]);
      // The item of the last entry of the description, the partner having none.
      expect(other.lastExpenseItem).toMatchObject({ id: item.id });
      expect(otherWords).toEqual({ suggestions: [], lastExpenseItem: null });
    });

    it('never offers "Chi phí cho dự án", which a person chooses line by line', async () => {
      const projectCost = await app.prisma.expenseItem.create({
        data: {
          code: 'CP-DUAN',
          name: 'Chi phí cho dự án',
          nameFold: 'chi phi cho du an',
          level: 1,
          nature: 'DIRECT_SERVICE',
          isSystem: true,
          status: 'ACTIVE',
        },
      });
      const project = await app.prisma.project.create({
        data: {
          companyId: books.company.id,
          code: 'DA001',
          name: 'Ocean Park',
          customerPartnerId: books.partners.minhAn.id,
        },
      });
      const ofProject = entryOf(
        books,
        consultingLines(books).map((line, index) =>
          index === 0 ? { ...line, expenseItemId: projectCost.id, projectId: project.id } : line,
        ),
      );
      const ofPartner = `partnerId=${books.partners.songHong.id}`;

      await save(ofProject, true);
      const afterProject = await suggest(ofPartner);
      await save(consultingWithItem(), true);
      await save(ofProject, true);
      const afterBoth = await suggest(ofPartner);

      expect(afterProject.lastExpenseItem).toBeNull();
      expect(afterBoth.lastExpenseItem).toMatchObject({ id: item.id });
    });

    it('adds the sample entries of FIN-02 whose keywords are in the description, after the history', async () => {
      const sample = (code: string, keywords: string, status: 'ACTIVE' | 'INACTIVE' = 'ACTIVE') =>
        app.prisma.sampleEntry.create({
          data: {
            code,
            name: `Nghiệp vụ ${code}`,
            keywords,
            status,
            lines: {
              create: [
                {
                  lineNo: 1,
                  debitAccountId: books.accounts.expense.id,
                  creditAccountId: books.accounts.payable.id,
                },
              ],
            },
          },
        });
      await sample(`${OWN}-TV`, 'tiền nhà, TƯ VẤN');
      await sample(`${OWN}-CU`, 'tư vấn', 'INACTIVE');
      await sample(`${OWN}-DN`, 'tiền điện');
      await save(consultingWithItem(), true);

      const reply = await suggest(`description=${encodeURIComponent('Phí tư vấn thuế')}`);
      const withHistory = await suggest(
        `description=${encodeURIComponent('Chi phí tư vấn tháng 3')}`,
      );

      expect(
        reply.suggestions.map((suggestion) =>
          suggestion.kind === EPostingSuggestionKind.Template
            ? [
                suggestion.template.code,
                suggestion.lines.map(
                  ({ debitAccount, creditAccount }) => `${debitAccount.code}/${creditAccount.code}`,
                ),
              ]
            : suggestion.kind,
        ),
      ).toEqual([[`${OWN}-TV`, ['6427/331']]]);
      expect(pairsOf(withHistory.suggestions)).toEqual([
        '133/331 x1',
        '6427/331 x1',
        `template ${OWN}-TV`,
      ]);
    });

    it('takes a pair away again when its entry leaves the books (step 10 undone)', async () => {
      const entry = await save(consultingWithItem(), true);
      const stats = app.get(PostingSuggestionStatsService);
      const undo = () =>
        app.prisma.$transaction((tx) =>
          stats.apply(tx, {
            companyId: books.company.id,
            entryId: entry.id,
            sign: -1,
            at: new Date(),
          }),
        );

      await undo();

      expect(await app.prisma.postingSuggestionStat.count()).toBe(0);
      await undo();
      expect(await app.prisma.postingSuggestionStat.count()).toBe(0);
    });

    it('refuses a question without criterion, and whoever may not write an entry', async () => {
      const viewer = await registerClerk(app, books.company, CompanyRole.REPORT_VIEWER, [View]);

      const empty = await get('/journal-entries/posting-suggestions');
      const digits = await get('/journal-entries/posting-suggestions?description=2027');
      const refused = await get(
        `/journal-entries/posting-suggestions?description=${encodeURIComponent('tư vấn')}`,
        viewer,
      );

      expect([empty.status, empty.code]).toEqual([400, EApiErrorCode.ValidationFailed]);
      expect([digits.status, digits.code]).toEqual([400, EApiErrorCode.ValidationFailed]);
      expect(refused.status).toBe(403);
    });
  });

  describe('1.8 book rate', () => {
    let foreignBank: Account;
    let fundId: string;
    let serial: number;

    /** An entry as posting leaves it, written straight: amounts in USD come with no route yet. */
    const posted = async (
      postingDate: string,
      lines: { debit?: number; credit?: number; foreignAmount: number }[],
      status: EJournalEntryStatus = EJournalEntryStatus.Posted,
    ) => {
      serial += 1;
      // Each fund line has its contra line on 331: the total is the sum of either side.
      const total = lines.reduce((sum, { debit = 0, credit = 0 }) => sum + debit + credit, 0);
      const day = toDateColumn(postingDate);
      const leftDraft = status !== EJournalEntryStatus.Draft;
      await app.prisma.$transaction(async (tx) => {
        const entry = await tx.journalEntry.create({
          data: {
            companyId: books.company.id,
            status,
            kind: EJournalEntryKind.Normal,
            origin: EJournalEntryOrigin.Manual,
            postingDate: day,
            fiscalYearId: books.year.id,
            periodId: books.january.id,
            documentNumberSource: EDocumentNumberSource.System,
            inputMode: EJournalEntryInputMode.Line,
            currencyCode: FOREIGN,
            exchangeRate: new Prisma.Decimal(25_000),
            totalAmount: total,
            createdById: books.accountant.userId,
            updatedById: books.accountant.userId,
            ...(leftDraft
              ? {
                  entryNumber: `BT-2027-${9000 + serial}`,
                  entryNumberSeq: 9000 + serial,
                  postedById: books.accountant.userId,
                  postedAt: new Date(),
                  checksum: CHECKSUM,
                  checksumVersion: 1,
                  documentTypeId: books.voucherType.id,
                  documentNumber: `${OWN}-${serial}`,
                  documentDate: day,
                  documentCycleKey: '2027',
                }
              : {}),
          },
        });
        await tx.journalEntryLine.createMany({
          data: lines.flatMap(({ debit = 0, credit = 0, foreignAmount }, index) => [
            {
              journalEntryId: entry.id,
              companyId: books.company.id,
              postingDate: day,
              lineNo: index * 2 + 1,
              accountId: foreignBank.id,
              fundSourceId: fundId,
              debit,
              credit,
              foreignAmount: new Prisma.Decimal(foreignAmount),
              contraAccountText: '331',
            },
            {
              journalEntryId: entry.id,
              companyId: books.company.id,
              postingDate: day,
              lineNo: index * 2 + 2,
              accountId: books.accounts.payable.id,
              partnerId: books.partners.songHong.id,
              debit: credit,
              credit: debit,
              contraAccountText: '1122',
            },
          ]),
        });
      });
    };

    const bookRate = async (query: string, clerk?: IClerk) =>
      get(`/journal-entries/book-rate?${query}`, clerk);

    const rateAt = async (postingDate: string, more = '') => {
      const reply = await bookRate(`fundSourceId=${fundId}&postingDate=${postingDate}${more}`);
      expect(reply.status).toBe(200);
      return bookRateSchema.parse(reply.data);
    };

    beforeEach(async () => {
      serial = 0;
      await app.prisma.currency.upsert({
        where: { code: FOREIGN },
        update: {},
        create: { code: FOREIGN, name: 'Đô la thử', decimals: 2 },
      });
      foreignBank = await app.prisma.account.create({
        data: {
          code: '1122',
          name: 'Tiền gửi ngoại tệ',
          level: 1,
          type: 'ASSET',
          balanceNature: 'DEBIT',
          tracksForeignCurrency: true,
        },
      });
      const fund = await app.prisma.cashSource.create({
        data: {
          companyId: books.company.id,
          code: `${OWN}USD`,
          name: 'Vietcombank USD',
          kind: 'BANK',
          bankId: catalogues.bankId,
          accountNumber: '0011009999999',
          currencyCode: FOREIGN,
          accountId: foreignBank.id,
          custodianUserId: books.chiefAccountantId,
          status: 'ACTIVE',
        },
      });
      fundId = fund.id;
    });

    it('divides the dong by the dollars left in the fund source on the posting date (UC 4.2)', async () => {
      await posted('2027-01-05', [{ debit: 25_300_000, foreignAmount: 1000 }]);
      await posted('2027-01-10', [{ debit: 25_500_000, foreignAmount: 1000 }]);
      await posted('2027-01-20', [{ credit: 25_400_000, foreignAmount: 1000 }]);
      // A draft is not in the books.
      await posted(
        '2027-01-08',
        [{ debit: 99_000_000, foreignAmount: 1 }],
        EJournalEntryStatus.Draft,
      );

      expect(await rateAt('2027-01-04')).toEqual({
        rate: null,
        foreignBalance: '0.00',
        balance: 0,
      });
      expect(await rateAt('2027-01-15')).toEqual({
        rate: '25400.000000',
        foreignBalance: '2000.00',
        balance: 50_800_000,
      });
      expect(await rateAt('2027-01-20')).toEqual({
        rate: '25400.000000',
        foreignBalance: '1000.00',
        balance: 25_400_000,
      });
    });

    it('leaves out the entry being amended', async () => {
      await posted('2027-01-05', [{ debit: 25_300_000, foreignAmount: 1000 }]);
      await posted('2027-01-10', [{ debit: 25_500_000, foreignAmount: 1000 }]);
      const amended = await app.prisma.journalEntry.findFirstOrThrow({
        where: { companyId: books.company.id, entryNumberSeq: 9002 },
        select: { id: true },
      });

      expect(await rateAt('2027-01-31', `&excludeEntryId=${amended.id}`)).toEqual({
        rate: '25300.000000',
        foreignBalance: '1000.00',
        balance: 25_300_000,
      });
    });

    it('refuses a fund source of nobody, a bad day, and whoever may not write an entry', async () => {
      const unknown = await bookRate(`fundSourceId=${randomUUID()}&postingDate=2027-01-15`);
      const badDay = await bookRate(`fundSourceId=${fundId}&postingDate=15/01/2027`);
      const missing = await bookRate(`postingDate=2027-01-15`);
      const viewer = await registerClerk(app, books.company, CompanyRole.REPORT_VIEWER, [View]);
      const refused = await bookRate(`fundSourceId=${fundId}&postingDate=2027-01-15`, viewer);

      expect([unknown.status, unknown.code]).toEqual([400, EApiErrorCode.ValidationFailed]);
      expect([badDay.status, badDay.code]).toEqual([400, EApiErrorCode.ValidationFailed]);
      expect([missing.status, missing.code]).toEqual([400, EApiErrorCode.ValidationFailed]);
      expect(refused.status).toBe(403);
    });
  });

  describe('what the partners of a form bring to their lines (UC 4.2)', () => {
    const ask = (partnerIds: unknown, clerk: IClerk = books.accountant) =>
      app.api.post('/journal-entries/partner-terms', {
        token: clerk.token,
        companyId: clerk.companyId,
        body: { partnerIds },
      });

    it('answers what the working company set, else the days of the partner (FIN-03 QT-09 b)', async () => {
      const { songHong, minhAn } = books.partners;
      const defaultAccountId = books.accounts.payable.id;
      const elsewhere = await createCompany(app);
      await app.prisma.partner.update({
        where: { id: songHong.id },
        data: {
          receivableCreditDays: 15,
          payableCreditDays: 30,
          companySettings: {
            create: [
              { companyId: books.company.id, payableCreditDays: 45 },
              { companyId: elsewhere.id, receivableCreditDays: 7, payableCreditDays: 7 },
            ],
          },
        },
      });

      const reply = await ask([songHong.id, minhAn.id, songHong.id, randomUUID()]);

      expect(reply.status).toBe(200);
      const terms = partnerTermsSchema.parse(reply.data);
      expect(terms).toHaveLength(2);
      expect(terms).toEqual(
        expect.arrayContaining([
          {
            partnerId: songHong.id,
            receivableCreditDays: 15,
            payableCreditDays: 45,
            defaultAccountId,
          },
          {
            partnerId: minhAn.id,
            receivableCreditDays: null,
            payableCreditDays: null,
            defaultAccountId,
          },
        ]),
      );

      await app.prisma.partner.update({
        where: { id: songHong.id },
        data: { deletedAt: new Date() },
      });
      expect(partnerTermsSchema.parse((await ask([songHong.id])).data)).toEqual([]);
    });

    describe('the account of a line that has none (FIN-03 QT-10 a)', () => {
      const addAccount = (code: string, over: Partial<Prisma.AccountUncheckedCreateInput> = {}) =>
        app.prisma.account.create({
          data: {
            code,
            name: `Tài khoản ${code}`,
            level: 1,
            type: 'ASSET',
            balanceNature: 'BOTH',
            tracksPartner: true,
            ...over,
          },
        });

      const setPartner = (id: string, data: Prisma.PartnerUncheckedUpdateInput) =>
        app.prisma.partner.update({ where: { id }, data });

      const accountOf = async (partnerId: string) => {
        const [terms] = partnerTermsSchema.parse((await ask([partnerId])).data);
        return terms?.defaultAccountId;
      };

      it('is 131 of a customer, 331 of a supplier, and none of a partner that is both', async () => {
        const { songHong, minhAn } = books.partners;
        const receivable = await addAccount('131');
        await setPartner(minhAn.id, { isCustomer: true, isSupplier: false });

        expect(await accountOf(minhAn.id)).toBe(receivable.id);
        expect(await accountOf(songHong.id)).toBe(books.accounts.payable.id);

        // P5-T08-S4: DT00150 is both.
        await setPartner(songHong.id, { isCustomer: true });
        expect(await accountOf(songHong.id)).toBeNull();
      });

      it('is the one the working company set, as long as it takes lines there', async () => {
        const { id } = books.partners.minhAn;
        const elsewhere = await createCompany(app);
        const receivable = await addAccount('131');
        const detail = await addAccount('1311', { level: 2, parentId: receivable.id });
        await setPartner(id, {
          isCustomer: true,
          isSupplier: false,
          companySettings: {
            create: { companyId: elsewhere.id, receivableAccountCode: '1311' },
          },
        });
        // 131 has a child by now.
        expect(await accountOf(id)).toBeNull();

        await setPartner(id, {
          companySettings: {
            create: { companyId: books.company.id, receivableAccountCode: '1311' },
          },
        });
        expect(await accountOf(id)).toBe(detail.id);

        // P5-T08-S4: 1311 goes out of use after it was set.
        const setDetail = (data: Prisma.AccountUncheckedUpdateInput) =>
          app.prisma.account.update({ where: { id: detail.id }, data });
        await setDetail({ status: 'INACTIVE' });
        expect(await accountOf(id)).toBeNull();
        await setDetail({ status: 'ACTIVE', postingLocked: true });
        expect(await accountOf(id)).toBeNull();
        await setDetail({ postingLocked: false });

        // A child counts at the company that sees it.
        const child = { level: 3, parentId: detail.id };
        await addAccount('13111', { ...child, companyId: elsewhere.id });
        expect(await accountOf(id)).toBe(detail.id);
        await addAccount('13112', { ...child, companyId: books.company.id });
        expect(await accountOf(id)).toBeNull();
      });

      it('is none when the company does not have the account that was set', async () => {
        const { id } = books.partners.songHong;
        const elsewhere = await createCompany(app);
        await addAccount('3312', {
          level: 2,
          parentId: books.accounts.payable.id,
          companyId: elsewhere.id,
        });
        await setPartner(id, {
          companySettings: {
            create: { companyId: books.company.id, payableAccountCode: '3312' },
          },
        });

        expect(await accountOf(id)).toBeNull();
      });
    });

    it('refuses what is not a list of partners, and whoever may not write an entry', async () => {
      const viewer = await registerClerk(app, books.company, CompanyRole.REPORT_VIEWER, [View]);

      expect((await ask('all')).status).toBe(400);
      expect((await ask(['1'])).status).toBe(400);
      expect((await ask(Array.from({ length: PARTNER_TERMS_MAX + 1 }, randomUUID))).status).toBe(
        400,
      );
      expect((await ask([], viewer)).status).toBe(403);
    });
  });

  describe('1.9 upload of a voucher file', () => {
    const PDF = Buffer.from('%PDF-1.4\n% hoá đơn\n');

    const upload = async (bytes: Buffer | null, name = 'hoá-đơn.pdf', clerk?: IClerk) => {
      const caller = clerk ?? books.accountant;
      const form = new FormData();
      if (bytes !== null) {
        form.append(JOURNAL_ATTACHMENT_FILE_FIELD, new Blob([new Uint8Array(bytes)]), name);
      }
      const response = await fetch(`${app.baseUrl}/journal-entries/attachments/upload`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${caller.token}`,
          [WORKING_COMPANY_HEADER]: caller.companyId,
        },
        body: form,
      });
      const body: unknown = await response.json();
      return { status: response.status, body };
    };

    const dataOf = (body: unknown) =>
      uploadedJournalFileSchema.parse(z.object({ data: z.unknown() }).parse(body).data);

    afterEach(async () => {
      const files = await app.prisma.storedFile.findMany({
        where: { companyId: books.company.id },
        select: { storageKey: true },
      });
      const storage = app.get(FileStorageService);
      for (const { storageKey } of files) {
        await storage.remove(storageKey);
      }
    });

    it('keeps the file for the caller, tells of a file of the same content, and attaches it', async () => {
      const first = await upload(PDF);
      const second = await upload(PDF, 'ban-sao.pdf');

      expect(first.status).toBe(201);
      const kept = dataOf(first.body);
      expect(kept).toMatchObject({
        fileName: 'hoá-đơn.pdf',
        byteSize: PDF.length,
        duplicateOf: null,
      });
      expect(second.status).toBe(201);
      expect(dataOf(second.body).duplicateOf).toEqual({
        storedFileId: kept.storedFileId,
        fileName: 'hoá-đơn.pdf',
      });
      await expect(
        app.prisma.storedFile.findUniqueOrThrow({
          where: { id: kept.storedFileId },
          select: { companyId: true, purpose: true, uploadedById: true, contentType: true },
        }),
      ).resolves.toEqual({
        companyId: books.company.id,
        purpose: 'JOURNAL_EVIDENCE',
        uploadedById: books.accountant.userId,
        contentType: 'application/pdf',
      });

      const entry = await save(
        entryOf(books, consultingLines(books), {
          attachments: [
            {
              storedFileId: kept.storedFileId,
              purpose: EJournalAttachmentPurpose.Evidence,
              fileCategory: null,
              note: null,
            },
          ],
        }),
      );
      expect(entry.attachments.map(({ storedFileId }) => storedFileId)).toEqual([
        kept.storedFileId,
      ]);
    });

    it('refuses no file, an empty one and one over 20 MB', async () => {
      const none = await upload(null);
      const empty = await upload(Buffer.alloc(0));
      const large = await upload(Buffer.alloc(JOURNAL_ATTACHMENT_MAX_BYTES + 1, 0x20));

      expect(none.status).toBe(400);
      expect(empty.status).toBe(400);
      expect(large.status).toBe(413);
      expect(await app.prisma.storedFile.count({ where: { companyId: books.company.id } })).toBe(0);
    });

    it('is refused to whoever may only read the journal', async () => {
      const viewer = await registerClerk(app, books.company, CompanyRole.REPORT_VIEWER, [View]);

      expect((await upload(PDF, 'x.pdf', viewer)).status).toBe(403);
    });
  });

  describe('1.5 copy template', () => {
    const copy = (id: string, copyKind: string, clerk?: IClerk) =>
      get(`/journal-entries/${id}/copy-template?copyKind=${copyKind}`, clerk);

    it('fills a new entry from a posted one, on today, with its lines and document type', async () => {
      const lines = consultingLines(books).map((line, index) =>
        index === 2 ? { ...line, dueDate: '2027-02-11' } : line,
      );
      const source = await save(entryOf(books, lines), true);

      const reply = await copy(source.id, EJournalEntryCopyKind.Duplicate);

      expect(reply.status).toBe(200);
      const filled = journalEntryCopySchema.parse(reply.data);
      const today = calendarDateOf(new Date());
      expect(filled).toMatchObject({
        copiedFromEntryId: source.id,
        copyKind: EJournalEntryCopyKind.Duplicate,
        postingDate: today,
        documentDate: today,
        documentType: { id: books.voucherType.id },
        description: 'Chi phí tư vấn tháng 1',
        exchangeRate: '1.000000',
        clearedFields: [],
      });
      expect(
        filled.lines.map(({ lineNo, account, debit, credit, partner }) => [
          lineNo,
          account?.code,
          debit,
          credit,
          partner?.code ?? null,
        ]),
      ).toEqual([
        [1, '6427', 30_000_000, 0, null],
        [2, '133', 3_000_000, 0, null],
        [3, '331', 0, 33_000_000, 'DT00150'],
      ]);
      // The form works it out again on the new date.
      expect(filled.lines[2]?.dueDate).toBeNull();
    });

    it('empties what is no longer in use and names each field (QT-77 a)', async () => {
      const source = await save(entryOf(books, consultingLines(books)), true);
      await app.prisma.partner.update({
        where: { id: books.partners.songHong.id },
        data: { status: 'INACTIVE' },
      });
      await app.prisma.voucherType.update({
        where: { id: books.voucherType.id },
        data: { status: 'INACTIVE' },
      });
      await app.prisma.account.update({
        where: { id: books.accounts.expense.id },
        data: { status: 'INACTIVE' },
      });

      const filled = journalEntryCopySchema.parse(
        (await copy(source.id, EJournalEntryCopyKind.Duplicate)).data,
      );

      expect(filled.documentType).toBeNull();
      expect(filled.lines[0]).toMatchObject({ account: null, debit: 30_000_000 });
      expect(filled.lines[2]?.partner).toBeNull();
      expect(filled.clearedFields).toEqual([
        { lineNo: null, field: 'documentTypeId' },
        { lineNo: 1, field: 'accountId' },
        { lineNo: 3, field: 'partnerId' },
      ]);
    });

    it('leaves out an employee who has resigned since, and names the box (QT-77 a)', async () => {
      const { expense, vat } = books.accounts;
      await app.prisma.account.update({
        where: { id: expense.id },
        data: { requiresEmployee: true },
      });
      const { id: userId } = await createUser(app, { name: 'Test Leaver' });
      await createEmployee(app, userId, books.company.id);
      const employee = await app.prisma.employee.findFirstOrThrow({ where: { userId } });
      const source = await save(
        entryOf(books, [
          lineOf(expense, { debit: 1_000_000 }, { employeeId: employee.id }),
          lineOf(vat, { credit: 1_000_000 }),
        ]),
      );
      const readCopy = async () =>
        journalEntryCopySchema.parse((await copy(source.id, EJournalEntryCopyKind.Duplicate)).data);
      const whileActive = await readCopy();
      await app.prisma.employee.update({
        where: { id: employee.id },
        data: { status: EmployeeStatus.RESIGNED },
      });
      const afterwards = await readCopy();

      expect(whileActive.lines[0]?.employee?.id).toBe(employee.id);
      expect(whileActive.clearedFields).toEqual([]);
      expect(afterwards.lines[0]?.employee).toBeNull();
      expect(afterwards.clearedFields).toEqual([{ lineNo: 1, field: 'employeeId' }]);
    });

    it('makes again only an entry reversed (UC 4.7, 9f), and refuses a bad question', async () => {
      const posted = await save(entryOf(books, consultingLines(books)), true);
      const cancelled = await save(entryOf(books, consultingLines(books)), true);
      await cancel(cancelled.id);
      const reversed = await save(entryOf(books, consultingLines(books)), true);
      await app.prisma.journalEntry.update({
        where: { id: reversed.id },
        data: { status: EJournalEntryStatus.Reversed },
      });

      const redoPosted = await copy(posted.id, EJournalEntryCopyKind.Redo);
      const redoCancelled = await copy(cancelled.id, EJournalEntryCopyKind.Redo);
      const redoReversed = await copy(reversed.id, EJournalEntryCopyKind.Redo);
      const noKind = await get(`/journal-entries/${posted.id}/copy-template`);
      const unknown = await copy(randomUUID(), EJournalEntryCopyKind.Duplicate);
      const notAnId = await copy('BT-2027-00001', EJournalEntryCopyKind.Duplicate);

      expect([redoPosted.status, redoPosted.code]).toEqual([400, EApiErrorCode.ValidationFailed]);
      expect(redoCancelled.status).toBe(400);
      expect(redoReversed.status).toBe(200);
      expect(journalEntryCopySchema.parse(redoReversed.data).copyKind).toBe(
        EJournalEntryCopyKind.Redo,
      );
      expect(noKind.status).toBe(400);
      expect(unknown.status).toBe(404);
      expect(notAnId.status).toBe(400);
    });

    it('is refused to whoever may not write an entry', async () => {
      const source = await save(entryOf(books, consultingLines(books)), true);
      const viewer = await registerClerk(app, books.company, CompanyRole.REPORT_VIEWER, [View]);

      expect((await copy(source.id, EJournalEntryCopyKind.Duplicate, viewer)).status).toBe(403);
    });
  });

  describe('4.2 entries off the books', () => {
    const list = async (query = '', clerk?: IClerk) => {
      const reply = await get(`/journal-entries${query}`, clerk);
      expect(reply.status).toBe(200);
      return listSchema.parse(reply.body);
    };

    it('lists the drafts, then the cancelled entries, and never a posted one', async () => {
      const draft = await save(
        entryOf(books, consultingLines(books), { expectedDocumentNumber: 'PKT-DU-KIEN-07' }),
      );
      await save(entryOf(books, consultingLines(books)), true);
      const cancelled = await save(entryOf(books, consultingLines(books)), true);
      await cancel(cancelled.id);

      const page = await list();

      expect(page.data.map(({ id, status }) => [id, status])).toEqual([
        [draft.id, EJournalEntryStatus.Draft],
        [cancelled.id, EJournalEntryStatus.Cancelled],
      ]);
      expect(page.meta).toEqual({ page: 1, limit: 50, total: 2, totalPages: 1 });
      expect(page.data[0]).toMatchObject({
        entryNumber: null,
        documentNumber: null,
        expectedDocumentNumber: 'PKT-DU-KIEN-07',
        cancelledBy: null,
      });
      expect(page.data[1]).toMatchObject({
        entryNumber: 'BT-2027-00002',
        cancelledBy: { id: books.accountant.userId },
        cancelReason: 'Sai số tiền',
        totalAmount: 33_000_000,
        payrollMasked: false,
      });
    });

    it('puts the newest day of the drafts on top, and the cancelled entries by number', async () => {
      const on = (day: string) =>
        entryOf(books, consultingLines(books), { postingDate: day, documentDate: day });
      const middle = await save(on('2027-01-15'));
      const oldest = await save(on('2027-01-05'));
      const newest = await save(on('2027-02-10'));
      const savedLater = await save(on('2027-01-15'));
      // Numbered as they are posted, whatever their days and whichever is cancelled first.
      const first = await save(on('2027-01-28'), true);
      const second = await save(on('2027-01-03'), true);
      await cancel(second.id);
      await cancel(first.id);

      const page = await list('?fiscalYear=2027');

      expect(page.data.map(({ id }) => id)).toEqual([
        newest.id,
        savedLater.id,
        middle.id,
        oldest.id,
        first.id,
        second.id,
      ]);
    });

    it('filters by status, fiscal year and words, and refuses a status in the books', async () => {
      const draft = await save(
        entryOf(books, consultingLines(books), {
          expectedDocumentNumber: 'PKT-DU-KIEN-07',
          description: 'Thuê văn phòng',
        }),
      );
      const cancelled = await save(entryOf(books, consultingLines(books)), true);
      await cancel(cancelled.id);

      const drafts = await list(`?status=${EJournalEntryStatus.Draft}`);
      const byExpected = await list('?q=du-kien-07');
      const byWords = await list(`?q=${encodeURIComponent('THUE VAN PHONG')}`);
      const nextYear = await list('?fiscalYear=2028');
      const posted = await get(`/journal-entries?status=${EJournalEntryStatus.Posted}`);

      expect(drafts.data.map(({ id }) => id)).toEqual([draft.id]);
      expect(byExpected.data.map(({ id }) => id)).toEqual([draft.id]);
      expect(byWords.data.map(({ id }) => id)).toEqual([draft.id]);
      expect(nextYear.meta.total).toBe(0);
      expect([posted.status, posted.code]).toEqual([400, EApiErrorCode.ValidationFailed]);
    });

    it('E35, R03 (FIN-02 4.4 3b): the drafts of one period, and refuses what is not an id', async () => {
      const january = await save(entryOf(books, consultingLines(books)));
      await save(
        entryOf(books, consultingLines(books), {
          postingDate: '2027-02-10',
          documentDate: '2027-02-10',
        }),
      );

      const ofJanuary = await list(
        `?status=${EJournalEntryStatus.Draft}&periodId=${books.january.id}`,
      );
      const bad = await get('/journal-entries?periodId=2027-01');

      expect(ofJanuary.data.map(({ id }) => id)).toEqual([january.id]);
      expect([bad.status, bad.code]).toEqual([400, EApiErrorCode.ValidationFailed]);
    });

    it('is refused to whoever does not see the journal', async () => {
      const cashier = await registerClerk(app, books.company, CompanyRole.CASHIER, []);

      expect((await get('/journal-entries', cashier)).status).toBe(403);
    });
  });

  describe('4.4 history of an entry', () => {
    it('tells what happened to an entry, newest first, and who did it', async () => {
      const draft = await save(entryOf(books, consultingLines(books)));
      const updated = await api.update(draft.id, {
        ...entryOf(books, consultingLines(books), { description: 'Chi phí tư vấn tháng 1/2027' }),
        version: draft.version,
      });
      expect(updated.status).toBe(200);
      const version = savedJournalEntrySchema.parse(updated.data).entry.version;
      expect((await api.post(draft.id, version)).status).toBe(200);

      const reply = await get(`/journal-entries/${draft.id}/history`);

      expect(reply.status).toBe(200);
      const history = journalHistorySchema.parse(reply.data);
      expect(history.map(({ action }) => action)).toEqual([
        EAuditAction.Post,
        EAuditAction.Update,
        EAuditAction.Create,
      ]);
      expect(history.every(({ actor }) => actor?.id === books.accountant.userId)).toBe(true);
    });

    it('knows no entry of another company, and refuses what is not an id', async () => {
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
      const elsewhere = await app.prisma.$transaction(async (tx) => {
        const entry = await tx.journalEntry.create({
          data: {
            companyId: other.id,
            status: EJournalEntryStatus.Draft,
            kind: EJournalEntryKind.Normal,
            origin: EJournalEntryOrigin.Manual,
            postingDate: toDateColumn('2027-01-12'),
            fiscalYearId: year.id,
            periodId: period.id,
            documentNumberSource: EDocumentNumberSource.System,
            inputMode: EJournalEntryInputMode.Line,
            currencyCode: 'VND',
            totalAmount: 100,
            createdById: books.accountant.userId,
            updatedById: books.accountant.userId,
          },
        });
        await tx.journalEntryLine.createMany({
          data: [
            { accountId: books.accounts.expense.id, debit: 100 },
            { accountId: books.accounts.vat.id, credit: 100 },
          ].map((line, index) => ({
            ...line,
            journalEntryId: entry.id,
            companyId: other.id,
            postingDate: toDateColumn('2027-01-12'),
            lineNo: index + 1,
            contraAccountText: '',
          })),
        });
        return entry;
      });

      expect((await get(`/journal-entries/${elsewhere.id}/history`)).status).toBe(404);
      expect((await get(`/journal-entries/${randomUUID()}/history`)).status).toBe(404);
      expect((await get('/journal-entries/abc/history')).status).toBe(400);
    });

    it('lets whoever sees the journal read it', async () => {
      const draft = await save(entryOf(books, consultingLines(books)));
      const viewer = await registerClerk(app, books.company, CompanyRole.REPORT_VIEWER, [View]);
      const cashier = await registerClerk(app, books.company, CompanyRole.CASHIER, [Create]);

      const read = await get(`/journal-entries/${draft.id}/history`, viewer);

      expect(read.status).toBe(200);
      expect(journalHistorySchema.parse(read.data).map(({ action }) => action)).toEqual([
        EAuditAction.Create,
      ]);
      expect((await get(`/journal-entries/${draft.id}/history`, cashier)).status).toBe(403);
    });
  });

  it('keeps `GET /journal-entries/:id` for an entry', async () => {
    const draft = await save(
      entryOf(books, [
        lineOf(books.accounts.expense, { debit: 5 }),
        lineOf(books.accounts.vat, { credit: 5 }),
      ]),
    );

    expect((await api.read(draft.id)).status).toBe(200);
  });
});
