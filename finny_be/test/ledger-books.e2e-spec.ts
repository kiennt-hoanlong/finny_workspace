import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EDocumentNumberSource,
  EEntrySide,
  EExchangeRateType,
  ELedgerPartnerCode,
  EPermissionAction,
  foldSearchText,
  IAccountLedger,
  IBalanceFigures,
  IJournalEntry,
  IJournalEntryLineInput,
  LEDGER_LINES_MAX,
} from '@finny/shared';
import {
  Account,
  AccountingPeriod,
  CashSourceStatus,
  CompanyRole,
  Employee,
  ExpenseItem,
  Prisma,
} from '@prisma/client';
import { toDateColumn } from '../src/database/date-column';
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
  OWN,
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
import { mentionsSchema } from './support/schemas';

const { View, Create, Update, Delete, Post, AmendPosted } = EPermissionAction;
const { Debit, Credit } = EEntrySide;

const MILLION = 1_000_000;
const JANUARY = 'from=2027-01-01&to=2027-01-31';
/** A currency of this file: currencies survive the reset. */
const FOREIGN = `${OWN}L`;

type TFigureRow = [number, number, number, number, number, number];

/** The six figures of a row, in millions, in the order of the table of FIN-13 "Ví dụ". */
const inMillions = (row: IBalanceFigures): TFigureRow => [
  row.openingDebit / MILLION,
  row.openingCredit / MILLION,
  row.periodDebit / MILLION,
  row.periodCredit / MILLION,
  row.closingDebit / MILLION,
  row.closingCredit / MILLION,
];

/**
 * FIN-13 G5, routes 5.1, 5.2, 5.3 and 5.5 (UC 4.7 to 4.9): the ledger of an account, the trial
 * balance, the balances by party and their files, over the books of the example of Mindra.
 */
describe('Ledger books (e2e)', () => {
  let app: ITestApp;
  let catalogues: IJournalCatalogues;
  let books: IJournalBooks;
  let december: AccountingPeriod;
  /** Holds every cell: posts, amends and cancels. */
  let chief: IClerk;
  /** "Xem báo cáo": sees the books, not what each person is paid. */
  let viewer: IClerk;

  const get = (path: string, clerk: IClerk = books.accountant) =>
    app.api.get(path, { token: clerk.token, companyId: clerk.companyId });

  const readLedger = async (accountId: string, query = JANUARY, clerk?: IClerk) => {
    const reply = await get(`/ledger/accounts/${accountId}?${query}`, clerk);
    expect(reply.status).toBe(200);
    return accountLedgerSchema.parse(reply.data);
  };
  const periodsOf = (from: AccountingPeriod, to = from) =>
    `fromPeriodId=${from.id}&toPeriodId=${to.id}`;
  const readTrialBalance = async (query = periodsOf(books.january), clerk?: IClerk) => {
    const reply = await get(`/ledger/trial-balance?${query}`, clerk);
    expect(reply.status).toBe(200);
    return trialBalanceSchema.parse(reply.data);
  };
  const readParties = async (
    accountId: string,
    query = periodsOf(books.january),
    clerk?: IClerk,
  ) => {
    const reply = await get(`/ledger/party-balances?accountId=${accountId}&${query}`, clerk);
    expect(reply.status).toBe(200);
    return partyBalancesSchema.parse(reply.data);
  };

  /** Posts an entry through "Lưu và ghi sổ". */
  const post = async (
    lines: IJournalEntryLineInput[],
    over: Parameters<typeof entryOf>[2] = {},
  ): Promise<IJournalEntry> => {
    const day = over.postingDate ?? '2027-01-12';
    const reply = await journalApi(app.api, chief).create({
      ...entryOf(books, lines, { documentDate: day, ...over }),
      post: true,
    });
    const saved = reply.status === 201 ? savedJournalEntrySchema.parse(reply.data) : null;
    if (saved?.postResult?.posted !== true) {
      throw new Error(
        `not posted (${reply.status}): ${JSON.stringify(saved?.postResult ?? reply.body)}`,
      );
    }
    return saved.entry;
  };

  const amend = async (entry: IJournalEntry, lines: IJournalEntryLineInput[]): Promise<void> => {
    const reply = await app.api.post(`/journal-entries/${entry.id}/amend`, {
      token: chief.token,
      companyId: chief.companyId,
      body: {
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
        },
      },
    });
    expect(reply.status).toBe(200);
  };

  const cancel = async (entry: IJournalEntry): Promise<void> => {
    const reply = await app.api.post(`/journal-entries/${entry.id}/cancel`, {
      token: chief.token,
      companyId: chief.companyId,
      body: { version: entry.version, reason: 'Ghi nhầm khoản chi cá nhân' },
    });
    expect(reply.status).toBe(200);
  };

  const addAccount = (
    code: string,
    over: Partial<Prisma.AccountUncheckedCreateInput> = {},
  ): Promise<Account> =>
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

  const addEmployee = async (code: string, fullName: string): Promise<Employee> => {
    const department = await app.prisma.department.upsert({
      where: { companyId_code: { companyId: books.company.id, code: 'KT' } },
      update: {},
      create: { companyId: books.company.id, code: 'KT', name: 'Kế toán' },
    });
    return app.prisma.employee.create({
      data: {
        companyId: books.company.id,
        code,
        fullName,
        departmentId: department.id,
        status: 'ACTIVE',
      },
    });
  };

  const addExpenseItem = (code: string, name: string): Promise<ExpenseItem> =>
    app.prisma.expenseItem.create({
      data: {
        code,
        name,
        nameFold: foldSearchText(name),
        level: 1,
        nature: 'ADMIN',
        status: 'ACTIVE',
      },
    });

  const addPartner = (code: string, name: string) =>
    app.prisma.partner.create({
      data: {
        code,
        name,
        isCustomer: true,
        createdById: books.accountant.userId,
        updatedById: books.accountant.userId,
      },
    });

  /**
   * The example of Mindra: what the company opens January 2027 with, posted in December, then
   * P1-S1 to P2-S2. BT-2027-00001 is amended to 35.200.000, BT-2027-00002 to 25.000.000 and
   * BT-2027-00003 cancelled.
   */
  const postExample = async () => {
    const overhead = await addAccount('642', { type: 'EXPENSE' });
    const supplies = await addAccount('6423', { type: 'EXPENSE', parentId: overhead.id, level: 2 });
    await app.prisma.account.update({
      where: { id: books.accounts.expense.id },
      data: { parentId: overhead.id, level: 2 },
    });
    const cash = await addAccount('111');
    const receivable = await addAccount('131', { tracksPartner: true, balanceNature: 'BOTH' });
    const advance = await addAccount('141', { requiresEmployee: true, balanceNature: 'BOTH' });
    const equity = { type: 'EQUITY', balanceNature: 'CREDIT' } as const;
    const accounts = {
      overhead,
      supplies,
      cash,
      receivable,
      advance,
      fixedAssets: await addAccount('211'),
      depreciation: await addAccount('214', { balanceNature: 'CREDIT' }),
      capital: await addAccount('4111', equity),
      profit: await addAccount('4211', equity),
    };
    const customer = await addPartner('KH00001', 'Công ty Khách Hàng');
    const { id: employeeId } = await addEmployee('NV001', 'Trần Lan');
    const { songHong, minhAn } = books.partners;
    await post(
      [
        lineOf(cash, { debit: 50 * MILLION }),
        lineOf(
          books.accounts.bank,
          { debit: 800 * MILLION },
          { fundSourceId: books.vietcombankId },
        ),
        lineOf(receivable, { debit: 220 * MILLION }, { partnerId: customer.id }),
        lineOf(advance, { debit: 10 * MILLION }, { employeeId }),
        lineOf(accounts.fixedAssets, { debit: 300 * MILLION }),
        lineOf(accounts.depreciation, { credit: 60 * MILLION }),
        lineOf(books.accounts.payable, { credit: 120 * MILLION }, { partnerId: minhAn.id }),
        lineOf(accounts.capital, { credit: 1_000 * MILLION }),
        lineOf(accounts.profit, { credit: 200 * MILLION }),
      ],
      {
        postingDate: '2026-12-31',
        description: 'Số dư chuyển sang',
        documentNumberSource: EDocumentNumberSource.Manual,
        documentNumber: 'SD-2026',
      },
    );
    const consulting = await post(consultingLines(books));
    const payment = await post(paymentLines(books), {
      postingDate: '2027-01-15',
      description: 'Trả tiền Minh An',
    });
    await amend(payment, [
      lineOf(books.accounts.payable, { debit: 25 * MILLION }, { partnerId: minhAn.id }),
      lineOf(books.accounts.bank, { credit: 25 * MILLION }, { fundSourceId: books.vietcombankId }),
    ]);
    await amend(consulting, [
      lineOf(books.accounts.expense, { debit: 32 * MILLION }),
      lineOf(books.accounts.vat, { debit: 3_200_000 }),
      lineOf(books.accounts.payable, { credit: 35_200_000 }, { partnerId: songHong.id }),
    ]);
    const personal = await post(
      [lineOf(supplies, { debit: 4 * MILLION }), lineOf(cash, { credit: 4 * MILLION })],
      { postingDate: '2027-01-22', description: 'Mua văn phòng phẩm' },
    );
    await cancel(personal);
    return { ...accounts, customer, employeeId, consulting, payment };
  };

  /** 334 kept by employee, with the pay of two people in one entry of January. */
  const postPay = async () => {
    const payable = await addAccount('334', {
      type: 'LIABILITY',
      balanceNature: 'BOTH',
      requiresEmployee: true,
    });
    const an = await addEmployee('NV012', 'Nguyễn An');
    const binh = await addEmployee('NV013', 'Lê Bình');
    const entry = await post(
      [
        lineOf(books.accounts.expense, { debit: 50 * MILLION }),
        lineOf(
          payable,
          { credit: 30 * MILLION },
          { employeeId: an.id, description: 'Lương anh An' },
        ),
        lineOf(
          payable,
          { credit: 20 * MILLION },
          { employeeId: binh.id, description: 'Lương chị Bình' },
        ),
      ],
      { description: 'Lương tháng 1' },
    );
    return { payable, an, binh, entry };
  };

  /** A figure of a balance table, against the ledger it leads to (UC 4.9 bước 1). */
  const expectToAgree = (figures: IBalanceFigures, ledger: IAccountLedger): void => {
    const net = (balance: IAccountLedger['openingBalance']) =>
      balance === null ? NaN : balance.side === Debit ? balance.amount : -balance.amount;
    const sumOf = (side: 'debit' | 'credit') =>
      ledger.lines.reduce((sum, line) => sum + line[side], 0);
    expect({
      opening: figures.openingDebit - figures.openingCredit,
      debit: figures.periodDebit,
      credit: figures.periodCredit,
      closing: figures.closingDebit - figures.closingCredit,
    }).toEqual({
      opening: net(ledger.openingBalance),
      debit: sumOf('debit'),
      credit: sumOf('credit'),
      closing: net(ledger.closingBalance),
    });
    expect(ledger).toMatchObject({ totalDebit: sumOf('debit'), totalCredit: sumOf('credit') });
  };

  const exportFile = (path: string, clerk: IClerk = books.accountant) =>
    exportLedgerFile(app, path, clerk);
  const exportRefused = (path: string, clerk: IClerk = books.accountant) =>
    app.api.post(`/ledger/${path}`, { token: clerk.token, companyId: clerk.companyId, body: {} });

  beforeAll(async () => {
    app = await startApp();
    catalogues = await addJournalCatalogues(app);
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    books = await openJournalBooks(app, catalogues);
    const year = await app.prisma.fiscalYear.create({
      data: {
        companyId: books.company.id,
        year: 2026,
        startDate: toDateColumn('2026-01-01'),
        endDate: toDateColumn('2026-12-31'),
      },
    });
    december = await app.prisma.accountingPeriod.create({
      data: {
        companyId: books.company.id,
        fiscalYearId: year.id,
        number: 12,
        startDate: toDateColumn('2026-12-01'),
        endDate: toDateColumn('2026-12-31'),
      },
    });
    chief = await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, [
      View,
      Create,
      Update,
      Delete,
      Post,
      AmendPosted,
    ]);
    viewer = await registerClerk(app, books.company, CompanyRole.REPORT_VIEWER, [View]);
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await app.prisma.currency.deleteMany({ where: { code: FOREIGN } });
    await dropJournalCatalogues(app, catalogues);
    await app.close();
  });

  describe('P3-S1: the example of Mindra', () => {
    it('gives the trial balance of January 2027, figure by figure', async () => {
      await postExample();

      const { range, rows, total } = await readTrialBalance();

      expect(range).toEqual({
        from: '2027-01-01',
        to: '2027-01-31',
        startsPeriod: true,
        endsPeriod: true,
        isFirstPeriod: false,
        previousRange: { from: '2026-12-01', to: '2026-12-31' },
      });
      expect(rows.map((row) => [row.account.code, row.level, ...inMillions(row)])).toEqual([
        ['111', 1, 50, 0, 0, 0, 50, 0],
        ['112', 1, 800, 0, 0, 25, 775, 0],
        ['131', 1, 220, 0, 0, 0, 220, 0],
        ['133', 1, 0, 0, 3.2, 0, 3.2, 0],
        ['141', 1, 10, 0, 0, 0, 10, 0],
        ['211', 1, 300, 0, 0, 0, 300, 0],
        ['214', 1, 0, 60, 0, 0, 0, 60],
        ['331', 1, 0, 120, 25, 35.2, 0, 130.2],
        ['4111', 1, 0, 1_000, 0, 0, 0, 1_000],
        ['4211', 1, 0, 200, 0, 0, 0, 200],
        ['642', 1, 0, 0, 32, 0, 32, 0],
        ['6427', 2, 0, 0, 32, 0, 32, 0],
      ]);
      expect(inMillions(total)).toEqual([1_380, 1_380, 60.2, 60.2, 1_390.2, 1_390.2]);
      expect(
        rows.filter(({ tracksParty }) => tracksParty).map(({ account }) => account.code),
      ).toEqual(['131', '141', '331']);
    });

    it('splits the 130.200.000 of 331 between Sông Hồng and Minh An, and leads to its lines', async () => {
      const { consulting, payment } = await postExample();
      const { payable } = books.accounts;
      const { songHong, minhAn } = books.partners;

      const table = await readParties(payable.id);

      expect(table.account).toMatchObject({ code: '331', tracksParty: true });
      expect(table.rows.map((row) => [row.party?.code, ...inMillions(row)])).toEqual([
        ['DT00150', 0, 0, 0, 35.2, 0, 35.2],
        [minhAn.code, 0, 120, 25, 0, 0, 95],
      ]);
      expect(inMillions(table.total)).toEqual([0, 120, 25, 35.2, 0, 130.2]);

      const ledger = await readLedger(payable.id);
      expect(ledger).toMatchObject({
        account: { code: '331', tracksParty: true, tracksForeignCurrency: false },
        party: null,
        openingBalance: { side: Credit, amount: 120 * MILLION },
        lineCount: 2,
        closingBalance: { side: Credit, amount: 130_200_000 },
      });
      expect(ledger.lines).toMatchObject([
        {
          id: consulting.lines[2]?.id,
          entry: {
            id: consulting.id,
            entryNumber: 'BT-2027-00001',
            documentNumber: 'PKT-2027-00001',
          },
          postingDate: '2027-01-12',
          description: 'Chi phí tư vấn tháng 1',
          contraAccountText: '133, 6427',
          debit: 0,
          credit: 35_200_000,
          balance: { side: Credit, amount: 155_200_000 },
          partner: { id: songHong.id, code: 'DT00150', postedCode: 'DT00150' },
          foreign: null,
          payrollMasked: false,
        },
        {
          entry: { id: payment.id },
          debit: 25 * MILLION,
          credit: 0,
          balance: { side: Credit, amount: 130_200_000 },
        },
      ]);
    });

    it('has every figure of 5.2 and 5.3 come to the lines 5.1 gives for the same days', async () => {
      const { overhead } = await postExample();
      // A partner on the other side of the account: 5.2 shows both, the ledger one net balance.
      await post(
        [
          lineOf(
            books.accounts.payable,
            { debit: 40 * MILLION },
            { partnerId: books.partners.songHong.id },
          ),
          lineOf(
            books.accounts.bank,
            { credit: 40 * MILLION },
            { fundSourceId: books.vietcombankId },
          ),
        ],
        { postingDate: '2027-02-03', description: 'Trả trước Sông Hồng' },
      );

      for (const [query, days] of [
        [periodsOf(books.january), JANUARY],
        [periodsOf(books.february), 'from=2027-02-01&to=2027-02-28'],
        [periodsOf(december, books.february), 'from=2026-12-01&to=2027-02-28'],
      ] as const) {
        const { rows } = await readTrialBalance(query);
        expect(rows.map(({ account }) => account.id)).toContain(overhead.id);
        for (const row of rows) {
          expectToAgree(row, await readLedger(row.account.id, days));
          if (row.tracksParty) {
            const parties = await readParties(row.account.id, query);
            expect(inMillions(parties.total)).toEqual(inMillions(row));
            for (const { party, ...figures } of parties.rows) {
              const filter = party?.kind === 'EMPLOYEE' ? 'employeeId' : 'partnerId';
              expectToAgree(
                figures,
                await readLedger(row.account.id, `${days}&${filter}=${party?.id ?? ''}`),
              );
            }
          }
        }
      }

      const february = await readParties(books.accounts.payable.id, periodsOf(books.february));
      expect(inMillions(february.total)).toEqual([0, 130.2, 40, 0, 4.8, 95]);
    });

    it('starts the first period from nothing, and takes the periods of a query as days', async () => {
      const { cash } = await postExample();

      const ledger = await readLedger(cash.id, periodsOf(december, books.january));

      expect(ledger.range).toEqual({
        from: '2026-12-01',
        to: '2027-01-31',
        startsPeriod: true,
        endsPeriod: true,
        isFirstPeriod: true,
        previousRange: null,
      });
      expect(ledger.openingBalance?.amount).toBe(0);
      // The cancelled BT-2027-00003 is in no ledger (QT-06).
      expect(ledger.lines.map(({ entry }) => entry.entryNumber)).toEqual(['BT-2026-00001']);
      expect(ledger.closingBalance).toEqual({ side: Debit, amount: 50 * MILLION });
    });

    it('shows the accounts without a figure when asked to', async () => {
      const { supplies } = await postExample();

      const { rows } = await readTrialBalance(`${periodsOf(books.january)}&includeZero=true`);

      expect(rows.find(({ account }) => account.id === supplies.id)).toMatchObject({
        level: 2,
        periodDebit: 0,
        periodCredit: 0,
      });
    });
  });

  describe('QT-33: the balance of a year goes on into the next', () => {
    const received = (amount: number): IJournalEntryLineInput[] => [
      lineOf(books.accounts.bank, { debit: amount }, { fundSourceId: books.vietcombankId }),
      lineOf(books.accounts.payable, { credit: amount }, { partnerId: books.partners.songHong.id }),
    ];
    /** Money received on the last day of 2026, which the system numbers nothing in. */
    const receive = (documentNumber: string, amount: number): Promise<IJournalEntry> =>
      post(received(amount), {
        postingDate: '2026-12-31',
        documentNumberSource: EDocumentNumberSource.Manual,
        documentNumber,
      });
    /** What 112 opens `period` with, in its ledger and in the trial balance, in millions. */
    const readOpenings = async (period: AccountingPeriod) => {
      const { bank } = books.accounts;
      const { openingBalance } = await readLedger(bank.id, periodsOf(period));
      const { rows } = await readTrialBalance(periodsOf(period));
      const row = rows.find(({ account }) => account.id === bank.id);
      return [openingBalance?.amount, row?.openingDebit].map((amount) => (amount ?? 0) / MILLION);
    };

    it('S1 opens January with December, though not locked, and follows what is done there', async () => {
      await receive('BC-1', 500 * MILLION);
      expect(await readOpenings(books.january)).toEqual([500, 500]);

      const late = await receive('BC-2', 10 * MILLION);
      expect(await readOpenings(books.january)).toEqual([510, 510]);

      await amend(late, received(12 * MILLION));
      expect(await readOpenings(books.january)).toEqual([512, 512]);

      const mistaken = await receive('BC-3', 30 * MILLION);
      await cancel(mistaken);
      expect(await readOpenings(books.january)).toEqual([512, 512]);
      // The balance goes on by itself: three entries were made, and no other.
      expect(await app.prisma.journalEntry.count()).toBe(3);
    });

    it('opens a year only opened afterwards with what the books held by then', async () => {
      await receive('BC-1', 500 * MILLION);

      const { periods } = await app.prisma.fiscalYear.create({
        data: {
          companyId: books.company.id,
          year: 2028,
          startDate: toDateColumn('2028-01-01'),
          endDate: toDateColumn('2028-12-31'),
          periods: {
            create: {
              number: 1,
              startDate: toDateColumn('2028-01-01'),
              endDate: toDateColumn('2028-01-31'),
            },
          },
        },
        select: { periods: true },
      });

      expect(await Promise.all(periods.map(readOpenings))).toEqual([[500, 500]]);
    });
  });

  describe('QT-73, Bảng 3.5: the side a balance stands on', () => {
    const TAX = { type: 'LIABILITY', balanceNature: 'BOTH' } as const;
    const PROFIT = { type: 'EQUITY', balanceNature: 'CREDIT' } as const;

    const closingOf = (row: IBalanceFigures): [number, number] => [
      row.closingDebit / MILLION,
      row.closingCredit / MILLION,
    ];
    /** The closing debit and credit of every account at the end of January, in millions. */
    const readClosings = async () => {
      const { rows, total } = await readTrialBalance();
      expect(total.closingDebit).toBe(total.closingCredit);
      return rows.map((row) => [row.account.code, ...closingOf(row)]);
    };

    it('keeps both sides of 333, which is dual, and sets 4211 off against 4212 in 421', async () => {
      const tax = await addAccount('333', TAX);
      const vat = await addAccount('3331', { ...TAX, parentId: tax.id, level: 2 });
      const outputVat = await addAccount('33311', { ...TAX, parentId: vat.id, level: 3 });
      const incomeTax = await addAccount('3334', { ...TAX, parentId: tax.id, level: 2 });
      const profit = await addAccount('421', PROFIT);
      const ofBefore = await addAccount('4211', { ...PROFIT, parentId: profit.id, level: 2 });
      const ofThisYear = await addAccount('4212', { ...PROFIT, parentId: profit.id, level: 2 });

      await post([
        lineOf(books.accounts.expense, { debit: 110 * MILLION }),
        lineOf(incomeTax, { debit: 10 * MILLION }),
        lineOf(ofThisYear, { debit: 30 * MILLION }),
        lineOf(outputVat, { credit: 50 * MILLION }),
        lineOf(ofBefore, { credit: 100 * MILLION }),
      ]);

      expect(await readClosings()).toEqual([
        ['333', 10, 50],
        ['3331', 0, 50],
        ['33311', 0, 50],
        ['3334', 10, 0],
        ['421', 0, 70],
        ['4211', 0, 100],
        ['4212', 30, 0],
        ['6427', 110, 0],
      ]);
    });

    it('counts what was posted on an account before it had children, in its ledger too (QT-34)', async () => {
      const { expense, vat } = books.accounts;
      const incomeTax = await addAccount('3334', TAX);
      await post([
        lineOf(expense, { debit: 4 * MILLION }),
        lineOf(vat, { debit: 46 * MILLION }),
        lineOf(incomeTax, { credit: 50 * MILLION }),
      ]);
      const services = await addAccount('64271', {
        type: 'EXPENSE',
        parentId: expense.id,
        level: 2,
      });
      const paidOver = await addAccount('33341', { ...TAX, parentId: incomeTax.id, level: 2 });
      await post([
        lineOf(services, { debit: MILLION }),
        lineOf(paidOver, { debit: 10 * MILLION }),
        lineOf(vat, { credit: 11 * MILLION }),
      ]);

      expect(await readClosings()).toEqual([
        ['133', 35, 0],
        ['3334', 10, 50],
        ['33341', 10, 0],
        ['6427', 5, 0],
        ['64271', 1, 0],
      ]);
      expect(await readLedger(expense.id)).toMatchObject({
        lines: [{ debit: 4 * MILLION }, { debit: MILLION }],
        totalDebit: 5 * MILLION,
        closingBalance: { side: Debit, amount: 5 * MILLION },
      });
      // One net balance, where the trial balance keeps the two sides apart.
      expect((await readLedger(incomeTax.id)).closingBalance).toEqual({
        side: Credit,
        amount: 40 * MILLION,
      });
    });

    it('sets the partners of 344 off against each other, in the total by partner too (QT-35)', async () => {
      const deposits = await addAccount('344', {
        type: 'LIABILITY',
        balanceNature: 'CREDIT',
        tracksPartner: true,
      });
      const { songHong, minhAn } = books.partners;
      await post([
        lineOf(books.accounts.vat, { debit: 25 * MILLION }),
        lineOf(deposits, { debit: 5 * MILLION }, { partnerId: minhAn.id }),
        lineOf(deposits, { credit: 30 * MILLION }, { partnerId: songHong.id }),
      ]);

      const table = await readParties(deposits.id);

      expect(table.rows.map((row) => [row.party?.id, ...closingOf(row)])).toEqual([
        [songHong.id, 0, 30],
        [minhAn.id, 5, 0],
      ]);
      expect(closingOf(table.total)).toEqual([0, 25]);
      expect(await readClosings()).toEqual([
        ['133', 25, 0],
        ['344', 0, 25],
      ]);
    });
  });

  describe('5.1: the ledger of an account', () => {
    it('opens with the balance of the day before, whatever the day', async () => {
      await postExample();
      const { payable } = books.accounts;

      const ledger = await readLedger(payable.id, 'from=2027-01-13&to=2027-01-20');

      expect(ledger.range).toMatchObject({
        startsPeriod: false,
        endsPeriod: false,
        previousRange: { from: '2027-01-01', to: '2027-01-12' },
      });
      expect(ledger.openingBalance).toEqual({ side: Credit, amount: 155_200_000 });
      expect(ledger.closingBalance).toEqual({ side: Credit, amount: 130_200_000 });
      const before = await readLedger(payable.id, 'from=2027-01-01&to=2027-01-12');
      expect(before.closingBalance).toEqual(ledger.openingBalance);
    });

    it('is narrowed to a partner or a fund source with its own balance, to an expense item without', async () => {
      await postExample();
      const { payable, bank, expense } = books.accounts;
      const { minhAn } = books.partners;

      const partner = await readLedger(payable.id, `${JANUARY}&partnerId=${minhAn.id}`);
      expect(partner.party).toEqual({
        kind: 'PARTNER',
        id: minhAn.id,
        code: minhAn.code,
        name: minhAn.name,
      });
      expect(partner.openingBalance).toEqual({ side: Credit, amount: 120 * MILLION });
      expect(partner.closingBalance).toEqual({ side: Credit, amount: 95 * MILLION });
      expect(partner.lineCount).toBe(1);

      const source = await readLedger(bank.id, `${JANUARY}&fundSourceId=${books.vietcombankId}`);
      expect(source.closingBalance).toEqual({ side: Debit, amount: 775 * MILLION });
      expect(source.fundSource).toMatchObject({ id: books.vietcombankId });
      expect(partner.fundSource).toBeNull();

      const item = await addExpenseItem('CP-TV', 'Chi phí tư vấn');
      await post([
        lineOf(expense, { debit: 5 * MILLION }, { expenseItemId: item.id }),
        lineOf(books.accounts.vat, { credit: 5 * MILLION }),
      ]);
      const byItem = await readLedger(expense.id, `${JANUARY}&expenseItemId=${item.id}`);
      expect(byItem).toMatchObject({
        openingBalance: null,
        lines: [{ debit: 5 * MILLION, balance: null }],
        lineCount: 1,
        totalDebit: 5 * MILLION,
        closingBalance: null,
      });
      // 4a: the file has no balance either.
      const { rows } = await exportFile(
        `accounts/${expense.id}/export?${JANUARY}&expenseItemId=${item.id}`,
      );
      const texts = rows.flat();
      expect(texts).toEqual(expect.arrayContaining(['Hạng mục chi phí', 'CP-TV Chi phí tư vấn']));
      expect(texts).toContain('Cộng phát sinh');
      expect(texts.filter((text) => String(text).startsWith('Số dư'))).toEqual([]);
    });

    it('reads and exports the ledger of a fund source out of use, under its name', async () => {
      await postExample();
      const { bank } = books.accounts;
      const { code, name } = await app.prisma.cashSource.update({
        where: { id: books.vietcombankId },
        data: { status: CashSourceStatus.INACTIVE },
      });
      const closed = `accounts/${bank.id}/export?${JANUARY}&fundSourceId=${books.vietcombankId}`;
      expect((await readLedger(bank.id, closed.split('?')[1])).fundSource).toMatchObject({ code });
      const { rows } = await exportFile(closed);
      const label = `${code} ${name}`;
      expect(rows.flat()).toContain(`Sổ chi tiết ${bank.code} · ${label}`);
      expect(rows.map((row) => row.slice(0, 2))).toContainEqual(['Nguồn tiền', label]);
    });

    it('hides lines by the search without changing a figure', async () => {
      await postExample();

      const ledger = await readLedger(books.accounts.payable.id, `${JANUARY}&q=tra%20TIEN`);

      expect(ledger.lines.map(({ entry }) => entry.entryNumber)).toEqual(['BT-2027-00002']);
      expect(ledger).toMatchObject({
        lineCount: 2,
        totalDebit: 25 * MILLION,
        totalCredit: 35_200_000,
        closingBalance: { side: Credit, amount: 130_200_000 },
      });
    });

    it('QT-37: counts a merged partner for the one kept, or on its own by the original code', async () => {
      await postExample();
      const { songHong, minhAn } = books.partners;
      const { payable } = books.accounts;
      await app.prisma.partner.update({
        where: { id: minhAn.id },
        data: { status: 'MERGED', mergedIntoId: songHong.id },
      });

      const merged = await readLedger(payable.id, `${JANUARY}&partnerId=${minhAn.id}`);
      expect(merged.party?.id).toBe(songHong.id);
      expect(merged.closingBalance).toEqual({ side: Credit, amount: 130_200_000 });
      expect(merged.lines[1]?.partner).toEqual({
        id: songHong.id,
        code: 'DT00150',
        name: 'Công ty Sông Hồng',
        postedCode: minhAn.code,
      });

      const original = await readLedger(
        payable.id,
        `${JANUARY}&partnerId=${minhAn.id}&partnerScope=ORIGINAL_ONLY`,
      );
      expect(original.party?.id).toBe(minhAn.id);
      expect(original.closingBalance).toEqual({ side: Credit, amount: 95 * MILLION });
      expect(original.lines[0]?.partner?.id).toBe(minhAn.id);

      const table = await readParties(payable.id);
      expect(table.rows.map((row) => [row.party?.id, ...inMillions(row)])).toEqual([
        [songHong.id, 0, 120, 25, 35.2, 0, 130.2],
      ]);
      const apart = await readParties(
        payable.id,
        `${periodsOf(books.january)}&partnerScope=ORIGINAL_ONLY`,
      );
      expect(apart.rows).toHaveLength(2);
    });

    it('says the amount and the rate of a line in a foreign currency, and adds that currency up', async () => {
      await app.prisma.currency.upsert({
        where: { code: FOREIGN },
        update: {},
        create: { code: FOREIGN, name: 'Đô la thử', decimals: 2 },
      });
      const { songHong } = books.partners;
      const group = await addAccount('156');
      const receivable = await addAccount('1311', {
        parentId: group.id,
        level: 2,
        tracksForeignCurrency: true,
        tracksPartner: true,
      });
      const inForeign = {
        foreignAmount: '2000.50',
        rateType: EExchangeRateType.Actual,
      };
      await post(
        [
          lineOf(receivable, { debit: 50_812_700 }, { partnerId: songHong.id, ...inForeign }),
          lineOf(books.accounts.vat, { credit: 50_812_700 }, inForeign),
        ],
        { currencyCode: FOREIGN },
      );

      const ledger = await readLedger(group.id);
      expect(ledger.account.tracksForeignCurrency).toBe(true);
      expect(ledger.lines[0]).toMatchObject({
        debit: 50_812_700,
        foreign: { currencyCode: FOREIGN, amount: '2000.50', exchangeRate: '25400.000000' },
      });

      const query = `${periodsOf(books.january)}&currencyCode=${FOREIGN}`;
      const figures = {
        periodDebit: 50_812_700,
        closingDebit: 50_812_700,
        foreign: {
          openingDebit: '0.00',
          openingCredit: '0.00',
          periodDebit: '2000.50',
          periodCredit: '0.00',
          closingDebit: '2000.50',
          closingCredit: '0.00',
        },
      };
      const { rows } = await readTrialBalance(query);
      expect(rows.find(({ account }) => account.id === group.id)).toMatchObject(figures);
      const parties = await readParties(receivable.id, query);
      expect(parties.rows).toMatchObject([{ party: { id: songHong.id }, ...figures }]);
      const file = await exportFile(`trial-balance/export?${query}`);
      expect(file.rows.flat()).toContain(`Phát sinh Nợ (${FOREIGN})`);
      expect(file.rows.flat()).toContain(2000.5);
    });

    it('LEDGER_RANGE_TOO_WIDE: never cuts a ledger of too many lines short', async () => {
      const { expense, vat } = books.accounts;
      const perEntry = 250;
      for (let posted = 0; posted <= LEDGER_LINES_MAX; posted += perEntry) {
        await post([
          ...Array.from({ length: perEntry }, () => lineOf(expense, { debit: 1_000 })),
          lineOf(vat, { credit: perEntry * 1_000 }),
        ]);
      }

      const wide = await get(`/ledger/accounts/${expense.id}?${JANUARY}`);
      expect([wide.status, wide.code]).toEqual([422, EApiErrorCode.LedgerRangeTooWide]);
      const file = await exportRefused(`accounts/${expense.id}/export?${JANUARY}`);
      expect([file.status, file.code]).toEqual([422, EApiErrorCode.LedgerRangeTooWide]);
      // Its balance is read from the periods: days without a line are no trouble.
      const february = await readLedger(expense.id, 'from=2027-02-01&to=2027-02-28');
      expect(february.openingBalance?.amount).toBeGreaterThan(LEDGER_LINES_MAX * 1_000);
    }, 120_000);
  });

  describe('QT-59 d: what each person is paid', () => {
    it('P3-S2: is one row for who may not see it, whoever the ledger of 334 is narrowed to', async () => {
      const { payable, an, binh, entry } = await postPay();

      const detailed = await readLedger(payable.id);
      expect(detailed.lines.map(({ employee, credit }) => [employee?.code, credit])).toEqual([
        ['NV012', 30 * MILLION],
        ['NV013', 20 * MILLION],
      ]);
      const ofAn = await readLedger(payable.id, `${JANUARY}&employeeId=${an.id}`);
      expect(ofAn).toMatchObject({ party: { code: 'NV012' }, totalCredit: 30 * MILLION });

      const all = await readLedger(payable.id, JANUARY, viewer);
      expect(all.lines).toEqual([
        {
          // The line that stands for them on the page of the entry too.
          id: entry.lines[1]?.id,
          entry: {
            id: entry.id,
            entryNumber: entry.entryNumber,
            documentNumber: entry.documentNumber,
          },
          postingDate: '2027-01-12',
          description: null,
          contraAccountText: '6427',
          debit: 0,
          credit: 50 * MILLION,
          balance: { side: Credit, amount: 50 * MILLION },
          partner: null,
          employee: null,
          foreign: null,
          payrollMasked: true,
          misa: null,
        },
      ]);
      // Naming one of them, or their department, leaves the very same ledger, which then says so.
      for (const filter of [
        `employeeId=${an.id}`,
        `employeeId=${binh.id}`,
        `employeeId=${an.id}&q=${encodeURIComponent(entry.entryNumber ?? '')}`,
      ]) {
        expect(await readLedger(payable.id, `${JANUARY}&${filter}`, viewer)).toEqual({
          ...all,
          includesHiddenPay: true,
        });
      }
      const byDepartment = await readLedger(
        payable.id,
        `${JANUARY}&departmentId=${an.departmentId}`,
        viewer,
      );
      expect(byDepartment).toMatchObject({ totalCredit: 50 * MILLION, openingBalance: null });
      // The search does not say whose pay a row holds.
      const searched = await readLedger(payable.id, `${JANUARY}&q=anh%20An`, viewer);
      expect(searched.lines).toEqual([]);
    });

    it('is told in full to HR, who holds nothing but "Xem" of the books', async () => {
      const { payable } = await postPay();
      const hr = await registerClerk(app, books.company, CompanyRole.HR, [View]);

      expect(await readLedger(payable.id, JANUARY, hr)).toEqual(
        await readLedger(payable.id, JANUARY),
      );
    });

    it('is one row on an expense account too, whatever team or project is asked for', async () => {
      const { an } = await postPay();
      const item = await addExpenseItem('LUONG', 'Lương và các khoản trích theo lương');
      const { expense, vat } = books.accounts;
      const other = await app.prisma.department.create({
        data: { companyId: books.company.id, code: 'BH', name: 'Bán hàng' },
      });
      const entry = await post([
        lineOf(
          expense,
          { debit: 7 * MILLION },
          { expenseItemId: item.id, departmentId: an.departmentId },
        ),
        lineOf(expense, { debit: 9 * MILLION }, { expenseItemId: item.id, departmentId: other.id }),
        lineOf(vat, { credit: 16 * MILLION }),
      ]);

      const query = `${JANUARY}&departmentId=${other.id}`;
      expect((await readLedger(expense.id, query)).lines).toMatchObject([{ debit: 9 * MILLION }]);
      expect((await readLedger(expense.id, query, viewer)).lines).toMatchObject([
        { id: entry.lines[0]?.id, debit: 16 * MILLION, payrollMasked: true },
      ]);
    });

    it('is one row in the balances by employee, equal to the one of the trial balance', async () => {
      const { payable, an } = await postPay();
      // One of the two is paid more than was owed: the account stands on both sides.
      await post(
        [
          lineOf(payable, { debit: 33 * MILLION }, { employeeId: an.id }),
          lineOf(
            books.accounts.bank,
            { credit: 33 * MILLION },
            { fundSourceId: books.vietcombankId },
          ),
        ],
        { postingDate: '2027-01-31', description: 'Chi lương' },
      );

      const detailed = await readParties(payable.id);
      expect(detailed.rows.map((row) => [row.party?.code, ...inMillions(row)])).toEqual([
        ['NV012', 0, 0, 33, 30, 3, 0],
        ['NV013', 0, 0, 0, 20, 0, 20],
      ]);
      const masked = await readParties(payable.id, periodsOf(books.january), viewer);
      expect(masked.rows).toHaveLength(1);
      expect(masked.rows[0]).toMatchObject({ party: null, payrollMasked: true });
      expect(masked.total).toEqual(detailed.total);
      const { rows } = await readTrialBalance(periodsOf(books.january), viewer);
      const row = rows.find(({ account }) => account.id === payable.id);
      expect(row && inMillions(row)).toEqual(inMillions(masked.total));
      expect(row && inMillions(row)).toEqual([0, 0, 33, 50, 3, 20]);
    });

    it('is said to be of every employee, whatever person or team is asked for', async () => {
      const { payable, an, binh } = await postPay();
      const { bank } = books.accounts;
      const february = 'from=2027-02-01&to=2027-02-28';
      const isSaid = async (accountId: string, query: string, clerk?: IClerk) =>
        (await readLedger(accountId, query, clerk)).includesHiddenPay;

      for (const { id } of [an, binh]) {
        expect(await isSaid(payable.id, `${JANUARY}&employeeId=${id}`, viewer)).toBe(true);
        // In February only its balances have some.
        expect(await isSaid(payable.id, `${february}&employeeId=${id}`, viewer)).toBe(true);
        expect(await isSaid(payable.id, `${JANUARY}&employeeId=${id}`)).toBe(false);
      }
      // A ledger by team has no balance, and in February no line either (4a).
      const byTeam = `departmentId=${an.departmentId}`;
      expect(await isSaid(payable.id, `${JANUARY}&${byTeam}`, viewer)).toBe(true);
      expect(await isSaid(payable.id, `${february}&${byTeam}`, viewer)).toBe(false);
      // Nobody was asked for; there is no pay on the account.
      expect(await isSaid(payable.id, JANUARY, viewer)).toBe(false);
      expect(await isSaid(bank.id, `${JANUARY}&employeeId=${an.id}`, viewer)).toBe(false);
    });

    it('is hidden in the files too', async () => {
      const { payable, an } = await postPay();

      const ledger = await exportFile(
        `accounts/${payable.id}/export?${JANUARY}&employeeId=${an.id}`,
        viewer,
      );
      const table = await exportFile(
        `party-balances/export?accountId=${payable.id}&${periodsOf(books.january)}`,
        viewer,
      );

      for (const { rows } of [ledger, table]) {
        const text = JSON.stringify(rows);
        expect(text).toContain('Nhân viên (đã ẩn)');
        expect(text).not.toMatch(/NV012|Nguyễn An|Lương anh An|Lê Bình/);
        expect(rows.flat()).not.toContain(30 * MILLION);
        expect(rows.flat()).not.toContain(20 * MILLION);
      }
      const seen = await exportFile(`accounts/${payable.id}/export?${JANUARY}&employeeId=${an.id}`);
      const everyone = 'Gồm dòng lương đã ẩn của mọi nhân viên';
      expect([ledger, seen].map(({ rows }) => rows.flat().includes(everyone))).toEqual([
        true,
        false,
      ]);
      expect(seen.rows).toContainEqual([
        'Nhân viên',
        'NV012 Nguyễn An',
        null,
        null,
        null,
        null,
        null,
      ]);
      expect(seen.rows.flat()).toContain(30 * MILLION);
    });
  });

  describe('5.5: the files', () => {
    it('holds what the screen shows, never a formula, and leaves a line in the audit log', async () => {
      await postExample();
      await app.prisma.company.update({
        where: { id: books.company.id },
        data: { name: '=HYPERLINK("http://evil","Mindra")' },
      });
      await post(
        [
          lineOf(books.accounts.vat, { debit: MILLION }, { description: '=1+1' }),
          lineOf(
            books.accounts.payable,
            { credit: MILLION },
            { partnerId: books.partners.songHong.id, description: '+cmd|calc' },
          ),
        ],
        { postingDate: '2027-01-28' },
      );
      const { payable } = books.accounts;
      const { songHong } = books.partners;

      const query = `${JANUARY}&partnerId=${songHong.id}`;
      const { fileName, rows } = await exportFile(`accounts/${payable.id}/export?${query}`);

      expect(fileName).toBe('Sổ chi tiết 331 (01-01-2027 đến 31-01-2027).xlsx');
      expect(rows[0]?.[0]).toBe('Sổ chi tiết 331 · DT00150 Công ty Sông Hồng');
      expect(rows[1]?.slice(0, 2)).toEqual(['Pháp nhân', '=HYPERLINK("http://evil","Mindra")']);
      expect(rows[3]?.slice(0, 2)).toEqual(['Version', 'Version gốc']);
      expect(rows[4]?.slice(0, 2)).toEqual(['Đối tác', 'DT00150 Công ty Sông Hồng']);
      const ledger = await readLedger(payable.id, query);
      expect(rows.slice(-4).map((row) => row.slice(2))).toEqual([
        ['Chi phí tư vấn tháng 1', '133, 6427', null, 35_200_000, 35_200_000],
        ['+cmd|calc', '133', null, MILLION, 36_200_000],
        ['Cộng phát sinh', null, 0, ledger.totalCredit, null],
        ['Số dư cuối kỳ', null, null, null, ledger.closingBalance?.amount],
      ]);

      const line = await app.prisma.auditLog.findFirstOrThrow({
        where: { action: EAuditAction.Export },
        orderBy: { seq: 'desc' },
      });
      expect(line).toMatchObject({
        module: EAuditModule.Fin13,
        objectType: EAuditObjectType.Screen,
        companyId: books.company.id,
        actorId: books.accountant.userId,
        after: {
          screen: 'ACCOUNT_LEDGER',
          rowCount: 2,
          filter: {
            accountId: payable.id,
            from: '2027-01-01',
            to: '2027-01-31',
            partnerId: songHong.id,
          },
        },
      });
    });

    it('names a partner by the code each line was posted under, when the screen does (bước 13)', async () => {
      await postExample();
      const { payable } = books.accounts;
      const { songHong } = books.partners;
      await app.prisma.partner.update({ where: { id: songHong.id }, data: { code: 'DT00250' } });
      const path = `accounts/${payable.id}/export?${JANUARY}&partnerId=${songHong.id}`;

      const now = await exportFile(path);
      const then = await exportFile(`${path}&partnerCode=${ELedgerPartnerCode.Posted}`);

      const text = 'Chi phí tư vấn tháng 1';
      expect(now.rows.map((row) => row[2])).toContain(text);
      expect(now.rows.map((row) => row[0])).not.toContain('Hiện mã đối tác');
      expect(then.rows.map((row) => row[2])).toContain(`DT00150 · ${text}`);
      expect(then.rows.find((row) => row[0] === 'Hiện mã đối tác')?.[1]).toBe('Mã lúc ghi sổ');
    });

    it('writes the two balance tables with their totals', async () => {
      await postExample();

      const table = await exportFile(`trial-balance/export?${periodsOf(books.january)}`);
      const parties = await exportFile(
        `party-balances/export?accountId=${books.accounts.payable.id}&${periodsOf(books.january)}`,
      );

      expect(table.fileName).toBe('Bảng cân đối số phát sinh 01-2027.xlsx');
      expect(table.rows.at(-1)).toEqual([
        'Tổng cộng',
        null,
        1_380 * MILLION,
        1_380 * MILLION,
        60_200_000,
        60_200_000,
        1_390_200_000,
        1_390_200_000,
      ]);
      expect(parties.fileName).toBe('Số dư theo đối tượng 331 01-2027.xlsx');
      expect(parties.rows.at(-1)?.at(-1)).toBe(130_200_000);
      expect(await app.prisma.auditLog.count({ where: { action: EAuditAction.Export } })).toBe(2);
    });

    it('LEDGER_EXPORT_EMPTY: makes no file and no line of the log when nothing is left', async () => {
      const table = await exportRefused(`trial-balance/export?${periodsOf(books.january)}`);
      expect([table.status, table.code]).toEqual([422, EApiErrorCode.LedgerExportEmpty]);
      const { cash } = await postExample();
      const { payable } = books.accounts;

      for (const path of [
        `accounts/${cash.id}/export?${JANUARY}`,
        `accounts/${payable.id}/export?${JANUARY}&q=zzz`,
        `party-balances/export?accountId=${payable.id}&${periodsOf(books.january)}&partyKind=EMPLOYEE`,
      ]) {
        const reply = await exportRefused(path);
        expect([reply.status, reply.code]).toEqual([422, EApiErrorCode.LedgerExportEmpty]);
      }
      expect(await app.prisma.auditLog.count({ where: { action: EAuditAction.Export } })).toBe(0);
    });

    it('is still there for a company that is only looked at', async () => {
      await postExample();
      await app.prisma.company.update({
        where: { id: books.company.id },
        data: { status: 'INACTIVE' },
      });

      const { rows } = await exportFile(`trial-balance/export?${periodsOf(books.january)}`);

      expect(rows.at(-1)?.[0]).toBe('Tổng cộng');
    });
  });

  describe('refusals', () => {
    it('ACCOUNT_NOT_PARTY_TRACKED: says which account keeps no balance by party', async () => {
      const { expense } = books.accounts;

      const reply = await get(
        `/ledger/party-balances?accountId=${expense.id}&${periodsOf(books.january)}`,
      );

      expect([reply.status, reply.code]).toEqual([422, EApiErrorCode.AccountNotPartyTracked]);
      expect(mentionsSchema.parse(reply.body).mentions).toEqual(['6427']);
    });

    it('refuses days that are not a range, and filters that are not what they say', async () => {
      const ledger = `/ledger/accounts/${books.accounts.payable.id}`;
      const january = books.january.id;

      for (const path of [
        ledger,
        `${ledger}?from=2027-01-01`,
        `${ledger}?from=2027-01-31&to=2027-01-01`,
        `${ledger}?from=2027-02-30&to=2027-03-01`,
        `${ledger}?${JANUARY}&${periodsOf(books.january)}`,
        `${ledger}?${periodsOf(books.february, books.january)}`,
        `${ledger}?${JANUARY}&partnerScope=ALL`,
        `${ledger}?${JANUARY}&q=${'a'.repeat(101)}`,
        `/ledger/trial-balance?fromPeriodId=${january}`,
        `/ledger/trial-balance?${periodsOf(books.january)}&currencyCode=dong`,
        `/ledger/party-balances?${periodsOf(books.january)}`,
      ]) {
        const reply = await get(path);
        expect([path, reply.status, reply.code]).toEqual([
          path,
          400,
          EApiErrorCode.ValidationFailed,
        ]);
      }
    });

    it('is closed to whoever does not see the books, files included', async () => {
      const cashier = await registerClerk(app, books.company, CompanyRole.CASHIER, []);
      const { payable } = books.accounts;
      const periods = periodsOf(books.january);

      for (const path of [
        `accounts/${payable.id}?${JANUARY}`,
        `trial-balance?${periods}`,
        `party-balances?accountId=${payable.id}&${periods}`,
      ]) {
        expect((await get(`/ledger/${path}`, cashier)).status).toBe(403);
        expect((await app.api.get(`/ledger/${path}`)).status).toBe(401);
      }
      for (const path of [
        `accounts/${payable.id}/export?${JANUARY}`,
        `trial-balance/export?${periods}`,
        `party-balances/export?accountId=${payable.id}&${periods}`,
      ]) {
        expect((await exportRefused(path, cashier)).status).toBe(403);
      }
    });

    it('keeps the books of a company out of reach of another', async () => {
      const { employeeId } = await postExample();
      const own = await addAccount('3311', {
        companyId: books.company.id,
        parentId: books.accounts.payable.id,
        level: 2,
        tracksPartner: true,
      });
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

      // The shared chart is theirs to read; what the other company posted on it is not.
      const ledger = await readLedger(payable.id, JANUARY, stranger);
      expect(ledger).toMatchObject({ lineCount: 0, totalCredit: 0, openingBalance: { amount: 0 } });
      expect((await readTrialBalance(periodsOf(january), stranger)).rows).toEqual([]);
      expect((await readParties(payable.id, periodsOf(january), stranger)).rows).toEqual([]);

      const refusals = [
        [`accounts/${own.id}?${JANUARY}`, 404],
        [`party-balances?accountId=${own.id}&${periodsOf(january)}`, 404],
        [`accounts/${payable.id}?${JANUARY}&employeeId=${employeeId}`, 404],
        [`accounts/${payable.id}?${JANUARY}&fundSourceId=${books.vietcombankId}`, 404],
        [`accounts/${payable.id}?${periodsOf(books.january)}`, 400],
        [`trial-balance?${periodsOf(books.january)}`, 400],
      ] as const;
      for (const [path, status] of refusals) {
        expect([path, (await get(`/ledger/${path}`, stranger)).status]).toEqual([path, status]);
      }
    });
  });
});
