import { randomUUID } from 'node:crypto';
import {
  EBooksVersion,
  EEntrySide,
  EJournalEntryCopyKind,
  EPermissionAction,
  IAccountLedger,
  IBalanceFigures,
  IGeneralJournalLine,
  IJournalEntry,
  IJournalEntryInput,
  IJournalEntryLineInput,
} from '@finny/shared';
import { Account, CompanyRole, Employee } from '@prisma/client';
import { z } from 'zod';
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
  paymentLines,
  registerClerk,
  storeEvidence,
} from './support/journal-books';
import { generalJournalLineSchema, generalJournalMetaSchema } from './support/journal-read-schemas';
import { journalEntryDetailSchema, savedJournalEntrySchema } from './support/journal-schemas';
import {
  accountLedgerSchema,
  partyBalancesSchema,
  trialBalanceSchema,
} from './support/ledger-schemas';
import { editOf, misaEntryDetailSchema, misaVersionApi } from './support/misa-version';
import { runNight } from './support/reconciliation';

const { View, Create, Update, Delete, Post, AmendPosted, ConfirmDifference } = EPermissionAction;
const { Misa, Original } = EBooksVersion;

const MILLION = 1_000_000;

const journalPageSchema = z.strictObject({
  success: z.literal(true),
  data: z.array(generalJournalLineSchema),
  meta: generalJournalMetaSchema,
});

/** What the pay of January is made of. Neither amount is one of anything else. */
const PAY_OF_AN = 31_234_567;
const PAY_OF_BINH = 18_765_433;

/** What tells whose pay an answer is about, and how much it is. */
const PAY_NAMES = /NV012|NV013|Nguyễn An|Lê Bình|anh An|chị Bình/;
const PAY_AMOUNTS = /31234567|18765433/;

/**
 * P3-T09: the books read by every route of G4, G5 and G6 say the same thing of the same entries,
 * after every kind of correction, and none of them lets the pay of a person be worked out by who
 * may not see it (QT-40, QT-59 d, QT-73).
 */
describe('Books that agree (e2e)', () => {
  let app: ITestApp;
  let catalogues: IJournalCatalogues;
  let books: IJournalBooks;
  let chief: IClerk;
  /** Sees the books, and with every cell an entry is made with, but not what each person is paid. */
  let viewer: IClerk;

  const get = (path: string, clerk: IClerk = chief) =>
    app.api.get(path, { token: clerk.token, companyId: clerk.companyId });
  const send = (path: string, body: object, headers: Record<string, string> = {}) =>
    app.api.post(path, { token: chief.token, companyId: chief.companyId, body, headers });

  const post = async (
    lines: IJournalEntryLineInput[],
    over: Partial<IJournalEntryInput> = {},
  ): Promise<IJournalEntry> => {
    const day = over.postingDate ?? '2027-01-12';
    const reply = await journalApi(app.api, chief).create({
      ...entryOf(books, lines, { documentDate: day, ...over }),
      post: true,
    });
    const { entry, postResult } = savedJournalEntrySchema.parse(reply.data);
    expect(postResult).toMatchObject({ posted: true, issues: [] });
    return entry;
  };

  const amend = async (
    entry: IJournalEntry,
    lines: IJournalEntryLineInput[],
    postingDate = entry.postingDate,
  ): Promise<void> => {
    const reply = await send(`/journal-entries/${entry.id}/amend`, {
      version: entry.version,
      reason: 'Hóa đơn thực tế',
      entry: {
        postingDate,
        documentDate: entry.documentDate,
        description: entry.description,
        currencyCode: entry.currencyCode,
        templateId: null,
        inputMode: entry.inputMode,
        lines: lines.map((line, index) => ({ ...line, id: entry.lines[index]?.id })),
        attachments: [],
        cashFlowOverrides: [],
      },
    });
    expect(reply.status).toBe(200);
  };

  const cancel = async (entry: IJournalEntry): Promise<void> => {
    const reply = await send(`/journal-entries/${entry.id}/cancel`, {
      version: entry.version,
      reason: 'Lập nhầm',
    });
    expect(reply.status).toBe(200);
  };

  const reverse = async (entry: IJournalEntry): Promise<void> => {
    const basis = await storeEvidence(app, books.company.id, chief.userId);
    const reply = await send(
      `/journal-entries/${entry.id}/reversal`,
      {
        version: entry.version,
        postingDate: '2027-02-05',
        reversalBasis: 'Biên bản đối chiếu công nợ số 12',
        basisFileIds: [basis.id],
      },
      { 'Idempotency-Key': randomUUID() },
    );
    expect(reply.status).toBe(201);
  };

  const readInMisa = async (id: string, clerk: IClerk = chief) =>
    misaEntryDetailSchema.parse((await misaVersionApi(app, clerk).read(id)).data);

  /** Gives the entry other lines in the MISA version, and no more than that to its original. */
  const editInMisa = async (
    { id }: IJournalEntry,
    lines: IJournalEntryLineInput[],
    postingDate = '2027-01-28',
  ): Promise<void> => {
    const input = editOf(await readInMisa(id), { postingDate, lines });
    expect((await misaVersionApi(app, chief).edit(id, input)).status).toBe(200);
  };

  /** Every page of "Sổ Nhật ký chung" for the days, and the totals it prints. */
  const readJournal = async (days: string, clerk: IClerk = chief) => {
    const lines: IGeneralJournalLine[] = [];
    for (let page = 1; ; page += 1) {
      const reply = await get(`/general-journal?${days}&page=${page}`, clerk);
      expect(reply.status).toBe(200);
      const { data, meta } = journalPageSchema.parse(reply.body);
      lines.push(...data);
      if (lines.length >= meta.total) {
        return { lines, totalDebit: meta.totalDebit, totalCredit: meta.totalCredit };
      }
    }
  };

  const readLedger = async (accountId: string, query: string, clerk: IClerk = chief) =>
    accountLedgerSchema.parse((await get(`/ledger/accounts/${accountId}?${query}`, clerk)).data);

  const readTrialBalance = async (periods: string, clerk: IClerk = chief) =>
    trialBalanceSchema.parse((await get(`/ledger/trial-balance?${periods}`, clerk)).data);

  const netOf = (balance: IAccountLedger['openingBalance']): number =>
    balance === null ? NaN : balance.side === EEntrySide.Debit ? balance.amount : -balance.amount;

  const netFigures = (figures: IBalanceFigures) => ({
    opening: figures.openingDebit - figures.openingCredit,
    debit: figures.periodDebit,
    credit: figures.periodCredit,
    closing: figures.closingDebit - figures.closingCredit,
  });

  /** The four books for the same days, held against one another account by account. */
  const expectBooksToAgree = async (
    clerk: IClerk = chief,
    version: EBooksVersion = Original,
  ): Promise<void> => {
    const { january, february } = books;
    const ofVersion = (query: string) => `${query}&version=${version}`;
    const periodsOf = (from: string, to: string) =>
      ofVersion(`fromPeriodId=${from}&toPeriodId=${to}`);
    for (const [days, periods] of [
      [ofVersion('from=2027-01-01&to=2027-01-31'), periodsOf(january.id, january.id)],
      [ofVersion('from=2027-02-01&to=2027-02-28'), periodsOf(february.id, february.id)],
      [ofVersion('from=2027-01-01&to=2027-02-28'), periodsOf(january.id, february.id)],
    ] as const) {
      const journal = await readJournal(days, clerk);
      const { rows, total } = await readTrialBalance(periods, clerk);
      // QT-38: the journal and the trial balance print the same total, on both sides.
      expect([journal.totalDebit, journal.totalCredit]).toEqual([
        total.periodDebit,
        total.periodCredit,
      ]);
      expect(total.periodDebit).toBe(total.periodCredit);

      expect(new Set(journal.lines.map(({ account }) => account.id))).toEqual(
        new Set(
          rows
            .filter(({ periodDebit, periodCredit }) => periodDebit !== 0 || periodCredit !== 0)
            .map(({ account }) => account.id),
        ),
      );
      for (const row of rows) {
        const ofAccount = journal.lines.filter(({ account }) => account.id === row.account.id);
        const ledger = await readLedger(row.account.id, days, clerk);
        const factsOf = (
          entryNumber: string,
          { debit, credit, misa }: Pick<IGeneralJournalLine, 'debit' | 'credit' | 'misa'>,
        ) => [entryNumber, debit, credit, misa?.state, ...(misa?.labels ?? [])];
        // Line by line: the ledger of an account is the journal without the other accounts.
        expect(ledger.lines.map((line) => factsOf(line.entry.entryNumber, line)).sort()).toEqual(
          ofAccount.map((line) => factsOf(line.entryNumber, line)).sort(),
        );
        expect(netFigures(row)).toEqual({
          opening: netOf(ledger.openingBalance),
          debit: ledger.totalDebit,
          credit: ledger.totalCredit,
          closing: netOf(ledger.closingBalance),
        });
        if (row.tracksParty) {
          const parties = partyBalancesSchema.parse(
            (await get(`/ledger/party-balances?accountId=${row.account.id}&${periods}`, clerk))
              .data,
          );
          // QT-73: both sides of the account are those of its parties, added up and never netted.
          expect(parties.total).toMatchObject({
            openingDebit: row.openingDebit,
            openingCredit: row.openingCredit,
            periodDebit: row.periodDebit,
            periodCredit: row.periodCredit,
            closingDebit: row.closingDebit,
            closingCredit: row.closingCredit,
          });
        }
      }
    }
  };

  const expectNothingOff = async (): Promise<void> => {
    await runNight(app, new Date());
    const run = await app.prisma.balanceReconciliationRun.findFirstOrThrow({
      where: { companyId: books.company.id },
      orderBy: { startedAt: 'desc' },
    });
    expect(run).toMatchObject({ status: 'DONE', discrepancyCount: 0 });
  };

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

  /** 334, kept by employee, and the two people paid from it. */
  const addPayroll = async (): Promise<{ payable: Account; an: Employee; binh: Employee }> => ({
    payable: await app.prisma.account.create({
      data: {
        code: '334',
        name: 'Phải trả người lao động',
        level: 1,
        type: 'LIABILITY',
        balanceNature: 'BOTH',
        requiresEmployee: true,
      },
    }),
    an: await addEmployee('NV012', 'Nguyễn An'),
    binh: await addEmployee('NV013', 'Lê Bình'),
  });

  type TPayroll = Awaited<ReturnType<typeof addPayroll>>;

  const owedLines = ({ payable, an, binh }: TPayroll) => [
    lineOf(books.accounts.expense, { debit: PAY_OF_AN + PAY_OF_BINH }),
    lineOf(payable, { credit: PAY_OF_AN }, { employeeId: an.id, description: 'Lương anh An' }),
    lineOf(
      payable,
      { credit: PAY_OF_BINH },
      { employeeId: binh.id, description: 'Lương chị Bình' },
    ),
  ];

  const paidLines = ({ payable, an, binh }: TPayroll) => [
    lineOf(payable, { debit: PAY_OF_AN }, { employeeId: an.id, description: 'Trả anh An' }),
    lineOf(payable, { debit: PAY_OF_BINH }, { employeeId: binh.id, description: 'Trả chị Bình' }),
    lineOf(
      books.accounts.bank,
      { credit: PAY_OF_AN + PAY_OF_BINH },
      { fundSourceId: books.vietcombankId },
    ),
  ];

  beforeAll(async () => {
    app = await startApp();
    catalogues = await addJournalCatalogues(app);
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    books = await openJournalBooks(app, catalogues);
    chief = await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, [
      View,
      Create,
      Update,
      Delete,
      Post,
      AmendPosted,
    ]);
    viewer = await registerClerk(app, books.company, CompanyRole.REPORT_VIEWER, [
      View,
      Create,
      Update,
      Post,
      AmendPosted,
      ConfirmDifference,
    ]);
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await dropJournalCatalogues(app, catalogues);
    await app.close();
  });

  it('agree on every account after an amendment, a move, a cancellation and a reversal', async () => {
    const { payable, bank, expense } = books.accounts;
    const { songHong, minhAn } = books.partners;
    await post(consultingLines(books));
    const amended = await post(paymentLines(books), { postingDate: '2027-01-15' });
    const moved = await post(consultingLines(books), { postingDate: '2027-01-20' });
    const cancelled = await post(consultingLines(books), { postingDate: '2027-01-21' });
    const reversed = await post(paymentLines(books), { postingDate: '2027-01-22' });
    // Paid in advance: 331 stands on both sides, and nothing of it is netted.
    await post(
      [
        lineOf(payable, { debit: 70 * MILLION }, { partnerId: songHong.id }),
        lineOf(bank, { credit: 70 * MILLION }, { fundSourceId: books.vietcombankId }),
      ],
      { postingDate: '2027-02-03' },
    );
    await expectBooksToAgree();

    await amend(amended, [
      lineOf(payable, { debit: 25 * MILLION }, { partnerId: minhAn.id }),
      lineOf(bank, { credit: 25 * MILLION }, { fundSourceId: books.vietcombankId }),
    ]);
    await expectBooksToAgree();
    await amend(moved, consultingLines(books), '2027-02-10');
    await expectBooksToAgree();
    await cancel(cancelled);
    await expectBooksToAgree();
    await reverse(reversed);
    await expectBooksToAgree();

    const { january } = books;
    const { rows } = await readTrialBalance(`fromPeriodId=${january.id}&toPeriodId=${january.id}`);
    // 30 million once: one of the three was cancelled, one moved to February.
    expect(rows.find(({ account }) => account.id === expense.id)).toMatchObject({
      periodDebit: 30 * MILLION,
      periodCredit: 0,
    });
    await expectNothingOff();
  });

  it('agree in the MISA version too, whatever becomes of the originals of what is edited', async () => {
    const { payable, vat } = books.accounts;
    const { minhAn } = books.partners;
    const dutyOwed = (millions: number) => [
      lineOf(vat, { debit: millions * MILLION }),
      lineOf(payable, { credit: millions * MILLION }, { partnerId: minhAn.id }),
    ];
    const edited = await post(consultingLines(books));
    const moved = await post(paymentLines(books), { postingDate: '2027-01-15' });
    const cancelled = await post(consultingLines(books), { postingDate: '2027-01-21' });
    const reversed = await post(paymentLines(books), { postingDate: '2027-01-22' });
    await post(paymentLines(books), { postingDate: '2027-02-03' });
    // Nothing differs yet but how each entry stands.
    await expectBooksToAgree(chief, Misa);
    const original = await readTrialBalance(periodsOfBoth());
    expect(await readTrialBalance(`${periodsOfBoth()}&version=${Misa}`)).toEqual(original);

    await editInMisa(edited, dutyOwed(40));
    await editInMisa(moved, dutyOwed(7), '2027-01-02');
    await editInMisa(cancelled, dutyOwed(9));
    await editInMisa(reversed, dutyOwed(11));
    await expectBooksToAgree(chief, Misa);
    expect(await readTrialBalance(periodsOfBoth())).toEqual(original);

    await amend(moved, paymentLines(books), '2027-02-10');
    await cancel(cancelled);
    await reverse(reversed);
    await expectBooksToAgree(chief, Misa);
    await expectBooksToAgree();
    // Kept for the original books alone, the balances of each period are still right (QT-33).
    await expectNothingOff();

    const { january } = books;
    const { rows } = await readTrialBalance(
      `fromPeriodId=${january.id}&toPeriodId=${january.id}&version=${Misa}`,
    );
    expect(
      rows.map(({ account, periodDebit, periodCredit }) => [
        account.code,
        periodDebit / MILLION,
        periodCredit / MILLION,
      ]),
    ).toEqual([
      ['133', 67, 0],
      ['331', 0, 67],
    ]);
  });

  it('agree for who may not see the pay too, and on the same totals', async () => {
    const payroll = await addPayroll();
    await post(owedLines(payroll), { description: 'Lương tháng 1' });
    await post(paidLines(payroll), { postingDate: '2027-02-05', description: 'Chi lương tháng 1' });

    await expectBooksToAgree();
    await expectBooksToAgree(viewer);

    const days = 'from=2027-01-01&to=2027-02-28';
    // UC 4.9 bước 3: the row leads to the line that stands for the same pay on the entry's page.
    const { lines: rows } = await readLedger(payroll.payable.id, days, viewer);
    expect(rows).toHaveLength(2);
    for (const row of rows) {
      const detail = await get(`/journal-entries/${row.entry.id}`, viewer);
      const { lines } = journalEntryDetailSchema.parse(detail.data);
      expect(lines.filter(({ payrollMasked }) => payrollMasked).map(({ id }) => id)).toEqual([
        row.id,
      ]);
    }
    const [seen, hidden] = [await readJournal(days), await readJournal(days, viewer)];
    expect([hidden.totalDebit, hidden.totalCredit]).toEqual([seen.totalDebit, seen.totalCredit]);
    expect(await readTrialBalance(periodsOfBoth(), viewer)).toEqual(
      await readTrialBalance(periodsOfBoth()),
    );
  });

  it('agree in the MISA version for who may not see the pay, and lead to its line there', async () => {
    const payroll = await addPayroll();
    const { payable, an, binh } = payroll;
    const owed = await post(owedLines(payroll), { description: 'Lương tháng 1' });
    await post(paidLines(payroll), { postingDate: '2027-02-05', description: 'Chi lương tháng 1' });
    await editInMisa(owed, [
      lineOf(books.accounts.expense, { debit: 3 * MILLION }),
      lineOf(payable, { credit: MILLION }, { employeeId: binh.id, description: 'Lương chị Bình' }),
      lineOf(payable, { credit: 2 * MILLION }, { employeeId: an.id, description: 'Lương anh An' }),
    ]);

    await expectBooksToAgree(chief, Misa);
    await expectBooksToAgree(viewer, Misa);

    // Whoever it is asked for, the balance February opens with is that of both, and it says so.
    const february = `from=2027-02-01&to=2027-02-28&version=${Misa}`;
    const ofBoth = await readLedger(payable.id, february, viewer);
    expect(netOf(ofBoth.openingBalance)).toBe(-3 * MILLION);
    for (const { id } of [an, binh]) {
      expect(await readLedger(payable.id, `${february}&employeeId=${id}`, viewer)).toEqual({
        ...ofBoth,
        includesHiddenPay: true,
      });
    }

    const days = `from=2027-01-01&to=2027-02-28&version=${Misa}`;
    const { lines: rows } = await readLedger(payable.id, days, viewer);
    expect(rows.map(({ debit, credit, payrollMasked }) => [debit, credit, payrollMasked])).toEqual([
      [0, 3 * MILLION, true],
      [PAY_OF_AN + PAY_OF_BINH, 0, true],
    ]);
    for (const row of rows) {
      const { lines } = (await readInMisa(row.entry.id, viewer)).entry;
      expect(lines.filter(({ payrollMasked }) => payrollMasked).map(({ id }) => id)).toEqual([
        row.id,
      ]);
    }
  });

  const periodsOfBoth = () => `fromPeriodId=${books.january.id}&toPeriodId=${books.february.id}`;

  it('never tell the pay of a person to who may not see it, whatever is asked (QT-59 d)', async () => {
    const payroll = await addPayroll();
    const { payable, an, binh } = payroll;
    const owed = await post(owedLines(payroll), { description: 'Lương tháng 1' });
    const paid = await post(paidLines(payroll), { postingDate: '2027-01-31' });
    const corrected = await post(owedLines(payroll), { postingDate: '2027-01-13' });
    await amend(
      corrected,
      owedLines(payroll).map((line) => ({ ...line, description: 'Lương tháng 1, bản sửa' })),
    );
    await editInMisa(
      corrected,
      owedLines(payroll).map((line) => ({ ...line, description: 'Lương tháng 1, theo MISA' })),
    );
    const cancelled = await post(owedLines(payroll), { postingDate: '2027-01-14' });
    await cancel(cancelled);
    const reversed = await post(owedLines(payroll), { postingDate: '2027-01-15' });
    await reverse(reversed);
    const draft = savedJournalEntrySchema.parse(
      (await journalApi(app.api, chief).create(entryOf(books, owedLines(payroll)))).data,
    ).entry;
    await app.prisma.accountPartyBalance.updateMany({
      where: { accountId: payable.id, employeeId: an.id },
      data: { credit: { increment: 1_000 } },
    });
    await runNight(app, new Date());
    const [run, cashLine] = await Promise.all([
      app.prisma.balanceReconciliationRun.findFirstOrThrow({
        where: { companyId: books.company.id },
      }),
      app.prisma.cashFlowLine.findFirstOrThrow({ where: { journalEntryId: paid.id } }),
    ]);

    const days = 'from=2027-01-01&to=2027-02-28';
    const january = `periodId=${books.january.id}`;
    const words = ['anh An', 'NV012', 'Nguyễn An', String(PAY_OF_AN)].map(encodeURIComponent);
    const inBothVersions = (path: string) => [path, `${path}&version=${Misa}`];
    const ofPerson = (employee: Employee) =>
      [
        `/general-journal?${days}&employeeId=${employee.id}`,
        `/general-journal?${days}&accountId=${payable.id}&employeeId=${employee.id}`,
        `/ledger/accounts/${payable.id}?${days}&employeeId=${employee.id}`,
      ].flatMap(inBothVersions);
    /** The head of these names the employee they were asked for: not who the lines are about. */
    const namingWhoWasAsked = [books.accounts.expense, books.accounts.bank].flatMap((account) =>
      [an, binh].flatMap(({ id }) =>
        inBothVersions(`/ledger/accounts/${account.id}?${days}&employeeId=${id}`),
      ),
    );
    /** M-26: a line that is off hides its party and keeps its figures, until the BA says more. */
    const showingWhatIsOff = [
      `/balance-reconciliation/runs/${run.id}`,
      '/balance-reconciliation/open-discrepancies',
    ];
    const entries = [owed, paid, corrected, cancelled, reversed, draft];
    const paths = [
      ...[
        `/general-journal?${days}`,
        `/general-journal?${days}&accountId=${payable.id}`,
        `/ledger/accounts/${payable.id}?${days}`,
        `/ledger/accounts/${payable.id}?${days}&departmentId=${an.departmentId}`,
        `/ledger/trial-balance?${periodsOfBoth()}`,
        `/ledger/party-balances?accountId=${payable.id}&${periodsOfBoth()}`,
      ].flatMap(inBothVersions),
      `/cash-flow-lines?${january}`,
      `/cash-flow-lines/${cashLine.id}`,
      '/journal-entries?status=DRAFT',
      '/journal-entries?status=CANCELLED',
      `/journal-entries/posting-suggestions?description=${encodeURIComponent('Lương tháng 1')}`,
      ...[an, binh].flatMap(ofPerson),
      ...words.flatMap((word) => [
        ...inBothVersions(`/general-journal?${days}&q=${word}`),
        ...inBothVersions(`/ledger/accounts/${payable.id}?${days}&q=${word}`),
        `/journal-entries?status=DRAFT&q=${word}`,
        `/journal-entries?status=CANCELLED&q=${word}`,
      ]),
      ...entries.flatMap(({ id }) => [
        `/journal-entries/${id}`,
        `/journal-entries/${id}/history`,
        `/journal-entries/${id}/revisions`,
      ]),
      `/journal-entries/${corrected.id}/revisions/1`,
      `/journal-entries/${cancelled.id}/revisions/1`,
      ...Object.values(EJournalEntryCopyKind).flatMap((kind) =>
        [owed, cancelled].map(({ id }) => `/journal-entries/${id}/copy-template?copyKind=${kind}`),
      ),
    ];

    const clues: string[] = [];
    let toldToChief = 0;
    for (const [asked, clue] of [
      ...paths.flatMap((path) => [[path, PAY_NAMES] as const, [path, PAY_AMOUNTS] as const]),
      ...namingWhoWasAsked.map((path) => [path, PAY_AMOUNTS] as const),
      ...showingWhatIsOff.map((path) => [path, PAY_NAMES] as const),
    ]) {
      const [hidden, seen] = [await get(asked, viewer), await get(asked)];
      const [found] = clue.exec(JSON.stringify(hidden.body)) ?? [];
      if (found !== undefined) {
        clues.push(`${asked}: ${found}`);
      }
      toldToChief += clue.test(JSON.stringify(seen.body)) ? 1 : 0;
    }
    expect(clues).toEqual([]);
    // The same questions do lead to the pay of a person for who may see it.
    expect(toldToChief).toBeGreaterThan(20);

    // Asking about one or the other changes nothing: the filter says not even who is paid.
    const about = async (employee: Employee) => {
      const bodies: unknown[] = [];
      for (const path of ofPerson(employee)) {
        bodies.push((await get(path, viewer)).body);
      }
      return bodies;
    };
    expect(await about(an)).toEqual(await about(binh));
    for (const word of words) {
      for (const path of inBothVersions(`/general-journal?${days}&q=${word}`)) {
        const { body } = await get(path, viewer);
        expect(journalPageSchema.parse(body).data).toEqual([]);
      }
    }
  });
});
