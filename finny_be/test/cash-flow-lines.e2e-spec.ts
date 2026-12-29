import { randomUUID } from 'node:crypto';
import {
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
import { journalEntryDetailSchema, savedJournalEntrySchema } from './support/journal-schemas';
import { mentionsSchema } from './support/schemas';

/** B03 lines of this file only: the reset keeps them, `afterAll` takes them away. */
const OWN = 'ZC';

const { Classified, Excluded, Unclassified } = ECashFlowClassification;
const { View, Post } = EPermissionAction;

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

  const split = (id: string, body: object) =>
    app.api.post(`/cash-flow-lines/${id}/split`, { ...accountant(), body });

  const choose = (indicator: ReportLine | null, version: number, reason: string | null = null) => ({
    classification: indicator === null ? Excluded : Classified,
    indicatorId: indicator?.id ?? null,
    version,
    reason,
  });

  const codedRef = (line: ReportLine) => ({ id: line.id, code: line.code, name: line.name });

  const lockPeriod = (id: string) =>
    app.prisma.accountingPeriod.update({ where: { id }, data: { status: 'LOCKED' } });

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
      const sister = await createCompany(app);
      await app.prisma.partner.update({
        where: { id: books.partners.minhAn.id },
        data: { internalCompanyId: sister.id },
      });
      const internal = await list('&internal=true');
      expect(ids(internal)).toEqual([payment.id]);
      expect(internal.data[0]?.isInternal).toBe(true);
      expect((await list('&internal=false')).meta.total).toBe(2);
    });

    it('refuses a filter it does not know, and shows nothing of another company', async () => {
      await postWithLine(paymentLines(books));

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
      expect(page.meta).toMatchObject({ total: 0, unclassified: { count: 0, amount: 0 } });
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
      expect(isTotal.code).toBe(EApiErrorCode.CashFlowIndicatorIsTotal);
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
        (await patch(line.id, { ...choose(detail, line.version), reason: 'x'.repeat(256) })).status,
      ).toBe(400);
      expect(
        (await app.prisma.cashFlowLine.findUniqueOrThrow({ where: { id: line.id } })).version,
      ).toBe(line.version);
    });

    it('refuses a version read before, a locked period with its month, and an unknown line', async () => {
      const { line } = await postWithLine(expenseLines(5_000_000));

      const stale = await patch(line.id, choose(detail, line.version + 1));
      expect(stale.status).toBe(409);
      expect(stale.code).toBe(EApiErrorCode.CashFlowLineStale);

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
      const { line } = await postWithLine(expenseLines(5_000_000));

      const replies = await Promise.all([
        patch(line.id, choose(detail, line.version, 'Một')),
        patch(line.id, choose(catalogues.otherPayments, line.version, 'Hai')),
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

      const stale = await split(line.id, {
        current: [{ id: line.id, version: line.version + 1 }],
        parts: [{ classification: Excluded, indicatorId: null, amount: 20_000_000 }],
        reason: null,
      });
      expect(stale.status).toBe(409);
      expect(stale.code).toBe(EApiErrorCode.CashFlowLineStale);

      const isTotal = await split(line.id, {
        current,
        parts: [{ classification: Classified, indicatorId: total.id, amount: 20_000_000 }],
        reason: null,
      });
      expect(isTotal.code).toBe(EApiErrorCode.CashFlowIndicatorIsTotal);
      expect(await cashFlowAudits()).toEqual([]);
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
      const { line: payment } = await postWithLine(paymentLines(books));
      const { entry: staleEntry, line: stale } = await postWithLine(
        expenseLines(5_000_000),
        '2027-01-20',
      );
      const { entry: lockedEntry, line: locked } = await postWithLine(
        expenseLines(7_000_000),
        '2027-02-03',
      );
      await lockPeriod(books.february.id);
      const missing = randomUUID();

      const reply = await app.api.post('/cash-flow-lines/bulk-assign', {
        ...accountant(),
        body: {
          classification: Classified,
          indicatorId: catalogues.otherPayments.id,
          reason: 'Phân loại lại',
          items: [
            { id: payment.id, version: payment.version },
            { id: stale.id, version: stale.version + 1 },
            { id: locked.id, version: locked.version },
            { id: missing, version: 0 },
            { id: payment.id, version: payment.version },
          ],
        },
      });

      expect(reply.status).toBe(200);
      const result = bulkAssignResultSchema.parse(reply.data);
      expect(result.updated).toEqual([{ id: payment.id, version: payment.version + 1 }]);
      expect(result.skipped).toEqual([
        {
          id: stale.id,
          reason: ECashFlowSkipReason.LineStale,
          entryNumber: staleEntry.entryNumber,
          period: {
            id: books.january.id,
            startDate: '2027-01-01',
            endDate: '2027-01-31',
            isLocked: false,
          },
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
        },
        { id: missing, reason: ECashFlowSkipReason.LineNotFound, entryNumber: null, period: null },
      ]);
      expect(await readLine(payment.id)).toMatchObject({
        indicator: codedRef(catalogues.otherPayments),
        source: ECashFlowIndicatorSource.Accountant,
        editReason: 'Phân loại lại',
      });
      expect(await cashFlowAudits()).toHaveLength(1);
    });

    it('refuses the whole request on a total of B03', async () => {
      const { line } = await postWithLine(paymentLines(books));

      const reply = await app.api.post('/cash-flow-lines/bulk-assign', {
        ...accountant(),
        body: {
          classification: Classified,
          indicatorId: total.id,
          reason: null,
          items: [{ id: line.id, version: line.version }],
        },
      });

      expect(reply.status).toBe(422);
      expect(reply.code).toBe(EApiErrorCode.CashFlowIndicatorIsTotal);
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
