import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EBooksVersion,
  EEntrySide,
  EExchangeRateType,
  EMisaEntryLabel,
  EMisaEntryState,
  EPermissionAction,
  foldSearchText,
  IBalanceFigures,
  IJournalEntry,
  IJournalEntryInput,
  IJournalEntryLineInput,
  ISidedAmount,
  LEDGER_LINES_MAX,
} from '@finny/shared';
import { Account, AccountingPeriod, CompanyRole } from '@prisma/client';
import { toDateColumn } from '../src/database/date-column';
import { allow, createCompany } from './support/actors';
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
} from './support/journal-books';
import { savedJournalEntrySchema } from './support/journal-schemas';
import { exportLedgerFile } from './support/ledger-files';
import {
  accountLedgerSchema,
  partyBalancesSchema,
  trialBalanceSchema,
} from './support/ledger-schemas';
import { closingOf, misaClosingApi } from './support/misa-closings';
import { editOf, misaEntryDetailSchema, misaVersionApi, originalApi } from './support/misa-version';
import {
  addPayrollCatalogues,
  dropPayrollCatalogues,
  IPayrollCatalogues,
  NV012,
  NV015,
  openPayrollBooks,
  payrollApi,
  payrollImportSchema,
} from './support/payroll-imports';

const { Fin02 } = EAuditModule;
const { View, Create, Post, AmendPosted, Export } = EPermissionAction;
const { Edited, LeftOpen, OriginalChanged } = EMisaEntryLabel;
const { Open, Closed } = EMisaEntryState;
const { Misa, Original } = EBooksVersion;

const MILLION = 1_000_000;
const JANUARY = 'from=2027-01-01&to=2027-01-31';
const FEBRUARY = 'from=2027-02-01&to=2027-02-28';

/** The six figures of a row, in millions, in the order of the tables. */
const inMillions = (row: IBalanceFigures) => [
  row.openingDebit / MILLION,
  row.openingCredit / MILLION,
  row.periodDebit / MILLION,
  row.periodCredit / MILLION,
  row.closingDebit / MILLION,
  row.closingCredit / MILLION,
];

/** Debit above 0, credit below, in millions. */
const netInMillions = (balance: ISidedAmount | null): number | null =>
  balance && (balance.side === EEntrySide.Debit ? balance.amount : -balance.amount) / MILLION;

/**
 * FIN-13 UC 4.7 bước 14 and UC 4.8 bước 1: the ledger of an account, the trial balance and the
 * balances by party of the MISA version, beside those of the original books.
 */
describe('Ledger books of the MISA version (e2e)', () => {
  let app: ITestApp;
  let catalogues: IJournalCatalogues;
  let payrollCatalogues: IPayrollCatalogues;
  let books: IJournalBooks;
  let chief: IClerk;

  const periodsOf = (from: AccountingPeriod, to = from) =>
    `fromPeriodId=${from.id}&toPeriodId=${to.id}`;

  /** `version` left out: what a page that knows nothing of the MISA version asks for. */
  const read = async (path: string, version?: EBooksVersion, clerk: IClerk = chief) => {
    const asked = version === undefined ? path : `${path}&version=${version}`;
    const reply = await app.api.get(`/ledger/${asked}`, clerk);
    expect([asked, reply.status]).toEqual([asked, 200]);
    return reply.data;
  };

  const readLedger = async (
    accountId: string,
    query: string,
    version?: EBooksVersion,
    clerk?: IClerk,
  ) => accountLedgerSchema.parse(await read(`accounts/${accountId}?${query}`, version, clerk));

  /** The rows of the trial balance by the code of their account. */
  const readTrialBalance = async (
    query: string,
    version?: EBooksVersion,
    clerk?: IClerk,
  ): Promise<Record<string, number[]>> => {
    const table = trialBalanceSchema.parse(await read(`trial-balance?${query}`, version, clerk));
    return Object.fromEntries(table.rows.map((row) => [row.account.code, inMillions(row)]));
  };

  /** The rows of "Số dư theo đối tượng" by the code of their party. */
  const readParties = async (
    accountId: string,
    query: string,
    version?: EBooksVersion,
    clerk?: IClerk,
  ): Promise<Record<string, number[]>> => {
    const path = `party-balances?accountId=${accountId}&${query}`;
    const table = partyBalancesSchema.parse(await read(path, version, clerk));
    return Object.fromEntries(
      table.rows.map((row) => [row.party?.code ?? 'no party', inMillions(row)]),
    );
  };

  const post = async (
    lines: IJournalEntryLineInput[],
    over: Partial<IJournalEntryInput> = {},
  ): Promise<IJournalEntry> => {
    const reply = await journalApi(app.api, chief).create({
      ...entryOf(books, lines, over),
      post: true,
    });
    const saved = reply.status === 201 ? savedJournalEntrySchema.parse(reply.data) : null;
    if (saved?.postResult?.posted !== true) {
      throw new Error(`not posted (${reply.status}): ${JSON.stringify(reply.body)}`);
    }
    return saved.entry;
  };

  const readDetail = async (id: string) =>
    misaEntryDetailSchema.parse((await misaVersionApi(app, chief).read(id)).data);

  const edit = async (id: string, over: Parameters<typeof editOf>[1]): Promise<void> => {
    const reply = await misaVersionApi(app, chief).edit(id, editOf(await readDetail(id), over));
    expect(reply.status).toBe(200);
  };

  /** Nợ 6427 / Có 331 Minh An, where the consulting fee of the originals is Sông Hồng's. */
  const feeOfMinhAn = (millions: number): IJournalEntryLineInput[] => [
    lineOf(books.accounts.expense, { debit: millions * MILLION }),
    lineOf(
      books.accounts.payable,
      { credit: millions * MILLION },
      { partnerId: books.partners.minhAn.id },
    ),
  ];

  beforeAll(async () => {
    app = await startApp();
    catalogues = await addJournalCatalogues(app);
    payrollCatalogues = await addPayrollCatalogues(app);
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    books = await openJournalBooks(app, catalogues);
    chief = await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, [
      View,
      Create,
      Post,
      AmendPosted,
    ]);
    // "Chốt version MISA" goes with "Xuất sang MISA", which is FIN-02's (QT-89).
    await allow(app, CompanyRole.CHIEF_ACCOUNTANT, [
      [Fin02, View],
      [Fin02, Export],
    ]);
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await dropJournalCatalogues(app, catalogues);
    await dropPayrollCatalogues(app, payrollCatalogues);
    await app.close();
  });

  it('show what each entry holds there, and leave the original books as they are', async () => {
    const consulting = await post(consultingLines(books));
    const payment = await post(paymentLines(books));
    const lastPayment = await post(paymentLines(books), { postingDate: '2027-01-25' });
    const { payable, vat } = books.accounts;
    const { minhAn, songHong } = books.partners;
    const january = periodsOf(books.january);
    const readAll = async (version?: EBooksVersion) => ({
      ledger: await readLedger(payable.id, JANUARY, version),
      trialBalance: await readTrialBalance(january, version),
      parties: await readParties(payable.id, january, version),
    });
    const before = await readAll();
    expect(before.ledger.lines.map(({ misa }) => misa)).toEqual([null, null, null]);
    expect(before.trialBalance).toEqual({
      '112': [0, 0, 0, 40, 0, 40],
      '133': [0, 0, 3, 0, 3, 0],
      '331': [0, 0, 40, 33, 40, 33],
      '6427': [0, 0, 30, 0, 30, 0],
    });

    await edit(consulting.id, {
      postingDate: '2027-01-20',
      documentNumber: 'HD-77',
      description: 'Theo MISA',
      lines: feeOfMinhAn(50),
    });
    const { readOpen, close } = misaClosingApi(app, chief);
    const closing = await close({
      periodId: books.january.id,
      entries: closingOf(await readOpen(books.january.id), [consulting.id]),
    });
    expect(closing.status).toBe(200);

    const misa = await readAll(Misa);
    const linesOf = async ({ id }: IJournalEntry) => (await readDetail(id)).entry.lines;
    // The edited entry stands between the two others, by the day it has there.
    expect(misa.ledger.lines).toMatchObject([
      {
        id: (await linesOf(payment))[0]?.id,
        entry: { id: payment.id, documentNumber: payment.documentNumber },
        debit: 20 * MILLION,
        balance: { side: EEntrySide.Debit, amount: 20 * MILLION },
        misa: { state: Closed, labels: [] },
      },
      {
        id: (await linesOf(consulting))[1]?.id,
        entry: { id: consulting.id, entryNumber: 'BT-2027-00001', documentNumber: 'HD-77' },
        postingDate: '2027-01-20',
        description: 'Theo MISA',
        contraAccountText: '6427',
        credit: 50 * MILLION,
        partner: { id: minhAn.id },
        balance: { side: EEntrySide.Credit, amount: 30 * MILLION },
        misa: { state: Open, labels: [Edited, LeftOpen] },
      },
      {
        entry: { id: lastPayment.id },
        debit: 20 * MILLION,
        balance: { side: EEntrySide.Credit, amount: 10 * MILLION },
        misa: { state: Closed, labels: [] },
      },
    ]);
    // Nothing is left of what the edited entry no longer has: neither 133, nor Sông Hồng.
    expect(misa.trialBalance).toEqual({
      '112': [0, 0, 0, 40, 0, 40],
      '331': [0, 0, 40, 50, 0, 10],
      '6427': [0, 0, 50, 0, 50, 0],
    });
    expect(misa.parties).toEqual({ [minhAn.code]: [0, 0, 40, 50, 0, 10] });
    expect(await readLedger(vat.id, JANUARY, Misa)).toMatchObject({
      lineCount: 0,
      closingBalance: { amount: 0 },
    });
    const ofSongHong = `${JANUARY}&partnerId=${songHong.id}`;
    expect((await readLedger(payable.id, ofSongHong, Misa)).lineCount).toBe(0);
    expect((await readLedger(payable.id, ofSongHong)).lineCount).toBe(1);

    expect(await readAll()).toEqual(before);
    expect(await readAll(Original)).toEqual(before);
  });

  it('open with what the entries before hold there, for the whole account or for one party', async () => {
    const consulting = await post(consultingLines(books));
    await post(paymentLines(books));
    await edit(consulting.id, { postingDate: '2027-01-20', lines: feeOfMinhAn(40) });
    const { payable } = books.accounts;
    const { minhAn, songHong } = books.partners;

    const openingOf = async (query: string, version?: EBooksVersion) =>
      netInMillions((await readLedger(payable.id, query, version)).openingBalance);
    const bothOf = async (query: string) => [await openingOf(query), await openingOf(query, Misa)];

    expect(await bothOf(FEBRUARY)).toEqual([-13, -20]);
    expect(await bothOf(`${FEBRUARY}&partnerId=${songHong.id}`)).toEqual([-33, 0]);
    expect(await bothOf(`${FEBRUARY}&partnerId=${minhAn.id}`)).toEqual([20, -20]);
    // On the 15th the edited entry, now of the 20th, is still to come.
    expect(await bothOf('from=2027-01-15&to=2027-01-31')).toEqual([-13, 20]);
    const department = await app.prisma.department.create({
      data: { companyId: books.company.id, code: 'KT', name: 'Kế toán' },
    });
    expect(await bothOf(`${FEBRUARY}&departmentId=${department.id}`)).toEqual([null, null]);

    const february = periodsOf(books.february);
    expect(await readTrialBalance(february, Misa)).toEqual({
      '112': [0, 20, 0, 0, 0, 20],
      '331': [0, 20, 0, 0, 0, 20],
      '6427': [40, 0, 0, 0, 40, 0],
    });
    expect(await readParties(payable.id, february, Misa)).toEqual({
      [minhAn.code]: [0, 20, 0, 0, 0, 20],
    });
  });

  it('keep the entries of one day in the order of their numbers, edited or not', async () => {
    const consulting = await post(consultingLines(books));
    await post(paymentLines(books));
    await edit(consulting.id, { lines: feeOfMinhAn(40) });

    const { lines } = await readLedger(books.accounts.payable.id, JANUARY, Misa);
    expect(lines.map(({ entry, balance }) => [entry.entryNumber, netInMillions(balance)])).toEqual([
      ['BT-2027-00001', -40],
      ['BT-2027-00002', -20],
    ]);
  });

  it('add up the accounts under the one asked for, by the account a line has there', async () => {
    const { expense, payable } = books.accounts;
    const { minhAn, songHong } = books.partners;
    const addChild = (code: string) =>
      app.prisma.account.create({
        data: {
          code,
          name: `Tài khoản ${code}`,
          level: 2,
          parentId: payable.id,
          type: 'LIABILITY',
          balanceNature: 'BOTH',
          tracksPartner: true,
        },
      });
    const [supplies, services] = [await addChild('3311'), await addChild('3312')];
    const feeOn = (account: Account, partnerId: string, millions: number) => [
      lineOf(expense, { debit: millions * MILLION }),
      lineOf(account, { credit: millions * MILLION }, { partnerId }),
    ];
    const fee = await post(feeOn(supplies, songHong.id, 33));
    await edit(fee.id, { lines: feeOn(services, minhAn.id, 40) });

    const january = periodsOf(books.january);
    const readAll = async (version?: EBooksVersion) => ({
      closing: netInMillions((await readLedger(payable.id, JANUARY, version)).closingBalance),
      nextOpening: netInMillions((await readLedger(payable.id, FEBRUARY, version)).openingBalance),
      accounts: await readTrialBalance(january, version),
      parties: await readParties(payable.id, january, version),
    });
    expect(await readAll(Misa)).toEqual({
      closing: -40,
      nextOpening: -40,
      accounts: {
        '331': [0, 0, 0, 40, 0, 40],
        '3312': [0, 0, 0, 40, 0, 40],
        '6427': [0, 0, 40, 0, 40, 0],
      },
      parties: { [minhAn.code]: [0, 0, 0, 40, 0, 40] },
    });
    expect(await readAll()).toEqual({
      closing: -33,
      nextOpening: -33,
      accounts: {
        '331': [0, 0, 0, 33, 0, 33],
        '3311': [0, 0, 0, 33, 0, 33],
        '6427': [0, 0, 33, 0, 33, 0],
      },
      parties: { [songHong.code]: [0, 0, 0, 33, 0, 33] },
    });
  });

  it('narrow to a cash source by the one a line has there', async () => {
    const { bank, payable } = books.accounts;
    const secondAccount = await app.prisma.cashSource.create({
      data: {
        companyId: books.company.id,
        code: 'VCB2',
        name: 'Vietcombank 2',
        kind: 'BANK',
        bankId: catalogues.bankId,
        accountNumber: '0011007654321',
        currencyCode: 'VND',
        accountId: bank.id,
        custodianUserId: books.chiefAccountantId,
        status: 'ACTIVE',
      },
    });
    const payment = await post(paymentLines(books));
    await edit(payment.id, {
      lines: [
        lineOf(payable, { debit: 25 * MILLION }, { partnerId: books.partners.minhAn.id }),
        lineOf(bank, { credit: 25 * MILLION }, { fundSourceId: secondAccount.id }),
      ],
    });

    /** What January paid from it, then the balance February opens with. */
    const paidFrom = async (fundSourceId: string, version?: EBooksVersion) => {
      const readDays = (days: string) =>
        readLedger(bank.id, `${days}&fundSourceId=${fundSourceId}`, version);
      const { lines } = await readDays(JANUARY);
      const { openingBalance } = await readDays(FEBRUARY);
      return [lines.map(({ credit }) => credit / MILLION), netInMillions(openingBalance)];
    };
    expect(await paidFrom(books.vietcombankId, Misa)).toEqual([[], 0]);
    expect(await paidFrom(secondAccount.id, Misa)).toEqual([[25], -25]);
    expect(await paidFrom(books.vietcombankId)).toEqual([[20], -20]);
    expect(await paidFrom(secondAccount.id)).toEqual([[], 0]);
  });

  it('keep what was edited there once its original is in another period, or cancelled', async () => {
    const moved = await post(consultingLines(books));
    const cancelled = await post(consultingLines(books));
    const gone = await post(consultingLines(books));
    await edit(moved.id, { lines: feeOfMinhAn(40) });
    await edit(cancelled.id, { lines: feeOfMinhAn(5) });
    const original = originalApi(app, chief);
    await original.amend(moved.id, { postingDate: '2027-02-10' });
    await original.cancel(cancelled.id);
    await original.cancel(gone.id);
    const { expense, payable } = books.accounts;
    const labelsOf = async (query: string) =>
      (await readLedger(expense.id, query, Misa)).lines.map(({ entry, misa }) => [
        entry.id,
        misa?.labels,
      ]);

    expect(await labelsOf(JANUARY)).toEqual([
      [moved.id, [Edited, OriginalChanged]],
      [cancelled.id, [Edited, OriginalChanged]],
    ]);
    expect(await labelsOf(FEBRUARY)).toEqual([]);
    const both = periodsOf(books.january, books.february);
    expect(await readTrialBalance(both, Misa)).toEqual({
      '331': [0, 0, 0, 45, 0, 45],
      '6427': [0, 0, 45, 0, 45, 0],
    });
    expect(await readTrialBalance(periodsOf(books.february), Misa)).toEqual({
      '331': [0, 45, 0, 0, 0, 45],
      '6427': [45, 0, 0, 0, 45, 0],
    });
    expect(await readParties(payable.id, both, Misa)).toEqual({
      [books.partners.minhAn.code]: [0, 0, 0, 45, 0, 45],
    });
    expect(await readTrialBalance(both)).toEqual({
      '133': [0, 0, 3, 0, 3, 0],
      '331': [0, 0, 0, 33, 0, 33],
      '6427': [0, 0, 30, 0, 30, 0],
    });
  });

  it('add up a foreign currency by the entries as they are there', async () => {
    const { account, fundSourceId } = await openDollarBank(app, {
      companyId: books.company.id,
      bankId: catalogues.bankId,
      custodianUserId: books.chiefAccountantId,
    });
    const paidInDollars = (dong: number, dollars: string): IJournalEntryLineInput[] => [
      lineOf(books.accounts.payable, { debit: dong }, { partnerId: books.partners.minhAn.id }),
      lineOf(
        account,
        { credit: dong },
        { fundSourceId, foreignAmount: dollars, rateType: EExchangeRateType.Actual },
      ),
    ];
    const inDollars = await post(paidInDollars(25_480_500, '1000'), { currencyCode: 'USD' });
    const inDong = await post(paymentLines(books));
    await edit(inDollars.id, { lines: paidInDollars(10_192_000, '400') });
    await edit(inDong.id, { currencyCode: 'USD', lines: paidInDollars(12_740_000, '500') });

    const ledger = await readLedger(account.id, JANUARY, Misa);
    expect(ledger.lines.map(({ credit, foreign }) => [credit, foreign])).toEqual([
      [10_192_000, { currencyCode: 'USD', amount: '400.00', exchangeRate: '25480.000000' }],
      [12_740_000, { currencyCode: 'USD', amount: '500.00', exchangeRate: '25480.000000' }],
    ]);
    const paidFromBank = async (version?: EBooksVersion) => {
      const query = `${periodsOf(books.january)}&currencyCode=USD`;
      const { rows } = trialBalanceSchema.parse(await read(`trial-balance?${query}`, version));
      const row = rows.find(({ account: { id } }) => id === account.id);
      return [row?.periodCredit, row?.foreign];
    };
    const dollars = (amount: string) => ({
      openingDebit: '0.00',
      openingCredit: '0.00',
      periodDebit: '0.00',
      periodCredit: amount,
      closingDebit: '0.00',
      closingCredit: amount,
    });
    expect(await paidFromBank()).toEqual([25_480_500, dollars('1000.00')]);
    expect(await paidFromBank(Misa)).toEqual([22_932_000, dollars('900.00')]);

    // In dong there, the entry takes out the dollars its original was paid in.
    await edit(inDollars.id, { currencyCode: 'VND', lines: paymentLines(books) });
    expect(await paidFromBank(Misa)).toEqual([12_740_000, dollars('500.00')]);
    expect(await paidFromBank()).toEqual([25_480_500, dollars('1000.00')]);
  });

  it('name a partner by the code it has now, and the one the edited entry was posted under', async () => {
    const consulting = await post(consultingLines(books));
    const { songHong } = books.partners;
    await app.prisma.partner.update({ where: { id: songHong.id }, data: { code: 'DT00999' } });
    await edit(consulting.id, { description: 'Theo MISA' });

    const ofSongHong = `${JANUARY}&partnerId=${songHong.id}`;
    expect((await readLedger(books.accounts.payable.id, ofSongHong, Misa)).lines).toMatchObject([
      { description: 'Theo MISA', partner: { code: 'DT00999', postedCode: songHong.code } },
    ]);
  });

  it('QT-37: count a merged partner of an edited entry for the one kept', async () => {
    const consulting = await post(consultingLines(books));
    await edit(consulting.id, { lines: feeOfMinhAn(40) });
    const { minhAn, songHong } = books.partners;
    const { payable } = books.accounts;
    await app.prisma.partner.update({
      where: { id: minhAn.id },
      data: { status: 'MERGED', mergedIntoId: songHong.id },
    });

    const merged = await readLedger(payable.id, `${JANUARY}&partnerId=${songHong.id}`, Misa);
    expect(merged.lines).toMatchObject([
      { credit: 40 * MILLION, partner: { id: songHong.id, postedCode: minhAn.code } },
    ]);
    const january = periodsOf(books.january);
    expect(await readParties(payable.id, january, Misa)).toEqual({
      [songHong.code]: [0, 0, 0, 40, 0, 40],
    });
    const apart = `${january}&partnerScope=ORIGINAL_ONLY`;
    expect(await readParties(payable.id, apart, Misa)).toEqual({
      [minhAn.code]: [0, 0, 0, 40, 0, 40],
    });
  });

  it('QT-59 d: keep the pay of an edited entry in one row, whatever team is asked for', async () => {
    const { expense, vat } = books.accounts;
    const item = await app.prisma.expenseItem.create({
      data: {
        code: 'LUONG',
        name: 'Lương và các khoản trích theo lương',
        nameFold: foldSearchText('Lương và các khoản trích theo lương'),
        level: 1,
        nature: 'ADMIN',
        status: 'ACTIVE',
      },
    });
    const addTeam = (code: string, name: string) =>
      app.prisma.department.create({ data: { companyId: books.company.id, code, name } });
    const [accounting, sales] = [await addTeam('KT', 'Kế toán'), await addTeam('BH', 'Bán hàng')];
    const payOf = (team: { id: string }, millions: number) =>
      lineOf(
        expense,
        { debit: millions * MILLION },
        { expenseItemId: item.id, departmentId: team.id },
      );
    const entry = await post(consultingLines(books));
    await edit(entry.id, {
      lines: [payOf(accounting, 7), payOf(sales, 9), lineOf(vat, { credit: 16 * MILLION })],
    });
    const viewer = await registerClerk(app, books.company, CompanyRole.REPORT_VIEWER, [View]);

    const ofSales = `${JANUARY}&departmentId=${sales.id}`;
    expect((await readLedger(expense.id, ofSales, Misa)).lines).toMatchObject([
      { debit: 9 * MILLION, payrollMasked: false },
    ]);
    expect((await readLedger(expense.id, ofSales, Misa, viewer)).lines).toMatchObject([
      { debit: 16 * MILLION, payrollMasked: true, misa: { state: Open, labels: [Edited] } },
    ]);
  });

  it('QT-59 d: never narrow what a payroll import holds back to one employee', async () => {
    await resetDatabase(app.prisma);
    const { company, accounts, accountant } = await openPayrollBooks(app);
    const advances = accounts.get('141');
    if (!advances) throw new Error('the standard chart lost 141');
    const imports = payrollApi(app, accountant);
    const created = await imports.create([
      { ...NV012, advance: 1_000_000, netPay: 18_780_000 },
      { ...NV015, advance: 2_500_000, netPay: 10_925_000 },
    ]);
    const { id, version } = payrollImportSchema.loose().parse(created.data);
    expect((await imports.post(id, version)).status).toBe(200);
    const viewer = await registerClerk(app, company, CompanyRole.REPORT_VIEWER, [View]);
    const employees = await app.prisma.employee.findMany({
      where: { companyId: company.id, code: { in: [NV012.code, NV015.code] } },
      orderBy: { code: 'asc' },
    });

    /** What July held back and the balance August opens with, asked for one employee after another. */
    const readEach = (clerk: IClerk, version?: EBooksVersion) =>
      Promise.all(
        employees.map(async ({ id: employeeId }) => {
          const readDays = (days: string) =>
            readLedger(advances.id, `${days}&employeeId=${employeeId}`, version, clerk);
          const july = await readDays('from=2025-07-01&to=2025-07-31');
          const august = await readDays('from=2025-08-01&to=2025-08-31');
          return {
            held: july.lines.map(({ credit, payrollMasked }) => [credit, payrollMasked]),
            total: july.totalCredit,
            nextOpening: august.openingBalance?.amount,
          };
        }),
      );
    const alike = (held: number[]) => {
      const total = held.reduce((sum, credit) => sum + credit, 0);
      const answer = { held: held.map((credit) => [credit, true]), total, nextOpening: total };
      return [answer, answer];
    };
    expect(await readEach(viewer)).toEqual(alike([1_000_000, 2_500_000]));
    expect(await readEach(viewer, Misa)).toEqual(alike([1_000_000, 2_500_000]));

    // The accountant, who sees pay, has NV012 owe half a million more there: Nợ 3341 / Có 141.
    const misa = misaVersionApi(app, accountant);
    const { journalEntryId } = await app.prisma.journalEntryLine.findFirstOrThrow({
      where: { accountId: advances.id, employeeId: employees[0]?.id },
    });
    const detail = misaEntryDetailSchema.parse((await misa.read(journalEntryId)).data);
    const raise = (amount: number) => (amount === 1_000_000 ? 1_500_000 : amount);
    const lines = editOf(detail).entry.lines.map((line) => ({
      ...line,
      debit: raise(line.debit),
      credit: raise(line.credit),
    }));
    expect((await misa.edit(journalEntryId, editOf(detail, { lines }))).status).toBe(200);

    expect(await readEach(viewer, Misa)).toEqual(alike([1_500_000, 2_500_000]));
    expect(await readEach(viewer)).toEqual(alike([1_000_000, 2_500_000]));
    expect((await readEach(accountant, Misa)).map(({ held }) => held)).toEqual([
      [[1_500_000, false]],
      [[2_500_000, false]],
    ]);
  });

  it('LEDGER_RANGE_TOO_WIDE: count the lines followed and the lines edited together', async () => {
    const { expense, vat } = books.accounts;
    const perEntry = 250;
    for (let posted = 0; posted < LEDGER_LINES_MAX; posted += perEntry) {
      await post([
        ...Array.from({ length: perEntry }, () => lineOf(expense, { debit: 1_000 })),
        lineOf(vat, { credit: perEntry * 1_000 }),
      ]);
    }
    const payment = await post(paymentLines(books));
    const full = await readLedger(expense.id, JANUARY, Misa);
    expect(full.lineCount).toBe(LEDGER_LINES_MAX);

    await edit(payment.id, { lines: feeOfMinhAn(20) });

    const ledger = `accounts/${expense.id}`;
    const wide = await app.api.get(`/ledger/${ledger}?${JANUARY}&version=${Misa}`, chief);
    expect([wide.status, wide.code]).toEqual([422, EApiErrorCode.LedgerRangeTooWide]);
    expect((await readLedger(expense.id, JANUARY)).lineCount).toBe(LEDGER_LINES_MAX);
  }, 120_000);

  it('go into files that name their version, with how each entry stands', async () => {
    const consulting = await post(consultingLines(books));
    await edit(consulting.id, { lines: feeOfMinhAn(40) });
    const { payable } = books.accounts;
    const ledger = `accounts/${payable.id}/export?${JANUARY}`;
    const january = periodsOf(books.january);
    const headOf = ({ rows }: { rows: unknown[][] }) =>
      rows.find(([label]) => label === 'Version')?.slice(0, 2);

    const ofMisa = await exportLedgerFile(app, `${ledger}&version=${Misa}`, chief);

    expect(headOf(ofMisa)).toEqual(['Version', 'Version MISA']);
    expect(ofMisa.rows.slice(-5).map((row) => row.slice(5))).toEqual([
      ['Có', 'Số dư', 'Trạng thái', 'Nhãn'],
      [null, 0, null, null],
      [40 * MILLION, 40 * MILLION, 'Chưa chốt', 'Đã sửa khác version gốc'],
      [40 * MILLION, null, null, null],
      [null, 40 * MILLION, null, null],
    ]);
    const logged = await app.prisma.auditLog.findFirstOrThrow({
      where: { action: EAuditAction.Export },
      orderBy: { seq: 'desc' },
    });
    expect(logged.after).toMatchObject({
      screen: 'ACCOUNT_LEDGER',
      filter: { accountId: payable.id, version: Misa },
    });

    const ofOriginal = await exportLedgerFile(app, ledger, chief);
    expect(headOf(ofOriginal)).toEqual(['Version', 'Version gốc']);
    expect(ofOriginal.rows.at(-1)).toHaveLength(7);
    expect(ofOriginal.rows.at(-1)?.at(-1)).toBe(33 * MILLION);

    for (const [path, original, misa] of [
      [`trial-balance/export?${january}`, 33 * MILLION, 40 * MILLION],
      [`party-balances/export?accountId=${payable.id}&${january}`, 33 * MILLION, 40 * MILLION],
    ] as const) {
      const [first, second] = [
        await exportLedgerFile(app, path, chief),
        await exportLedgerFile(app, `${path}&version=${Misa}`, chief),
      ];
      expect([headOf(first), first.rows.at(-1)?.at(-1)]).toEqual([
        ['Version', 'Version gốc'],
        original,
      ]);
      expect([headOf(second), second.rows.at(-1)?.at(-1)]).toEqual([
        ['Version', 'Version MISA'],
        misa,
      ]);
    }
  });

  it('never tell a company what another one edited', async () => {
    const consulting = await post(consultingLines(books));
    await edit(consulting.id, { lines: feeOfMinhAn(40) });
    const { payable } = books.accounts;
    const stranger = await registerClerk(app, await createCompany(app), CompanyRole.CEO, [View]);
    const year = await app.prisma.fiscalYear.create({
      data: {
        companyId: stranger.companyId,
        year: 2027,
        startDate: toDateColumn('2027-01-01'),
        endDate: toDateColumn('2027-12-31'),
      },
    });
    const january = await app.prisma.accountingPeriod.create({
      data: {
        companyId: stranger.companyId,
        fiscalYearId: year.id,
        number: 1,
        startDate: toDateColumn('2027-01-01'),
        endDate: toDateColumn('2027-01-31'),
      },
    });

    for (const days of [JANUARY, FEBRUARY]) {
      expect(await readLedger(payable.id, days, Misa, stranger)).toMatchObject({
        lineCount: 0,
        totalCredit: 0,
        openingBalance: { amount: 0 },
      });
    }
    expect(await readTrialBalance(periodsOf(january), Misa, stranger)).toEqual({});
    expect(await readParties(payable.id, periodsOf(january), Misa, stranger)).toEqual({});
  });

  it('refuse a version there is not', async () => {
    const { payable } = books.accounts;
    const january = periodsOf(books.january);

    for (const path of [
      `accounts/${payable.id}?${JANUARY}`,
      `trial-balance?${january}`,
      `party-balances?accountId=${payable.id}&${january}`,
    ]) {
      const reply = await app.api.get(`/ledger/${path}&version=GOC`, chief);
      expect([reply.status, reply.code]).toEqual([400, EApiErrorCode.ValidationFailed]);
    }
  });
});
