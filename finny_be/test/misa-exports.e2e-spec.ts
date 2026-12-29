import { randomUUID } from 'node:crypto';
import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EDocumentNumberSource,
  EExchangeRateType,
  EJournalEntryStatus,
  EMisaChoiceStatus,
  EMisaExportBlockerCode,
  EMisaExportNoticeCode,
  EMisaExportSheet,
  EPermissionAction,
  EStoredFilePurpose,
  IJournalEntry,
  IJournalEntryLineInput,
  IMisaExport,
  IMisaExportInput,
} from '@finny/shared';
import { Account, CompanyRole, Prisma } from '@prisma/client';
import { toDateColumn } from '../src/database/date-column';
import { FileStorageService } from '../src/storage/file-storage.service';
import { allow, createCompany, grantRole } from './support/actors';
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
  registerClerk,
  storeEvidence,
} from './support/journal-books';
import { savedJournalEntrySchema } from './support/journal-schemas';
import { mergeThroughSuggestion } from './support/merge';
import { misaClosingApi } from './support/misa-closings';
import {
  addMisaRule,
  dropMisaAccounts,
  misaApi,
  misaBlockedSchema,
  misaExportCheckSchema,
  misaExportSchema,
  misaNewPartnersSchema,
} from './support/misa-exports';
import { editOf, misaEntryDetailSchema, misaVersionApi, readOf } from './support/misa-version';

const { View, Create, Update, Delete, Post, AmendPosted, Export } = EPermissionAction;
const { Fin02 } = EAuditModule;
const { AccountRuleMissing, AccountMappingUnconfirmed, NoEntries, NothingNew } =
  EMisaExportBlockerCode;

const MAIN = 'Chứng từ nghiệp vụ khác';
const COMPARISON = 'Thay đổi so với lần xuất trước';
/** The columns of the first sheet the tests read, by position. */
const COLUMN = {
  documentNumber: 2,
  description: 4,
  debit: 5,
  credit: 6,
  amount: 7,
  currency: 8,
  foreignAmount: 9,
  exchangeRate: 10,
  debitParty: 11,
  creditParty: 12,
  entryNumber: 13,
  firstExport: 14,
};

const day = (text: string): Date => toDateColumn(text);

/**
 * FIN-13 routes 4.9 to 4.12 (UC 4.7 step 11, FIN-02 QT-89): the entries of a period closed in the
 * MISA version as a file for MISA, exported again after corrections, by several people, while the
 * books move.
 */
describe('Export of the general journal to MISA (e2e)', () => {
  let app: ITestApp;
  let catalogues: IJournalCatalogues;
  let books: IJournalBooks;
  /** Holds every cell: posts, amends, cancels, closes and exports. */
  let chief: IClerk;
  let chiefMisa: ReturnType<typeof misaApi>;
  let january: IMisaExportInput;

  /** Posts an entry through "Lưu và ghi sổ". */
  const post = async (
    lines: IJournalEntryLineInput[],
    over: Parameters<typeof entryOf>[2] = {},
  ): Promise<IJournalEntry> => {
    const date = over.postingDate ?? '2027-01-12';
    const reply = await journalApi(app.api, chief).create({
      ...entryOf(books, lines, { documentDate: date, ...over }),
      post: true,
    });
    const saved = reply.status === 201 ? savedJournalEntrySchema.parse(reply.data) : null;
    if (saved?.postResult?.posted !== true) {
      throw new Error(`not posted (${reply.status}): ${JSON.stringify(reply.body)}`);
    }
    return saved.entry;
  };

  const correct = async (path: string, body: object): Promise<void> => {
    const reply = await app.api.post(`/journal-entries/${path}`, {
      token: chief.token,
      companyId: chief.companyId,
      body,
      headers: { 'Idempotency-Key': randomUUID() },
    });
    if (reply.status >= 300) {
      throw new Error(`not corrected (${reply.status}): ${JSON.stringify(reply.body)}`);
    }
  };
  const amend = (entry: IJournalEntry, lines: IJournalEntryLineInput[], over: object = {}) =>
    correct(`${entry.id}/amend`, {
      version: entry.version,
      reason: 'Hóa đơn thực tế',
      entry: {
        postingDate: entry.postingDate,
        documentDate: entry.documentDate,
        description: entry.description,
        currencyCode: entry.currencyCode,
        templateId: null,
        inputMode: entry.inputMode,
        lines: lines.map((line, index) => ({ ...line, id: entry.lines[index]?.id })),
        attachments: [],
        cashFlowOverrides: [],
        ...over,
      },
    });
  const cancel = (entry: Pick<IJournalEntry, 'id' | 'version'>) =>
    correct(`${entry.id}/cancel`, { version: entry.version, reason: 'Ghi nhầm' });
  const reverse = async (entry: Pick<IJournalEntry, 'id' | 'version'>) => {
    const basis = await storeEvidence(app, books.company.id, chief.userId);
    await correct(`${entry.id}/reversal`, {
      version: entry.version,
      postingDate: '2027-01-25',
      reversalBasis: 'Biên bản đối chiếu công nợ số 12',
      basisFileIds: [basis.id],
    });
  };
  /** The reversal of the entry in force. */
  const readReversal = (entry: Pick<IJournalEntry, 'id'>) =>
    app.prisma.journalEntry.findFirstOrThrow({
      where: { reversesEntryId: entry.id, status: EJournalEntryStatus.Posted },
      select: { id: true, version: true, entryNumber: true },
    });
  /** Cancels the reversal of the entry, then reverses the entry again. */
  const reverseAgain = async (entry: Pick<IJournalEntry, 'id'>) => {
    const cancelled = await readReversal(entry);
    await cancel(cancelled);
    await reverse(
      await app.prisma.journalEntry.findUniqueOrThrow({
        where: { id: entry.id },
        select: { id: true, version: true },
      }),
    );
    return { cancelled, made: await readReversal(entry) };
  };

  const addAccount = (code: string, over: Partial<Prisma.AccountUncheckedCreateInput> = {}) =>
    app.prisma.account.create({
      data: {
        code,
        name: `Tài khoản ${code}`,
        level: 1,
        type: 'ASSET',
        balanceNature: 'DEBIT',
        ...over,
      },
    });

  /** Nợ 6427 / Có 331 Sông Hồng, of `amount`. */
  const serviceLines = (amount: number, over: Partial<IJournalEntryLineInput> = {}) => [
    lineOf(books.accounts.expense, { debit: amount }, over),
    lineOf(books.accounts.payable, { credit: amount }, { partnerId: books.partners.songHong.id }),
  ];
  const against = (account: Account, amount: number) => [
    lineOf(account, { debit: amount }),
    lineOf(books.accounts.vat, { credit: amount }),
  ];

  /** "Chốt version MISA" of January, or of the period given: every entry but those left open. */
  const closeAll = (periodId: string = books.january.id, leftOpenIds: readonly string[] = []) =>
    misaClosingApi(app, chief).closePeriod(periodId, leftOpenIds);
  /** Changes the entry in the MISA version, where it is then open again. */
  const editInMisa = async (
    entry: IJournalEntry,
    over: Parameters<typeof editOf>[1],
  ): Promise<void> => {
    const version = misaVersionApi(app, chief);
    const detail = misaEntryDetailSchema.parse((await version.read(entry.id)).data);
    expect((await version.edit(entry.id, editOf(detail, over))).status).toBe(200);
  };

  const exportAs = async (
    clerk: IClerk,
    input: IMisaExportInput = january,
    key?: string,
  ): Promise<IMisaExport> => {
    const reply = await misaApi(app, clerk).create(input, key);
    if (reply.status !== 201) {
      throw new Error(`not exported (${reply.status}): ${JSON.stringify(reply.body)}`);
    }
    return misaExportSchema.parse(reply.data);
  };
  const check = async (input: IMisaExportInput = january, clerk = chief) => {
    const reply = await misaApi(app, clerk).check(input);
    expect(reply.status).toBe(200);
    return misaExportCheckSchema.parse(reply.data);
  };
  const readFile = async (made: IMisaExport, clerk = chief) => {
    const sheets = await misaApi(app, clerk).readFile(made.id);
    const sheetOf = (name: string) => sheets.find(({ sheet }) => sheet === name);
    return {
      names: sheets.map(({ sheet }) => sheet),
      header: sheetOf(MAIN)?.header ?? [],
      main: sheetOf(MAIN)?.rows ?? [],
      /** Number and label of each row; `undefined` without the sheet. */
      comparison: sheetOf(COMPARISON)?.rows.map((row) => [row[0], row[2]]),
    };
  };
  const flaggedIds = async (): Promise<string[]> => {
    const rows = await app.prisma.journalEntry.findMany({
      where: { companyId: books.company.id, needsMisaReexport: true },
      select: { id: true },
    });
    return rows.map(({ id }) => id).sort();
  };
  const countFiles = () =>
    app.prisma.storedFile.count({ where: { purpose: EStoredFilePurpose.MisaExport } });
  const auditLines = () =>
    app.prisma.auditLog.findMany({
      where: { objectType: EAuditObjectType.MisaExport },
      orderBy: { seq: 'asc' },
      select: { action: true, module: true, objectId: true, companyId: true, actorId: true },
    });

  /** Runs `meanwhile` after the books were read, while the file of the next export is being saved. */
  const duringNextExport = (meanwhile: () => Promise<unknown>): string[] => {
    const storage = app.get(FileStorageService);
    const save = storage.save.bind(storage);
    const keys: string[] = [];
    jest.spyOn(storage, 'save').mockImplementationOnce(async (bytes, folder) => {
      await meanwhile();
      const key = await save(bytes, folder);
      keys.push(key);
      return key;
    });
    return keys;
  };

  beforeAll(async () => {
    app = await startApp();
    catalogues = await addJournalCatalogues(app);
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    await dropMisaAccounts(app);
    books = await openJournalBooks(app, catalogues);
    chief = await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, [
      View,
      Create,
      Update,
      Delete,
      Post,
      AmendPosted,
    ]);
    await allow(app, CompanyRole.CHIEF_ACCOUNTANT, [
      [Fin02, View],
      [Fin02, Export],
    ]);
    chiefMisa = misaApi(app, chief);
    january = { periodId: books.january.id, onlyNew: false };
    await addMisaRule(app, books.accounts.expense, '6422');
    await addMisaRule(app, books.accounts.vat, '1331');
    await addMisaRule(app, books.accounts.payable, '331');
    await addMisaRule(app, books.accounts.bank, '1121');
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await dropMisaAccounts(app);
    await dropJournalCatalogues(app, catalogues);
    await app.close();
  });

  describe('4.10 the first export of a period', () => {
    it('gives the example of QT-89: 20 closed entries, the one on 243 as any other', async () => {
      const deferredTax = await addAccount('243');
      await addMisaRule(app, deferredTax, null);
      const first = await post(consultingLines(books), { documentDate: '2027-01-10' });
      for (let count = 0; count < 18; count += 1) {
        await post(serviceLines(1_000_000 + count));
      }
      const last = await post(against(deferredTax, 5_000_000), {
        postingDate: '2027-01-31',
        description: 'Tài sản thuế hoãn lại',
      });
      await closeAll();
      // Posted after the closing: not for this file.
      await post(serviceLines(9_000_000));

      // One entry of three lines and nineteen of two: 21 rows, a debit against a credit on each.
      expect(await check()).toEqual({ entryCount: 20, lineCount: 41, blockers: [], notices: [] });
      expect(await countFiles()).toBe(0);
      const made = await exportAs(chief);

      expect(made).toMatchObject({
        exportNo: 1,
        periodId: books.january.id,
        onlyNew: false,
        entryCount: 20,
        lineCount: 41,
        manualEntryCount: 0,
        exportedBy: { id: chief.userId },
      });
      expect(made.fileName).toMatch(
        new RegExp(`^${books.company.code}-01-2027-\\d{8}-\\d{4}\\.xlsx$`),
      );
      const { names, main } = await readFile(made);
      expect(names).toEqual([MAIN]);
      expect(main).toHaveLength(21);
      expect(new Set(main.map((row) => row[COLUMN.entryNumber])).size).toBe(20);
      // A number, a day and a code are what they are, not texts that look like them.
      expect(main.slice(0, 2)).toEqual([
        [
          day('2027-01-12'),
          day('2027-01-10'),
          'PKT-2027-00001',
          'Chi phí tư vấn tháng 1',
          'Chi phí tư vấn tháng 1',
          '6427',
          '331',
          30_000_000,
          'VND',
          null,
          null,
          null,
          'DT00150',
          first.entryNumber,
          null,
        ],
        [
          day('2027-01-12'),
          day('2027-01-10'),
          'PKT-2027-00001',
          'Chi phí tư vấn tháng 1',
          'Chi phí tư vấn tháng 1',
          '133',
          '331',
          3_000_000,
          'VND',
          null,
          null,
          null,
          'DT00150',
          first.entryNumber,
          null,
        ],
      ]);
      // The accounts are those of Finny, whatever the mapping says of them.
      expect(main.at(-1)).toEqual([
        day('2027-01-31'),
        day('2027-01-31'),
        last.documentNumber,
        'Tài sản thuế hoãn lại',
        'Tài sản thuế hoãn lại',
        '243',
        '133',
        5_000_000,
        'VND',
        null,
        null,
        null,
        null,
        last.entryNumber,
        null,
      ]);

      const kept = await app.prisma.misaExport.findUniqueOrThrow({
        where: { id: made.id },
        select: {
          storedFile: { select: { purpose: true, companyId: true, attachedAt: true } },
          rules: { select: { ruleId: true } },
          entries: { select: { sheet: true } },
        },
      });
      expect(kept.storedFile).toEqual({
        purpose: EStoredFilePurpose.MisaExport,
        companyId: books.company.id,
        attachedAt: new Date(made.exportedAt),
      });
      expect(kept.entries).toHaveLength(20);
      expect(new Set(kept.entries.map(({ sheet }) => sheet))).toEqual(
        new Set([EMisaExportSheet.Main]),
      );
      // No rule gives an account any more: none is used.
      expect(kept.rules).toEqual([]);
      expect(
        await app.prisma.misaMappingRule.count({ where: { firstUsedAt: { not: null } } }),
      ).toBe(0);
      // One line for the export; the file the screen fetches at once adds none.
      expect(await auditLines()).toEqual([
        {
          action: EAuditAction.Export,
          module: EAuditModule.Fin13,
          objectId: made.id,
          companyId: books.company.id,
          actorId: chief.userId,
        },
      ]);
    });

    it('gives an entry as the MISA version has it, and none left open there', async () => {
      const edited = await post(serviceLines(1_000_000));
      const left = await post(serviceLines(2_000_000));
      const [expense, payable] = edited.lines;
      await editInMisa(edited, {
        postingDate: '2027-01-20',
        documentDate: '2027-01-19',
        documentNumber: 'HD-0001234',
        description: 'Theo MISA',
        lines: [
          lineOf(books.accounts.vat, { debit: 1_500_000 }, { id: expense?.id }),
          lineOf(
            books.accounts.payable,
            { credit: 1_500_000 },
            { id: payable?.id, partnerId: books.partners.minhAn.id },
          ),
        ],
      });
      await closeAll(books.january.id, [left.id]);

      const { main } = await readFile(await exportAs(chief));

      expect(main).toEqual([
        [
          day('2027-01-20'),
          day('2027-01-19'),
          'HD-0001234',
          'Theo MISA',
          'Theo MISA',
          '133',
          '331',
          1_500_000,
          'VND',
          null,
          null,
          null,
          books.partners.minhAn.code,
          edited.entryNumber,
          null,
        ],
      ]);
    });

    it('writes the partner a merged one went into, and no words that a program runs (QT-89 c, p)', async () => {
      await post(serviceLines(1_000_000, { description: '=HYPERLINK("http://x")' }), {
        documentNumberSource: EDocumentNumberSource.Manual,
        documentNumber: '-HD 12',
        description: '+Phí tư vấn',
      });
      await app.prisma.partner.update({
        where: { id: books.partners.songHong.id },
        data: { status: 'MERGED', mergedIntoId: books.partners.minhAn.id },
      });
      await closeAll();

      const { main } = await readFile(await exportAs(chief));

      expect(main).toHaveLength(1);
      expect(main[0]?.slice(2, 5)).toEqual(['-HD 12', "'+Phí tư vấn", '\'=HYPERLINK("http://x")']);
      expect(main[0]?.[COLUMN.creditParty]).toBe(books.partners.minhAn.code);
    });

    it('writes the last partner kept when one merge follows another (QT-37)', async () => {
      const { songHong, minhAn } = books.partners;
      const last = await app.prisma.partner.create({
        data: {
          code: 'DT00125',
          name: 'Công ty Hải Vân',
          isSupplier: true,
          createdById: chief.userId,
          updatedById: chief.userId,
        },
      });
      await post(serviceLines(1_000_000));
      await mergeThroughSuggestion(app, minhAn, songHong);
      await post([
        lineOf(books.accounts.expense, { debit: 2_000_000 }),
        lineOf(books.accounts.payable, { credit: 2_000_000 }, { partnerId: minhAn.id }),
      ]);
      await mergeThroughSuggestion(app, last, minhAn);
      await closeAll();

      const { main } = await readFile(await exportAs(chief));

      expect(main.map((row) => row[COLUMN.creditParty])).toEqual([last.code, last.code]);
    });

    it('gives the number of the paper whole, and the one of Finny after the columns of MISA', async () => {
      const documentNumber = '1C27TSH-00001234/HDDT-SONGHONG-2027';
      expect(documentNumber).toHaveLength(35);
      const typed = await post(serviceLines(1_000_000), {
        documentNumberSource: EDocumentNumberSource.Manual,
        documentNumber,
      });
      const numbered = await post(serviceLines(2_000_000));
      await closeAll();

      const { main } = await readFile(await exportAs(chief));

      expect(main.map((row) => [row[COLUMN.documentNumber], row[COLUMN.entryNumber]])).toEqual([
        [documentNumber, typed.entryNumber],
        ['PKT-2027-00001', numbered.entryNumber],
      ]);
    });

    it('names the employee of a line, and of a line with a partner too whom its account is kept for', async () => {
      const department = await app.prisma.department.create({
        data: { companyId: books.company.id, code: 'KT', name: 'Kế toán' },
      });
      const { id: employeeId } = await app.prisma.employee.create({
        data: {
          companyId: books.company.id,
          code: 'NV001',
          fullName: 'Trần Lan',
          departmentId: department.id,
          status: 'ACTIVE',
        },
      });
      const advance = await addAccount('141', { requiresEmployee: true, tracksPartner: true });
      const claim = await addAccount('1388', { tracksPartner: true });
      await addMisaRule(app, advance, '141');
      await addMisaRule(app, claim, '1388');
      const { songHong, minhAn } = books.partners;
      const both = { employeeId, partnerId: minhAn.id };
      await post([
        lineOf(advance, { debit: 3_000_000 }, both),
        lineOf(claim, { debit: 2_000_000 }, both),
        lineOf(books.accounts.expense, { debit: 1_000_000 }, { employeeId }),
        lineOf(books.accounts.payable, { credit: 6_000_000 }, { partnerId: songHong.id }),
      ]);
      await closeAll();

      const { main } = await readFile(await exportAs(chief));

      expect(
        main.map((row) => [row[COLUMN.debit], row[COLUMN.debitParty], row[COLUMN.creditParty]]),
      ).toEqual([
        ['141', 'NV001', songHong.code],
        ['1388', minhAn.code, songHong.code],
        ['6427', 'NV001', songHong.code],
      ]);
    });

    it('gives the dollars of a row and their rate, and none to the exchange difference', async () => {
      const { account: dollarBank, fundSourceId } = await openDollarBank(app, {
        companyId: books.company.id,
        bankId: catalogues.bankId,
        custodianUserId: chief.userId,
      });
      const payable = await app.prisma.account.update({
        where: { id: books.accounts.payable.id },
        data: { tracksForeignCurrency: true },
      });
      const loss = await addAccount('635', { type: 'EXPENSE' });
      const gain = await addAccount('515', { type: 'REVENUE' });
      await addMisaRule(app, dollarBank, '1122');
      await addMisaRule(app, loss, '635');
      await addMisaRule(app, gain, '515');
      const dollars = (foreignAmount: string) => ({
        foreignAmount,
        rateType: EExchangeRateType.Actual,
      });
      const { songHong, minhAn } = books.partners;
      const owed = (foreignAmount: string, partnerId = songHong.id) => ({
        partnerId,
        ...dollars(foreignAmount),
      });
      await post(
        [
          lineOf(books.accounts.expense, { debit: 10_000_000 }),
          lineOf(books.accounts.vat, { debit: 1_000_000 }),
          lineOf(payable, { credit: 11_000_000 }, owed('440')),
        ],
        { currencyCode: 'USD' },
      );
      // The bank takes 2 USD for itself, and pays at another rate than the debt was booked at.
      await post(
        [
          lineOf(payable, { debit: 25_000_000 }, owed('1000')),
          lineOf(loss, { debit: 480_000 }),
          lineOf(books.accounts.expense, { debit: 50_960 }),
          lineOf(dollarBank, { credit: 25_530_960 }, { fundSourceId, ...dollars('1002') }),
        ],
        { currencyCode: 'USD' },
      );
      // Two debts, booked at a rate each, paid at once at a lower one.
      await post(
        [
          lineOf(payable, { debit: 25_200_000 }, owed('1000')),
          lineOf(payable, { debit: 12_700_000 }, owed('500', minhAn.id)),
          lineOf(dollarBank, { credit: 37_500_000 }, { fundSourceId, ...dollars('1500') }),
          lineOf(gain, { credit: 400_000 }),
        ],
        { currencyCode: 'USD' },
      );
      const edited = await post(serviceLines(1_000_000));
      await editInMisa(edited, {
        currencyCode: 'USD',
        lines: [
          lineOf(payable, { debit: 7_644_100 }, { id: edited.lines[0]?.id, ...owed('300') }),
          lineOf(
            dollarBank,
            { credit: 7_644_100 },
            { id: edited.lines[1]?.id, fundSourceId, ...dollars('300') },
          ),
        ],
      });
      await post(serviceLines(2_000_000));
      await closeAll();

      const { header, main } = await readFile(await exportAs(chief));

      expect(header.slice(COLUMN.amount, COLUMN.debitParty)).toEqual([
        'Số tiền',
        'Loại tiền',
        'Số tiền nguyên tệ',
        'Tỷ giá',
      ]);
      expect(main.map((row) => row.slice(COLUMN.debit, COLUMN.debitParty))).toEqual([
        ['6427', '331', 10_000_000, 'USD', 400, 25_000],
        ['133', '331', 1_000_000, 'USD', 40, 25_000],
        ['331', '1122', 25_000_000, 'USD', 1000, 25_000],
        ['635', '1122', 480_000, 'USD', null, null],
        ['6427', '1122', 50_960, 'USD', 2, 25_480],
        ['331', '1122', 25_000_000, 'USD', 1000, 25_000],
        ['331', '515', 200_000, 'USD', null, null],
        ['331', '1122', 12_500_000, 'USD', 500, 25_000],
        ['331', '515', 200_000, 'USD', null, null],
        ['331', '1122', 7_644_100, 'USD', 300, 25_480.333333],
        ['6427', '331', 2_000_000, 'VND', null, null],
      ]);
    });

    it('only warns about a catch-up period (11e)', async () => {
      const year = await app.prisma.fiscalYear.create({
        data: {
          companyId: books.company.id,
          year: 2026,
          startDate: day('2026-01-01'),
          endDate: day('2026-12-31'),
        },
      });
      const december = await app.prisma.accountingPeriod.create({
        data: {
          companyId: books.company.id,
          fiscalYearId: year.id,
          number: 12,
          startDate: day('2026-12-01'),
          endDate: day('2026-12-31'),
        },
      });
      // No rule numbers the vouchers of 2026: theirs are typed.
      await post(serviceLines(1_000_000), {
        postingDate: '2026-12-15',
        documentNumberSource: EDocumentNumberSource.Manual,
        documentNumber: 'PKT-12-2026',
      });
      await closeAll(december.id);
      const input = { periodId: december.id, onlyNew: false };

      expect(await check(input)).toEqual({
        entryCount: 1,
        lineCount: 2,
        blockers: [],
        notices: [{ code: EMisaExportNoticeCode.CatchUpPeriod }],
      });
      expect((await exportAs(chief, input)).exportNo).toBe(1);
    });
  });

  describe('the reminder of new partners (UC 4.7 step 11, QT-89)', () => {
    /** The first moment of 01/01/2027 in Viet Nam, and the one before. */
    const JANUARY = '2026-12-31T17:00:00.000Z';
    const BEFORE_JANUARY = '2026-12-31T16:59:59.999Z';

    const setAdded = ({ id }: { id: string }, createdAt: string) =>
      app.prisma.partner.update({ where: { id }, data: { createdAt } });
    const linesOf = ({ id }: { id: string }) => [
      lineOf(books.accounts.expense, { debit: 1_000_000 }),
      lineOf(books.accounts.payable, { credit: 1_000_000 }, { partnerId: id }),
    ];
    const isReminded = async (periodId = books.january.id, clerk = chief): Promise<boolean> => {
      const reply = await misaApi(app, clerk).findNewPartners(periodId);
      expect(reply.status).toBe(200);
      return misaNewPartnersSchema.parse(reply.data).hasNewPartners;
    };

    beforeEach(async () => {
      await setAdded(books.partners.songHong, BEFORE_JANUARY);
      await setAdded(books.partners.minhAn, '2027-01-15T03:00:00.000Z');
    });

    it('is due to a partner added since the period began that an entry of it names', async () => {
      const { songHong, minhAn } = books.partners;
      await post(linesOf(songHong), { postingDate: '2027-01-31' });
      // Added in January, and on no entry of January.
      await post(linesOf(minhAn), { postingDate: '2027-02-01' });
      expect(await isReminded()).toBe(false);
      expect(await isReminded(books.february.id)).toBe(false);

      // Added after the period, for an entry of its last day, not closed yet.
      await setAdded(minhAn, '2027-02-05T03:00:00.000Z');
      const entry = await post(linesOf(minhAn), { postingDate: '2027-01-31' });
      expect(await isReminded()).toBe(true);
      expect(await isReminded(books.february.id)).toBe(true);
      await setAdded(minhAn, JANUARY);
      expect(await isReminded()).toBe(true);
      await setAdded(minhAn, BEFORE_JANUARY);
      expect(await isReminded()).toBe(false);

      await setAdded(minhAn, JANUARY);
      await closeAll();
      expect(await isReminded()).toBe(true);
      await cancel(entry);
      expect(await isReminded()).toBe(false);
    });

    it('goes by the partner an entry has in the MISA version', async () => {
      const { songHong, minhAn } = books.partners;
      const entry = await post(linesOf(minhAn));
      const [expense, payable] = entry.lines;
      const editPartner = ({ id }: { id: string }) =>
        editInMisa(entry, {
          lines: [
            lineOf(books.accounts.expense, { debit: 1_000_000 }, { id: expense?.id }),
            lineOf(
              books.accounts.payable,
              { credit: 1_000_000 },
              { id: payable?.id, partnerId: id },
            ),
          ],
        });
      expect(await isReminded()).toBe(true);

      await editPartner(songHong);
      expect(await isReminded()).toBe(false);
      await setAdded(songHong, JANUARY);
      await setAdded(minhAn, BEFORE_JANUARY);
      expect(await isReminded()).toBe(true);
    });

    it('takes a merged partner for the one kept, whose code the file gives', async () => {
      const { songHong, minhAn } = books.partners;
      const merge = (merged: { id: string }, kept: { id: string } | null) =>
        app.prisma.partner.update({
          where: { id: merged.id },
          data: { status: kept ? 'MERGED' : 'ACTIVE', mergedIntoId: kept?.id ?? null },
        });
      await post(linesOf(minhAn));
      await merge(minhAn, songHong);
      expect(await isReminded()).toBe(false);

      await merge(minhAn, null);
      await cancel(await post(linesOf(minhAn)));
      await setAdded(minhAn, BEFORE_JANUARY);
      expect(await isReminded()).toBe(false);
      await setAdded(songHong, JANUARY);
      await merge(minhAn, songHong);
      expect(await isReminded()).toBe(true);
    });

    it('is about the books of the working company', async () => {
      await post(linesOf(books.partners.minhAn));
      const other = await createCompany(app);
      const clerk = await registerClerk(app, other, CompanyRole.CHIEF_ACCOUNTANT, [View]);
      const year = await app.prisma.fiscalYear.create({
        data: {
          companyId: other.id,
          year: 2027,
          startDate: day('2027-01-01'),
          endDate: day('2027-12-31'),
        },
      });
      const theirs = await app.prisma.accountingPeriod.create({
        data: {
          companyId: other.id,
          fiscalYearId: year.id,
          number: 1,
          startDate: day('2027-01-01'),
          endDate: day('2027-01-31'),
        },
      });

      expect(await isReminded()).toBe(true);
      expect(await isReminded(theirs.id, clerk)).toBe(false);
      expect(await misaApi(app, clerk).findNewPartners(books.january.id)).toMatchObject({
        status: 400,
        code: EApiErrorCode.ValidationFailed,
      });
    });
  });

  describe('what stops an export', () => {
    const expectRefused = async (input: IMisaExportInput, code: string) => {
      const reply = await chiefMisa.create(input);
      expect(reply).toMatchObject({ status: 422, code });
      expect(await countFiles()).toBe(await app.prisma.misaExport.count());
      return reply;
    };

    it('11a: a period with nothing closed: a draft, a cancelled entry, one left open', async () => {
      await journalApi(app.api, chief).create(entryOf(books, consultingLines(books)));
      const cancelled = await post(consultingLines(books));
      const left = await post(consultingLines(books));
      await closeAll(books.january.id, [left.id]);
      await cancel(cancelled);

      const found = await check();

      expect(found).toEqual({
        entryCount: 0,
        lineCount: 0,
        blockers: [{ code: NoEntries, accountCode: null, postingDate: null }],
        notices: [],
      });
      await expectRefused(january, EApiErrorCode.MisaExportNothingToExport);
    });

    it('11c: every account of the closed entries not settled, once, by what it waits for', async () => {
      const accrued = await addAccount('3386');
      const investment = await addAccount('221');
      const ended = await addAccount('344');
      // One without a rule of its own goes by those of the account above it.
      const child = await addAccount('64278', { parentId: books.accounts.expense.id, level: 2 });
      await addMisaRule(app, accrued, '3386', { choiceStatus: EMisaChoiceStatus.NotChosen });
      // UC 4.6 acceptance test 1: a condition alone is no default.
      await addMisaRule(app, investment, '221', { isDefault: false, currencyCode: 'VND' });
      await addMisaRule(app, ended, '344', { effectiveTo: day('2027-01-14') });
      await post(against(accrued, 1_000_000));
      await post(against(accrued, 2_000_000));
      await post(against(investment, 1_000_000), { postingDate: '2027-01-20' });
      await post(against(investment, 1_000_000), { postingDate: '2027-01-15' });
      await post(against(ended, 1_000_000), { postingDate: '2027-01-14' });
      await post(against(ended, 1_000_000), { postingDate: '2027-01-15' });
      await post(against(child, 1_000_000));
      await closeAll();
      await post(against(await addAccount('335'), 1_000_000));
      const blockers = [
        { code: AccountRuleMissing, accountCode: '221', postingDate: '2027-01-15' },
        { code: AccountMappingUnconfirmed, accountCode: '3386', postingDate: null },
        { code: AccountRuleMissing, accountCode: '344', postingDate: '2027-01-15' },
      ];

      expect((await check()).blockers).toEqual(blockers);
      const reply = await expectRefused(january, EApiErrorCode.MisaExportBlocked);
      expect(misaBlockedSchema.parse(reply.body).details).toEqual(blockers);
      expect(await app.prisma.misaExport.count()).toBe(0);
    });

    it('11d: only new entries asked for, and none of the closed ones is', async () => {
      await post(serviceLines(1_000_000));
      await closeAll();
      await exportAs(chief);
      const added = await post(serviceLines(2_000_000));
      const onlyNew = { ...january, onlyNew: true };

      expect((await check(onlyNew)).blockers).toEqual([
        { code: NothingNew, accountCode: null, postingDate: null },
      ]);
      await expectRefused(onlyNew, EApiErrorCode.MisaExportNothingNew);

      await closeAll();
      const made = await exportAs(chief, onlyNew);
      expect(made).toMatchObject({ exportNo: 2, onlyNew: true, entryCount: 1, lineCount: 2 });
      const { main, comparison } = await readFile(made);
      expect(main.map((row) => row[COLUMN.entryNumber])).toEqual([added.entryNumber]);
      expect(comparison).toEqual([[added.entryNumber, 'Mới']]);
    });

    it('a period, and an export, of another company', async () => {
      await post(serviceLines(1_000_000));
      await closeAll();
      const made = await exportAs(chief);
      const other = await createCompany(app);
      const elsewhere = misaApi(
        app,
        await registerClerk(app, other, CompanyRole.CHIEF_ACCOUNTANT, [View]),
      );

      expect(await elsewhere.check(january)).toMatchObject({
        status: 400,
        code: EApiErrorCode.ValidationFailed,
      });
      expect((await elsewhere.create(january)).status).toBe(400);
      expect((await elsewhere.download(made.id)).status).toBe(404);
      expect((await elsewhere.list()).data).toEqual([]);
    });
  });

  describe('exporting a period again', () => {
    it('tells what changed since, gives the entries as they are now and takes the label away', async () => {
      const kept = await post(serviceLines(1_000_000));
      const amended = await post(serviceLines(2_000_000));
      const cancelled = await post(serviceLines(3_000_000));
      const reversed = await post(serviceLines(4_000_000));
      await closeAll();
      await exportAs(chief);
      await amend(amended, serviceLines(2_500_000));
      await cancel(cancelled);
      await reverse(reversed);
      const added = await post(serviceLines(5_000_000));
      expect(await flaggedIds()).toEqual([amended.id, cancelled.id].sort());
      await closeAll();
      const readLastChanges = () =>
        app.prisma.journalEntry.findMany({
          orderBy: { id: 'asc' },
          select: { id: true, updatedAt: true },
        });
      const lastChanges = await readLastChanges();

      const made = await exportAs(chief);

      const reversal = await app.prisma.journalEntry.findFirstOrThrow({
        where: { reversesEntryId: reversed.id },
        select: { entryNumber: true },
      });
      const { names, main, comparison } = await readFile(made);
      expect(names).toEqual([MAIN, COMPARISON]);
      expect(
        main.map((row) => [row[COLUMN.entryNumber], row[COLUMN.amount], row[COLUMN.firstExport]]),
      ).toEqual([
        [kept.entryNumber, 1_000_000, 1],
        [amended.entryNumber, 2_500_000, 1],
        [reversed.entryNumber, 4_000_000, 1],
        [added.entryNumber, 5_000_000, null],
        [reversal.entryNumber, 4_000_000, null],
      ]);
      expect(comparison).toEqual([
        [amended.entryNumber, 'Đã sửa (Cần xuất lại)'],
        [cancelled.entryNumber, 'Đã hủy'],
        [reversed.entryNumber, 'Đã đảo'],
        [added.entryNumber, 'Mới'],
        [reversal.entryNumber, 'Mới'],
      ]);
      expect(await flaggedIds()).toEqual([]);
      // Nobody changed an entry: "changed by … at …" (UC 4.5 4b) keeps the moment someone did.
      expect(await readLastChanges()).toEqual(lastChanges);
      expect(
        await app.prisma.misaExportEntry.findUniqueOrThrow({
          where: {
            misaExportId_journalEntryId: { misaExportId: made.id, journalEntryId: cancelled.id },
          },
          select: { sheet: true, statusAtExport: true },
        }),
      ).toEqual({
        sheet: EMisaExportSheet.CompareOnly,
        statusAtExport: EJournalEntryStatus.Cancelled,
      });

      // Nothing changed since: the sheet stays, empty.
      expect((await readFile(await exportAs(chief))).comparison).toEqual([]);
    });

    it('lists a reversal cancelled since, if MISA has it, and the one made in its place', async () => {
      const reversed = await post(serviceLines(1_000_000));
      const kept = await post(serviceLines(2_000_000));
      await reverse(reversed);
      await closeAll();
      await exportAs(chief);
      const known = await reverseAgain(reversed);
      expect(await flaggedIds()).toEqual([known.cancelled.id]);
      await reverse(kept);
      const unknown = await reverseAgain(kept);
      await closeAll();

      const { main, comparison } = await readFile(await exportAs(chief));

      expect(main.map((row) => [row[COLUMN.entryNumber], row[COLUMN.firstExport]])).toEqual([
        [reversed.entryNumber, 1],
        [kept.entryNumber, 1],
        [known.made.entryNumber, null],
        [unknown.made.entryNumber, null],
      ]);
      // The first entry was reversed in MISA before, and still is. The first reversal of the second
      // never got there.
      expect(comparison).toEqual([
        [kept.entryNumber, 'Đã đảo'],
        [known.cancelled.entryNumber, 'Đã hủy'],
        [known.made.entryNumber, 'Mới'],
        [unknown.made.entryNumber, 'Mới'],
      ]);
      expect(await flaggedIds()).toEqual([]);
      expect((await readFile(await exportAs(chief))).comparison).toEqual([]);
    });

    it('says nothing of an amended entry, which keeps its label, until it is closed again', async () => {
      const kept = await post(serviceLines(1_000_000));
      const amended = await post(serviceLines(2_000_000));
      await closeAll();
      await exportAs(chief);
      await amend(amended, serviceLines(2_500_000));

      const before = await readFile(await exportAs(chief));
      expect(before.main.map((row) => row[COLUMN.entryNumber])).toEqual([kept.entryNumber]);
      expect(before.comparison).toEqual([]);
      expect(await flaggedIds()).toEqual([amended.id]);

      await closeAll();
      const after = await readFile(await exportAs(chief));
      expect(after.main.map((row) => [row[COLUMN.amount], row[COLUMN.firstExport]])).toEqual([
        [1_000_000, 1],
        [2_500_000, 1],
      ]);
      expect(after.comparison).toEqual([[amended.entryNumber, 'Đã sửa (Cần xuất lại)']]);
      expect(await flaggedIds()).toEqual([]);
    });

    it('keeps the label of an amended entry that "only new" lists without giving it', async () => {
      const amended = await post(serviceLines(1_000_000));
      await closeAll();
      await exportAs(chief);
      await amend(amended, serviceLines(1_500_000));
      const added = await post(serviceLines(2_000_000));
      await closeAll();

      const { main, comparison } = await readFile(
        await exportAs(chief, { ...january, onlyNew: true }),
      );

      expect(main.map((row) => row[COLUMN.entryNumber])).toEqual([added.entryNumber]);
      expect(comparison).toEqual([
        [amended.entryNumber, 'Đã sửa (Cần xuất lại)'],
        [added.entryNumber, 'Mới'],
      ]);
      expect(await flaggedIds()).toEqual([amended.id]);

      // MISA still has the first figures: the next whole export says so again.
      expect((await readFile(await exportAs(chief))).comparison).toEqual([
        [amended.entryNumber, 'Đã sửa (Cần xuất lại)'],
      ]);
      expect(await flaggedIds()).toEqual([]);
    });

    it('lists an entry edited in the MISA version as amended, once for each content given', async () => {
      const edited = await post(serviceLines(1_000_000));
      await closeAll();
      await exportAs(chief);
      await editInMisa(edited, { description: 'Theo MISA' });
      expect(await flaggedIds()).toEqual([edited.id]);
      await closeAll();

      const first = await readFile(await exportAs(chief));
      expect(first.main.map((row) => row[COLUMN.description])).toEqual(['Theo MISA']);
      expect(first.comparison).toEqual([[edited.entryNumber, 'Đã sửa (Cần xuất lại)']]);
      expect(await flaggedIds()).toEqual([]);
      expect((await readFile(await exportAs(chief))).comparison).toEqual([]);

      // The original is amended and the edit kept over it: MISA has the right content already.
      await amend(edited, serviceLines(3_000_000));
      const version = misaVersionApi(app, chief);
      const detail = misaEntryDetailSchema.parse((await version.read(edited.id)).data);
      expect((await version.keep(edited.id, readOf(detail))).status).toBe(200);
      await closeAll();
      expect(await flaggedIds()).toEqual([edited.id]);
      const kept = await readFile(await exportAs(chief));
      expect(kept.main.map((row) => row[COLUMN.amount])).toEqual([1_000_000]);
      expect(kept.comparison).toEqual([]);
      expect(await flaggedIds()).toEqual([]);

      const again = misaEntryDetailSchema.parse((await version.read(edited.id)).data);
      expect((await version.takeOriginal(edited.id, readOf(again))).status).toBe(200);
      await closeAll();
      const taken = await readFile(await exportAs(chief));
      expect(taken.main.map((row) => row[COLUMN.amount])).toEqual([3_000_000]);
      expect(taken.comparison).toEqual([[edited.entryNumber, 'Đã sửa (Cần xuất lại)']]);
    });

    it('lists an edited entry as cancelled once its original is taken, not while it waits', async () => {
      const cancelled = await post(serviceLines(1_000_000));
      const other = await post(serviceLines(2_000_000));
      await editInMisa(cancelled, { description: 'Theo MISA' });
      await closeAll();
      await exportAs(chief);
      await cancel(cancelled);

      const before = await readFile(await exportAs(chief));
      expect(before.main.map((row) => row[COLUMN.entryNumber])).toEqual([other.entryNumber]);
      expect(before.comparison).toEqual([]);
      expect(await flaggedIds()).toEqual([cancelled.id]);

      const version = misaVersionApi(app, chief);
      const detail = misaEntryDetailSchema.parse((await version.read(cancelled.id)).data);
      expect((await version.takeOriginal(cancelled.id, readOf(detail))).status).toBe(200);
      const after = await readFile(await exportAs(chief));
      expect(after.comparison).toEqual([[cancelled.entryNumber, 'Đã hủy']]);
      expect(await flaggedIds()).toEqual([]);
    });

    it('lists an entry moved to another period where it was, and gives it where it is (M-14)', async () => {
      const kept = await post(serviceLines(1_000_000));
      const moved = await post(serviceLines(2_000_000));
      await closeAll();
      await exportAs(chief);
      await amend(moved, serviceLines(2_000_000), {
        postingDate: '2027-02-03',
        documentDate: '2027-02-03',
      });
      await closeAll(books.february.id);

      const again = await readFile(await exportAs(chief));

      expect(again.main.map((row) => row[COLUMN.entryNumber])).toEqual([kept.entryNumber]);
      expect(again.comparison).toEqual([[moved.entryNumber, 'Đã sửa (Cần xuất lại)']]);
      // February was never exported: the entry still has to go there.
      expect(await flaggedIds()).toEqual([moved.id]);

      const february = await readFile(
        await exportAs(chief, { periodId: books.february.id, onlyNew: false }),
      );
      expect(february.names).toEqual([MAIN]);
      expect(
        february.main.map((row) => [row[COLUMN.entryNumber], row[COLUMN.firstExport]]),
      ).toEqual([[moved.entryNumber, 1]]);
      expect(await flaggedIds()).toEqual([]);
    });
  });

  describe('while others work', () => {
    const allowAccountant = () =>
      allow(app, CompanyRole.ACCOUNTANT, [
        [Fin02, View],
        [Fin02, Export],
      ]);

    it('gives two people who export at once an export each, one number apart', async () => {
      await allowAccountant();
      await post(serviceLines(1_000_000));
      await closeAll();

      const made = await Promise.all([exportAs(chief), exportAs(books.accountant)]);

      expect(made.map(({ exportNo }) => exportNo).sort()).toEqual([1, 2]);
      const second = made.find(({ exportNo }) => exportNo === 2);
      const { main, comparison } = await readFile(second!);
      expect(main.map((row) => row[COLUMN.firstExport])).toEqual([1]);
      expect(comparison).toEqual([]);
      expect(await countFiles()).toBe(2);
    });

    it('makes the file again when another export of the company was made after the reading', async () => {
      await allowAccountant();
      await post(serviceLines(1_000_000));
      await closeAll();
      const lost = duringNextExport(() => exportAs(books.accountant));

      const made = await exportAs(chief);

      expect(made.exportNo).toBe(2);
      expect((await readFile(made)).main.map((row) => row[COLUMN.firstExport])).toEqual([1]);
      expect(await countFiles()).toBe(2);
      await expect(app.get(FileStorageService).read(lost[0] ?? '')).rejects.toThrow();
    });

    it.each([
      ['amended', (entry: IJournalEntry) => amend(entry, serviceLines(1_200_000))],
      [
        'edited in the MISA version',
        (entry: IJournalEntry) =>
          editInMisa(entry, {
            lines: serviceLines(1_200_000).map((line, index) => ({
              ...line,
              id: entry.lines[index]?.id,
            })),
          }),
      ],
    ])(
      'refuses with MISA_EXPORT_STALE when an entry was %s after the reading',
      async (_case, change) => {
        const entry = await post(serviceLines(1_000_000));
        await closeAll();
        const lost = duringNextExport(() => change(entry));

        expect(await chiefMisa.create(january)).toMatchObject({
          status: 409,
          code: EApiErrorCode.MisaExportStale,
        });

        expect(await app.prisma.misaExport.count()).toBe(0);
        expect(await countFiles()).toBe(0);
        await expect(app.get(FileStorageService).read(lost[0] ?? '')).rejects.toThrow();
        expect(await auditLines()).toEqual([]);
        await closeAll();
        const made = await exportAs(chief);
        expect(made.exportNo).toBe(1);
        expect((await readFile(made)).main.map((row) => row[COLUMN.amount])).toEqual([1_200_000]);
      },
    );

    it('refuses with MISA_EXPORT_STALE when a rule changed after the reading', async () => {
      await post(serviceLines(1_000_000));
      await closeAll();
      duringNextExport(() =>
        addMisaRule(app, books.accounts.expense, '6421', { companyId: books.company.id }),
      );

      expect(await chiefMisa.create(january)).toMatchObject({
        status: 409,
        code: EApiErrorCode.MisaExportStale,
      });
      expect(await app.prisma.misaExport.count()).toBe(0);
    });

    it('answers the same export to the same Idempotency-Key, one after the other and at once', async () => {
      await post(serviceLines(1_000_000));
      await closeAll();
      const key = randomUUID();

      const [first, twin] = await Promise.all([
        exportAs(chief, january, key),
        exportAs(chief, january, key),
      ]);
      const later = await exportAs(chief, january, key);

      expect(twin).toEqual(first);
      expect(later).toEqual(first);
      expect(await app.prisma.misaExport.count()).toBe(1);
      expect(await countFiles()).toBe(1);
      expect(await auditLines()).toHaveLength(1);
      expect((await exportAs(chief)).exportNo).toBe(2);
    });
  });

  describe('4.11 and 4.12 the exports made', () => {
    it('lists them newest first, by period, and the page asked for', async () => {
      await post(serviceLines(1_000_000));
      await post(serviceLines(1_000_000), { postingDate: '2027-02-02' });
      await closeAll();
      await closeAll(books.february.id);
      const first = await exportAs(chief);
      const february = await exportAs(chief, { periodId: books.february.id, onlyNew: false });
      const last = await exportAs(chief);
      const read = async (query?: string) => {
        const reply = await chiefMisa.list(query);
        expect(reply.status).toBe(200);
        return { items: misaExportSchema.array().parse(reply.data), body: reply.body };
      };

      const all = await read();
      expect(all.items).toEqual([last, february, first]);
      expect(all.body).toMatchObject({ meta: { page: 1, limit: 50, total: 3, totalPages: 1 } });
      expect((await read(`?periodId=${books.january.id}`)).items).toEqual([last, first]);
      expect((await read('?page=2')).items).toEqual([]);
    });

    it('gives the file as it was exported, and logs every download but the first', async () => {
      await allow(app, CompanyRole.ACCOUNTANT, [
        [Fin02, View],
        [Fin02, Export],
      ]);
      const entry = await post(serviceLines(1_000_000));
      await closeAll();
      const made = await exportAs(chief);
      await amend(entry, serviceLines(9_000_000));

      const response = await chiefMisa.download(made.id);
      expect(response.headers.get('content-disposition')).toContain(made.fileName);
      expect((await readFile(made)).main.map((row) => row[COLUMN.amount])).toEqual([1_000_000]);
      expect(await auditLines()).toHaveLength(1);

      await readFile(made, books.accountant);
      expect((await auditLines()).map(({ actorId }) => actorId)).toEqual([
        chief.userId,
        books.accountant.userId,
      ]);
      await app.prisma.misaExport.update({
        where: { id: made.id },
        data: { exportedAt: new Date(Date.now() - 10 * 60_000) },
      });
      await readFile(made);
      expect(await auditLines()).toHaveLength(3);
    });
  });

  describe('who may export', () => {
    /** The status of each route: the reminder, then 4.9 to 4.12. */
    const tryAll = async (clerk: IClerk, exportId: string) => {
      const routes = misaApi(app, clerk);
      return [
        (await routes.findNewPartners(january.periodId)).status,
        (await routes.check(january)).status,
        (await routes.create(january)).status,
        (await routes.list()).status,
        (await routes.download(exportId)).status,
      ];
    };
    let made: IMisaExport;

    beforeEach(async () => {
      await post(serviceLines(1_000_000));
      await closeAll();
      made = await exportAs(chief);
    });

    it('asks for "Xuất dữ liệu" of FIN-02; "Xem" of FIN-02 is enough for the list', async () => {
      // The accountant of the books holds the cells of FIN-13 only.
      expect(await tryAll(books.accountant, made.id)).toEqual([403, 403, 403, 403, 403]);
      await allow(app, CompanyRole.ACCOUNTANT, [[Fin02, View]]);
      expect(await tryAll(books.accountant, made.id)).toEqual([403, 403, 403, 200, 403]);
      await allow(app, CompanyRole.ACCOUNTANT, [[Fin02, Export]]);
      expect(await tryAll(books.accountant, made.id)).toEqual([200, 200, 201, 200, 200]);
    });

    it('asks for "Xem" of FIN-13 and for a role that sees pay (M-13), and logs the refusal', async () => {
      const cells: [EAuditModule, EPermissionAction][] = [
        [Fin02, View],
        [Fin02, Export],
      ];
      const ceo = await registerClerk(app, books.company, CompanyRole.CEO, []);
      await allow(app, CompanyRole.CEO, cells);
      const viewer = await registerClerk(app, books.company, CompanyRole.REPORT_VIEWER, [View]);
      await allow(app, CompanyRole.REPORT_VIEWER, cells);

      expect(await tryAll(ceo, made.id)).toEqual([403, 403, 403, 200, 403]);
      expect(await tryAll(viewer, made.id)).toEqual([403, 403, 403, 200, 403]);
      const refusals = await app.prisma.auditLog.count({
        where: { actorId: { in: [ceo.userId, viewer.userId] }, action: EAuditAction.Rejected },
      });
      expect(refusals).toBe(8);
    });

    it('refuses an administrator at any company, whatever their other roles allow', async () => {
      const elsewhere = await createCompany(app);
      await grantRole(app, chief.userId, elsewhere.id, CompanyRole.COMPANY_ADMIN);

      expect(await tryAll(chief, made.id)).toEqual([403, 403, 403, 403, 403]);
    });
  });
});
