import {
  accountingPeriodPagePath,
  composePermissionCode,
  EApiErrorCode,
  EApprovalRequestStatus,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  ELockStatus,
  EPeriodLedgerCheckOutcome,
  EPeriodLockAction,
  EPeriodReopenOutcome,
  EPermissionAction,
  IWorkingCompany,
} from '@finny/shared';
import { Account, AccountType, CompanyRole } from '@prisma/client';
import { z } from 'zod';
import { toDateColumn } from '../src/database/date-column';
import { BalanceReconciliationService } from '../src/modules/journal/balance-reconciliation.service';
import { PeriodLockService as LedgerPeriodLockService } from '../src/modules/journal/period-lock.service';
import { allow, createCompany, openSession, PASSWORD, registerAt } from './support/actors';
import { IReply, uploadFile } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { BLANK_PDF } from './support/documents';
import {
  addJournalCatalogues,
  consultingLines,
  dropJournalCatalogues,
  entryOf,
  IJournalBooks,
  IJournalCatalogues,
  journalApi,
  lineOf,
  openJournalBooks,
  OWN,
  registerClerk,
} from './support/journal-books';
import { savedJournalEntrySchema } from './support/journal-schemas';
import { holdRows, waitForBlocked } from './support/overlap';
import {
  integritySchema,
  reconciliationApi,
  runNight,
  skewPayable,
} from './support/reconciliation';
import {
  accountingPeriodSchema,
  errorCodeSchema,
  mentionsSchema,
  periodLedgerCheckSchema,
  periodLockEventSchema,
  periodLockPreviewSchema,
  periodReopenResultSchema,
} from './support/schemas';

const IP = '203.0.113.150';
const { Fin02 } = EAuditModule;
const { View, LockPeriod, Reopen } = EPermissionAction;

const conditionsRefusalSchema = z.looseObject({
  code: z.literal(EApiErrorCode.PeriodLockConditionsUnmet),
  details: periodLockPreviewSchema.shape.conditions,
});

const lockNoticeSchema = z.looseObject({
  period: z.string(),
  ledgerHash: z.string(),
  change: z
    .looseObject({
      added: z.string().array(),
      amended: z.string().array(),
      cancelled: z.string().array(),
    })
    .nullable(),
});

interface ISession {
  token: string;
  companyId: string;
  userId: string;
}

/**
 * FIN-02 UC 4.4 on a real database: the rules that depend on it (two commands at once, the hash
 * of the books chained across periods, a request that expires as the next period locks) and the
 * permission and company checks of the routes.
 */
describe('FIN-02 UC 4.4: locking and reopening periods', () => {
  let app: ITestApp;
  let catalogues: IJournalCatalogues;
  let books: IJournalBooks;
  /** The named chief accountant of the books: View, Khóa kỳ and Mở lại on FIN-02. */
  let ktt: ISession;
  /** The CEO of the company of the books. */
  let tgd: ISession;

  const signInAs = async (userId: string, companyId: string): Promise<ISession> => {
    const { email } = await app.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const session = await openSession(app, email, { ip: IP, companyId });
    return { token: session.token, companyId, userId };
  };
  const lock = (session: ISession, periodId: string, body: object = {}): Promise<IReply> =>
    app.api.post(`/accounting-periods/${periodId}/lock`, { ...session, ip: IP, body });
  /** A reopening at once asks the password again (mục 2.3 dòng 13); a request ignores it. */
  const reopen = (
    session: ISession,
    periodId: string,
    reason = 'Sửa PKT-2027-00001',
    confirmPassword: string | null = PASSWORD,
  ) =>
    app.api.post(`/accounting-periods/${periodId}/reopen`, {
      ...session,
      ip: IP,
      body: { reason },
      ...(confirmPassword === null ? {} : { confirmPassword }),
    });
  const check = (session: ISession, periodId: string): Promise<IReply> =>
    app.api.post(`/accounting-periods/${periodId}/ledger-check`, { ...session, ip: IP, body: {} });
  const historyOf = async (session: ISession, periodId: string) =>
    periodLockEventSchema
      .array()
      .parse((await app.api.get(`/accounting-periods/${periodId}/history`, session)).data);
  const periodRow = (periodId: string) =>
    app.prisma.accountingPeriod.findUniqueOrThrow({ where: { id: periodId } });
  const noticesOf = (kind: string) => app.prisma.notificationOutbox.findMany({ where: { kind } });
  const codeOf = (reply: IReply) => errorCodeSchema.parse(reply.body).code;
  const postInJanuary = async (description = 'Chi phí tư vấn tháng 1') => {
    const reply = await journalApi(app.api, books.accountant).create({
      ...entryOf(books, consultingLines(books), { description }),
      post: true,
    });
    expect(reply.status).toBe(201);
    return savedJournalEntrySchema.parse(reply.data).entry;
  };
  const issueStatements = () =>
    app.prisma.fiscalYear.update({
      where: { id: books.year.id },
      data: { fsIssuedOn: new Date('2028-03-01T00:00:00Z') },
    });

  beforeAll(async () => {
    app = await startApp();
    catalogues = await addJournalCatalogues(app);
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    books = await openJournalBooks(app, catalogues);
    await allow(app, CompanyRole.CHIEF_ACCOUNTANT, [
      [Fin02, View],
      [Fin02, LockPeriod],
      [Fin02, Reopen],
    ]);
    await allow(app, CompanyRole.CEO, [
      [Fin02, View],
      [Fin02, Reopen],
    ]);
    await allow(app, CompanyRole.MANAGER, [[Fin02, View]]);
    ktt = await signInAs(books.chiefAccountantId, books.company.id);
    const ceo = await registerAt(app, books.company, [CompanyRole.CEO]);
    tgd = { token: ceo.accessToken, companyId: books.company.id, userId: ceo.user.id };
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await dropJournalCatalogues(app, catalogues);
    await app.close();
  });

  describe('locking', () => {
    it('H03, H04, H05, E03: two locks at once lock once, with the hash of the entries chained to 64 zeros', async () => {
      const entry = await postInJanuary();

      const replies = await Promise.all([lock(ktt, books.january.id), lock(ktt, books.january.id)]);

      expect(replies.map(({ status }) => status).sort()).toEqual([200, 409]);
      const refused = replies.find(({ status }) => status === 409);
      expect(refused && mentionsSchema.parse(refused.body)).toMatchObject({
        code: EApiErrorCode.PeriodAlreadyLocked,
        mentions: ['2027-01'],
      });
      const january = await periodRow(books.january.id);
      expect(january).toMatchObject({ status: ELockStatus.Locked, lockedById: ktt.userId });
      // H37: the hash FIN-13 stores and checks every night.
      expect(january.ledgerHash).toBe(
        await app
          .get(LedgerPeriodLockService)
          .computeChecksum(app.prisma, books.company.id, books.january.id),
      );
      expect(entry.entryNumber).not.toBeNull();
      expect(await app.prisma.periodLockEvent.count()).toBe(1);
      const notices = await noticesOf('CONTROL_PERIOD_LOCKED');
      expect(notices.map(({ recipientUserIds }) => recipientUserIds)).toEqual([[tgd.userId]]);
      expect(
        await app.prisma.auditLog.count({
          where: { action: EAuditAction.LockPeriod, objectType: EAuditObjectType.AccountingPeriod },
        }),
      ).toBe(1);
    });

    it('H06, E18, H07: a period without entries chains to the one before; the last period locks the year', async () => {
      await lock(ktt, books.january.id);
      const february = await lock(ktt, books.february.id);

      const january = await periodRow(books.january.id);
      expect(february.status).toBe(200);
      const februaryHash = accountingPeriodSchema.parse(february.data).ledgerHash;
      expect(februaryHash).toBe(
        await app
          .get(LedgerPeriodLockService)
          .computeChecksum(app.prisma, books.company.id, books.february.id),
      );
      expect(februaryHash).not.toBe(january.ledgerHash);
      expect(
        (await app.prisma.fiscalYear.findUniqueOrThrow({ where: { id: books.year.id } })).status,
      ).toBe(ELockStatus.Locked);
    });

    it('R01, R03, R06: every unmet condition at once, nothing written', async () => {
      await journalApi(app.api, books.accountant).create(entryOf(books, consultingLines(books)));

      const preview = await app.api.get(
        `/accounting-periods/${books.february.id}/lock-preview`,
        ktt,
      );
      const february = await lock(ktt, books.february.id);
      const january = await lock(ktt, books.january.id);

      expect(periodLockPreviewSchema.parse(preview.data).conditions[0]).toMatchObject({
        number: 1,
        isMet: false,
        mentions: ['2027-02', '2027-01'],
        blockingPeriod: {
          periodId: books.january.id,
          fiscalYearId: books.year.id,
          period: '2027-01',
        },
      });
      expect(conditionsRefusalSchema.parse(february.body).details[0]?.isMet).toBe(false);
      expect(conditionsRefusalSchema.parse(january.body).details[1]).toMatchObject({
        isMet: false,
        mentions: ['2027-01', '1'],
      });
      expect(await app.prisma.periodLockEvent.count()).toBe(0);
      expect(await noticesOf('CONTROL_PERIOD_LOCKED')).toHaveLength(0);
    });

    it('R36: a reconciliation that finds a balance off stops the lock, with its run', async () => {
      await postInJanuary();
      await skewPayable(app, books, 1_000);

      const preview = periodLockPreviewSchema.parse(
        (await app.api.get(`/accounting-periods/${books.january.id}/lock-preview`, ktt)).data,
      );
      const refused = await lock(ktt, books.january.id);

      expect(preview.conditions[2]).toMatchObject({
        isMet: false,
        mentions: [books.company.name, '1'],
        reconciliation: { isFinished: true, discrepancyCount: 1 },
      });
      expect(conditionsRefusalSchema.parse(refused.body).details[2]?.isMet).toBe(false);
      expect((await periodRow(books.january.id)).status).toBe(ELockStatus.Open);
    });

    it('R37: a reconciliation that fails stops the lock and says it did not finish', async () => {
      const broken = jest
        .spyOn(app.get(BalanceReconciliationService), 'reconcile')
        .mockRejectedValue(new Error('connection lost'));
      try {
        const preview = periodLockPreviewSchema.parse(
          (await app.api.get(`/accounting-periods/${books.january.id}/lock-preview`, ktt)).data,
        );
        const refused = await lock(ktt, books.january.id);

        expect(preview.conditions[2]).toMatchObject({
          isMet: false,
          mentions: ['2027-01'],
          reconciliation: { isFinished: false },
        });
        expect(codeOf(refused)).toBe(EApiErrorCode.PeriodLockConditionsUnmet);
      } finally {
        broken.mockRestore();
      }
    });

    it('H36: locking closes the sequences of the month, reopening opens them again', async () => {
      const type = await app.prisma.voucherType.create({
        data: { code: `${OWN}-PT`, name: 'Phiếu thu', retention: 'TEN_YEARS', defaultPrefix: 'PT' },
      });
      await app.prisma.numberingRule.create({
        data: {
          companyId: books.company.id,
          voucherTypeId: type.id,
          prefix: `${OWN}T`,
          pattern: '{PREFIX}{YY}{MM}/{SEQ}',
          seqLength: 4,
          resetCycle: 'MONTHLY',
          startNumber: 1,
          effectiveFrom: toDateColumn('2027-01-01'),
        },
      });
      const sequencesOf = () =>
        app.prisma.documentNumberSequence.findMany({
          where: { companyId: books.company.id, documentTypeId: type.id },
          select: { cycleKey: true, closedByPeriodId: true },
        });

      await lock(ktt, books.january.id);
      const closed = await sequencesOf();
      await reopen(ktt, books.january.id);

      expect(closed).toEqual([{ cycleKey: '2027-01', closedByPeriodId: books.january.id }]);
      expect(await sequencesOf()).toEqual([]);
    });

    it('US-05 R44 (mục 2.3 dòng 9): a reason sent straight over 1.000 characters is refused by its own code', async () => {
      const refused = await lock(ktt, books.january.id, { reason: 'a'.repeat(1_001) });
      const runs = await app.prisma.balanceReconciliationRun.count();
      const kept = await periodRow(books.january.id);
      const locked = await lock(ktt, books.january.id, { reason: ` ${'a'.repeat(1_000)} ` });
      // Without the password: the reason is refused before it is asked.
      const reopened = await reopen(ktt, books.january.id, 'a'.repeat(1_001), null);

      expect([refused.status, codeOf(refused)]).toEqual([
        400,
        EApiErrorCode.PeriodLockReasonTooLong,
      ]);
      expect(kept.status).toBe(ELockStatus.Open);
      expect(runs).toBe(0);
      expect(locked.status).toBe(200);
      expect([reopened.status, codeOf(reopened)]).toEqual([
        400,
        EApiErrorCode.PeriodLockReasonTooLong,
      ]);
      expect((await periodRow(books.january.id)).status).toBe(ELockStatus.Locked);
      expect((await reopen(ktt, books.january.id, 'a'.repeat(1_000))).status).toBe(200);
    });

    it('US-05 R45: a reopening the CEO must confirm keeps the limit and the code of the send dialog', async () => {
      await lock(ktt, books.january.id);
      await issueStatements();

      const refused = await reopen(ktt, books.january.id, 'a'.repeat(501), null);

      expect([refused.status, codeOf(refused)]).toEqual([400, EApiErrorCode.ApprovalReasonTooLong]);
      expect(await app.prisma.approvalRequest.count()).toBe(0);
    });

    it('R07, R11, R33: no cell, another working company, a period of another company', async () => {
      const manager = await registerAt(app, books.company, [CompanyRole.MANAGER]);
      const other = await createCompany(app);
      const foreignYear = await app.prisma.fiscalYear.create({
        data: {
          companyId: other.id,
          year: 2027,
          startDate: new Date('2027-01-01T00:00:00Z'),
          endDate: new Date('2027-12-31T00:00:00Z'),
        },
      });
      const foreign = await app.prisma.accountingPeriod.create({
        data: {
          companyId: other.id,
          fiscalYearId: foreignYear.id,
          number: 1,
          startDate: new Date('2027-01-01T00:00:00Z'),
          endDate: new Date('2027-01-31T00:00:00Z'),
        },
      });

      const byManager = await lock(
        { token: manager.accessToken, companyId: books.company.id, userId: manager.user.id },
        books.january.id,
      );
      const elsewhere = await lock({ ...ktt, companyId: other.id }, books.january.id);
      const foreignLock = await lock(ktt, foreign.id);

      expect(byManager.status).toBe(403);
      expect(
        await app.prisma.auditLog.count({
          where: { action: EAuditAction.Rejected, module: Fin02 },
        }),
      ).toBe(1);
      expect(codeOf(elsewhere)).toBe(EApiErrorCode.WorkingCompanyChanged);
      expect(foreignLock.status).toBe(404);
      expect((await periodRow(books.january.id)).status).toBe(ELockStatus.Open);
    });
  });

  describe('the last period of a year with income or costs not settled (Khóa, 4c)', () => {
    const addAccount = (code: string, type: AccountType, parentId: string | null = null) =>
      app.prisma.account.create({
        data: {
          code,
          name: `Tài khoản ${code}`,
          level: parentId === null ? 1 : 2,
          parentId,
          type,
          balanceNature: 'BOTH',
        },
      });
    const post = async (debit: Account, credit: Account, amount: number, isPosted = true) => {
      const lines = [lineOf(debit, { debit: amount }), lineOf(credit, { credit: amount })];
      const reply = await journalApi(app.api, books.accountant).create({
        ...entryOf(books, lines),
        ...(isPosted ? { post: true } : {}),
      });
      expect(reply.status).toBe(201);
    };
    const unsettledOf = async (periodId: string) => {
      const reply = await app.api.get(`/accounting-periods/${periodId}/lock-preview`, ktt);
      return periodLockPreviewSchema.parse(reply.data).unsettledAccounts;
    };
    /** February is the last period of the books: their year ends with it, not in December. */
    const endYearInFebruary = () =>
      app.prisma.fiscalYear.update({
        where: { id: books.year.id },
        data: { endDate: toDateColumn('2027-02-28') },
      });

    it('H12, H13, E28 to E32: each account by code, as a positive amount, and the lock goes through', async () => {
      const [sales, services, returns, result, extra] = await Promise.all([
        addAccount('5111', 'REVENUE'),
        addAccount('5113', 'REVENUE'),
        addAccount('5112', 'REVENUE'),
        addAccount('911', 'RESULT'),
        addAccount('711', 'OTHER_INCOME'),
      ]);
      const { vat, expense } = books.accounts;
      await post(vat, sales, 5_000_000);
      await post(returns, vat, 2_000_000);
      await post(vat, services, 700_000);
      await post(services, vat, 700_000);
      await post(vat, result, 1_000_000);
      await post(vat, extra, 300_000, false);
      await postInJanuary();
      await addAccount('64271', 'EXPENSE', expense.id);
      await endYearInFebruary();

      expect(await unsettledOf(books.january.id)).toEqual([]);
      const left = await unsettledOf(books.february.id);
      await app.prisma.journalEntry.deleteMany({ where: { status: 'DRAFT' } });
      await lock(ktt, books.january.id);

      expect(left.map(({ code, balance }) => [code, balance])).toEqual([
        ['5111', 5_000_000],
        ['5112', 2_000_000],
        ['6427', 30_000_000],
        ['911', 1_000_000],
      ]);
      expect((await lock(ktt, books.february.id)).status).toBe(200);
    });

    it('E27: any other period says nothing', async () => {
      await postInJanuary();

      expect(await unsettledOf(books.february.id)).toEqual([]);
    });
  });

  describe('reopening', () => {
    it('H11, H15, E04, E29: two reopenings at once reopen once; the hash stays in the history', async () => {
      await lock(ktt, books.january.id);
      await lock(ktt, books.february.id);
      const locked = await periodRow(books.february.id);

      const replies = await Promise.all([
        reopen(ktt, books.february.id),
        reopen(ktt, books.february.id),
      ]);

      expect(replies.map(({ status }) => status).sort()).toEqual([200, 409]);
      const refused = replies.find(({ status }) => status === 409);
      expect(refused && codeOf(refused)).toBe(EApiErrorCode.PeriodNotLocked);
      expect(await periodRow(books.february.id)).toMatchObject({
        status: ELockStatus.Open,
        lockedById: null,
        lockedAt: null,
        ledgerHash: null,
      });
      expect(
        (await app.prisma.fiscalYear.findUniqueOrThrow({ where: { id: books.year.id } })).status,
      ).toBe(ELockStatus.Open);
      const history = await historyOf(ktt, books.february.id);
      expect(history.map(({ action }) => action)).toEqual([
        EPeriodLockAction.Reopen,
        EPeriodLockAction.Lock,
      ]);
      expect(history[1]?.ledgerHash).toBe(locked.ledgerHash);
      expect(await noticesOf('CONTROL_PERIOD_REOPENED')).toHaveLength(1);
    });

    it('R16: only the period locked last reopens', async () => {
      await lock(ktt, books.january.id);
      await lock(ktt, books.february.id);

      const reply = await reopen(ktt, books.january.id);

      expect(mentionsSchema.parse(reply.body)).toMatchObject({
        code: EApiErrorCode.PeriodNotLastLocked,
        mentions: ['2027-02'],
      });
    });

    it('H16, H24: a lock after an entry was added tells it, and marks the history', async () => {
      await lock(ktt, books.january.id);
      await reopen(ktt, books.january.id);
      const added = await postInJanuary('Chi phí tư vấn bổ sung');

      await lock(ktt, books.january.id);

      const [, again] = await noticesOf('CONTROL_PERIOD_LOCKED');
      expect(again?.payload).toMatchObject({ change: { added: [added.entryNumber] } });
      const history = await historyOf(ktt, books.january.id);
      expect(history.map(({ isLedgerChanged }) => isLedgerChanged)).toEqual([true, false, false]);
    });

    const registerCorrector = async () => {
      const { token, companyId } = await registerClerk(
        app,
        books.company,
        CompanyRole.CHIEF_ACCOUNTANT,
        [
          View,
          EPermissionAction.Create,
          EPermissionAction.Update,
          EPermissionAction.Delete,
          EPermissionAction.Post,
          EPermissionAction.AmendPosted,
        ],
      );
      return { token, companyId };
    };
    type TSavedEntry = Awaited<ReturnType<typeof postInJanuary>>;
    const amend = (
      caller: { token: string; companyId: string },
      entry: TSavedEntry,
      over: { description: string; postingDate?: string },
    ) =>
      app.api.post(`/journal-entries/${entry.id}/amend`, {
        ...caller,
        body: {
          version: entry.version,
          reason: 'Sửa theo chứng từ gốc',
          entry: {
            postingDate: over.postingDate ?? entry.postingDate,
            documentDate: over.postingDate ?? entry.documentDate,
            description: over.description,
            currencyCode: entry.currencyCode,
            exchangeRate: entry.exchangeRate,
            templateId: null,
            inputMode: entry.inputMode,
            lines: consultingLines(books).map((line, index) => ({
              ...line,
              id: entry.lines[index]?.id,
            })),
            attachments: [],
            cashFlowOverrides: [],
          },
        },
      });
    const cancel = (caller: { token: string; companyId: string }, entry: TSavedEntry) =>
      app.api.post(`/journal-entries/${entry.id}/cancel`, {
        ...caller,
        body: { version: entry.version, reason: 'Nhập trùng' },
      });

    it('H17, QT-22 e: a lock again names the entries amended (one moved to another period) and cancelled', async () => {
      const corrector = await registerCorrector();
      const amended = await postInJanuary('Chi phí tư vấn A');
      const cancelled = await postInJanuary('Chi phí tư vấn B');
      const moved = await postInJanuary('Chi phí tư vấn C');
      await lock(ktt, books.january.id);
      await reopen(ktt, books.january.id);

      const replies = [
        await amend(corrector, amended, { description: 'Chi phí tư vấn A, sửa' }),
        await cancel(corrector, cancelled),
        await amend(corrector, moved, {
          description: 'Chi phí tư vấn C',
          postingDate: '2027-02-10',
        }),
      ];
      const relocked = await lock(ktt, books.january.id);

      expect(replies.map(({ status }) => status)).toEqual([200, 200, 200]);
      expect(relocked.status).toBe(200);
      const [, again] = await noticesOf('CONTROL_PERIOD_LOCKED');
      expect(again?.payload).toMatchObject({
        change: {
          added: [],
          amended: [amended.entryNumber, moved.entryNumber],
          cancelled: [cancelled.entryNumber],
        },
      });
    });

    it('E44 a lock that waited for an entry being saved is dated after it', async () => {
      await postInJanuary();
      const letGo = await holdRows(
        app,
        (tx) =>
          tx.$queryRaw`
            SELECT "id" FROM "accounting_periods" WHERE "id" = ${books.january.id} FOR SHARE`,
      );
      const locking = lock(ktt, books.january.id);
      await waitForBlocked(app, 1);
      await new Promise((resolve) => {
        setTimeout(resolve, 50);
      });
      const releasedAt = Date.now();
      await letGo();

      expect((await locking).status).toBe(200);
      const { lockedAt } = await periodRow(books.january.id);
      expect(lockedAt?.getTime()).toBeGreaterThanOrEqual(releasedAt);
      const event = await app.prisma.periodLockEvent.findFirstOrThrow({
        where: { periodId: books.january.id },
      });
      expect(event.occurredAt).toEqual(lockedAt);
    });

    it('H46 books changed outside Finny while the period was open: dòng 2 without a list, and the mark', async () => {
      const entry = await postInJanuary();
      await lock(ktt, books.january.id);
      await reopen(ktt, books.january.id);
      await app.prisma.journalEntry.update({
        where: { id: entry.id },
        data: { checksum: 'f'.repeat(64) },
      });

      expect((await lock(ktt, books.january.id)).status).toBe(200);

      const notices = await app.prisma.notificationOutbox.findMany({
        where: { kind: 'CONTROL_PERIOD_LOCKED' },
        orderBy: { createdAt: 'asc' },
      });
      expect(lockNoticeSchema.parse(notices.at(-1)?.payload).change).toMatchObject({
        added: [],
        amended: [],
        cancelled: [],
      });
      const [last] = await historyOf(ktt, books.january.id);
      expect(last?.isLedgerChanged).toBe(true);
    });

    describe('issue #54: two periods reopened, the first one corrected', () => {
      let corrector: { token: string; companyId: string };
      let january: TSavedEntry;
      let february: TSavedEntry;

      const postInFebruary = async (description: string): Promise<TSavedEntry> => {
        const reply = await journalApi(app.api, books.accountant).create({
          ...entryOf(books, consultingLines(books), {
            description,
            postingDate: '2027-02-10',
            documentDate: '2027-02-10',
          }),
          post: true,
        });
        expect(reply.status).toBe(201);
        return savedJournalEntrySchema.parse(reply.data).entry;
      };
      const lockNotices = async (period: string) =>
        (
          await app.prisma.notificationOutbox.findMany({
            where: { kind: 'CONTROL_PERIOD_LOCKED' },
            orderBy: { createdAt: 'asc' },
          })
        )
          .map(({ payload }) => lockNoticeSchema.parse(payload))
          .filter((payload) => payload.period === period);
      const marksOf = async (periodId: string) =>
        (await historyOf(ktt, periodId)).map(({ action, isLedgerChanged }) => [
          action,
          isLedgerChanged,
        ]);
      const { Lock, Reopen: Reopened } = EPeriodLockAction;

      beforeEach(async () => {
        corrector = await registerCorrector();
        january = await postInJanuary('Chi phí tư vấn tháng 1');
        february = await postInFebruary('Chi phí tư vấn tháng 2');
        await lock(ktt, books.january.id);
        await lock(ktt, books.february.id);
        await reopen(ktt, books.february.id);
        await reopen(ktt, books.january.id);
        const amended = await amend(corrector, january, { description: 'Chi phí tư vấn, sửa' });
        expect(amended.status).toBe(200);
      });

      it('H42, H43, E42: the period after gets dòng 1 with its new hash and no mark, until its own entries change', async () => {
        await lock(ktt, books.january.id);
        await lock(ktt, books.february.id);

        const { ledgerHash } = await periodRow(books.february.id);
        const [, januaryAgain] = await lockNotices('2027-01');
        const [first, februaryAgain] = await lockNotices('2027-02');
        expect(januaryAgain?.change).toMatchObject({ amended: [january.entryNumber] });
        expect(februaryAgain).toMatchObject({ change: null, ledgerHash });
        expect(februaryAgain?.ledgerHash).not.toBe(first?.ledgerHash);
        expect(await marksOf(books.january.id)).toEqual([
          [Lock, true],
          [Reopened, false],
          [Lock, false],
        ]);
        expect(await marksOf(books.february.id)).toEqual([
          [Lock, false],
          [Reopened, false],
          [Lock, false],
        ]);

        await reopen(ktt, books.february.id);
        const added = await postInFebruary('Chi phí tư vấn bổ sung');
        await lock(ktt, books.february.id);

        const [, , third] = await lockNotices('2027-02');
        expect(third?.change).toMatchObject({
          added: [added.entryNumber],
          amended: [],
          cancelled: [],
        });
        expect(await marksOf(books.february.id)).toEqual([
          [Lock, true],
          [Reopened, false],
          [Lock, false],
          [Reopened, false],
          [Lock, false],
        ]);
      });

      it('E43: both periods changed: each notice lists the entries of its own period', async () => {
        expect((await cancel(corrector, february)).status).toBe(200);

        await lock(ktt, books.january.id);
        await lock(ktt, books.february.id);

        const [, februaryAgain] = await lockNotices('2027-02');
        expect(februaryAgain?.change).toMatchObject({
          added: [],
          amended: [],
          cancelled: [february.entryNumber],
        });
        expect(await marksOf(books.february.id)).toEqual([
          [Lock, true],
          [Reopened, false],
          [Lock, false],
        ]);
      });
    });

    it('H19, E06: an issued year sends one request; a second at once is refused, the period stays locked', async () => {
      await issueStatements();
      await lock(ktt, books.january.id);

      const replies = await Promise.all([
        reopen(ktt, books.january.id),
        reopen(ktt, books.january.id),
      ]);

      const statuses = replies.map(({ status }) => status).sort();
      expect(statuses).toEqual([200, 409]);
      const sent = replies.find(({ status }) => status === 200);
      expect(sent && periodReopenResultSchema.parse(sent.data)).toMatchObject({
        outcome: EPeriodReopenOutcome.Requested,
        period: { status: ELockStatus.Locked, pendingReopen: { canWithdraw: true } },
      });
      const refused = replies.find(({ status }) => status === 409);
      expect(refused && codeOf(refused)).toBe(EApiErrorCode.PeriodReopenPending);
      expect(
        await app.prisma.approvalRequest.count({
          where: { status: EApprovalRequestStatus.Pending },
        }),
      ).toBe(1);
    });

    it('X1 (TC-lien-story): a request with a file sent again after no answer says it waits', async () => {
      await issueStatements();
      await lock(ktt, books.january.id);
      const upload = await uploadFile(
        app.baseUrl,
        { ...ktt, ip: IP },
        '/approvals/attachments/upload',
        'can-cu.pdf',
        BLANK_PDF,
      );
      const { storedFileId } = z.looseObject({ storedFileId: z.uuid() }).parse(upload.data);
      const send = () =>
        app.api.post(`/accounting-periods/${books.january.id}/reopen`, {
          ...ktt,
          ip: IP,
          body: { reason: 'Nộp lại báo cáo tài chính', evidenceFileIds: [storedFileId] },
        });

      expect((await send()).status).toBe(200);
      const again = await send();

      // 1b, and not that the file cannot be attached: the first request holds it already.
      expect([again.status, codeOf(again)]).toEqual([409, EApiErrorCode.PeriodReopenPending]);
      expect(await app.prisma.approvalRequest.count()).toBe(1);
    });

    it('H20: the CEO confirms; the period reopens as the requester with the reason of the request', async () => {
      await issueStatements();
      await lock(ktt, books.january.id);
      await reopen(ktt, books.january.id, 'Nộp lại báo cáo tài chính');
      const request = await app.prisma.approvalRequest.findFirstOrThrow();

      const approved = await app.api.post(`/approvals/${request.id}/approve`, {
        ...tgd,
        ip: IP,
        confirmPassword: PASSWORD,
      });

      expect(approved.status).toBe(200);
      expect((await periodRow(books.january.id)).status).toBe(ELockStatus.Open);
      const [latest] = await historyOf(ktt, books.january.id);
      expect(latest).toMatchObject({
        action: EPeriodLockAction.Reopen,
        reason: 'Nộp lại báo cáo tài chính',
      });
      expect(await noticesOf('CONTROL_PERIOD_REOPENED')).toHaveLength(0);
    });

    it('R21, 4b: the requester lost "Mở lại": the CEO cannot confirm; who and where are named', async () => {
      await issueStatements();
      await lock(ktt, books.january.id);
      await reopen(ktt, books.january.id);
      const request = await app.prisma.approvalRequest.findFirstOrThrow();
      await app.prisma.rolePermission.deleteMany({
        where: {
          role: CompanyRole.CHIEF_ACCOUNTANT,
          permissionCode: composePermissionCode(Fin02, Reopen),
        },
      });

      const refused = await app.api.post(`/approvals/${request.id}/approve`, {
        ...tgd,
        ip: IP,
        confirmPassword: PASSWORD,
      });

      const chief = await app.prisma.user.findUniqueOrThrow({ where: { id: ktt.userId } });
      expect(mentionsSchema.parse(refused.body)).toMatchObject({
        code: EApiErrorCode.ApprovalRequesterLacksPermission,
        mentions: [chief.name, CompanyRole.CHIEF_ACCOUNTANT, books.company.name],
      });
      expect((await periodRow(books.january.id)).status).toBe(ELockStatus.Locked);
      expect((await app.prisma.approvalRequest.findFirstOrThrow()).status).toBe(
        EApprovalRequestStatus.Pending,
      );
    });

    it('H10, E23: locking the next period asks first, then makes the request expire', async () => {
      await issueStatements();
      await lock(ktt, books.january.id);
      await reopen(ktt, books.january.id);

      const unconfirmed = await lock(ktt, books.february.id);
      const confirmed = await lock(ktt, books.february.id, { isExpiryConfirmed: true });

      expect(mentionsSchema.parse(unconfirmed.body)).toMatchObject({
        code: EApiErrorCode.PeriodLockExpiresReopen,
        mentions: ['2027-01', '2027-02'],
      });
      expect(confirmed.status).toBe(200);
      expect((await app.prisma.approvalRequest.findFirstOrThrow()).status).toBe(
        EApprovalRequestStatus.Expired,
      );
      expect(await noticesOf('PERIOD_REOPEN_EXPIRED')).toHaveLength(1);
      expect(await noticesOf('PERIOD_REOPEN_EXPIRED_DECIDER')).toHaveLength(1);
      expect((await periodRow(books.january.id)).status).toBe(ELockStatus.Locked);
    });

    it('R22: an expired request stays on the Xác nhận screen of its decider, without a decision', async () => {
      await issueStatements();
      await lock(ktt, books.january.id);
      await reopen(ktt, books.january.id);
      const request = await app.prisma.approvalRequest.findFirstOrThrow();
      await lock(ktt, books.february.id, { isExpiryConfirmed: true });

      const listed = z
        .array(
          z.looseObject({
            id: z.uuid(),
            status: z.string(),
            rights: z.looseObject({ canDecide: z.boolean() }),
          }),
        )
        .parse((await app.api.get('/approvals', tgd)).data);
      const approved = await app.api.post(`/approvals/${request.id}/approve`, {
        ...tgd,
        ip: IP,
        confirmPassword: PASSWORD,
      });

      expect(listed.find(({ id }) => id === request.id)).toMatchObject({
        status: EApprovalRequestStatus.Expired,
        rights: { canDecide: false },
      });
      expect(codeOf(approved)).toBe(EApiErrorCode.ApprovalAlreadyHandled);
      expect((await periodRow(books.january.id)).status).toBe(ELockStatus.Locked);
    });

    it('E05: the CEO confirming and the next period locking at once: only one happens', async () => {
      await issueStatements();
      await lock(ktt, books.january.id);
      await reopen(ktt, books.january.id);
      const request = await app.prisma.approvalRequest.findFirstOrThrow();

      await Promise.all([
        app.api.post(`/approvals/${request.id}/approve`, {
          ...tgd,
          ip: IP,
          confirmPassword: PASSWORD,
        }),
        lock(ktt, books.february.id, { isExpiryConfirmed: true }),
      ]);

      const [january, february, decided] = await Promise.all([
        periodRow(books.january.id),
        periodRow(books.february.id),
        app.prisma.approvalRequest.findUniqueOrThrow({ where: { id: request.id } }),
      ]);
      const reopened =
        january.status === ELockStatus.Open &&
        february.status === ELockStatus.Open &&
        decided.status === EApprovalRequestStatus.Approved;
      const lockedNext =
        january.status === ELockStatus.Locked &&
        february.status === ELockStatus.Locked &&
        decided.status === EApprovalRequestStatus.Expired;
      expect(reopened !== lockedNext).toBe(true);
    });
  });

  describe('who is told of a reopening (Bảng 3.1 dòng 3, 19, QT-84 f)', () => {
    const chiefAccountant = async (): Promise<ISession> => {
      const { accessToken, user } = await registerAt(app, books.company, [
        CompanyRole.CHIEF_ACCOUNTANT,
      ]);
      return { token: accessToken, companyId: books.company.id, userId: user.id };
    };
    const recipientsOf = async (kind: string) =>
      (await noticesOf(kind)).flatMap(({ recipientUserIds }) => recipientUserIds).sort();
    const told = async () => ({
      control: await recipientsOf('CONTROL_PERIOD_REOPENED'),
      relock: await recipientsOf('PERIOD_RELOCK_REMINDER'),
    });

    it('H15, H14: every holder of the chief accountant role but the one who reopens', async () => {
      const other = await chiefAccountant();
      await lock(ktt, books.january.id);

      expect((await reopen(ktt, books.january.id)).status).toBe(200);

      expect(await told()).toEqual({
        control: [tgd.userId, other.userId].sort(),
        relock: [other.userId],
      });
    });

    it('E33: the only holder reopens: the CEO is told, and nobody is reminded', async () => {
      await lock(ktt, books.january.id);

      await reopen(ktt, books.january.id);

      expect(await told()).toEqual({ control: [tgd.userId], relock: [] });
    });

    it('E34: the holder of the role, not the one named by the company without the role', async () => {
      const holder = await chiefAccountant();
      await lock(ktt, books.january.id);
      await app.prisma.userCompanyRole.deleteMany({ where: { userId: ktt.userId } });

      await reopen(tgd, books.january.id);

      expect((await told()).relock).toEqual([holder.userId]);
      expect((await told()).control).not.toContain(ktt.userId);
    });

    it('E35: never a holder whose account is locked', async () => {
      const lockedOut = await chiefAccountant();
      await lock(ktt, books.january.id);
      await app.prisma.user.update({
        where: { id: lockedOut.userId },
        data: { status: 'LOCKED' },
      });

      await reopen(tgd, books.january.id);

      expect((await told()).relock).toEqual([ktt.userId]);
    });

    it('FIN-04 QT-44 c: with no active holder left, the CEO is asked to lock it again', async () => {
      const { accessToken, user } = await registerAt(app, books.company, [CompanyRole.MANAGER]);
      await allow(app, CompanyRole.MANAGER, [[Fin02, Reopen]]);
      await lock(ktt, books.january.id);
      await app.prisma.user.update({ where: { id: ktt.userId }, data: { status: 'LOCKED' } });

      const reply = await reopen(
        { token: accessToken, companyId: books.company.id, userId: user.id },
        books.january.id,
      );

      expect(reply.status).toBe(200);
      expect(await told()).toEqual({ control: [tgd.userId], relock: [tgd.userId] });
    });

    it('E36: a confirmed request reminds the other holders, not the one who asked', async () => {
      const other = await chiefAccountant();
      await issueStatements();
      await lock(ktt, books.january.id);
      await reopen(ktt, books.january.id, 'Nộp lại báo cáo tài chính');
      const request = await app.prisma.approvalRequest.findFirstOrThrow();

      await app.api.post(`/approvals/${request.id}/approve`, {
        ...tgd,
        ip: IP,
        confirmPassword: PASSWORD,
      });

      expect((await told()).relock).toEqual([other.userId]);
    });
  });

  describe('history and "Kiểm tra sổ"', () => {
    it('H25, H26, E32, H37: matches as locked; a line changed in the database is told at every click', async () => {
      const entry = await postInJanuary();
      await lock(ktt, books.january.id);
      await runNight(app, new Date());
      const cleanNight = integritySchema.parse(
        (await reconciliationApi(app, books.accountant).readIntegrity()).data,
      );

      const matched = await check(ktt, books.january.id);
      // H26: a line of an entry of the locked period changed straight in the database.
      await app.prisma.journalEntryLine.updateMany({
        where: { journalEntryId: entry.id, lineNo: 1 },
        data: { description: 'Sửa ngoài Finny' },
      });
      const first = periodLedgerCheckSchema.parse((await check(ktt, books.january.id)).data);
      const second = periodLedgerCheckSchema.parse((await check(ktt, books.january.id)).data);

      expect(cleanNight.openIncidents).toEqual([]);
      expect(periodLedgerCheckSchema.parse(matched.data)).toMatchObject({
        period: '2027-01',
        isMatched: true,
        outcome: EPeriodLedgerCheckOutcome.Matched,
      });
      expect([first.outcome, second.outcome]).toEqual([
        EPeriodLedgerCheckOutcome.Changed,
        EPeriodLedgerCheckOutcome.Changed,
      ]);
      const told = await noticesOf('CONTROL_PERIOD_LEDGER_MISMATCH');
      expect(told.map(({ recipientUserIds }) => recipientUserIds)).toEqual([
        [tgd.userId],
        [tgd.userId],
      ]);
      // The link leads to the period list of the year, the period selected.
      const link = `https://finny.test${accountingPeriodPagePath(books.year.id, books.january.id)}`;
      expect(
        told.map(({ payload }) => z.looseObject({ link: z.string() }).parse(payload).link),
      ).toEqual([link, link]);
      expect(await noticesOf('CONTROL_LEDGER_TAMPER_DETECTED')).toHaveLength(0);
      expect(
        await app.prisma.auditLog.count({ where: { action: EAuditAction.LedgerMismatch } }),
      ).toBe(2);
      // FIN-21, row 27 of the logged actions (v2.51): nothing before; the hash the period was
      // locked under stays in the after value, next to the one the books give now.
      const mismatches = await app.prisma.auditLog.findMany({
        where: { action: EAuditAction.LedgerMismatch },
        select: { before: true, after: true },
      });
      for (const { before, after } of mismatches) {
        expect(before).toBeNull();
        const hashes = z
          .looseObject({ ledgerHash: z.string(), lockedLedgerHash: z.string() })
          .parse(after);
        expect(hashes.ledgerHash).not.toBe(hashes.lockedLedgerHash);
      }
      // "Chưa có FIN-21": no incident is opened by the click.
      const afterClicks = integritySchema.parse(
        (await reconciliationApi(app, books.accountant).readIntegrity()).data,
      );
      expect(afterClicks.openIncidents).toEqual([]);
      expect((await periodRow(books.january.id)).status).toBe(ELockStatus.Locked);
    });

    it('mục 2.3 dòng 13: reopening at once needs the password; a wrong one is refused', async () => {
      await lock(ktt, books.january.id);

      const without = await reopen(ktt, books.january.id, 'Sửa', null);
      const wrong = await reopen(ktt, books.january.id, 'Sửa', 'Sai-mat-khau-1');
      const counted = await app.prisma.loginFailureCounter.aggregate({ _sum: { attempts: true } });
      const right = await reopen(ktt, books.january.id, 'Sửa');

      expect([codeOf(without), codeOf(wrong)]).toEqual([
        EApiErrorCode.PasswordConfirmationRequired,
        EApiErrorCode.PasswordConfirmationWrong,
      ]);
      // FIN-01 QT-03b: a wrong one counts like a wrong login, under the pair of email and IP.
      expect(counted._sum.attempts).toBe(1);
      expect(right.status).toBe(200);
      // FIN-21 UC 4.1, A4: its own action, on the period, with what it was and what it became.
      const reopened = await app.prisma.auditLog.findMany({
        where: { action: EAuditAction.Reopen },
        select: { objectType: true, before: true, after: true },
      });
      expect(reopened).toHaveLength(1);
      expect(reopened[0]?.objectType).toBe(EAuditObjectType.AccountingPeriod);
      expect(reopened[0]?.before).not.toBeNull();
      expect(reopened[0]?.after).not.toBeNull();
      expect(
        await app.prisma.auditLog.count({
          where: { action: EAuditAction.Update, objectType: EAuditObjectType.AccountingPeriod },
        }),
      ).toBe(0);
    });

    it('4a: a request to the CEO asks no password', async () => {
      await issueStatements();
      await lock(ktt, books.january.id);

      const sent = await reopen(ktt, books.january.id, 'Nộp lại báo cáo', null);

      expect(sent.status).toBe(200);
      expect(periodReopenResultSchema.parse(sent.data).outcome).toBe(
        EPeriodReopenOutcome.Requested,
      );
      expect(await app.prisma.loginFailureCounter.count({ where: { attempts: { gt: 0 } } })).toBe(
        0,
      );
    });

    it('R38, E38: an open incident and no named chief accountant stop the next lock, told together', async () => {
      const entry = await postInJanuary();
      await lock(ktt, books.january.id);
      await app.prisma.journalEntryLine.updateMany({
        where: { journalEntryId: entry.id, lineNo: 1 },
        data: { description: 'Sửa ngoài Finny' },
      });
      await runNight(app, new Date());
      await app.prisma.company.update({
        where: { id: books.company.id },
        data: { chiefAccountantId: null },
      });

      const preview = periodLockPreviewSchema.parse(
        (await app.api.get(`/accounting-periods/${books.february.id}/lock-preview`, ktt)).data,
      );
      const refused = await lock(ktt, books.february.id);

      expect(preview.conditions.filter(({ isMet }) => !isMet).map(({ number }) => number)).toEqual([
        4, 6,
      ]);
      expect(preview.conditions[5]?.openIncidents).toHaveLength(1);
      expect(codeOf(refused)).toBe(EApiErrorCode.PeriodLockConditionsUnmet);
      expect((await periodRow(books.february.id)).status).toBe(ELockStatus.Open);
    });

    it('E37, R10: an inactive company still checks its books, but neither locks nor reopens', async () => {
      await lock(ktt, books.january.id);
      await app.prisma.company.update({
        where: { id: books.company.id },
        data: { status: 'INACTIVE' },
      });

      const checked = await check(ktt, books.january.id);
      const elsewhere = await check({ ...ktt, companyId: catalogues.bankId }, books.january.id);
      const relock = await lock(ktt, books.february.id);
      const reopened = await reopen(ktt, books.january.id);

      expect(periodLedgerCheckSchema.parse(checked.data).isMatched).toBe(true);
      expect(codeOf(elsewhere)).toBe(EApiErrorCode.WorkingCompanyChanged);
      expect([codeOf(relock), codeOf(reopened)]).toEqual([
        EApiErrorCode.CompanyInactive,
        EApiErrorCode.CompanyInactive,
      ]);
    });

    it('R28: an open period has nothing to check', async () => {
      const reply = await check(ktt, books.january.id);

      expect(codeOf(reply)).toBe(EApiErrorCode.PeriodNotLocked);
    });

    it('R27: no route changes or deletes a line of the history', async () => {
      await lock(ktt, books.january.id);
      const [line] = await historyOf(ktt, books.january.id);

      const patched = await app.api.patch(
        `/accounting-periods/${books.january.id}/history/${line?.id ?? ''}`,
        { ...ktt, ip: IP, body: { reason: 'x' } },
      );
      const deleted = await app.api.delete(
        `/accounting-periods/${books.january.id}/history/${line?.id ?? ''}`,
        { ...ktt, ip: IP },
      );

      expect([patched.status, deleted.status]).toEqual([404, 404]);
    });
  });

  describe('the period list (bước 1)', () => {
    it('H01, H34, E01: filtered by status, with what each caller may do', async () => {
      await lock(ktt, books.january.id);
      const company: IWorkingCompany = books.company;
      const manager = await registerAt(app, company, [CompanyRole.MANAGER]);
      const asManager = { token: manager.accessToken, companyId: company.id };

      const open = accountingPeriodSchema
        .array()
        .parse((await app.api.get(`/fiscal-years/${books.year.id}/periods?status=OPEN`, ktt)).data);
      const all = accountingPeriodSchema
        .array()
        .parse((await app.api.get(`/fiscal-years/${books.year.id}/periods`, asManager)).data);

      expect(open.map(({ number, rights }) => [number, rights.canLock])).toEqual([[2, true]]);
      expect(all.map(({ rights }) => rights)).toEqual([
        { canLock: false, canReopen: false, reopenNeedsApproval: false, canCheckLedger: true },
        { canLock: false, canReopen: false, reopenNeedsApproval: false, canCheckLedger: false },
      ]);
    });
  });
});
