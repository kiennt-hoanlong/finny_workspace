import { randomUUID } from 'node:crypto';
import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  ECompanyRole,
  EExchangeRateType,
  EJournalAttachmentPurpose,
  EJournalEntryInputMode,
  EJournalEntryStatus,
  EJournalIssueCode,
  EMisaEntryAction,
  EMisaEntryLabel,
  EMisaEntryState,
  EPermissionAction,
  EStoredFilePurpose,
  IEditMisaEntryInput,
  IJournalEntry,
  IJournalEntryLineInput,
  IMisaEntryDetail,
} from '@finny/shared';
import { CompanyRole, Prisma } from '@prisma/client';
import { PROJECT_COST_EXPENSE_ITEM_CODE } from '../src/modules/journal/ledger-catalog.rules';
import { FileStorageService } from '../src/storage/file-storage.service';
import { HELD_BY_NO_RECORD_WHERE } from '../src/storage/unattached-file';
import { allow, createCompany, createEmployee } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { openDollarBank } from './support/dollar-bank';
import { renameEmployee } from './support/employees';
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
import { issuesRefusalSchema, savedJournalEntrySchema } from './support/journal-schemas';
import {
  editOf,
  misaEntryDetailSchema,
  misaEntryHistorySchema,
  misaEntryTakenSchema,
  misaVersionApi,
  originalApi,
  readOf,
} from './support/misa-version';
import { holdRows, runInOrder, waitForBlocked } from './support/overlap';
import { mentionsSchema } from './support/schemas';
import { versionOf } from './support/versions';

const { View, Create, Update, Delete, Post, AmendPosted } = EPermissionAction;
const { Edit, Keep, TakeOriginal } = EMisaEntryAction;
const { Edited, OriginalChanged, NeedsReexport } = EMisaEntryLabel;

const DEPUTY_NAME = 'Lê Thị Phó';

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

  const original = (clerk: IClerk = chief) => originalApi(app, clerk);

  /** Minh An is paid 1.000 USD, worth 25.480.500 đồng. */
  const linesInDollars = async (): Promise<IJournalEntryLineInput[]> => {
    const { account, fundSourceId } = await openDollarBank(app, {
      companyId: books.company.id,
      bankId: catalogues.bankId,
      custodianUserId: books.chiefAccountantId,
    });
    return [
      lineOf(
        books.accounts.payable,
        { debit: 25_480_500 },
        { partnerId: books.partners.minhAn.id },
      ),
      lineOf(
        account,
        { credit: 25_480_500 },
        { fundSourceId, foreignAmount: '1000', rateType: EExchangeRateType.Actual },
      ),
    ];
  };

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

  /** Turned around on 05/02/2027, on the strength of one file. Answers the reversal. */
  const reverse = async (id: string): Promise<IMisaEntryDetail> => {
    const basis = await storeEvidence(app, books.company.id, chief.userId);
    await original().reverse(id, basis.id);
    const reversal = await app.prisma.journalEntry.findFirstOrThrow({
      where: { reversesEntryId: id },
      select: { id: true },
    });
    return read(reversal.id);
  };

  /** As the web sends an entry: a pair by its debit, then its credit, and the files undescribed. */
  const asTheFormSends = (
    detail: IMisaEntryDetail,
    over: Parameters<typeof editOf>[1] = {},
  ): IEditMisaEntryInput => {
    const input = editOf(detail);
    const { inputMode, lines, attachments } = input.entry;
    const isPair = inputMode === EJournalEntryInputMode.Pair;
    return {
      ...input,
      entry: {
        ...input.entry,
        lines: isPair
          ? [...lines].sort((a, b) => (a.pairNo ?? 0) - (b.pairNo ?? 0) || b.debit - a.debit)
          : lines,
        attachments: attachments.map(({ storedFileId }) => ({
          storedFileId,
          purpose: EJournalAttachmentPurpose.Evidence,
          fileCategory: null,
          note: null,
        })),
        ...over,
      },
    };
  };

  /** A refusal that names the entry, the deputy, their role, and when they got there first. */
  const expectChangedByDeputy = ({ status, code, body }: IReply, entry: IJournalEntry): void => {
    expect([status, code]).toEqual([409, EApiErrorCode.MisaEntryChanged]);
    const { mentions } = mentionsSchema.parse(body);
    expect(mentions).toEqual([
      entry.entryNumber,
      DEPUTY_NAME,
      ECompanyRole.ChiefAccountant,
      expect.any(String),
    ]);
    expect(Number.isNaN(Date.parse(mentions[3] ?? ''))).toBe(false);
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
    await app.prisma.user.update({ where: { id: deputy.userId }, data: { name: DEPUTY_NAME } });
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
        ...(await original().read(entry.id)),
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

    it('names an employee as when posted, or as when the edit put them there (FIN-01 QT-21 l)', async () => {
      await createEmployee(app, deputy.userId, books.company.id);
      const { id: employeeId } = await app.prisma.employee.findFirstOrThrow({
        where: { userId: deputy.userId },
      });
      const namesOn = (entry: IJournalEntry | null) =>
        entry?.lines.map(({ employee }) => employee?.name ?? null);
      const { id } = await post([
        lineOf(books.accounts.expense, { debit: 1_000_000 }, { employeeId }),
        lineOf(books.accounts.vat, { credit: 1_000_000 }),
      ]);
      await renameEmployee(app, employeeId, 'Tên lúc sửa');

      const first = await edit(await read(id));
      const onBothLines = editOf(first).entry.lines.map((line) => ({ ...line, employeeId }));
      await edit(first, { lines: onBothLines });
      await renameEmployee(app, employeeId, 'Tên về sau');
      await original().amend(id, { description: 'Bản gốc đã sửa' });
      const detail = await read(id);

      expect(namesOn(first.entry)).toEqual(['Test Employee', null]);
      expect(namesOn(detail.entry)).toEqual(['Test Employee', 'Tên lúc sửa']);
      expect(namesOn(detail.original)).toEqual(['Test Employee', null]);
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

    it('takes another document type among those in use, and keeps one stopped since', async () => {
      const type = await app.prisma.voucherType.create({
        data: { code: `${OWN}-UNC`, name: 'Ủy nhiệm chi', retention: 'TEN_YEARS' },
      });
      const entry = await post(consultingLines(books));

      const edited = await edit(await read(entry.id), { documentTypeId: type.id });
      expect(edited.entry.documentType?.id).toBe(type.id);
      expect((await original().read(entry.id)).documentType?.id).toBe(books.voucherType.id);

      await app.prisma.voucherType.updateMany({
        where: { id: { in: [type.id, books.voucherType.id] } },
        data: { status: 'INACTIVE' },
      });
      const kept = await edit(edited, { description: 'Giữ loại chứng từ đã ngừng dùng' });
      const refusalOf = async (documentTypeId: string) => {
        const reply = await misa().edit(entry.id, editOf(kept, { documentTypeId }));
        expect([reply.status, reply.code]).toEqual([422, EApiErrorCode.JournalEntryPostBlocked]);
        return issuesRefusalSchema.parse(reply.body).details;
      };
      const stopped = (reference: string | null) => [
        {
          code: EJournalIssueCode.EntryReferenceInactive,
          severity: 'ERROR',
          field: 'documentTypeId',
          params: { reference },
        },
      ];
      expect(await refusalOf(books.voucherType.id)).toEqual(stopped(books.voucherType.code));
      // Of no catalogue: refused as well, before the foreign key would.
      expect(await refusalOf(randomUUID())).toEqual(stopped(null));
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
      expectChangedByDeputy(late, entry);

      const own = await misa(deputy).edit(entry.id, editOf(detail, { description: 'Thẻ cũ' }));
      expect([own.status, own.code]).toEqual([409, EApiErrorCode.MisaEntryChangedByYou]);
      expect(mentionsSchema.parse(own.body).mentions[0]).toBe('BT-2027-00001');

      const other = await post(paymentLines(books));
      const seen = await read(other.id);
      await original(deputy).amend(other.id, { description: 'Trả tiền Minh An' });
      const behind = await misa().edit(other.id, editOf(seen, { description: 'Theo bản cũ' }));
      expectChangedByDeputy(behind, other);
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

    it('is saved once when whoever saved it sends it again, as when its answer was lost', async () => {
      const contract = await storeEvidence(app, books.company.id, chief.userId);
      const sample = await app.prisma.sampleEntry.create({
        data: { code: 'NV060', name: 'Tư vấn pháp lý' },
      });
      const fromSample = await post(consultingLines(books), { templateId: sample.id });
      const reversal = await reverse((await post(paymentLines(books))).id);
      const inDollars = asTheFormSends(await read(fromSample.id), {
        currencyCode: 'USD',
        lines: await linesInDollars(),
        attachments: [
          {
            storedFileId: contract.id,
            purpose: EJournalAttachmentPurpose.Evidence,
            fileCategory: null,
            note: null,
          },
        ],
      });
      const sent: [string, IEditMisaEntryInput][] = [
        [fromSample.id, inDollars],
        // Its file is the basis of the reversal, and stays so.
        [reversal.entry.id, asTheFormSends(reversal, { description: 'Đảo theo biên bản số 12' })],
      ];
      for (const [id, input] of sent) {
        const first = await misa().edit(id, input);
        expect(first.status).toBe(200);
        const lines = await app.prisma.auditLog.count();

        const again = await misa().edit(id, input);

        expect([again.status, again.data]).toEqual([200, first.data]);
        expect(await app.prisma.auditLog.count()).toBe(lines);
      }

      // The same content is another save once it comes from someone else, or after someone else's.
      const other = await misa(deputy).edit(fromSample.id, inDollars);
      expect([other.status, other.code]).toEqual([409, EApiErrorCode.MisaEntryChanged]);
      await edit(await read(fromSample.id), { description: 'Theo hóa đơn' }, deputy);
      expectChangedByDeputy(await misa().edit(fromSample.id, inDollars), fromSample);
    });

    it('waits for an account or a fund source someone is changing, then checks what is left', async () => {
      const entry = await post(consultingLines(books));
      const detail = await read(entry.id);
      const onBank = editOf(detail, {
        lines: [
          lineOf(
            books.accounts.payable,
            { debit: 1_000_000 },
            { partnerId: books.partners.minhAn.id },
          ),
          lineOf(books.accounts.bank, { credit: 1_000_000 }, { fundSourceId: books.vietcombankId }),
        ],
      });
      const status = { data: { status: 'INACTIVE' } } as const;
      const stop: ((tx: Prisma.TransactionClient) => Promise<unknown>)[] = [
        (tx) => tx.cashSource.update({ where: { id: books.vietcombankId }, ...status }),
        (tx) => tx.account.update({ where: { id: books.accounts.bank.id }, ...status }),
      ];
      const found: (string | undefined)[][] = [];
      for (const take of stop) {
        const letGo = await holdRows(app, take);
        const sent = misa().edit(entry.id, onBank);
        await waitForBlocked(app, 1);
        await letGo();
        const reply = await sent;
        expect([reply.status, reply.code]).toEqual([422, EApiErrorCode.JournalEntryPostBlocked]);
        const { details } = issuesRefusalSchema.parse(reply.body);
        found.push(details.map(({ code, field }) => [code, field].join(' ')));
      }

      expect(found).toEqual([
        [`${EJournalIssueCode.LineReferenceInactive} fundSourceId`],
        [
          `${EJournalIssueCode.LineAccountNotPostable} accountId`,
          `${EJournalIssueCode.LineReferenceInactive} fundSourceId`,
        ],
      ]);
      expect(await read(entry.id)).toEqual(detail);
    });

    it('takes a foreign currency, each line at the rate of its two amounts', async () => {
      const entry = await post(paymentLines(books));

      const edited = await edit(await read(entry.id), {
        currencyCode: 'USD',
        lines: await linesInDollars(),
      });

      expect(edited.entry).toMatchObject({ currencyCode: 'USD', totalAmount: 25_480_500 });
      expect(
        edited.entry.lines.map(({ foreignAmount, lineExchangeRate }) => [
          foreignAmount,
          lineExchangeRate,
        ]),
      ).toEqual([
        [null, null],
        ['1000.00', '25480.500000'],
      ]);
      expect((await original().read(entry.id)).currencyCode).toBe('VND');
      // Nothing to type again for a second edit.
      expect((await edit(edited, { description: 'Trả bằng đô la' })).version).toBe(2);
    });

    it('has nothing to save on an entry posted while the rate was typed', async () => {
      const entry = await post(await linesInDollars(), { currencyCode: 'USD' });
      // As the release before left it: one rate for every line, a line in dong too.
      await app.prisma.journalEntryLine.updateMany({
        where: { journalEntryId: entry.id },
        data: { lineExchangeRate: '25480', rateType: EExchangeRateType.Actual },
      });
      const detail = await read(entry.id);
      expect(detail.entry.lines[1]?.lineExchangeRate).toBe('25480.000000');

      const same = await misa().edit(entry.id, editOf(detail));

      expect([same.status, same.code]).toEqual([422, EApiErrorCode.JournalEntryNoChange]);
    });

    it('opens a closed entry again, and marks one that was exported', async () => {
      const entry = await post(consultingLines(books));
      await markExported(entry.id);
      await markClosed(entry.id);
      const closed = await read(entry.id);
      expect(closed.standing).toEqual({ state: EMisaEntryState.Closed, labels: [] });
      const { updatedAt } = await original().read(entry.id);

      const edited = await edit(closed);

      expect(edited.standing).toEqual({
        state: EMisaEntryState.Open,
        labels: [Edited, NeedsReexport],
      });
      expect((await original().read(entry.id)).updatedAt).toBe(updatedAt);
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
      expect(
        await app.prisma.storedFile.count({
          where: { ...HELD_BY_NO_RECORD_WHERE, id: contract.id },
        }),
      ).toBe(0);
      expect((await original().read(entry.id)).attachments.map(({ fileName }) => fileName)).toEqual(
        ['hoa-don.pdf'],
      );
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
      await edit(await read(entry.id));
      await original().amend(entry.id, { description: 'Tư vấn tháng 2' });
      await misa(deputy).keep(entry.id, readOf(await read(entry.id)));
      await misa().takeOriginal(entry.id, readOf(await read(entry.id)));

      const history = misaEntryHistorySchema.parse((await misa().history(entry.id)).data);
      expect(history.map(({ action, actor }) => [action, actor?.id])).toEqual([
        [TakeOriginal, chief.userId],
        [Keep, deputy.userId],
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

      await original().amend(entry.id, {
        postingDate: '2027-02-03',
        description: 'Tư vấn tháng 2',
      });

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
      await original().amend(entry.id, {
        postingDate: '2027-02-03',
        description: 'Tư vấn tháng 2',
      });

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
      await original().amend(entry.id, { description: 'Tư vấn tháng 2' });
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
      // Someone else chose already: there is no label left (3c). The one who did chose otherwise.
      const late = await misa(deputy).keep(entry.id, readOf(detail));
      expect([late.status, late.code]).toEqual([409, EApiErrorCode.MisaEntryHandled]);
      const own = await misa().takeOriginal(entry.id, readOf(detail));
      expect([own.status, own.code]).toEqual([409, EApiErrorCode.MisaEntryChangedByYou]);
      const again = await misa().keep(entry.id, readOf(kept));
      expect([again.status, again.code]).toEqual([409, EApiErrorCode.MisaEntryHandled]);
      expect((await edit(kept, { description: 'Sửa tiếp' })).version).toBe(3);
    });

    it('is made once when whoever made it sends it again, as when its answer was lost', async () => {
      const [kept, taken] = [await post(consultingLines(books)), await post(paymentLines(books))];
      for (const entry of [kept, taken]) {
        await edit(await read(entry.id));
        await original().amend(entry.id, { description: 'Sửa ở version gốc' });
      }
      const [keptRead, takenRead] = [readOf(await read(kept.id)), readOf(await read(taken.id))];
      const keep = () => misa().keep(kept.id, keptRead);
      const take = () => misa().takeOriginal(taken.id, takenRead);
      const [firstKeep, firstTake] = [await keep(), await take()];
      const lines = await app.prisma.auditLog.count();

      const [againKept, againTaken] = [await keep(), await take()];

      expect([againKept.status, againKept.data]).toEqual([200, firstKeep.data]);
      expect([againTaken.status, againTaken.data]).toEqual([200, firstTake.data]);
      expect(await app.prisma.auditLog.count()).toBe(lines);
      // Changed since: the page is behind whatever it asks for.
      await original(deputy).amend(kept.id, { description: 'Sửa lần nữa' });
      expectChangedByDeputy(await keep(), kept);
    });

    it('is asked again when the original changed under the choice (3b)', async () => {
      const entry = await post(consultingLines(books));
      await edit(await read(entry.id));
      await original().amend(entry.id, { description: 'Lần một' });
      const detail = await read(entry.id);
      await original(deputy).amend(entry.id, { description: 'Lần hai' });

      for (const choose of [misa().keep, misa().takeOriginal]) {
        expectChangedByDeputy(await choose(entry.id, readOf(detail)), entry);
      }
      const again = await read(entry.id);
      expect(again.original?.description).toBe('Lần hai');
      // Its end is a change too: the page still offers to keep the entry.
      await original(deputy).cancel(entry.id);
      expectChangedByDeputy(await misa().keep(entry.id, readOf(again)), entry);
    });

    it('is no longer asked once someone else chose, on a page that has not seen it (3c)', async () => {
      const entry = await post(consultingLines(books));
      await edit(await read(entry.id));
      await original().amend(entry.id, { description: 'Tư vấn tháng 2' });
      const detail = await read(entry.id);
      expect((await misa(deputy).keep(entry.id, readOf(detail))).status).toBe(200);

      const late = await misa().takeOriginal(entry.id, readOf(detail));

      expect([late.status, late.code]).toEqual([409, EApiErrorCode.MisaEntryHandled]);
      // Edited since: what the page would let go is not what it shows (UC 4.18, 4d).
      const kept = await read(entry.id);
      await edit(kept, { description: 'Sửa tiếp' }, deputy);
      expectChangedByDeputy(await misa().takeOriginal(entry.id, readOf(kept)), entry);
      expect((await read(entry.id)).entry.description).toBe('Sửa tiếp');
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
      await original(deputy).cancel(untouched.id);
      await original(deputy).cancel(entry.id);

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
      const same = await misa().takeOriginal(entry.id, readOf(detail));
      expect([same.status, same.data]).toEqual([200, { detail: null }]);
      const again = await misa(deputy).takeOriginal(entry.id, readOf(detail));
      expect([again.status, again.code]).toEqual([409, EApiErrorCode.MisaEntryHandled]);
    });

    it('goes on through a reversal: the original, then its reversal beside it', async () => {
      const entry = await post(consultingLines(books));
      await markClosed(entry.id);
      const reversal = await reverse(entry.id);

      const detail = await read(entry.id);
      expect(detail).toMatchObject({
        standing: { state: EMisaEntryState.Closed, labels: [] },
        allowedActions: [Edit],
        entry: { status: EJournalEntryStatus.Reversed },
      });
      // Closed to entries made by hand since, not to a reversal (QT-68).
      await app.prisma.account.update({
        where: { id: books.accounts.vat.id },
        data: { manualControlLevel: 'BLOCKED' },
      });
      const onVat = (side: { debit?: number; credit?: number }) => ({
        lines: [
          lineOf(books.accounts.vat, side),
          lineOf(
            books.accounts.payable,
            { debit: side.credit, credit: side.debit },
            { partnerId: books.partners.songHong.id },
          ),
        ],
      });
      const refused = await misa().edit(entry.id, editOf(detail, onVat({ debit: 1_000_000 })));
      expect(issuesRefusalSchema.parse(refused.body).details.map(({ code }) => code)).toEqual([
        EJournalIssueCode.LineAccountManualBlocked,
      ]);
      await edit(detail, { description: 'Sửa bút toán đã đảo' });
      const edited = await edit(reversal, {
        description: 'Sửa bút toán đảo',
        ...onVat({ credit: 1_000_000 }),
      });
      expect(edited.entry).toMatchObject({
        reversesEntryId: entry.id,
        description: 'Sửa bút toán đảo',
        totalAmount: 1_000_000,
      });
    });

    it.each([EJournalEntryInputMode.Line, EJournalEntryInputMode.Pair])(
      'has nothing to save on a reversal sent back as the form holds it (%s)',
      async (inputMode) => {
        const pairNo = inputMode === EJournalEntryInputMode.Pair ? 1 : null;
        const lines = paymentLines(books).map((line) => ({ ...line, pairNo }));
        const { id } = await post(lines, { inputMode });
        const reversal = await reverse(id);

        const same = await misa().edit(reversal.entry.id, asTheFormSends(reversal));

        expect([same.status, same.code]).toEqual([422, EApiErrorCode.JournalEntryNoChange]);
        expect(await read(reversal.entry.id)).toEqual(reversal);
      },
    );

    it('keeps what the files of a reversal were attached for', async () => {
      const reversal = await reverse((await post(consultingLines(books))).id);

      const reply = await misa().edit(
        reversal.entry.id,
        asTheFormSends(reversal, { description: 'Đảo theo biên bản số 12' }),
      );

      expect(reply.status).toBe(200);
      const { entry } = misaEntryDetailSchema.parse(reply.data);
      expect(entry.description).toBe('Đảo theo biên bản số 12');
      expect(entry.attachments.map(({ purpose }) => purpose)).toEqual([
        EJournalAttachmentPurpose.ReversalBasis,
      ]);
    });

    it('keeps a due date that was before the document date, until one of the two changes (9j)', async () => {
      const dueOn = <TLine extends { partnerId?: string | null }>(lines: TLine[], day: string) =>
        lines.map((line) => ({ ...line, dueDate: line.partnerId ? day : null }));
      const invoice = await post(dueOn(consultingLines(books), '2027-01-15'));
      const reversal = await reverse(invoice.id);
      const refusalOf = async (
        detail: IMisaEntryDetail,
        over: Parameters<typeof editOf>[1],
      ): Promise<unknown> => {
        const reply = await misa().edit(detail.entry.id, asTheFormSends(detail, over));
        expect([reply.status, reply.code]).toEqual([422, EApiErrorCode.JournalEntryPostBlocked]);
        return issuesRefusalSchema.parse(reply.body).details;
      };
      const dueTooEarly = [
        {
          code: EJournalIssueCode.LineDueDateBeforeDocumentDate,
          severity: 'ERROR',
          lineNo: 3,
          field: 'dueDate',
        },
      ];

      const edited = await edit(reversal, { description: 'Đảo theo biên bản số 12' });
      expect(edited.entry).toMatchObject({ documentDate: '2027-02-05' });
      expect(edited.entry.lines.map(({ dueDate }) => dueDate)).toEqual([null, null, '2027-01-15']);
      expect(
        await refusalOf(edited, { lines: dueOn(editOf(edited).entry.lines, '2027-01-20') }),
      ).toEqual(dueTooEarly);
      // The invoice was due after its day: moved past it, the day is what makes it wrong.
      expect(await refusalOf(await read(invoice.id), { documentDate: '2027-01-20' })).toEqual(
        dueTooEarly,
      );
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

    const subItemId = project.subItems[0]?.id ?? '';
    const asRead = async (table: Parameters<typeof versionOf>[1], id: string): Promise<string> =>
      `${id}?expectedUpdatedAt=${await versionOf(app, table, id)}`;
    const refusals: Record<string, string | undefined> = {};
    for (const [record, path] of Object.entries({
      subItem: `projects/${project.id}/sub-items/${await asRead('projectSubItem', subItemId)}`,
      project: `projects/${await asRead('project', project.id)}`,
      expenseItem: `expense-items/${item.id}`,
      voucherType: `voucher-types/${await asRead('voucherType', type.id)}`,
      partner: `partners/${books.partners.minhAn.id}`,
      account: `accounts/${account.id}`,
    })) {
      const { token, companyId } = chief;
      refusals[record] = (await app.api.delete(`/${path}`, { token, companyId })).code;
    }

    expect(refusals).toEqual({
      subItem: EApiErrorCode.ProjectSubItemInUse,
      project: EApiErrorCode.ProjectInUse,
      expenseItem: EApiErrorCode.ExpenseItemInUse,
      voucherType: EApiErrorCode.VoucherTypeInUse,
      partner: EApiErrorCode.PartnerHasEntries,
      account: EApiErrorCode.AccountInUse,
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
