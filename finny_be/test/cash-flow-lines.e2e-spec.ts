import { randomUUID } from 'node:crypto';
import {
  CASH_FLOW_PERIODS_MAX,
  EApiErrorCode,
  EAuditObjectType,
  ECashFlowAssignmentBasis,
  ECashFlowClassification,
  ECashFlowDirection,
  ECashFlowIndicatorSource,
  ECashFlowSkipReason,
  ECompanyStatus,
  EJournalEntryAction,
  EPermissionAction,
  IJournalEntryLineInput,
} from '@finny/shared';
import { CompanyRole, ReportLine } from '@prisma/client';
import { JournalCashFlowService } from '../src/modules/journal/journal-cash-flow.service';
import { createCompany } from './support/actors';
import { ITestApp, startApp } from './support/app';
import { tieToCompany } from './support/cash-flow-groups';
import {
  bulkAssignResultSchema,
  cashFlowLineDetailSchema,
  cashFlowLinePageSchema,
  cashFlowLineViewSchema,
} from './support/cash-flow-schemas';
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
  paymentLines,
  registerClerk,
} from './support/journal-books';
import { readChangeByCaller, readChangeByOther } from './support/journal-changes';
import { correctionsApi, sentBack, sentLineOf } from './support/journal-corrections';
import {
  journalEntryDetailSchema,
  journalEntryPreviewSchema,
  savedJournalEntrySchema,
} from './support/journal-schemas';
import { fieldsRejectedSchema, mentionsSchema } from './support/schemas';

/** B03 lines of this file only: the reset keeps them, `afterAll` takes them away. */
const OWN = 'ZC';

const { Classified, Excluded, Unclassified } = ECashFlowClassification;
const { View, Create, Update, Post, AmendPosted } = EPermissionAction;

/**
 * FIN-13 G6, routes 6.1 to 6.5 (UC 4.14, QT-78, QT-79, data-design 5.7): the cash lines of the
 * entries in the books, and their indicators changed by an accountant on rows read under the locks
 * of the entries and their periods.
 */
describe('Cash flow lines (e2e)', () => {
  let app: ITestApp;
  let catalogues: IJournalCatalogues;
  let total: ReportLine;
  let detail: ReportLine;
  let books: IJournalBooks;
  let journal: ReturnType<typeof journalApi>;

  const as = (clerk: IClerk) => ({ token: clerk.token, companyId: clerk.companyId });
  const accountant = () => as(books.accountant);

  /** Nợ 6427 / Có 112 Vietcombank: no row of the mapping matches, so "Chưa phân loại". */
  const expenseLines = (amount: number): IJournalEntryLineInput[] => [
    lineOf(books.accounts.expense, { debit: amount }),
    lineOf(books.accounts.bank, { credit: amount }, { fundSourceId: books.vietcombankId }),
  ];

  const saveEntry = async (lines: IJournalEntryLineInput[], date: string, post: boolean) => {
    const reply = await journal.create({
      ...entryOf(books, lines, { postingDate: date, documentDate: date }),
      description: post ? 'Trả tiền Minh An' : 'Bản nháp',
      post,
    });
    expect(reply.status).toBe(201);
    return savedJournalEntrySchema.parse(reply.data).entry;
  };

  /** A posted entry and its one cash line, as read. */
  const postWithLine = async (lines: IJournalEntryLineInput[], date = '2027-01-15') => {
    const entry = await saveEntry(lines, date, true);
    const [line] = entry.cashFlowLines;
    if (line === undefined) {
      throw new Error('The entry has no cash line');
    }
    return { entry, line };
  };

  const list = async (
    query = '',
    clerk: IClerk = books.accountant,
    periodId = books.january.id,
  ) => {
    const reply = await app.api.get(`/cash-flow-lines?periodId=${periodId}${query}`, as(clerk));
    expect(reply.status).toBe(200);
    return cashFlowLinePageSchema.parse(reply.body);
  };

  const readLine = async (id: string) => {
    const reply = await app.api.get(`/cash-flow-lines/${id}`, accountant());
    expect(reply.status).toBe(200);
    return cashFlowLineDetailSchema.parse(reply.data);
  };

  const patch = (id: string, body: object, clerk: IClerk = books.accountant) =>
    app.api.patch(`/cash-flow-lines/${id}`, { ...as(clerk), body });

  const split = (id: string, body: object, clerk: IClerk = books.accountant) =>
    app.api.post(`/cash-flow-lines/${id}/split`, { ...as(clerk), body });

  const bulkAssign = (body: object, clerk: IClerk = books.accountant) =>
    app.api.post('/cash-flow-lines/bulk-assign', { ...as(clerk), body });

  /** Someone else at the company who may change an indicator, and amend an entry. */
  const registerChief = () =>
    registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, [
      View,
      Create,
      Update,
      Post,
      AmendPosted,
    ]);

  const choose = (indicator: ReportLine | null, version: number, reason: string | null = null) => ({
    classification: indicator === null ? Excluded : Classified,
    indicatorId: indicator?.id ?? null,
    version,
    reason,
  });

  const codedRef = (line: ReportLine) => ({ id: line.id, code: line.code, name: line.name });

  const lockPeriod = (id: string) =>
    app.prisma.accountingPeriod.update({ where: { id }, data: { status: 'LOCKED' } });

  /** When the indicator of a line was last changed, as a refusal quotes it. */
  const editedAtOf = async (id: string) => (await readLine(id)).editedAt;

  const cashFlowAudits = () =>
    app.prisma.auditLog.findMany({
      where: { objectType: EAuditObjectType.CashFlowLine },
      orderBy: { seq: 'asc' },
      select: { objectId: true, actorId: true, before: true, after: true },
    });

  /**
   * A reversal of `originalId` in February, posted, as G3 will post it (data-design 5.2 step 9):
   * the lines of the original the other way, its cash line under the indicator of the original.
   * Made by hand, since posting a reversal comes with the routes of G3.
   */
  const reverseByHand = async (originalId: string) => {
    const draft = await saveEntry(
      [
        lineOf(
          books.accounts.payable,
          { credit: 20_000_000 },
          { partnerId: books.partners.minhAn.id },
        ),
        lineOf(books.accounts.bank, { debit: 20_000_000 }, { fundSourceId: books.vietcombankId }),
      ],
      '2027-02-03',
      false,
    );
    await app.prisma.journalEntry.update({
      where: { id: draft.id },
      data: { kind: 'REVERSAL', reversesEntryId: originalId, reversalBasis: 'Ghi nhầm đối tác' },
    });
    await app.prisma.journalEntry.update({
      where: { id: draft.id },
      data: {
        status: 'POSTED',
        entryNumber: 'BT-2027-00900',
        entryNumberSeq: 900,
        postedById: books.accountant.userId,
        postedAt: new Date(),
        checksum: '0'.repeat(64),
        checksumVersion: 1,
        documentNumber: 'PKT-2027-00900',
        documentCycleKey: '2027',
      },
    });
    await app.prisma.journalEntry.update({
      where: { id: originalId },
      data: { status: 'REVERSED' },
    });
    await app.prisma.cashFlowLine.updateMany({
      where: { journalEntryId: draft.id },
      data: {
        classification: Classified,
        indicatorId: catalogues.supplierPayments.id,
        source: ECashFlowIndicatorSource.Auto,
      },
    });
    return app.prisma.cashFlowLine.findFirstOrThrow({ where: { journalEntryId: draft.id } });
  };

  const reversalParts = async (reversalLineId: string) => {
    const rows = await app.prisma.cashFlowLine.findMany({
      where: { journalLineId: reversalLineId },
      orderBy: { partNo: 'asc' },
      select: {
        partNo: true,
        direction: true,
        amount: true,
        classification: true,
        indicatorId: true,
        source: true,
        editedById: true,
        editReason: true,
      },
    });
    return rows.map((row) => ({ ...row, amount: row.amount.toNumber() }));
  };

  beforeAll(async () => {
    app = await startApp();
    catalogues = await addJournalCatalogues(app);
    const reportLine = (code: string, name: string, sortOrder: number, isTotal: boolean) =>
      app.prisma.reportLine.upsert({
        where: { template_code: { template: 'B03', code } },
        update: {},
        create: { template: 'B03', code, name, sortOrder, isTotal },
      });
    total = await reportLine(
      `${OWN}20`,
      'Lưu chuyển tiền thuần từ hoạt động kinh doanh',
      9020,
      true,
    );
    detail = await reportLine(`${OWN}22`, 'Tiền chi trả lãi vay', 9022, false);
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    books = await openJournalBooks(app, catalogues);
    journal = journalApi(app.api, books.accountant);
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await app.prisma.reportLine.deleteMany({ where: { id: { in: [total.id, detail.id] } } });
    await dropJournalCatalogues(app, catalogues);
    await app.close();
  });

  describe('6.1 GET /cash-flow-lines', () => {
    it('lists the lines of the period in the order of the journal, and what it has left to classify', async () => {
      await postWithLine(paymentLines(books), '2027-01-15');
      await postWithLine(expenseLines(5_000_000), '2027-01-20');
      await postWithLine(expenseLines(7_000_000), '2027-02-03');
      await saveEntry(expenseLines(1_000_000), '2027-01-25', false);

      const page = await list();

      expect(page.meta).toEqual({
        page: 1,
        limit: 50,
        total: 2,
        totalPages: 1,
        unclassified: { count: 1, amount: 5_000_000 },
        unclassifiedByPeriod: [
          {
            period: {
              id: books.january.id,
              startDate: '2027-01-01',
              endDate: '2027-01-31',
              isLocked: false,
            },
            count: 1,
            amount: 5_000_000,
          },
        ],
      });
      const [payment, expense] = page.data;
      expect(payment).toMatchObject({
        postingDate: '2027-01-15',
        entry: {
          entryNumber: 'BT-2027-00001',
          documentNumber: 'PKT-2027-00001',
        },
        description: 'Trả tiền Minh An',
        cashAccount: { id: books.accounts.bank.id, code: '112', name: 'Tài khoản 112' },
        cashSource: { id: books.vietcombankId, code: 'VCB', name: 'Vietcombank' },
        contraAccountText: '331',
        direction: ECashFlowDirection.Out,
        amount: 20_000_000,
        classification: Classified,
        indicator: codedRef(catalogues.supplierPayments),
        source: ECashFlowIndicatorSource.Auto,
        isInternal: false,
        period: {
          id: books.january.id,
          startDate: '2027-01-01',
          endDate: '2027-01-31',
          isLocked: false,
        },
        canEdit: true,
        payrollMasked: false,
      });
      expect(expense).toMatchObject({
        postingDate: '2027-01-20',
        contraAccountText: '6427',
        amount: 5_000_000,
        classification: Unclassified,
        indicator: null,
      });
    });

    it('filters by indicator, source, fund source and internal money, the callout staying whole', async () => {
      const { line: payment } = await postWithLine(paymentLines(books));
      const { line: expense } = await postWithLine(expenseLines(5_000_000), '2027-01-20');
      const ids = (page: { data: { id: string }[] }) => page.data.map(({ id }) => id);

      const unclassified = await list(`&indicator=${Unclassified}`);
      expect(ids(unclassified)).toEqual([expense.id]);
      expect(unclassified.meta).toMatchObject({ total: 1, unclassified: { count: 1 } });
      expect(ids(await list(`&indicator=${catalogues.supplierPayments.id}`))).toEqual([payment.id]);
      expect(ids(await list(`&indicator=${Excluded}`))).toEqual([]);
      const chosen = await list(`&source=${ECashFlowIndicatorSource.Accountant}`);
      expect(chosen.data).toEqual([]);
      expect(chosen.meta.unclassified).toEqual({ count: 1, amount: 5_000_000 });
      expect(ids(await list(`&cashSourceId=${books.vietcombankId}`))).toEqual([
        payment.id,
        expense.id,
      ]);
      expect(ids(await list(`&cashSourceId=${randomUUID()}`))).toEqual([]);

      // Minh An becomes a company of the group: worked out when read (QT-78 h).
      await tieToCompany(app, books.partners.minhAn);
      const internal = await list('&internal=true');
      expect(ids(internal)).toEqual([payment.id]);
      expect(internal.data[0]?.isInternal).toBe(true);
      expect((await list('&internal=false')).meta.total).toBe(2);
    });

    it('puts the payments of one indicator together, those within the group of companies apart (QT-78 b)', async () => {
      const { minhAn, songHong } = books.partners;
      const paidTo = (partnerId: string, debit: number) =>
        lineOf(books.accounts.payable, { debit }, { partnerId });
      const lines = [
        paidTo(minhAn.id, 20_000_000),
        paidTo(songHong.id, 30_000_000),
        paidTo(minhAn.id, 5_000_000),
        lineOf(books.accounts.bank, { credit: 55_000_000 }, { fundSourceId: books.vietcombankId }),
      ];
      const amountsOf = ({ data }: Awaited<ReturnType<typeof list>>) =>
        data.map(({ amount, isInternal }) => [amount, isInternal]);
      const amountsShown = async () => {
        const reply = await journal.validate(entryOf(books, lines));
        const { cashFlowLines } = journalEntryPreviewSchema.parse(reply.data);
        return cashFlowLines.map(({ amount }) => amount);
      };

      expect(await amountsShown()).toEqual([55_000_000]);
      await postWithLine(lines);
      expect(amountsOf(await list())).toEqual([[55_000_000, false]]);

      await tieToCompany(app, songHong);
      expect(await amountsShown()).toEqual([25_000_000, 30_000_000]);
      await postWithLine(lines, '2027-01-16');
      expect(amountsOf(await list('&internal=true'))).toEqual([[30_000_000, true]]);
      expect(amountsOf(await list())).toEqual([
        [55_000_000, false],
        [25_000_000, false],
        [30_000_000, true],
      ]);
    });

    it('lists several periods as one, and tells what each open one still has to classify', async () => {
      const { line: payment } = await postWithLine(paymentLines(books), '2027-01-15');
      const { line: january } = await postWithLine(expenseLines(5_000_000), '2027-01-20');
      const { line: february } = await postWithLine(expenseLines(7_000_000), '2027-02-03');
      const { line: received } = await postWithLine(
        [
          lineOf(books.accounts.bank, { debit: 1_000_000 }, { fundSourceId: books.vietcombankId }),
          lineOf(books.accounts.expense, { credit: 1_000_000 }),
        ],
        '2027-02-05',
      );
      // The order of the keys is that of the filter, not of the callouts.
      const listBoth = (query = '') =>
        list(`&periodId=${books.january.id}${query}`, books.accountant, books.february.id);
      const leftIn = ({ meta }: Awaited<ReturnType<typeof list>>) =>
        meta.unclassifiedByPeriod.map(({ period, count, amount }) => [period.id, count, amount]);

      const page = await listBoth();
      expect(page.data.map(({ id }) => id)).toEqual([
        payment.id,
        january.id,
        february.id,
        received.id,
      ]);
      expect(page.meta).toMatchObject({
        total: 4,
        unclassified: { count: 3, amount: 13_000_000 },
      });
      // Money in and out of February are added up (dòng 21 of #50).
      expect(leftIn(page)).toEqual([
        [books.january.id, 1, 5_000_000],
        [books.february.id, 2, 8_000_000],
      ]);

      const filtered = await listBoth(`&indicator=${catalogues.supplierPayments.id}`);
      expect(filtered.data.map(({ id }) => id)).toEqual([payment.id]);
      expect(leftIn(filtered)).toEqual(leftIn(page));
      expect(leftIn(await list())).toEqual([[books.january.id, 1, 5_000_000]]);

      // A locked period can no longer be classified: it has no callout.
      await lockPeriod(books.january.id);
      const locked = await listBoth();
      expect(leftIn(locked)).toEqual([[books.february.id, 2, 8_000_000]]);
      expect(locked.meta.unclassified.count).toBe(3);
      expect(locked.data.map(({ canEdit }) => canEdit)).toEqual([false, false, true, true]);
    });

    it('takes as many periods as ten years have, each once', async () => {
      const ask = (ids: string[]) =>
        app.api.get(
          `/cash-flow-lines?${ids.map((id) => `periodId=${id}`).join('&')}`,
          accountant(),
        );
      const others = Array.from({ length: CASH_FLOW_PERIODS_MAX }, () => randomUUID());
      await postWithLine(paymentLines(books));

      const page = await ask([...others.slice(1), books.january.id]);
      expect(page.status).toBe(200);
      expect(cashFlowLinePageSchema.parse(page.body).meta.total).toBe(1);

      expect((await ask([...others, books.january.id])).status).toBe(400);
      expect((await ask([books.january.id, books.january.id])).status).toBe(400);
      expect((await ask([books.january.id, '01/2027'])).status).toBe(400);
    });

    it('refuses a filter it does not know, and shows nothing of another company', async () => {
      await postWithLine(paymentLines(books));
      await postWithLine(expenseLines(5_000_000));

      const bad = await app.api.get(
        `/cash-flow-lines?periodId=${books.january.id}&indicator=SOMETHING`,
        accountant(),
      );
      expect(bad.status).toBe(400);
      // `periodId` is required.
      expect((await app.api.get('/cash-flow-lines', accountant())).status).toBe(400);

      const other = await createCompany(app);
      const stranger = await registerClerk(app, other, CompanyRole.ACCOUNTANT, [View, Post]);
      const page = await list('', stranger);
      expect(page.data).toEqual([]);
      expect(page.meta).toMatchObject({
        total: 0,
        unclassified: { count: 0, amount: 0 },
        unclassifiedByPeriod: [],
      });
    });

    it('hides the text of a line about pay from who does not see pay, and keeps its amount (QT-59 d)', async () => {
      const wages = await app.prisma.account.create({
        data: {
          code: '334',
          name: 'Phải trả người lao động',
          level: 1,
          type: 'LIABILITY',
          balanceNature: 'CREDIT',
        },
      });
      await postWithLine([
        lineOf(wages, { debit: 3_000_000 }),
        lineOf(books.accounts.bank, { credit: 3_000_000 }, { fundSourceId: books.vietcombankId }),
      ]);
      const viewer = await registerClerk(app, books.company, CompanyRole.REPORT_VIEWER, [View]);

      const [masked] = (await list('', viewer)).data;
      expect(masked).toMatchObject({ payrollMasked: true, description: null, amount: 3_000_000 });
      const [shown] = (await list()).data;
      expect(shown).toMatchObject({ payrollMasked: false, description: 'Trả tiền Minh An' });
    });
  });

  describe('6.5 GET /cash-flow-lines/:id', () => {
    it('tells why the line has its indicator and gives its group', async () => {
      const { line } = await postWithLine(paymentLines(books));
      const { line: other } = await postWithLine(expenseLines(5_000_000));

      const read = await readLine(line.id);

      expect(read).toMatchObject({
        id: line.id,
        assignment: {
          classification: Classified,
          indicator: codedRef(catalogues.supplierPayments),
          basis: ECashFlowAssignmentBasis.Mapping,
          mappingLabels: [expect.stringMatching(/^331 – /)],
        },
        editedBy: null,
        editedAt: null,
        editReason: null,
        group: {
          amount: 20_000_000,
          parts: [
            {
              id: line.id,
              version: read.version,
              partNo: 1,
              amount: 20_000_000,
              classification: Classified,
              indicator: codedRef(catalogues.supplierPayments),
            },
          ],
        },
      });
      expect((await readLine(other.id)).assignment).toEqual({
        classification: Unclassified,
        indicator: null,
        basis: ECashFlowAssignmentBasis.NoMatch,
        mappingLabels: [],
      });
    });

    it('knows no line of a draft, of another company, or none at all', async () => {
      const draft = await saveEntry(expenseLines(1_000_000), '2027-01-25', false);
      const draftLine = await app.prisma.cashFlowLine.findFirstOrThrow({
        where: { journalEntryId: draft.id },
      });
      const { line } = await postWithLine(paymentLines(books));
      const stranger = await registerClerk(app, await createCompany(app), CompanyRole.ACCOUNTANT, [
        View,
      ]);

      for (const [id, clerk] of [
        [draftLine.id, books.accountant],
        [randomUUID(), books.accountant],
        [line.id, stranger],
      ] as const) {
        const reply = await app.api.get(`/cash-flow-lines/${id}`, as(clerk));
        expect(reply.status).toBe(404);
        expect(reply.code).toBe(EApiErrorCode.CashFlowLineNotFound);
      }
    });
  });

  describe('6.2 PATCH /cash-flow-lines/:id', () => {
    it('sets an indicator, then "Không tính", as the accountant’s, with who, when and why', async () => {
      const { entry, line } = await postWithLine(expenseLines(5_000_000));
      const before = await app.prisma.journalEntry.findUniqueOrThrow({
        where: { id: entry.id },
        select: { checksum: true, version: true },
      });

      const classified = await patch(
        line.id,
        choose(catalogues.otherPayments, line.version, 'Chi phí ngoài hợp đồng'),
      );

      expect(classified.status).toBe(200);
      expect(cashFlowLineViewSchema.parse(classified.data)).toMatchObject({
        id: line.id,
        version: line.version + 1,
        classification: Classified,
        indicator: codedRef(catalogues.otherPayments),
        source: ECashFlowIndicatorSource.Accountant,
        canEdit: true,
      });
      const read = await readLine(line.id);
      expect(read).toMatchObject({
        editedBy: { id: books.accountant.userId },
        editReason: 'Chi phí ngoài hợp đồng',
        assignment: { classification: Unclassified, basis: ECashFlowAssignmentBasis.NoMatch },
      });
      expect(read.editedAt).not.toBeNull();

      const excluded = await patch(line.id, choose(null, line.version + 1));
      expect(excluded.status).toBe(200);
      expect(excluded.data).toMatchObject({ classification: Excluded, indicator: null });
      expect((await readLine(line.id)).editReason).toBeNull();
      const page = await list(`&indicator=${Excluded}`);
      expect(page.data.map(({ id }) => id)).toEqual([line.id]);
      expect(page.meta.unclassified).toEqual({ count: 0, amount: 0 });

      // Nothing of the books moves: the checksum and the version of the entry stay (5.7).
      expect(
        await app.prisma.journalEntry.findUniqueOrThrow({
          where: { id: entry.id },
          select: { checksum: true, version: true },
        }),
      ).toEqual(before);
      const audits = await cashFlowAudits();
      expect(audits).toHaveLength(2);
      expect(audits[0]).toMatchObject({
        objectId: line.id,
        actorId: books.accountant.userId,
        before: {
          journalEntryId: entry.id,
          entryNumber: 'BT-2027-00001',
          lineNo: 2,
          cashAccountCode: '112',
          contraAccountText: '6427',
          classification: Unclassified,
          indicatorCode: null,
          source: ECashFlowIndicatorSource.Auto,
        },
        after: {
          classification: Classified,
          indicatorCode: catalogues.otherPayments.code,
          source: ECashFlowIndicatorSource.Accountant,
          reason: 'Chi phí ngoài hợp đồng',
        },
      });
    });

    it('refuses a total of B03, an indicator that is no line of B03, and a choice half made', async () => {
      const { line } = await postWithLine(expenseLines(5_000_000));

      const isTotal = await patch(line.id, choose(total, line.version));
      expect(isTotal.status).toBe(422);
      expect(mentionsSchema.parse(isTotal.body)).toMatchObject({
        code: EApiErrorCode.CashFlowIndicatorIsTotal,
        mentions: [total.code],
      });
      expect(
        (await patch(line.id, { ...choose(detail, line.version), indicatorId: randomUUID() }))
          .status,
      ).toBe(400);
      expect(
        (await patch(line.id, { ...choose(detail, line.version), indicatorId: null })).status,
      ).toBe(400);
      expect(
        (await patch(line.id, { ...choose(null, line.version), indicatorId: detail.id })).status,
      ).toBe(400);
      // "Chưa phân loại" is never chosen again (QT-79).
      expect(
        (await patch(line.id, { ...choose(null, line.version), classification: Unclassified }))
          .status,
      ).toBe(400);
      expect(
        (await app.prisma.cashFlowLine.findUniqueOrThrow({ where: { id: line.id } })).version,
      ).toBe(line.version);
    });

    it('refuses at its field a "Lý do" longer than the box takes, on each route (3c)', async () => {
      const { line } = await postWithLine(expenseLines(5_000_000));
      const { version } = line;
      const { classification, indicatorId, reason } = choose(detail, version, 'x'.repeat(256));
      const choice = { classification, indicatorId };
      const current = [{ id: line.id, version }];

      const replies = [
        await patch(line.id, { ...choice, version, reason }),
        await split(line.id, { current, parts: [{ ...choice, amount: 5_000_000 }], reason }),
        await bulkAssign({ ...choice, items: current, reason }),
      ];

      for (const reply of replies) {
        expect(reply.status).toBe(400);
        expect(fieldsRejectedSchema.parse(reply.body).fieldErrors).toEqual([
          { field: 'reason', code: EApiErrorCode.FieldTooLong, mentions: ['255'] },
        ]);
      }
      // Counted as the column does: a letter outside the basic plane is one.
      const longest = '😀'.repeat(255);
      expect((await patch(line.id, { ...choice, version, reason: longest })).status).toBe(200);
      expect((await readLine(line.id)).editReason).toBe(longest);
    });

    it('tells who changed the line since it was read, the role they did it by and when (4c)', async () => {
      const chief = await registerChief();
      const { entry, line } = await postWithLine(expenseLines(5_000_000));
      expect((await patch(line.id, choose(null, line.version), chief)).status).toBe(200);
      const { name } = await app.prisma.user.findUniqueOrThrow({ where: { id: chief.userId } });

      const byAnother = await patch(line.id, choose(detail, line.version));
      expect(byAnother.status).toBe(409);
      expect(mentionsSchema.parse(byAnother.body)).toMatchObject({
        code: EApiErrorCode.CashFlowLineStale,
        mentions: [
          entry.entryNumber,
          name,
          CompanyRole.CHIEF_ACCOUNTANT,
          await editedAtOf(line.id),
        ],
      });

      // The same choice as theirs is not the caller's own save sent again.
      expect((await patch(line.id, choose(null, line.version))).code).toBe(
        EApiErrorCode.CashFlowLineStale,
      );
      // For the one who changed it, it was changed in another tab (MSG-CHUNG-03).
      const byCaller = await patch(line.id, choose(detail, line.version), chief);
      expect(byCaller.status).toBe(409);
      expect(mentionsSchema.parse(byCaller.body)).toMatchObject({
        code: EApiErrorCode.CashFlowLineChangedByYou,
        mentions: [entry.entryNumber, await editedAtOf(line.id)],
      });
      expect(await cashFlowAudits()).toHaveLength(1);
    });

    it('names who changed this part of a split, not who changed another part since', async () => {
      const chief = await registerChief();
      const director = await registerClerk(app, books.company, CompanyRole.CEO, [View, Post]);
      const { entry, line } = await postWithLine(paymentLines(books));
      const excluded = { classification: Excluded, indicatorId: null };
      const [first, second] = cashFlowLineViewSchema.array().parse(
        (
          await split(line.id, {
            current: [{ id: line.id, version: line.version }],
            parts: [
              { ...excluded, amount: 12_000_000 },
              { ...excluded, amount: 8_000_000 },
            ],
            reason: null,
          })
        ).data,
      );
      if (first === undefined || second === undefined) throw new Error('two parts');
      expect((await patch(first.id, choose(detail, first.version), chief)).status).toBe(200);
      expect((await patch(second.id, choose(detail, second.version), director)).status).toBe(200);

      const stale = await patch(first.id, choose(null, first.version));
      const { name } = await app.prisma.user.findUniqueOrThrow({ where: { id: chief.userId } });
      expect(mentionsSchema.parse(stale.body)).toMatchObject({
        code: EApiErrorCode.CashFlowLineStale,
        mentions: [
          entry.entryNumber,
          name,
          CompanyRole.CHIEF_ACCOUNTANT,
          await editedAtOf(first.id),
        ],
      });
    });

    it('tells of the entry when it was amended after the indicator was changed', async () => {
      const chief = await registerChief();
      const { entry, line } = await postWithLine(expenseLines(5_000_000));
      expect((await patch(line.id, choose(null, line.version))).status).toBe(200);
      const amended = await correctionsApi(app.api, chief).amend(entry.id, {
        version: entry.version,
        reason: 'Sửa số tiền',
        entry: sentBack(entry, {
          lines: entry.lines
            .map(sentLineOf)
            .map((sent) => ({ ...sent, debit: sent.debit * 2, credit: sent.credit * 2 })),
        }),
      });
      expect(amended.status).toBe(200);
      const read = await readLine(line.id);
      expect(read).toMatchObject({ amount: 10_000_000, classification: Excluded });

      const stale = await patch(line.id, choose(detail, line.version + 1));
      expect(stale.status).toBe(409);
      expect(mentionsSchema.parse(stale.body)).toMatchObject(
        await readChangeByOther(app, entry.id, CompanyRole.CHIEF_ACCOUNTANT),
      );
      const own = await patch(line.id, choose(detail, line.version + 1), chief);
      expect(mentionsSchema.parse(own.body)).toMatchObject(await readChangeByCaller(app, entry.id));
      // Changed again since, the indicator is what changed last.
      expect((await patch(line.id, choose(null, read.version, 'Vay'), chief)).status).toBe(200);
      expect((await patch(line.id, choose(detail, line.version + 1))).code).toBe(
        EApiErrorCode.CashFlowLineStale,
      );
    });

    it('answers the same save sent again as the first time, and writes nothing', async () => {
      const { entry, line } = await postWithLine(expenseLines(5_000_000));
      const body = choose(detail, line.version, 'Trả lãi vay');
      const first = await patch(line.id, body);
      expect(first.status).toBe(200);
      const editedAt = await editedAtOf(line.id);

      const again = await patch(line.id, body);
      expect([again.status, again.data]).toEqual([200, first.data]);
      // It is saved, whatever became of its period since.
      await lockPeriod(books.january.id);
      const later = await patch(line.id, body);
      expect(later.status).toBe(200);
      expect(cashFlowLineViewSchema.parse(later.data).version).toBe(line.version + 1);
      expect(await editedAtOf(line.id)).toBe(editedAt);
      expect(await cashFlowAudits()).toHaveLength(1);

      await app.prisma.accountingPeriod.update({
        where: { id: books.january.id },
        data: { status: 'OPEN' },
      });
      const otherReason = await patch(line.id, { ...body, reason: 'Trả nợ vay' });
      expect(otherReason.status).toBe(409);
      expect(mentionsSchema.parse(otherReason.body)).toMatchObject({
        code: EApiErrorCode.CashFlowLineChangedByYou,
        mentions: [entry.entryNumber, editedAt],
      });
    });

    it('does not take for the same save a split since, whose first part has the indicator', async () => {
      const { line } = await postWithLine(expenseLines(5_000_000));
      const { version, ...chosen } = choose(detail, line.version);
      const { reason, ...choice } = chosen;
      const parts = [
        { ...choice, amount: 3_000_000 },
        { classification: Excluded, indicatorId: null, amount: 2_000_000 },
      ];
      const current = [{ id: line.id, version }];
      expect((await split(line.id, { current, parts, reason })).status).toBe(200);

      const whole = await patch(line.id, { ...chosen, version });
      expect(whole.status).toBe(409);
      expect(whole.code).toBe(EApiErrorCode.CashFlowLineChangedByYou);
    });

    it('refuses a locked period with its month, and an unknown line', async () => {
      const { line } = await postWithLine(expenseLines(5_000_000));

      const unknown = await patch(randomUUID(), choose(detail, 0));
      expect(unknown.status).toBe(404);
      expect(unknown.code).toBe(EApiErrorCode.CashFlowLineNotFound);

      await lockPeriod(books.january.id);
      const locked = await patch(line.id, choose(detail, line.version));
      expect(locked.status).toBe(409);
      expect(mentionsSchema.parse(locked.body)).toMatchObject({
        code: EApiErrorCode.PeriodLocked,
        mentions: ['2027-01'],
      });
      const [row] = (await list()).data;
      expect(row).toMatchObject({ canEdit: false, period: { isLocked: true } });
    });

    it('lets one of two accountants changing a line at once win, the other told it moved', async () => {
      const chief = await registerChief();
      const { line } = await postWithLine(expenseLines(5_000_000));

      const replies = await Promise.all([
        patch(line.id, choose(detail, line.version, 'Một')),
        patch(line.id, choose(catalogues.otherPayments, line.version, 'Hai'), chief),
      ]);

      expect(replies.map(({ status }) => status).sort()).toEqual([200, 409]);
      expect(replies.find(({ status }) => status === 409)?.code).toBe(
        EApiErrorCode.CashFlowLineStale,
      );
      const row = await app.prisma.cashFlowLine.findUniqueOrThrow({ where: { id: line.id } });
      expect(row.version).toBe(line.version + 1);
      expect(await cashFlowAudits()).toHaveLength(1);
    });

    it('refuses an entry that left the books, an inactive company, and who may not post', async () => {
      const { entry, line } = await postWithLine(expenseLines(5_000_000));
      const viewer = await registerClerk(app, books.company, CompanyRole.REPORT_VIEWER, [View]);

      expect((await patch(line.id, choose(detail, line.version), viewer)).status).toBe(403);

      const draft = await saveEntry(expenseLines(1_000_000), '2027-01-25', false);
      const draftLine = await app.prisma.cashFlowLine.findFirstOrThrow({
        where: { journalEntryId: draft.id },
      });
      const ofDraft = await patch(draftLine.id, choose(detail, draftLine.version));
      expect(ofDraft.status).toBe(409);
      expect(ofDraft.code).toBe(EApiErrorCode.CashFlowEntryNotPosted);

      await app.prisma.company.update({
        where: { id: books.company.id },
        data: { status: ECompanyStatus.Inactive },
      });
      // Refused by the guard (FIN-01 QT-16.3); the service checks it again under its locks.
      const inactive = await patch(line.id, choose(detail, line.version));
      expect(inactive.status).toBe(403);
      expect(inactive.code).toBe(EApiErrorCode.CompanyInactive);
      expect((await list()).data[0]?.canEdit).toBe(false);
      await app.prisma.company.update({
        where: { id: books.company.id },
        data: { status: ECompanyStatus.Active },
      });

      await app.prisma.journalEntry.update({
        where: { id: entry.id },
        data: {
          status: 'CANCELLED',
          cancelledAt: new Date(),
          cancelReason: 'Hủy để thử',
          cancelledById: books.accountant.userId,
        },
      });
      const cancelled = await patch(line.id, choose(detail, line.version));
      expect(cancelled.status).toBe(409);
      expect(cancelled.code).toBe(EApiErrorCode.CashFlowEntryNotPosted);
      expect((await readLine(line.id)).canEdit).toBe(false);
    });

    it('keeps the choice, "Không tính" and its reason as the accountant’s when the entry is posted again', async () => {
      const { entry, line } = await postWithLine(expenseLines(5_000_000));
      expect((await patch(line.id, choose(null, line.version, 'Chuyển tiền nội bộ'))).status).toBe(
        200,
      );

      // Data-design 5.6 step 10 builds the lines again on an amendment, as posting does.
      const cashFlow = app.get(JournalCashFlowService);
      await app.prisma.$transaction((tx) =>
        cashFlow.rebuild(tx, books.company.id, entry.id, {
          currencyCode: 'VND',
          templateId: null,
          isReversal: false,
          choices: [],
          keepSavedChoices: true,
          actorId: books.chiefAccountantId,
          at: new Date(),
        }),
      );

      const rows = await app.prisma.cashFlowLine.findMany({
        where: { journalEntryId: entry.id },
        select: {
          id: true,
          classification: true,
          indicatorId: true,
          source: true,
          editedById: true,
          editReason: true,
        },
      });
      expect(rows).toEqual([
        {
          id: line.id,
          classification: Excluded,
          indicatorId: null,
          source: ECashFlowIndicatorSource.Accountant,
          editedById: books.accountant.userId,
          editReason: 'Chuyển tiền nội bộ',
        },
      ]);
    });
  });

  describe('6.3 POST /cash-flow-lines/:id/split', () => {
    it('refuses parts that do not add up, naming both amounts, and a group read before', async () => {
      const { line } = await postWithLine(paymentLines(books));
      const current = [{ id: line.id, version: line.version }];

      const mismatch = await split(line.id, {
        current,
        parts: [
          {
            classification: Classified,
            indicatorId: catalogues.supplierPayments.id,
            amount: 12_000_000,
          },
          {
            classification: Classified,
            indicatorId: catalogues.otherPayments.id,
            amount: 6_000_000,
          },
        ],
        reason: null,
      });
      expect(mismatch.status).toBe(422);
      expect(mentionsSchema.parse(mismatch.body)).toMatchObject({
        code: EApiErrorCode.CashFlowSplitMismatch,
        mentions: ['18000000', '20000000'],
      });

      const isTotal = await split(line.id, {
        current,
        parts: [{ classification: Classified, indicatorId: total.id, amount: 20_000_000 }],
        reason: null,
      });
      expect(mentionsSchema.parse(isTotal.body)).toMatchObject({
        code: EApiErrorCode.CashFlowIndicatorIsTotal,
        mentions: [total.code],
      });
      expect(await cashFlowAudits()).toEqual([]);

      const chief = await registerChief();
      expect((await patch(line.id, choose(null, line.version), chief)).status).toBe(200);
      const stale = await split(line.id, {
        current,
        parts: [{ classification: Excluded, indicatorId: null, amount: 20_000_000 }],
        reason: null,
      });
      expect(stale.status).toBe(409);
      expect(stale.code).toBe(EApiErrorCode.CashFlowLineStale);
      expect(await cashFlowAudits()).toHaveLength(1);
    });

    it('answers the same split sent again as the first time, even from a part it took away', async () => {
      const chief = await registerChief();
      const { entry, line } = await postWithLine(paymentLines(books));
      const supplier = {
        classification: Classified,
        indicatorId: catalogues.supplierPayments.id,
      };
      const body = {
        current: [{ id: line.id, version: line.version }],
        parts: [
          { ...supplier, amount: 12_000_000 },
          { classification: Excluded, indicatorId: null, amount: 8_000_000 },
        ],
        reason: 'Đặt cọc',
      };
      const first = await split(line.id, body);
      const parts = cashFlowLineViewSchema.array().parse(first.data);
      const again = await split(line.id, body);
      expect([again.status, again.data]).toEqual([200, first.data]);
      expect(await cashFlowAudits()).toHaveLength(1);

      // The split undone from its second part, which that takes away.
      const [, second] = parts;
      if (second === undefined) throw new Error('two parts');
      const undo = {
        current: parts.map(({ id, version }) => ({ id, version })),
        parts: [{ ...supplier, amount: 20_000_000 }],
        reason: null,
      };
      const undone = await split(second.id, undo);
      expect(undone.status).toBe(200);
      const undoneAgain = await split(second.id, undo);
      expect([undoneAgain.status, undoneAgain.data]).toEqual([200, undone.data]);
      expect(await cashFlowAudits()).toHaveLength(2);

      // Someone else who still has the two parts open is told who joined them, and when.
      const theirs = await split(second.id, { ...undo, reason: 'Gộp lại' }, chief);
      expect(theirs.status).toBe(409);
      const { name } = await app.prisma.user.findUniqueOrThrow({
        where: { id: books.accountant.userId },
      });
      expect(mentionsSchema.parse(theirs.body)).toMatchObject({
        code: EApiErrorCode.CashFlowLineStale,
        mentions: [entry.entryNumber, name, CompanyRole.ACCOUNTANT, await editedAtOf(line.id)],
      });
      expect((await split(randomUUID(), { ...undo, current: [] })).status).toBe(400);
      const gone = { ...undo, current: [{ id: second.id, version: second.version }] };
      expect((await split(second.id, gone)).code).toBe(EApiErrorCode.CashFlowLineNotFound);
    });

    it('splits a line, splits it again as a whole group, then undoes the split', async () => {
      const { line } = await postWithLine(paymentLines(books));

      const first = await split(line.id, {
        current: [{ id: line.id, version: line.version }],
        parts: [
          {
            classification: Classified,
            indicatorId: catalogues.supplierPayments.id,
            amount: 12_000_000,
          },
          { classification: Excluded, indicatorId: null, amount: 8_000_000 },
        ],
        reason: 'Một phần là tiền đặt cọc',
      });

      expect(first.status).toBe(200);
      const parts = cashFlowLineViewSchema.array().parse(first.data);
      expect(
        parts.map(({ id, amount, classification, source }) => [
          id === line.id,
          amount,
          classification,
          source,
        ]),
      ).toEqual([
        [true, 12_000_000, Classified, ECashFlowIndicatorSource.Accountant],
        [false, 8_000_000, Excluded, ECashFlowIndicatorSource.Accountant],
      ]);
      const [, second] = parts;
      if (second === undefined) throw new Error('two parts');
      const group = (await readLine(second.id)).group;
      expect(group.amount).toBe(20_000_000);
      expect(group.parts.map(({ partNo, amount }) => [partNo, amount])).toEqual([
        [1, 12_000_000],
        [2, 8_000_000],
      ]);
      expect((await list()).meta.total).toBe(2);

      // From the second part: the parts replace the whole group (QT-79 c).
      const again = await split(second.id, {
        current: group.parts.map(({ id, version }) => ({ id, version })),
        parts: [
          {
            classification: Classified,
            indicatorId: catalogues.otherPayments.id,
            amount: 5_000_000,
          },
          { classification: Classified, indicatorId: detail.id, amount: 5_000_000 },
          { classification: Excluded, indicatorId: null, amount: 10_000_000 },
        ],
        reason: null,
      });
      expect(again.status).toBe(200);
      const threeParts = cashFlowLineViewSchema.array().parse(again.data);
      expect(threeParts.map(({ id }) => id).slice(0, 2)).toEqual([line.id, second.id]);
      expect(threeParts.map(({ amount }) => amount)).toEqual([5_000_000, 5_000_000, 10_000_000]);

      const regrouped = (await readLine(line.id)).group;
      const undone = await split(line.id, {
        current: regrouped.parts.map(({ id, version }) => ({ id, version })),
        parts: [
          {
            classification: Classified,
            indicatorId: catalogues.supplierPayments.id,
            amount: 20_000_000,
          },
        ],
        reason: 'Gộp lại',
      });
      expect(undone.status).toBe(200);
      expect(cashFlowLineViewSchema.array().parse(undone.data)).toEqual([
        expect.objectContaining({ id: line.id, amount: 20_000_000, classification: Classified }),
      ]);
      expect(
        await app.prisma.cashFlowLine.count({
          where: {
            journalLineId: (
              await app.prisma.cashFlowLine.findUniqueOrThrow({ where: { id: line.id } })
            ).journalLineId,
          },
        }),
      ).toBe(1);

      const audits = await cashFlowAudits();
      expect(audits).toHaveLength(3);
      expect(audits[0]).toMatchObject({
        objectId: line.id,
        before: { parts: [{ partNo: 1, amount: 20_000_000 }] },
        after: {
          parts: [
            { partNo: 1, amount: 12_000_000, classification: Classified },
            { partNo: 2, amount: 8_000_000, classification: Excluded, indicatorCode: null },
          ],
          reason: 'Một phần là tiền đặt cọc',
        },
      });
    });
  });

  describe('6.4 POST /cash-flow-lines/bulk-assign', () => {
    it('changes the lines it can and tells which it skipped, with the entry and the period', async () => {
      const chief = await registerChief();
      const { line: payment } = await postWithLine(paymentLines(books));
      const { entry: staleEntry, line: stale } = await postWithLine(
        expenseLines(5_000_000),
        '2027-01-20',
      );
      const { entry: ownEntry, line: own } = await postWithLine(
        expenseLines(6_000_000),
        '2027-01-21',
      );
      expect((await patch(stale.id, choose(null, stale.version), chief)).status).toBe(200);
      expect((await patch(own.id, choose(null, own.version))).status).toBe(200);
      const audited = (await cashFlowAudits()).length;
      const { entry: lockedEntry, line: locked } = await postWithLine(
        expenseLines(7_000_000),
        '2027-02-03',
      );
      await lockPeriod(books.february.id);
      const missing = randomUUID();

      const january = {
        id: books.january.id,
        startDate: '2027-01-01',
        endDate: '2027-01-31',
        isLocked: false,
      };
      const body = {
        classification: Classified,
        indicatorId: catalogues.otherPayments.id,
        reason: 'Phân loại lại',
        items: [
          { id: payment.id, version: payment.version },
          { id: stale.id, version: stale.version },
          { id: own.id, version: own.version },
          { id: locked.id, version: locked.version },
          { id: missing, version: 0 },
          { id: payment.id, version: payment.version },
        ],
      };

      const reply = await bulkAssign(body);

      expect(reply.status).toBe(200);
      const result = bulkAssignResultSchema.parse(reply.data);
      expect(result.updated).toEqual([{ id: payment.id, version: payment.version + 1 }]);
      expect(result.skipped).toEqual([
        {
          id: stale.id,
          reason: ECashFlowSkipReason.LineStale,
          entryNumber: staleEntry.entryNumber,
          period: january,
          changedByYou: false,
        },
        {
          id: own.id,
          reason: ECashFlowSkipReason.LineStale,
          entryNumber: ownEntry.entryNumber,
          period: january,
          changedByYou: true,
        },
        {
          id: locked.id,
          reason: ECashFlowSkipReason.PeriodLocked,
          entryNumber: lockedEntry.entryNumber,
          period: {
            id: books.february.id,
            startDate: '2027-02-01',
            endDate: '2027-02-28',
            isLocked: true,
          },
          changedByYou: false,
        },
        {
          id: missing,
          reason: ECashFlowSkipReason.LineNotFound,
          entryNumber: null,
          period: null,
          changedByYou: false,
        },
      ]);
      expect(await readLine(payment.id)).toMatchObject({
        indicator: codedRef(catalogues.otherPayments),
        source: ECashFlowIndicatorSource.Accountant,
        editReason: 'Phân loại lại',
      });
      expect(await cashFlowAudits()).toHaveLength(audited + 1);

      // Sent again, its answer lost: told as the first time, and nothing written.
      const again = await bulkAssign(body);
      expect([again.status, again.data]).toEqual([200, reply.data]);
      expect(await cashFlowAudits()).toHaveLength(audited + 1);
    });

    it('takes both parts of a split for one save when it is sent again', async () => {
      const { line } = await postWithLine(paymentLines(books));
      const parts = cashFlowLineViewSchema.array().parse(
        (
          await split(line.id, {
            current: [{ id: line.id, version: line.version }],
            parts: [
              { classification: Excluded, indicatorId: null, amount: 12_000_000 },
              { classification: Classified, indicatorId: detail.id, amount: 8_000_000 },
            ],
            reason: null,
          })
        ).data,
      );
      const body = {
        classification: Classified,
        indicatorId: catalogues.otherPayments.id,
        reason: null,
        items: parts.map(({ id, version }) => ({ id, version })),
      };

      const first = bulkAssignResultSchema.parse((await bulkAssign(body)).data);
      expect(first.updated).toEqual(parts.map(({ id, version }) => ({ id, version: version + 1 })));
      expect((await bulkAssign(body)).data).toEqual(first);
      expect(await cashFlowAudits()).toHaveLength(3);
    });

    it('refuses the whole request on a total of B03', async () => {
      const { line } = await postWithLine(paymentLines(books));

      const reply = await bulkAssign({
        classification: Classified,
        indicatorId: total.id,
        reason: null,
        items: [{ id: line.id, version: line.version }],
      });

      expect(reply.status).toBe(422);
      expect(mentionsSchema.parse(reply.body)).toMatchObject({
        code: EApiErrorCode.CashFlowIndicatorIsTotal,
        mentions: [total.code],
      });
    });
  });

  describe('a reversed entry (M-18)', () => {
    it('changes the reversal with its original, and never the reversal alone', async () => {
      const { entry, line } = await postWithLine(paymentLines(books));
      const reversal = await reverseByHand(entry.id);

      const ofReversal = await patch(reversal.id, choose(detail, reversal.version));
      expect(ofReversal.status).toBe(409);
      expect(ofReversal.code).toBe(EApiErrorCode.CashFlowEntryIsReversal);
      expect((await list('', books.accountant, books.february.id)).data).toEqual([
        expect.objectContaining({
          id: reversal.id,
          canEdit: false,
          direction: ECashFlowDirection.In,
        }),
      ]);
      expect((await list()).data[0]?.canEdit).toBe(true);
      expect(
        journalEntryDetailSchema.parse((await journal.read(entry.id)).data).allowedActions,
      ).toContain(EJournalEntryAction.EditCashFlow);
      expect(
        journalEntryDetailSchema.parse((await journal.read(reversal.journalEntryId)).data)
          .allowedActions,
      ).not.toContain(EJournalEntryAction.EditCashFlow);

      expect(
        (await patch(line.id, choose(catalogues.otherPayments, line.version, 'Sửa'))).status,
      ).toBe(200);
      expect(await reversalParts(reversal.journalLineId)).toEqual([
        {
          partNo: 1,
          direction: ECashFlowDirection.In,
          amount: 20_000_000,
          classification: Classified,
          indicatorId: catalogues.otherPayments.id,
          source: ECashFlowIndicatorSource.Accountant,
          editedById: books.accountant.userId,
          editReason: 'Sửa',
        },
      ]);

      const group = (await readLine(line.id)).group;
      const splitReply = await split(line.id, {
        current: group.parts.map(({ id, version }) => ({ id, version })),
        parts: [
          {
            classification: Classified,
            indicatorId: catalogues.supplierPayments.id,
            amount: 15_000_000,
          },
          { classification: Excluded, indicatorId: null, amount: 5_000_000 },
        ],
        reason: null,
      });
      expect(splitReply.status).toBe(200);
      const mirrored = await reversalParts(reversal.journalLineId);
      expect(
        mirrored.map(({ partNo, direction, amount, classification }) => [
          partNo,
          direction,
          amount,
          classification,
        ]),
      ).toEqual([
        [1, ECashFlowDirection.In, 15_000_000, Classified],
        [2, ECashFlowDirection.In, 5_000_000, Excluded],
      ]);
      const followed = (await cashFlowAudits()).filter(
        ({ after }) => typeof after === 'object' && after !== null && 'followsEntryId' in after,
      );
      expect(followed).toHaveLength(2);

      // The reversal stands in February: locked, so its original no longer changes either.
      await lockPeriod(books.february.id);
      const locked = await patch(line.id, choose(detail, (await readLine(line.id)).version));
      expect(locked.status).toBe(409);
      expect(mentionsSchema.parse(locked.body)).toMatchObject({
        code: EApiErrorCode.PeriodLocked,
        mentions: ['2027-02'],
      });
      expect((await list()).data[0]?.canEdit).toBe(false);
    });

    it('follows the original by its money, wherever an amendment of the reversal left it', async () => {
      const { entry, line } = await postWithLine(paymentLines(books));
      const reversal = await reverseByHand(entry.id);
      // As an amendment leaves it that puts the bank first and splits off a fee paid back.
      const { journalEntryId } = reversal;
      await app.prisma.journalEntry.update({
        where: { id: journalEntryId },
        data: { revisionCount: 1 },
      });
      const renumber = (lineNo: number, to: number) =>
        app.prisma.journalEntryLine.updateMany({
          where: { journalEntryId, lineNo },
          data: { lineNo: to },
        });
      await renumber(1, 9);
      await renumber(2, 1);
      await renumber(9, 2);

      expect(
        (await patch(line.id, choose(catalogues.otherPayments, line.version, 'Sửa'))).status,
      ).toBe(200);

      expect(await reversalParts(reversal.journalLineId)).toMatchObject([
        { indicatorId: catalogues.otherPayments.id, direction: ECashFlowDirection.In },
      ]);
    });

    it('leaves alone a reversal amended to move other money, whose lines are its own', async () => {
      const { entry, line } = await postWithLine(paymentLines(books));
      const reversal = await reverseByHand(entry.id);
      const { journalEntryId } = reversal;
      await app.prisma.journalEntry.update({
        where: { id: journalEntryId },
        data: { revisionCount: 1 },
      });
      await app.prisma.cashFlowLine.updateMany({
        where: { journalEntryId },
        data: { amount: 15_000_000 },
      });

      expect(
        (await patch(line.id, choose(catalogues.otherPayments, line.version, 'Sửa'))).status,
      ).toBe(200);
      expect(await reversalParts(reversal.journalLineId)).toMatchObject([
        { indicatorId: catalogues.supplierPayments.id, amount: 15_000_000 },
      ]);

      const own = await readLine(reversal.id);
      expect(own.canEdit).toBe(true);
      expect(
        journalEntryDetailSchema.parse((await journal.read(journalEntryId)).data).allowedActions,
      ).toContain(EJournalEntryAction.EditCashFlow);
      expect((await patch(reversal.id, choose(detail, own.version))).status).toBe(200);
      expect(await reversalParts(reversal.journalLineId)).toMatchObject([
        { indicatorId: detail.id, direction: ECashFlowDirection.In },
      ]);
    });
  });
});
