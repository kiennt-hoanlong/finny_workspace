import { randomUUID } from 'node:crypto';
import {
  EAuditModule,
  EDocumentNumberSource,
  EEntrySide,
  ELedgerPartyKind,
  EPermissionAction,
  IBalanceFigures,
  IJournalEntryLineInput,
  ILedgerParty,
  ISidedAmount,
  IWorkingCompany,
} from '@finny/shared';
import { Account, AccountingPeriod, CompanyRole, Partner, Prisma } from '@prisma/client';
import { toDateColumn } from '../src/database/date-column';
import {
  allow,
  createCompany,
  createUser,
  grantRole,
  openSession,
  PASSWORD,
} from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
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
  storeEvidence,
} from './support/journal-books';
import { savedJournalEntrySchema } from './support/journal-schemas';
import {
  accountLedgerSchema,
  partyBalancesSchema,
  trialBalanceSchema,
} from './support/ledger-schemas';
import { mergeThroughSuggestion } from './support/merge';

const IP = '203.0.113.137';
const MILLION = 1_000_000;
const { Fin02, Fin13 } = EAuditModule;
const { View, Create, Post, LockPeriod, Reopen } = EPermissionAction;

/** Opening debit and credit, movements, closing debit and credit, in millions. */
type TFigures = [number, number, number, number, number, number];

const inMillions = (row: IBalanceFigures): TFigures => [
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

const partyOf = ({ id, code, name }: Partner): ILedgerParty => ({
  kind: ELedgerPartyKind.Partner,
  id,
  code,
  name,
});

/** The part of a query that asks for a range of periods. */
const periodsOf = (from: AccountingPeriod, to: AccountingPeriod = from): string =>
  `fromPeriodId=${from.id}&toPeriodId=${to.id}`;

/** A company with December 2026 and January 2027, and its chief accountant signed in. */
interface ICompanyBooks {
  chief: IClerk;
  december: AccountingPeriod;
  january: AccountingPeriod;
}

/**
 * FIN-13 QT-37 with FIN-03 QT-13.4 b and 13.5, through the routes that lock a period, reopen it and
 * confirm a merge. What decides is the order of those steps, not the day they are run on.
 */
describe('QT-37: merged partners in the books, by what was locked at the merge', () => {
  let app: ITestApp;
  let catalogues: IJournalCatalogues;
  let books: IJournalBooks;
  let hoanLong: ICompanyBooks;
  let receivable: Account;
  let sales: Account;
  let cash: Account;
  let customers: Record<'dt00125' | 'dt00131' | 'dt00141', Partner>;
  let documentSerial = 0;

  const addPeriod = async (
    companyId: string,
    year: number,
    number: number,
    days: [string, string],
    over: Partial<Prisma.AccountingPeriodUncheckedCreateInput> = {},
  ) => {
    const fiscalYear = await app.prisma.fiscalYear.upsert({
      where: { companyId_year: { companyId, year } },
      update: {},
      create: {
        companyId,
        year,
        startDate: toDateColumn(`${year}-01-01`),
        endDate: toDateColumn(`${year}-12-31`),
      },
    });
    return app.prisma.accountingPeriod.create({
      data: {
        companyId,
        fiscalYearId: fiscalYear.id,
        number,
        startDate: toDateColumn(days[0]),
        endDate: toDateColumn(days[1]),
        ...over,
      },
    });
  };

  const signInAs = async (userId: string, companyId: string): Promise<IClerk> => {
    const { email } = await app.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const { token } = await openSession(app, email, { ip: IP, companyId });
    return { token, companyId, userId };
  };

  /** The books of another company, on the same accounts and partners. */
  const openCompany = async (company: IWorkingCompany): Promise<ICompanyBooks> => {
    const chief = await createUser(app, { defaultCompanyId: company.id });
    await grantRole(app, chief.id, company.id, CompanyRole.CHIEF_ACCOUNTANT);
    await app.prisma.company.update({
      where: { id: company.id },
      data: { chiefAccountantId: chief.id },
    });
    return {
      december: await addPeriod(company.id, 2026, 12, ['2026-12-01', '2026-12-31']),
      january: await addPeriod(company.id, 2027, 1, ['2027-01-01', '2027-01-31']),
      chief: await signInAs(chief.id, company.id),
    };
  };

  const addAccount = (code: string, over: Partial<Prisma.AccountUncheckedCreateInput>) =>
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
  const addCustomer = (code: string, name: string): Promise<Partner> =>
    app.prisma.partner.create({
      data: {
        code,
        name,
        isCustomer: true,
        createdById: books.accountant.userId,
        updatedById: books.accountant.userId,
      },
    });

  const post = async (
    { chief }: ICompanyBooks,
    day: string,
    lines: IJournalEntryLineInput[],
  ): Promise<void> => {
    documentSerial += 1;
    const reply = await journalApi(app.api, chief).create({
      ...entryOf(books, lines, {
        postingDate: day,
        documentDate: day,
        documentNumberSource: EDocumentNumberSource.Manual,
        documentNumber: `CT-${documentSerial}`,
      }),
      post: true,
    });
    const saved = reply.status === 201 ? savedJournalEntrySchema.parse(reply.data) : null;
    if (saved?.postResult?.posted !== true) {
      throw new Error(`not posted (${reply.status}): ${JSON.stringify(reply.body)}`);
    }
  };
  /** Nợ 131 / Có 511. */
  const sell = (at: ICompanyBooks, day: string, { id: partnerId }: Partner, millions: number) =>
    post(at, day, [
      lineOf(receivable, { debit: millions * MILLION }, { partnerId }),
      lineOf(sales, { credit: millions * MILLION }),
    ]);
  /** Nợ 111 / Có 131. */
  const collect = (at: ICompanyBooks, day: string, { id: partnerId }: Partner, millions: number) =>
    post(at, day, [
      lineOf(cash, { debit: millions * MILLION }),
      lineOf(receivable, { credit: millions * MILLION }, { partnerId }),
    ]);

  const expectDone = async (command: Promise<IReply>): Promise<void> => {
    const { status, body } = await command;
    expect({ status, body: status === 200 ? null : body }).toEqual({ status: 200, body: null });
  };
  const lock = ({ chief }: ICompanyBooks, { id }: AccountingPeriod) =>
    expectDone(app.api.post(`/accounting-periods/${id}/lock`, { ...chief, ip: IP, body: {} }));
  const reopen = ({ chief }: ICompanyBooks, { id }: AccountingPeriod) =>
    expectDone(
      app.api.post(`/accounting-periods/${id}/reopen`, {
        ...chief,
        ip: IP,
        body: { reason: 'Sửa chứng từ' },
        confirmPassword: PASSWORD,
      }),
    );

  /** 131 of a range of periods: its rows in "Số dư theo đối tượng", its row in the trial balance. */
  const readBalances = async (
    { chief }: ICompanyBooks,
    from: AccountingPeriod,
    to: AccountingPeriod = from,
  ) => {
    const periods = periodsOf(from, to);
    const parties = await app.api.get(
      `/ledger/party-balances?accountId=${receivable.id}&${periods}`,
      chief,
    );
    const trial = await app.api.get(`/ledger/trial-balance?${periods}`, chief);
    const total = trialBalanceSchema
      .parse(trial.data)
      .rows.find(({ account }) => account.id === receivable.id);
    return {
      parties: Object.fromEntries(
        partyBalancesSchema
          .parse(parties.data)
          .rows.map((row) => [row.party?.code ?? 'no party', inMillions(row)]),
      ),
      trialBalance: total && inMillions(total),
    };
  };

  /** "Sổ chi tiết" of 131 narrowed to a partner. `query`: its two periods or two days. */
  const readSubLedger = async ({ chief }: ICompanyBooks, partner: Partner, query: string) => {
    const reply = await app.api.get(
      `/ledger/accounts/${receivable.id}?partnerId=${partner.id}&${query}`,
      chief,
    );
    const ledger = accountLedgerSchema.parse(reply.data);
    return {
      party: ledger.party,
      opening: netInMillions(ledger.openingBalance),
      lines: ledger.lines.map((line) => [
        line.partner?.code,
        line.partner?.postedCode,
        (line.debit - line.credit) / MILLION,
      ]),
      closing: netInMillions(ledger.closingBalance),
    };
  };

  beforeAll(async () => {
    app = await startApp();
    catalogues = await addJournalCatalogues(app);
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    books = await openJournalBooks(app, catalogues);
    await allow(app, CompanyRole.CHIEF_ACCOUNTANT, [
      [Fin13, View],
      [Fin13, Create],
      [Fin13, Post],
      [Fin02, View],
      [Fin02, LockPeriod],
      [Fin02, Reopen],
    ]);
    hoanLong = {
      december: await addPeriod(books.company.id, 2026, 12, ['2026-12-01', '2026-12-31']),
      january: books.january,
      chief: await signInAs(books.chiefAccountantId, books.company.id),
    };
    receivable = await addAccount('131', { tracksPartner: true, balanceNature: 'BOTH' });
    sales = await addAccount('511', { type: 'REVENUE', balanceNature: 'CREDIT' });
    cash = await addAccount('111', {});
    customers = {
      dt00125: await addCustomer('DT00125', 'Công ty TNHH Vật tư Minh An'),
      dt00131: await addCustomer('DT00131', 'Cty Minh An'),
      dt00141: await addCustomer('DT00141', 'Minh An Hà Nội'),
    };
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await dropJournalCatalogues(app, catalogues);
    await app.close();
  });

  it('keeps the original code in a period locked at the merge, also once it is locked again', async () => {
    const { december, january } = hoanLong;
    const { dt00125, dt00131 } = customers;
    await sell(hoanLong, '2026-12-10', dt00125, 30);
    await collect(hoanLong, '2026-12-15', dt00131, 12.5);
    await sell(hoanLong, '2027-01-08', dt00131, 1);

    await lock(hoanLong, december);
    await mergeThroughSuggestion(app, dt00125, dt00131);

    const ofDecember = {
      parties: { DT00125: [0, 0, 30, 0, 30, 0], DT00131: [0, 0, 0, 12.5, 0, 12.5] },
      trialBalance: [0, 0, 30, 12.5, 30, 12.5],
    };
    const ofJanuary = {
      parties: { DT00125: [17.5, 0, 1, 0, 18.5, 0] },
      trialBalance: [17.5, 0, 1, 0, 18.5, 0],
    };
    expect(await readBalances(hoanLong, december)).toEqual(ofDecember);
    expect(await readBalances(hoanLong, january)).toEqual(ofJanuary);
    // One row for the whole range: its opening figures and its movements come to its closing ones.
    expect(await readBalances(hoanLong, december, january)).toEqual({
      parties: { DT00125: [0, 0, 31, 12.5, 18.5, 0] },
      trialBalance: [0, 0, 31, 12.5, 18.5, 0],
    });

    expect(await readSubLedger(hoanLong, dt00131, periodsOf(december))).toEqual({
      party: partyOf(dt00131),
      opening: 0,
      lines: [['DT00131', 'DT00131', -12.5]],
      closing: -12.5,
    });
    expect(await readSubLedger(hoanLong, dt00125, periodsOf(december))).toEqual({
      party: partyOf(dt00125),
      opening: 0,
      lines: [['DT00125', 'DT00125', 30]],
      closing: 30,
    });
    expect(await readSubLedger(hoanLong, dt00131, periodsOf(january))).toEqual({
      party: partyOf(dt00125),
      opening: 17.5,
      lines: [['DT00125', 'DT00131', 1]],
      closing: 18.5,
    });
    expect(await readSubLedger(hoanLong, dt00125, periodsOf(december, january))).toEqual({
      party: partyOf(dt00125),
      opening: 0,
      lines: [
        ['DT00125', 'DT00125', 30],
        ['DT00125', 'DT00131', -12.5],
        ['DT00125', 'DT00131', 1],
      ],
      closing: 18.5,
    });

    await lock(hoanLong, january);
    expect(await readBalances(hoanLong, january)).toEqual(ofJanuary);

    await reopen(hoanLong, january);
    await reopen(hoanLong, december);
    expect(await readBalances(hoanLong, december)).toEqual(ofDecember);
    await lock(hoanLong, december);
    expect(await readBalances(hoanLong, december)).toEqual(ofDecember);
    expect(await readBalances(hoanLong, january)).toEqual(ofJanuary);
  });

  it('counts for the partner kept in a period opened after the merge, locked later or not', async () => {
    const { december, january } = hoanLong;
    const { dt00125, dt00131 } = customers;
    await sell(hoanLong, '2026-12-10', dt00125, 30);
    await collect(hoanLong, '2026-12-15', dt00131, 12.5);
    await lock(hoanLong, december);
    await mergeThroughSuggestion(app, dt00125, dt00131);

    const march = await addPeriod(books.company.id, 2027, 3, ['2027-03-01', '2027-03-31']);
    await sell(hoanLong, '2027-03-10', dt00125, 2);

    const ofMarch = {
      parties: { DT00125: [17.5, 0, 2, 0, 19.5, 0] },
      trialBalance: [17.5, 0, 2, 0, 19.5, 0],
    };
    expect(await readBalances(hoanLong, march)).toEqual(ofMarch);
    expect(await readSubLedger(hoanLong, dt00131, periodsOf(march))).toEqual({
      party: partyOf(dt00125),
      opening: 17.5,
      lines: [['DT00125', 'DT00125', 2]],
      closing: 19.5,
    });

    for (const period of [january, books.february, march]) {
      await lock(hoanLong, period);
    }
    expect(await readBalances(hoanLong, march)).toEqual(ofMarch);
    expect((await readBalances(hoanLong, december)).parties).toEqual({
      DT00125: [0, 0, 30, 0, 30, 0],
      DT00131: [0, 0, 0, 12.5, 0, 12.5],
    });
  });

  it('goes by the periods that the days of a sub-ledger touch', async () => {
    const { december } = hoanLong;
    const { dt00125, dt00131 } = customers;
    // Before the first period of the company: there only to fill its year, without a history.
    await addPeriod(books.company.id, 2026, 11, ['2026-11-01', '2026-11-30'], {
      isPreLocked: true,
      status: 'LOCKED',
    });
    await sell(hoanLong, '2026-12-10', dt00125, 30);
    await collect(hoanLong, '2026-12-15', dt00131, 12.5);
    await lock(hoanLong, december);
    await mergeThroughSuggestion(app, dt00125, dt00131);

    const onItsOwn = {
      party: partyOf(dt00131),
      opening: 0,
      lines: [['DT00131', 'DT00131', -12.5]],
      closing: -12.5,
    };
    for (const days of ['from=2026-12-12&to=2026-12-20', 'from=2026-11-15&to=2026-12-31']) {
      expect(await readSubLedger(hoanLong, dt00131, days)).toEqual(onItsOwn);
    }
    // One day into January, which was open at the merge.
    expect(await readSubLedger(hoanLong, dt00131, 'from=2026-12-12&to=2027-01-01')).toEqual({
      party: partyOf(dt00125),
      opening: 30,
      lines: [['DT00125', 'DT00131', -12.5]],
      closing: 17.5,
    });
    // One day of October, which lies in no period: nobody locked it.
    expect(await readSubLedger(hoanLong, dt00131, 'from=2026-10-31&to=2026-12-31')).toEqual({
      party: partyOf(dt00125),
      opening: 0,
      lines: [
        ['DT00125', 'DT00125', 30],
        ['DT00125', 'DT00131', -12.5],
      ],
      closing: 17.5,
    });
  });

  it('comes to 0 once an entry of a period locked at the merge is reversed there', async () => {
    const { december, january, chief } = hoanLong;
    const { dt00125, dt00131 } = customers;
    await sell(hoanLong, '2026-12-10', dt00131, 30);
    const original = await app.prisma.journalEntry.findFirstOrThrow({
      where: { companyId: books.company.id },
      select: { id: true, version: true },
    });
    await lock(hoanLong, december);
    await mergeThroughSuggestion(app, dt00125, dt00131);
    await reopen(hoanLong, december);
    const basis = await storeEvidence(app, books.company.id, chief.userId);

    const reply = await app.api.post(`/journal-entries/${original.id}/reversal`, {
      ...chief,
      body: {
        version: original.version,
        postingDate: '2026-12-31',
        documentNumber: 'DAO-1',
        reversalBasis: 'Biên bản đối chiếu công nợ số 12',
        basisFileIds: [basis.id],
      },
      headers: { 'Idempotency-Key': randomUUID() },
    });

    expect(reply.status).toBe(201);
    expect(await readBalances(hoanLong, december)).toEqual({
      parties: { DT00131: [0, 0, 30, 30, 0, 0] },
      trialBalance: [0, 0, 30, 30, 0, 0],
    });
    expect((await readBalances(hoanLong, january)).parties).toEqual({});
  });

  it('goes by the suggestion each merge leaves, and without one shows the partner kept', async () => {
    const { december } = hoanLong;
    const { dt00125, dt00131, dt00141 } = customers;
    const other = await addCustomer('DT00142', 'Minh An cũ');
    await sell(hoanLong, '2026-12-10', dt00141, 2);
    await sell(hoanLong, '2026-12-11', other, 3);
    await lock(hoanLong, december);

    await mergeThroughSuggestion(app, dt00131, dt00141);
    await mergeThroughSuggestion(app, dt00125, dt00131);
    const into = (code: string) => ({ mergedInto: { code } });
    expect(
      await app.prisma.partner.findMany({
        where: { id: { in: [dt00131.id, dt00141.id] } },
        select: { mergedInto: { select: { code: true } } },
      }),
    ).toEqual([into('DT00125'), into('DT00125')]);
    expect(
      await app.prisma.partnerMergeSuggestion.findMany({
        where: { status: 'MERGED' },
        select: { firstPartnerId: true, keptPartnerId: true, decidedAt: true },
        orderBy: { decidedAt: 'asc' },
      }),
    ).toEqual([
      {
        firstPartnerId: dt00141.id,
        keptPartnerId: dt00131.id,
        decidedAt: expect.any(Date) as Date,
      },
      {
        firstPartnerId: dt00131.id,
        keptPartnerId: dt00125.id,
        decidedAt: expect.any(Date) as Date,
      },
    ]);

    expect((await readBalances(hoanLong, december)).parties).toEqual({
      DT00141: [0, 0, 2, 0, 2, 0],
      DT00142: [0, 0, 3, 0, 3, 0],
    });
    await app.prisma.partner.update({
      where: { id: other.id },
      data: { status: 'MERGED', mergedIntoId: dt00125.id },
    });
    expect((await readBalances(hoanLong, december)).parties).toEqual({
      DT00125: [0, 0, 3, 0, 3, 0],
      DT00141: [0, 0, 2, 0, 2, 0],
    });
  });

  it('goes by the last merge of a partner where an earlier one was undone in the database', async () => {
    const { december, january } = hoanLong;
    const { dt00125, dt00131, dt00141 } = customers;
    await sell(hoanLong, '2026-12-10', dt00125, 30);
    await sell(hoanLong, '2026-12-11', dt00131, 2);
    await lock(hoanLong, december);
    await mergeThroughSuggestion(app, dt00125, dt00131);
    // The suggestion still says MERGED.
    await app.prisma.partner.update({
      where: { id: dt00131.id },
      data: { status: 'ACTIVE', mergedIntoId: null },
    });

    await mergeThroughSuggestion(app, dt00131, dt00125);
    expect((await readBalances(hoanLong, january)).parties).toEqual({
      DT00131: [32, 0, 0, 0, 32, 0],
    });

    await mergeThroughSuggestion(app, dt00141, dt00131);
    expect((await readBalances(hoanLong, january)).parties).toEqual({
      DT00141: [32, 0, 0, 0, 32, 0],
    });
    expect((await readBalances(hoanLong, december)).parties).toEqual({
      DT00125: [0, 0, 30, 0, 30, 0],
      DT00131: [0, 0, 2, 0, 2, 0],
    });
  });

  it('goes by the locks of each company', async () => {
    const mindra = await openCompany(await createCompany(app));
    const { dt00125, dt00131 } = customers;
    for (const at of [hoanLong, mindra]) {
      await sell(at, '2026-12-10', dt00125, 30);
      await collect(at, '2026-12-15', dt00131, 12.5);
    }

    await lock(hoanLong, hoanLong.december);
    await mergeThroughSuggestion(app, dt00125, dt00131);
    await lock(mindra, mindra.december);

    expect((await readBalances(hoanLong, hoanLong.december)).trialBalance).toEqual([
      0, 0, 30, 12.5, 30, 12.5,
    ]);
    expect(await readBalances(mindra, mindra.december)).toEqual({
      parties: { DT00125: [0, 0, 30, 12.5, 17.5, 0] },
      trialBalance: [0, 0, 30, 12.5, 17.5, 0],
    });
  });

  it('FIN-03 QT-13.5: a period locked between two merges stays as the first one left it', async () => {
    const { december, january } = hoanLong;
    const { dt00125, dt00131, dt00141 } = customers;
    await sell(hoanLong, '2026-12-10', dt00125, 30);
    await collect(hoanLong, '2026-12-15', dt00131, 12.5);
    await sell(hoanLong, '2026-12-16', dt00141, 2);

    await mergeThroughSuggestion(app, dt00131, dt00141);
    await lock(hoanLong, december);
    await mergeThroughSuggestion(app, dt00125, dt00131);

    expect((await readBalances(hoanLong, december)).parties).toEqual({
      DT00125: [0, 0, 30, 0, 30, 0],
      DT00131: [0, 0, 2, 12.5, 0, 10.5],
    });
    expect((await readBalances(hoanLong, january)).parties).toEqual({
      DT00125: [19.5, 0, 0, 0, 19.5, 0],
    });
    expect((await readBalances(hoanLong, december, january)).parties).toEqual({
      DT00125: [0, 0, 32, 12.5, 19.5, 0],
    });
    expect(await readSubLedger(hoanLong, dt00141, periodsOf(december))).toEqual({
      party: partyOf(dt00131),
      opening: 0,
      lines: [
        ['DT00131', 'DT00131', -12.5],
        ['DT00131', 'DT00141', 2],
      ],
      closing: -10.5,
    });
    // "Theo mã gốc" stays with the very partner asked for.
    const originalOnly = `${periodsOf(december, january)}&partnerScope=ORIGINAL_ONLY`;
    expect(await readSubLedger(hoanLong, dt00141, originalOnly)).toEqual({
      party: partyOf(dt00141),
      opening: 0,
      lines: [['DT00141', 'DT00141', 2]],
      closing: 2,
    });
  });
});
