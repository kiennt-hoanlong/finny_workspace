import { randomUUID } from 'node:crypto';
import {
  ACCOUNTING_CURRENCY,
  EApiErrorCode,
  EExchangeRateType,
  EJournalEntryCopyKind,
  EJournalEntryStatus,
  EJournalIssueCode,
  EPermissionAction,
  EUserRole,
  IJournalEntry,
  IJournalEntryInput,
  IJournalEntryLineInput,
  JOURNAL_AMOUNT_MAX,
} from '@finny/shared';
import { Account, CompanyRole, Prisma } from '@prisma/client';
import { JournalEntryCopyService } from '../src/modules/journal/journal-entry-copy.service';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { IDollarBank, openDollarBank } from './support/dollar-bank';
import {
  addJournalCatalogues,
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
import {
  issuesRefusalSchema,
  journalEntryDetailSchema,
  postedJournalEntrySchema,
  savedJournalEntrySchema,
} from './support/journal-schemas';

const { View, Create, Update, Delete, Post, AmendPosted } = EPermissionAction;
const { Actual, Book } = EExchangeRateType;
const { LineDongMissing, LineForeignCashInDong } = EJournalIssueCode;

/**
 * FIN-13 UC 4.2 and 4.5, "Ngoại tệ và tỷ giá": the accountant types the foreign amount and the dong
 * of a line, and its rate follows. Money paid out of a foreign-currency source at "Ghi sổ" is
 * measured against the book rate of that source.
 */
describe('Journal entries: foreign currency (e2e)', () => {
  let app: ITestApp;
  let catalogues: IJournalCatalogues;
  let books: IJournalBooks;
  let clerk: IClerk;
  let api: ReturnType<typeof journalApi>;
  let dollars: IDollarBank;
  let payable: Account;

  const party = () => ({ partnerId: books.partners.songHong.id });
  const bankLine = (
    side: { debit?: number; credit?: number },
    over: Partial<IJournalEntryLineInput>,
  ) => lineOf(dollars.account, side, { fundSourceId: dollars.fundSourceId, ...over });

  /** A customer or a loan brings dollars in: Nợ 1122 / Có 331, worth `dong`. */
  const received = (foreignAmount: string, dong: number): IJournalEntryLineInput[] => [
    bankLine({ debit: dong }, { foreignAmount, rateType: Actual }),
    lineOf(payable, { credit: dong }, { ...party(), foreignAmount, rateType: Actual }),
  ];
  /** A supplier is paid: Nợ 331 / Có 1122, the money at the book rate. */
  const paid = (foreignAmount: string, dong: number): IJournalEntryLineInput[] => [
    lineOf(payable, { debit: dong }, { ...party(), foreignAmount, rateType: Actual }),
    bankLine({ credit: dong }, { foreignAmount, rateType: Book }),
  ];
  const inDollars = (
    lines: IJournalEntryLineInput[],
    over: Partial<IJournalEntryInput> = {},
  ): IJournalEntryInput => entryOf(books, lines, { currencyCode: 'USD', ...over });

  const save = async (body: object): Promise<IJournalEntry> => {
    const reply = await api.create(body);
    expect([reply.status, reply.body]).toEqual([201, reply.body]);
    return savedJournalEntrySchema.parse(reply.data).entry;
  };
  const post = async (body: object): Promise<IJournalEntry> => {
    const draft = await save(body);
    const reply = await api.post(draft.id, draft.version);
    expect([reply.status, reply.body]).toEqual([200, reply.body]);
    return postedJournalEntrySchema.parse(reply.data).entry;
  };
  const refusalOf = async (body: object) => {
    const reply = await api.create(body);
    expect(reply.status).toBe(422);
    return issuesRefusalSchema.parse(reply.body);
  };
  const ratesOf = ({ lines }: Pick<IJournalEntry, 'lines'>) =>
    lines.map(({ foreignAmount, lineExchangeRate, rateType, suggestedBookRate }) => [
      foreignAmount,
      lineExchangeRate,
      rateType,
      suggestedBookRate,
    ]);

  const amend = (entry: IJournalEntry, lines: IJournalEntryLineInput[], over: object = {}) =>
    app.api.post(`/journal-entries/${entry.id}/amend`, {
      token: clerk.token,
      companyId: clerk.companyId,
      body: {
        version: entry.version,
        reason: 'Sửa theo sổ phụ',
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
      },
    });
  const read = async (id: string) => journalEntryDetailSchema.parse((await api.read(id)).data);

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
    dollars = await openDollarBank(app, {
      companyId: books.company.id,
      bankId: catalogues.bankId,
      custodianUserId: clerk.userId,
    });
    payable = await app.prisma.account.update({
      where: { id: books.accounts.payable.id },
      data: { tracksForeignCurrency: true },
    });
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await dropJournalCatalogues(app, catalogues);
    await app.close();
  });

  describe('the rate of a line', () => {
    it('follows its two amounts; a line in dong has none, and the entry keeps none', async () => {
      const entry = await save(
        inDollars([
          bankLine({ debit: 25_400_500 }, { foreignAmount: '1000', rateType: Actual }),
          lineOf(books.accounts.vat, { debit: 100_000 }),
          lineOf(
            payable,
            { credit: 25_500_500 },
            { ...party(), foreignAmount: '1003.94', rateType: Actual },
          ),
        ]),
      );

      expect(ratesOf(entry)).toEqual([
        ['1000.00', '25400.500000', Actual, null],
        [null, null, null, null],
        ['1003.94', '25400.422336', Actual, null],
      ]);
      expect(entry.lines.map(({ debit, credit }) => [debit, credit])).toEqual([
        [25_400_500, 0],
        [100_000, 0],
        [0, 25_500_500],
      ]);
      expect(entry.exchangeRate).toBe('1.000000');
    });

    it.each([
      ['1121, though the chart was loaded with its box on', { code: '1121' }],
      ['an account opened beside it', { code: '1123', isForeignMonetaryItem: true }],
    ])('is none for cash in dong: %s', async (_case, chart) => {
      const cash = await app.prisma.account.update({
        where: { id: books.accounts.bank.id },
        data: { ...chart, tracksForeignCurrency: true },
      });
      const fundSourceId = books.vietcombankId;

      const bought = await post(
        inDollars([
          bankLine({ debit: 25_400_000 }, { foreignAmount: '1000', rateType: Actual }),
          lineOf(cash, { credit: 25_400_000 }, { fundSourceId }),
        ]),
      );
      const spent = await post(
        entryOf(books, [
          lineOf(books.accounts.expense, { debit: 1_000_000 }),
          lineOf(cash, { credit: 1_000_000 }, { fundSourceId }),
        ]),
      );

      expect(ratesOf(bought)).toEqual([
        ['1000.00', '25400.000000', Actual, null],
        [null, null, null, null],
      ]);
      expect(spent.status).toBe(EJournalEntryStatus.Posted);
    });

    it('is kept for the largest amount over the smallest', async () => {
      const entry = await save(inDollars(received('0.01', JOURNAL_AMOUNT_MAX)));

      expect(entry.lines[0]?.lineExchangeRate).toBe('99999999999999900.000000');
    });

    it('is worked out of 15 digits before the decimals, and refused past them (BA-Q-090)', async () => {
      const entry = await save(inDollars(received('999999999999999.99', JOURNAL_AMOUNT_MAX)));
      expect(entry.lines[0]).toMatchObject({
        debit: JOURNAL_AMOUNT_MAX,
        foreignAmount: '999999999999999.99',
      });

      const refusal = await refusalOf(inDollars(received('1000000000000000', JOURNAL_AMOUNT_MAX)));
      expect(refusal.code).toBe(EApiErrorCode.JournalEntryInvalid);
      expect(refusal.details.map(({ code, lineNo, field }) => [code, lineNo, field])).toEqual([
        [EJournalIssueCode.LineForeignAmountTooLong, 1, 'foreignAmount'],
        [EJournalIssueCode.LineForeignAmountTooLong, 2, 'foreignAmount'],
      ]);
    });

    it('comes from the amounts even when a tab opened before the change sends one', async () => {
      const typed = (foreignAmount: string, dong: number) =>
        received(foreignAmount, dong).map((line) => ({
          ...line,
          lineExchangeRate: '26000',
          rateOverrideReason: 'Theo sổ phụ ngân hàng',
        }));
      const rate = { lineExchangeRate: '25400.000000', rateOverrideReason: null };

      const entry = await post({
        ...inDollars(typed('1000', 25_400_000)),
        exchangeRate: '26000',
      });
      expect(entry.lines[0]).toMatchObject({ debit: 25_400_000, ...rate });

      const amended = await amend(entry, typed('2000', 50_800_000), { exchangeRate: '26000' });
      expect(amended.status).toBe(200);
      expect((await read(entry.id)).lines[0]).toMatchObject({ debit: 50_800_000, ...rate });
    });
  });

  describe('5a and 5d: what not even a draft is saved with', () => {
    it('refuses dollars without their dong, and names the amount', async () => {
      const [debit, credit] = received('1000', 25_400_000);

      const refusal = await refusalOf(inDollars([{ ...debit!, debit: 0 }, credit!]));

      expect(refusal.code).toBe(EApiErrorCode.JournalEntryInvalid);
      expect(refusal.details).toContainEqual({
        lineNo: 1,
        code: LineDongMissing,
        severity: 'ERROR',
        params: { accountCode: '1122', foreignAmount: '1000', currencyCode: 'USD' },
      });
      expect(refusal.details.map(({ code }) => code)).not.toContain(
        EJournalIssueCode.LineAmountInvalid,
      );
      expect(await app.prisma.journalEntry.count()).toBe(0);
    });

    const inDong = () =>
      entryOf(books, [
        bankLine({ debit: 5_000_000 }, {}),
        lineOf(payable, { credit: 5_000_000 }, party()),
      ]);
    const foreignCash = {
      lineNo: 1,
      code: LineForeignCashInDong,
      severity: 'ERROR',
      field: 'accountId',
      params: { accountCode: '1122' },
    };
    const setFollowsCurrency = (tracksForeignCurrency: boolean) =>
      app.prisma.account.update({
        where: { id: dollars.account.id },
        data: { tracksForeignCurrency },
      });

    it('refuses a foreign cash account in an entry in dong, "Lưu và ghi sổ" too', async () => {
      expect((await refusalOf(inDong())).details).toEqual([foreignCash]);
      expect((await refusalOf({ ...inDong(), post: true })).details).toEqual([foreignCash]);
    });

    it('refuses to post or to amend one saved before the rule, which can still be reversed', async () => {
      // 1122 was kept in dong, its source as well, until the flag of the account was put right.
      await app.prisma.cashSource.update({
        where: { id: dollars.fundSourceId },
        data: { currencyCode: ACCOUNTING_CURRENCY },
      });
      await setFollowsCurrency(false);
      const [draft, entry] = [await save(inDong()), await post(inDong())];
      await setFollowsCurrency(true);
      const refused = { code: EApiErrorCode.JournalEntryPostBlocked, details: [foreignCash] };

      const posting = await api.post(draft.id, draft.version);
      expect(issuesRefusalSchema.parse(posting.body)).toMatchObject(refused);
      const amending = await amend(entry, inDong().lines, { description: 'Đổi diễn giải' });
      expect(issuesRefusalSchema.parse(amending.body)).toMatchObject(refused);

      const basis = await storeEvidence(app, books.company.id, clerk.userId);
      const reversing = await app.api.post(`/journal-entries/${entry.id}/reversal`, {
        token: clerk.token,
        companyId: clerk.companyId,
        headers: { 'Idempotency-Key': randomUUID() },
        body: {
          version: entry.version,
          postingDate: '2027-02-05',
          reversalBasis: 'Biên bản đối chiếu số 12',
          basisFileIds: [basis.id],
        },
      });
      expect(reversing.status).toBe(201);
      expect((await read(entry.id)).status).toBe(EJournalEntryStatus.Reversed);
    });
  });

  describe('the book rate kept with money paid out at "Ghi sổ"', () => {
    beforeEach(async () => {
      await post(inDollars(received('2000', 50_800_000)));
    });

    it('is the one of the source on the posting date, whatever dong are typed', async () => {
      const draft = await save(inDollars(paid('600', 15_300_000)));

      expect(ratesOf(draft)).toEqual([
        ['600.00', '25500.000000', Actual, null],
        ['600.00', '25500.000000', Book, '25400.000000'],
      ]);
    });

    it('is none at another kind of rate, before the money came in, or beyond what is left', async () => {
      const actual = paid('600', 15_300_000).map((line) => ({ ...line, rateType: Actual }));
      const early = { postingDate: '2027-01-11', documentDate: '2027-01-11' };
      const drafts = [
        await save(inDollars(actual)),
        await save(inDollars(paid('600', 15_300_000), early)),
        await save(inDollars(paid('2000.01', 50_800_254))),
      ];

      expect(drafts.map(({ lines }) => lines[1]?.suggestedBookRate)).toEqual([null, null, null]);
    });

    it('stays with a line saved again as it was, though the books have moved since', async () => {
      const lines = paid('600', 15_240_000);
      const draft = await save(inDollars(lines));
      const entry = await post(inDollars(lines));
      await post(inDollars(received('1000', 28_400_000)));

      const kept = await api.update(draft.id, {
        ...inDollars(lines.map((line, index) => ({ ...line, id: draft.lines[index]?.id }))),
        version: draft.version,
        description: 'Trả tiền hàng Sông Hồng',
      });
      expect(kept.status).toBe(200);
      expect((await read(draft.id)).lines[1]?.suggestedBookRate).toBe('25400.000000');
      expect((await amend(entry, lines, { description: 'Trả tiền hàng' })).status).toBe(200);
      expect((await read(entry.id)).lines[1]?.suggestedBookRate).toBe('25400.000000');

      // 3.000 USD worth 79.200.000 đ, the entry itself left out.
      const { version } = await read(entry.id);
      const changed = await amend({ ...entry, version }, paid('500', 13_200_000));
      expect(changed.status).toBe(200);
      expect((await read(entry.id)).lines[1]?.suggestedBookRate).toBe('26400.000000');
    });

    it('leaves the entry being amended out of what the source holds', async () => {
      const entry = await post(inDollars(paid('1500', 38_100_000)));

      // With its own 1.500 USD counted, 500 USD would be left: too little for the new amount.
      const reply = await amend(entry, paid('1600', 40_640_000));

      expect(reply.status).toBe(200);
      const amended = await read(entry.id);
      expect(amended.lines[1]).toMatchObject({
        credit: 40_640_000,
        lineExchangeRate: '25400.000000',
        suggestedBookRate: '25400.000000',
      });
    });
  });

  describe('an entry posted while the rate was typed', () => {
    /** As the version before left it: a rate for the entry, a line rounded, one with its reason. */
    const postOld = async (): Promise<IJournalEntry> => {
      const lines = [
        lineOf(books.accounts.vat, { debit: 1_000_000 }),
        ...paid('600', 15_240_001),
        lineOf(books.accounts.vat, { credit: 1_000_000 }),
      ];
      await post(inDollars(received('2000', 50_800_000)));
      const entry = await post(inDollars(lines));
      const rate = new Prisma.Decimal('25400');
      await app.prisma.journalEntry.update({
        where: { id: entry.id },
        data: { exchangeRate: rate },
      });
      await app.prisma.journalEntryLine.updateMany({
        where: { journalEntryId: entry.id },
        data: { lineExchangeRate: rate, suggestedBookRate: null },
      });
      await app.prisma.journalEntryLine.updateMany({
        where: { journalEntryId: entry.id, foreignAmount: null },
        data: { rateType: 'ACTUAL' },
      });
      await app.prisma.journalEntryLine.updateMany({
        where: { journalEntryId: entry.id, lineNo: 3 },
        data: { rateOverrideReason: 'Theo sổ phụ', roundingAdjusted: true },
      });
      return read(entry.id);
    };
    const sameLines = [
      () => lineOf(books.accounts.vat, { debit: 1_000_000 }),
      () => paid('600', 15_240_001)[0]!,
      () => paid('600', 15_240_001)[1]!,
      () => lineOf(books.accounts.vat, { credit: 1_000_000 }),
    ];

    it('has nothing to save while its amounts stay, and works its rates out once they change', async () => {
      const entry = await postOld();
      const lines = sameLines.map((compose) => compose());

      const same = await amend(entry, lines);
      expect([same.status, same.code]).toEqual([422, EApiErrorCode.JournalEntryNoChange]);
      expect((await read(entry.id)).lines[2]).toMatchObject({
        lineExchangeRate: '25400.000000',
        roundingAdjusted: true,
      });

      const changed = await amend(entry, lines, { description: 'Trả tiền hàng Sông Hồng' });
      expect(changed.status).toBe(200);
      const amended = await read(entry.id);
      expect(amended.exchangeRate).toBe('1.000000');
      expect(ratesOf(amended)).toEqual([
        [null, null, null, null],
        ['600.00', '25400.001667', Actual, null],
        ['600.00', '25400.001667', Book, null],
        [null, null, null, null],
      ]);
      expect(amended.lines[2]).toMatchObject({
        credit: 15_240_001,
        rateOverrideReason: null,
        roundingAdjusted: false,
      });
    });
  });

  describe('"Nhân bản" of money paid out at "Ghi sổ"', () => {
    const copyOn = (id: string, day: string) =>
      app.get(JournalEntryCopyService).readCopy(
        {
          id: clerk.userId,
          email: 'clerk@finny.test',
          role: EUserRole.User,
          mustChangePassword: false,
          activeCompanyId: clerk.companyId,
          hasResigned: false,
          sessionId: randomUUID(),
        },
        id,
        EJournalEntryCopyKind.Duplicate,
        new Date(`${day}T03:00:00.000Z`),
      );
    const amountsOf = ({ lines }: Awaited<ReturnType<typeof copyOn>>) =>
      lines.map(({ debit, credit, lineExchangeRate }) => [debit, credit, lineExchangeRate]);

    it('fills the dong in again at the book rate of the day, or leaves them empty', async () => {
      await post(inDollars(received('1000', 25_400_000)));
      const source = await save(inDollars(paid('500', 12_700_000)));
      // 1.000 USD more at 25.600: the source holds 2.000 USD at 25.500.
      const later = { postingDate: '2027-01-20', documentDate: '2027-01-20' };
      await post(inDollars(received('1000', 25_600_000), later));

      expect(amountsOf(await copyOn(source.id, '2027-01-25'))).toEqual([
        [12_700_000, 0, '25400.000000'],
        [0, 12_750_000, '25500.000000'],
      ]);
      expect(amountsOf(await copyOn(source.id, '2027-01-05'))).toEqual([
        [12_700_000, 0, '25400.000000'],
        [0, 0, null],
      ]);
    });

    it('leaves them empty with the source out of use, which it names', async () => {
      await post(inDollars(received('1000', 25_400_000)));
      const source = await save(inDollars(paid('500', 12_700_000)));
      await app.prisma.cashSource.update({
        where: { id: dollars.fundSourceId },
        data: { status: 'INACTIVE' },
      });

      const copy = await copyOn(source.id, '2027-01-25');

      expect(copy.lines[1]).toMatchObject({ credit: 0, fundSource: null, rateType: Book });
      expect(copy.clearedFields).toEqual([{ lineNo: 2, field: 'fundSourceId' }]);
    });
  });
});
