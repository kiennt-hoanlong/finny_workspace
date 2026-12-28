import {
  EAccountType,
  EExchangeRateType,
  EPermissionAction,
  IJournalEntry,
  IJournalEntryInput,
} from '@finny/shared';
import { Account, CompanyRole, Prisma } from '@prisma/client';
import { CatalogueUsageService } from '../src/modules/journal/catalogue-usage.service';
import { createCompany } from './support/actors';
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
import { savedJournalEntrySchema } from './support/journal-schemas';
import { runInOrder } from './support/overlap';

const { View, Create, Update, Delete, Post, AmendPosted } = EPermissionAction;

/**
 * What FIN-13 tells FIN-02 before a row of a catalogue is changed, deleted or put out of use
 * (fin02-needs C7 to C11), against entries made through the routes.
 */
describe('Usage of the catalogues by the books (e2e)', () => {
  let app: ITestApp;
  let catalogues: IJournalCatalogues;
  let books: IJournalBooks;
  let clerk: IClerk;
  let api: ReturnType<typeof journalApi>;
  let usage: CatalogueUsageService;

  const save = async (body: object): Promise<IJournalEntry> => {
    const reply = await api.create(body);
    expect(reply.status).toBe(201);
    return savedJournalEntrySchema.parse(reply.data).entry;
  };

  const createDraft = (over: Partial<IJournalEntryInput> = {}) =>
    save(entryOf(books, consultingLines(books), over));

  const postEntry = async (over: Partial<IJournalEntryInput> = {}): Promise<IJournalEntry> => {
    const reply = await api.create({ ...entryOf(books, consultingLines(books), over), post: true });
    const { entry, postResult } = savedJournalEntrySchema.parse(reply.data);
    // What keeps it from being posted, when something does.
    expect(postResult).toMatchObject({ posted: true, issues: [] });
    return entry;
  };

  beforeAll(async () => {
    app = await startApp();
    catalogues = await addJournalCatalogues(app);
    usage = app.get(CatalogueUsageService);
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
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await dropJournalCatalogues(app, catalogues);
    await app.close();
  });

  it('tells a row an entry names: a draft counts, a cancelled one only as history', async () => {
    const { payable, bank } = books.accounts;
    const draft = await createDraft();
    const rows = {
      account: { accountId: payable.id },
      type: { documentTypeId: books.voucherType.id },
      untouched: { accountId: bank.id },
      fund: { fundSourceId: books.vietcombankId },
    };
    const live = async () => ({
      account: await usage.hasLiveEntry(app.prisma, rows.account),
      type: await usage.hasLiveEntry(app.prisma, rows.type, books.company.id),
      untouched: await usage.hasLiveEntry(app.prisma, rows.untouched),
      fund: await usage.hasLiveEntry(app.prisma, rows.fund),
    });
    expect(await live()).toEqual({ account: true, type: true, untouched: false, fund: false });
    const other = await createCompany(app);
    expect(await usage.hasLiveEntry(app.prisma, rows.account, other.id)).toBe(false);

    const posted = await api.post(draft.id, draft.version);
    expect(posted.status).toBe(200);
    const { version } = await app.prisma.journalEntry.findUniqueOrThrow({
      where: { id: draft.id },
    });
    const cancelled = await app.api.post(`/journal-entries/${draft.id}/cancel`, {
      token: clerk.token,
      companyId: clerk.companyId,
      body: { version, reason: 'Lập nhầm' },
    });
    expect(cancelled.status).toBe(200);

    expect(await live()).toEqual({ account: false, type: false, untouched: false, fund: false });
    expect(await usage.hasEntry(app.prisma, rows.account)).toBe(true);
    expect(await usage.hasEntry(app.prisma, rows.untouched)).toBe(false);
  });

  it('tells what the year has: a draft, an entry in the books, a number', async () => {
    const { company, year } = books;
    const answers = async () => ({
      entry: await usage.yearHasEntry(app.prisma, company.id, year.id),
      posted: await usage.yearHasPostedEntry(app.prisma, company.id, year.id),
      amongYears: [...(await usage.findYearsWithEntry(app.prisma, company.id))],
      ofCompany: await usage.companyHasPostedEntry(app.prisma, company.id),
      number: await usage.yearHasEntryNumber(app.prisma, company.id, year.id),
    });
    expect(await answers()).toEqual({
      entry: false,
      posted: false,
      amongYears: [],
      ofCompany: false,
      number: false,
    });

    await createDraft();
    expect(await answers()).toEqual({
      entry: true,
      posted: false,
      amongYears: [year.id],
      ofCompany: false,
      number: false,
    });

    await postEntry();
    expect(await answers()).toEqual({
      entry: true,
      posted: true,
      amongYears: [year.id],
      ofCompany: true,
      number: true,
    });
    // Of this company only.
    const other = await createCompany(app);
    expect((await usage.findYearsWithEntry(app.prisma, other.id)).size).toBe(0);
  });

  it('finds an account that nets to nothing between two parties', async () => {
    const { payable, expense } = books.accounts;
    const { songHong, minhAn } = books.partners;
    await postEntry({
      lines: [
        lineOf(payable, { debit: 5_000_000 }, { partnerId: minhAn.id }),
        lineOf(payable, { credit: 5_000_000 }, { partnerId: songHong.id }),
      ],
    });
    await postEntry({
      postingDate: '2027-02-03',
      lines: [
        lineOf(expense, { debit: 1_000_000 }),
        lineOf(payable, { credit: 1_000_000 }, { partnerId: songHong.id }),
      ],
    });
    await createDraft();

    const remainders = await usage.findAccountRemainders(app.prisma, payable.id);

    const ofBooks = { companyId: books.company.id, currencyCode: 'VND', employeeId: null };
    expect(remainders).toHaveLength(2);
    expect(remainders).toEqual(
      expect.arrayContaining([
        { ...ofBooks, partnerId: minhAn.id, balance: 5_000_000, foreignBalance: 0 },
        { ...ofBooks, partnerId: songHong.id, balance: -6_000_000, foreignBalance: 0 },
      ]),
    );
    expect(await usage.findAccountRemainders(app.prisma, expense.id, books.company.id)).toEqual([
      { ...ofBooks, partnerId: null, balance: 1_000_000, foreignBalance: 0 },
    ]);
    expect(await usage.findAccountRemainders(app.prisma, books.accounts.vat.id)).toEqual([]);
  });

  it('tells what each account of the kinds asked for still holds at the end of a period', async () => {
    const { expense, payable } = books.accounts;
    const revenue = await app.prisma.account.create({
      data: { code: '5111', name: 'Doanh thu', level: 1, type: 'REVENUE', balanceNature: 'CREDIT' },
    });
    const party = { partnerId: books.partners.songHong.id };
    await postEntry();
    await postEntry({
      lines: [lineOf(payable, { debit: 5_000_000 }, party), lineOf(revenue, { credit: 5_000_000 })],
    });
    // Carried over in February: nothing is left on the expense from then on.
    await postEntry({
      postingDate: '2027-02-03',
      lines: [
        lineOf(payable, { debit: 30_000_000 }, party),
        lineOf(expense, { credit: 30_000_000 }),
      ],
    });
    await createDraft();
    const heldAt = (day: string, companyId = books.company.id) =>
      usage.findAccountBalances(app.prisma, {
        companyId,
        asOf: day,
        types: [EAccountType.Revenue, EAccountType.Expense],
      });

    expect(await heldAt('2027-01-31')).toEqual([
      { accountId: revenue.id, code: '5111', balance: -5_000_000 },
      { accountId: expense.id, code: '6427', balance: 30_000_000 },
    ]);
    expect(await heldAt('2027-02-28')).toEqual([
      { accountId: revenue.id, code: '5111', balance: -5_000_000 },
    ]);
    expect(await heldAt('2027-02-28', (await createCompany(app)).id)).toEqual([]);
  });

  describe('the balance of a fund source (QT-59 g)', () => {
    let foreignBank: Account;
    let dollarsId: string;

    beforeEach(async () => {
      await app.prisma.currency.create({ data: { code: 'USD', name: 'Đô la Mỹ', decimals: 2 } });
      foreignBank = await app.prisma.account.create({
        data: {
          code: '1122',
          name: 'Tiền gửi ngoại tệ',
          level: 1,
          type: 'ASSET',
          balanceNature: 'DEBIT',
          requiresCashSource: true,
          tracksForeignCurrency: true,
        },
      });
      const source = await app.prisma.cashSource.create({
        data: {
          companyId: books.company.id,
          code: 'VCB-USD',
          name: 'Vietcombank USD',
          kind: 'BANK',
          bankId: catalogues.bankId,
          accountNumber: '0011007654321',
          currencyCode: 'USD',
          accountId: foreignBank.id,
          custodianUserId: books.chiefAccountantId,
          status: 'ACTIVE',
        },
      });
      dollarsId = source.id;
    });

    it('in dong and in its own currency, up to a day', async () => {
      const { payable, bank } = books.accounts;
      const party = { partnerId: books.partners.songHong.id };
      const rateType = EExchangeRateType.Actual;
      const inDollars = { foreignAmount: '1000', lineExchangeRate: '25000', rateType };
      await postEntry({
        currencyCode: 'USD',
        exchangeRate: '25000',
        lines: [
          lineOf(foreignBank, { debit: 25_000_000 }, { fundSourceId: dollarsId, ...inDollars }),
          lineOf(payable, { credit: 25_000_000 }, { ...party, ...inDollars }),
        ],
      });
      const drawn = { foreignAmount: '400', lineExchangeRate: '25500', rateType };
      await postEntry({
        currencyCode: 'USD',
        exchangeRate: '25500',
        postingDate: '2027-02-03',
        lines: [
          lineOf(payable, { debit: 10_200_000 }, { ...party, ...drawn }),
          lineOf(foreignBank, { credit: 10_200_000 }, { fundSourceId: dollarsId, ...drawn }),
        ],
      });
      await postEntry({
        lines: [
          lineOf(payable, { debit: 3_000_000 }, party),
          lineOf(bank, { credit: 3_000_000 }, { fundSourceId: books.vietcombankId }),
        ],
      });

      const ids = [dollarsId, books.vietcombankId, 'never-used'];
      const all = await usage.readFundSourceBalances(app.prisma, ids);
      const january = await usage.readFundSourceBalances(app.prisma, ids, '2027-01-31');

      expect([...all.entries()]).toEqual([
        [dollarsId, { balance: 14_800_000, foreignBalance: 600 }],
        [books.vietcombankId, { balance: -3_000_000, foreignBalance: 0 }],
        ['never-used', { balance: 0, foreignBalance: 0 }],
      ]);
      expect(january.get(dollarsId)).toEqual({ balance: 25_000_000, foreignBalance: 1000 });
    });
  });

  it('sees the entry a posting under way leaves, once it holds the row', async () => {
    const { expense, payable } = books.accounts;
    const draft = await createDraft();
    /** FIN-02 about to put the account out of use: the row first, the question after. */
    const ask = () =>
      app.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        await tx.$queryRaw`SELECT "id" FROM "accounts" WHERE "id" = ${expense.id} FOR UPDATE`;
        return usage.findAccountRemainders(tx, expense.id);
      });

    // The posting takes its rows in id order: the balances come after all of them.
    const [posted, remainders] = await runInOrder(
      app,
      (tx) => tx.$queryRaw`SELECT "id" FROM "audit_log_head" FOR UPDATE`,
      () => api.post(draft.id, draft.version),
      ask,
    );

    expect(posted.status).toBe(200);
    expect(remainders).toEqual([expect.objectContaining({ balance: 30_000_000 })]);
    expect(await usage.findAccountRemainders(app.prisma, payable.id)).toHaveLength(1);
  });
});
