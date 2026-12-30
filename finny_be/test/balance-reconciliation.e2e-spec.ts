import {
  ACCOUNTING_CURRENCY,
  DISCREPANCY_NOTE_MAX_LENGTH,
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EAuditSource,
  EDiscrepancyField,
  EDiscrepancyResolution,
  EDiscrepancyStatus,
  EEntrySide,
  ELedgerPartyKind,
  EPermissionAction,
  EReconciliationRunKind,
  EReconciliationRunStatus,
} from '@finny/shared';
import { CompanyRole, StoredFilePurpose } from '@prisma/client';
import { BalanceComparisonService } from '../src/modules/journal/balance-comparison.service';
import { LedgerCheckRunsService } from '../src/modules/journal/ledger-check-runs.service';
import { SchedulerCronService } from '../src/modules/scheduler/scheduler-cron.service';
import { allow, createCompany, registerAt } from './support/actors';
import { IReply, uploadFile } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import {
  BLANK_PDF,
  composeCompoundFile,
  composeXlsx,
  OPEN_PASSWORD_PDF,
  PIXEL_PNG,
} from './support/documents';
import {
  addJournalCatalogues,
  dropJournalCatalogues,
  IClerk,
  IJournalBooks,
  IJournalCatalogues,
  openJournalBooks,
  OWN,
  registerClerk,
  storeEvidence,
} from './support/journal-books';
import {
  addHolder,
  createGate,
  holdBooks,
  nightOf,
  openPageSchema,
  postConsulting,
  readNotices,
  reconciliationApi,
  resolvedSchema,
  runDetailSchema,
  runNight,
  runPageSchema,
  runSchema,
  skewPayable,
  waitUntil,
} from './support/reconciliation';
import {
  accountingOverviewSchema,
  fieldsRejectedSchema,
  uploadedFileSchema,
} from './support/schemas';

const { Open, Resolved } = EDiscrepancyStatus;
const { Nightly, Recalculation } = EReconciliationRunKind;
const { Running, Done, Failed } = EReconciliationRunStatus;
const { View, ConfirmDifference } = EPermissionAction;

const NOTE = 'Đã tra lại số dư với sổ cái, lệch do sửa tay trong cơ sở dữ liệu';
/** A route takes 20 files a minute from one address: not the one the other files send from. */
const IP = '203.0.113.173';

/**
 * FIN-13 UC 4.13 (P4-S2) against the real database: the comparison of every night, the lines it
 * finds and closes, "Đánh dấu đã xử lý" and "Tính lại số dư từ sổ", with the pairs 8, 9 and 10 of
 * the rule matrix. A discrepancy is made by changing a balance kept, as nobody can in Finny.
 */
describe('Balance reconciliation (e2e)', () => {
  let app: ITestApp;
  let catalogues: IJournalCatalogues;
  let books: IJournalBooks;
  let chief: IClerk;
  let ceoId: string;
  let api: ReturnType<typeof reconciliationApi>;

  beforeAll(async () => {
    app = await startApp();
    await resetDatabase(app.prisma);
    catalogues = await addJournalCatalogues(app);
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    books = await openJournalBooks(app, catalogues);
    chief = await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, [
      View,
      ConfirmDifference,
    ]);
    ceoId = await addHolder(app, books.company, CompanyRole.CEO);
    api = reconciliationApi(app, chief);
  });

  afterEach(() => jest.restoreAllMocks());

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await dropJournalCatalogues(app, catalogues);
    await app.prisma.currency.deleteMany({ where: { code: `${OWN}F` } });
    await app.close();
  });

  const listRuns = async (query = '') => {
    const reply = await api.listRuns(query);
    expect(reply.status).toBe(200);
    return runPageSchema.parse(reply.body);
  };

  const listOpen = async () => {
    const reply = await api.listOpen();
    expect(reply.status).toBe(200);
    return openPageSchema.parse(reply.body);
  };

  const readRun = async (id: string, query = '') => {
    const reply = await api.readRun(id, query);
    expect(reply.status).toBe(200);
    return runDetailSchema.parse(reply.data);
  };

  const newestRun = async () => {
    const [run] = (await listRuns()).data;
    if (run === undefined) {
      throw new Error('No run yet');
    }
    return readRun(run.id);
  };

  const readOverview = async () =>
    accountingOverviewSchema.parse((await api.readOverview()).data).reconciliation;

  const resolveBody = (over: object = {}) => ({ note: NOTE, storedFileIds: [], ...over });

  const upload = (fileName: string, bytes: Buffer, { token, companyId }: IClerk = chief) =>
    uploadFile(
      app.baseUrl,
      { token, companyId, ip: IP },
      '/balance-reconciliation/attachments/upload',
      fileName,
      bytes,
    );

  /** A file of evidence `uploadedById` put in the store of the company. */
  const storeProof = (uploadedById = chief.userId) =>
    storeEvidence(app, books.company.id, uploadedById, StoredFilePurpose.RECONCILIATION_EVIDENCE);

  const noteErrorsOf = ({ status, body }: IReply) => {
    expect(status).toBe(400);
    return fieldsRejectedSchema.parse(body).fieldErrors;
  };

  /** The one open row, of 331. */
  const onlyOpen = async () => {
    const { data, meta } = await listOpen();
    expect(meta.total).toBe(1);
    const [group] = data;
    if (group === undefined) {
      throw new Error('No open discrepancy');
    }
    return group;
  };

  const waitForEnd = async (runId: string) => {
    await waitUntil(async () => (await readRun(runId)).status !== Running);
    return readRun(runId);
  };

  describe('the run of every night (7.1, 7.2, 7.3)', () => {
    it('finds one line for one balance changed, tells who has to know, and nothing before it (P4-S2)', async () => {
      await postConsulting(app, books);
      await runNight(app, nightOf(25));

      expect(await newestRun()).toMatchObject({
        kind: Nightly,
        status: Done,
        startedAt: nightOf(25).toISOString(),
        triggeredBy: null,
        discrepancyCount: 0,
        openDiscrepancyCount: 0,
        note: null,
        discrepancies: { items: [], meta: { page: 1, limit: 50, total: 0, totalPages: 0 } },
      });

      await skewPayable(app, books, 200_000);
      await runNight(app, nightOf(26));

      const run = await newestRun();
      expect(run).toMatchObject({ discrepancyCount: 1, openDiscrepancyCount: 1 });
      expect(run.openPeriods.map(({ id }) => id)).toEqual([books.january.id]);
      expect(run.discrepancies.items).toEqual([
        expect.objectContaining({
          period: { id: books.january.id, startDate: '2027-01-01', endDate: '2027-01-31' },
          account: { id: books.accounts.payable.id, code: '331', name: 'Tài khoản 331' },
          party: null,
          mismatchedFields: [EDiscrepancyField.Credit, EDiscrepancyField.Closing],
          storedCredit: 33_200_000,
          recomputedCredit: 33_000_000,
          storedClosing: { side: EEntrySide.Credit, amount: 33_200_000 },
          recomputedClosing: { side: EEntrySide.Credit, amount: 33_000_000 },
          differences: { debit: 0, credit: -200_000, closing: -200_000 },
          difference: -200_000,
          status: Open,
          resolution: null,
          note: null,
          closedByRun: null,
        }),
      ]);
      const [toCeo] = await readNotices(app, ceoId);
      expect(toCeo).toBe(
        `Lượt đối soát số dư của ${books.company.name} lúc 23:05 26/01/2027 có 1 dòng lệch ở kỳ 01/2027. Kế toán trưởng đã được báo để xử lý. Mở Finny để xem các dòng lệch`,
      );
      // Both chief accountants hold "Xác nhận chênh lệch"; the accountant does not.
      expect(await readNotices(app, chief.userId)).toHaveLength(1);
      expect(await readNotices(app, books.chiefAccountantId)).toHaveLength(1);
      expect(await readNotices(app, books.accountant.userId)).toHaveLength(0);
      const audit = await app.prisma.auditLog.findMany({
        where: { objectType: EAuditObjectType.BalanceDiscrepancy },
      });
      expect(audit).toEqual([
        expect.objectContaining({ action: EAuditAction.Create, source: EAuditSource.Schedule }),
      ]);
    });

    it('shows a party that is off apart from its account, with the parties after it', async () => {
      await postConsulting(app, books);
      await skewPayable(app, books, 500);
      await app.prisma.accountPartyBalance.updateMany({
        where: { companyId: books.company.id, partnerId: books.partners.songHong.id },
        data: { credit: { increment: 500 } },
      });
      await runNight(app, nightOf(26));

      const { items } = (await newestRun()).discrepancies;
      expect(items.map(({ party }) => party)).toEqual([
        null,
        {
          kind: ELedgerPartyKind.Partner,
          id: books.partners.songHong.id,
          code: 'DT00150',
          name: 'Công ty Sông Hồng',
        },
      ]);
    });

    it('counts one open row however many nights find it, as the "Kế toán" page does', async () => {
      await postConsulting(app, books);
      await skewPayable(app, books, 200_000);
      await runNight(app, nightOf(25));
      await runNight(app, nightOf(26));

      const group = await onlyOpen();
      // Bước 6: a row has the three pairs of a line of a run.
      expect(group).toMatchObject({
        mismatchedFields: [EDiscrepancyField.Credit, EDiscrepancyField.Closing],
        storedDebit: 0,
        recomputedDebit: 0,
        storedCredit: 33_200_000,
        recomputedCredit: 33_000_000,
        differences: { debit: 0, credit: -200_000, closing: -200_000 },
      });
      const { data: runs } = await listRuns('?openOnly=true');
      expect(runs).toHaveLength(2);
      expect(group.lastRun.id).toBe(runs[0]?.id);
      expect(group.firstRun.id).toBe(runs[1]?.id);
      expect(await readOverview()).toEqual({
        lastRun: { kind: Nightly, finishedAt: nightOf(26).toISOString() },
        openDiscrepancyCount: 1,
      });
    });

    it('makes one run a day, whoever starts it and however often', async () => {
      await Promise.all([runNight(app, nightOf(25)), runNight(app, nightOf(25))]);
      // Made up the morning after: still the night of the 25th.
      await runNight(app, new Date('2027-01-26T01:00:00.000Z'));

      expect((await listRuns()).meta.total).toBe(1);
      expect(
        await app.prisma.ledgerIntegrityRun.count({ where: { companyId: books.company.id } }),
      ).toBe(1);
    });

    it('is what the 23:00 job does', async () => {
      expect(await app.get(SchedulerCronService).runNow('23:00')).toBe(true);

      expect((await listRuns()).data).toEqual([
        expect.objectContaining({ kind: Nightly, status: Done, discrepancyCount: 0 }),
      ]);
    });

    it('compares an inactive company as well', async () => {
      const closed = await createCompany(app, { status: 'INACTIVE' });

      await runNight(app, nightOf(25));

      expect(
        await app.prisma.balanceReconciliationRun.count({
          where: { companyId: closed.id, status: Done },
        }),
      ).toBe(1);
    });

    it('closes on its own a line that agrees again, and keeps who closed it', async () => {
      await postConsulting(app, books);
      await skewPayable(app, books, 200_000);
      await runNight(app, nightOf(25));
      await skewPayable(app, books, -200_000);
      await runNight(app, nightOf(26));

      const run = await newestRun();
      expect(run).toMatchObject({ discrepancyCount: 0, closedDiscrepancyCount: 1 });
      const { discrepancies } = await readRun(run.id, '?list=CLOSED');
      expect(discrepancies.items).toEqual([
        expect.objectContaining({
          status: Resolved,
          resolution: EDiscrepancyResolution.Auto,
          note: null,
          resolvedBy: null,
          resolvedAt: nightOf(26).toISOString(),
          closedByRun: {
            id: run.id,
            kind: Nightly,
            startedAt: nightOf(26).toISOString(),
            triggeredBy: null,
            note: null,
          },
        }),
      ]);
      expect((await listOpen()).meta.total).toBe(0);
      expect((await readOverview()).openDiscrepancyCount).toBe(0);
    });

    it('filters the runs by day in Viet Nam, kind and status', async () => {
      await runNight(app, nightOf(25));
      await runNight(app, nightOf(26));

      const days = async (query: string) =>
        (await listRuns(query)).data.map(({ startedAt }) => startedAt);
      expect(await days('?from=2027-01-26&to=2027-01-26')).toEqual([nightOf(26).toISOString()]);
      expect(await days(`?kind=${Nightly}&status=${Done}`)).toHaveLength(2);
      expect(await days(`?kind=${Recalculation}`)).toEqual([]);
      expect(await days('?openOnly=true')).toEqual([]);
      expect(await days('?page=2')).toEqual([]);
      expect((await api.listRuns('?from=26/01/2027')).status).toBe(400);
    });

    it('compares the amounts in a foreign currency, and makes them again (QT-56 a)', async () => {
      const code = `${OWN}F`;
      await app.prisma.currency.upsert({
        where: { code },
        update: {},
        create: { code, name: 'Đô la thử', decimals: 2 },
      });
      const { id: accountId } = await app.prisma.account.create({
        data: {
          code: '1122',
          name: 'Tiền gửi ngoại tệ',
          level: 1,
          type: 'ASSET',
          balanceNature: 'DEBIT',
          tracksForeignCurrency: true,
        },
      });
      const key = {
        companyId: books.company.id,
        periodId: books.january.id,
        accountId,
        currencyCode: code,
      };
      await app.prisma.accountBalance.create({ data: { ...key, foreignDebit: '100.50' } });
      await runNight(app, nightOf(25));

      const [line] = (await newestRun()).discrepancies.items;
      expect(line).toMatchObject({
        mismatchedFields: [EDiscrepancyField.Foreign],
        difference: 0,
        storedClosing: { amount: 0 },
        recomputedClosing: { amount: 0 },
      });
      const { foreignDetail } = await app.prisma.balanceDiscrepancy.findUniqueOrThrow({
        where: { id: line?.id },
      });
      expect(foreignDetail).toEqual([
        expect.objectContaining({
          currencyCode: code,
          foreign: {
            debit: { stored: '100.50', recomputed: '0.00' },
            credit: { stored: '0.00', recomputed: '0.00' },
            closing: { stored: '100.50', recomputed: '0.00' },
          },
        }),
      ]);
      const reply = await api.recalculate({ note: NOTE });
      expect((await waitForEnd(runSchema.parse(reply.data).id)).status).toBe(Done);
      const [kept] = await app.prisma.accountBalance.findMany({ where: key });
      expect(kept?.foreignDebit.toNumber()).toBe(0);
    });

    it.each([
      ['3341', { type: 'LIABILITY', balanceNature: 'CREDIT', requiresEmployee: true }],
      // What was kept back from someone's pay.
      ['1388', { type: 'ASSET', balanceNature: 'DEBIT', tracksPartner: true }],
    ] as const)(
      'names no employee on %s to someone who does not see pay (QT-59 d)',
      async (code, flags) => {
        const department = await app.prisma.department.create({
          data: { companyId: books.company.id, code: 'KT', name: 'Kế toán' },
        });
        const employee = await app.prisma.employee.create({
          data: {
            companyId: books.company.id,
            departmentId: department.id,
            code: 'NV001',
            fullName: 'Trần An',
          },
        });
        const payroll = await app.prisma.account.create({
          data: {
            code,
            name: `Tài khoản ${code}`,
            level: 1,
            ...flags,
          },
        });
        await app.prisma.accountPartyBalance.create({
          data: {
            companyId: books.company.id,
            periodId: books.january.id,
            accountId: payroll.id,
            currencyCode: ACCOUNTING_CURRENCY,
            employeeId: employee.id,
            partyKey: `E:${employee.id}`,
            credit: 12_000_000,
          },
        });
        await runNight(app, nightOf(25));

        expect((await onlyOpen()).party).toEqual({
          kind: ELedgerPartyKind.Employee,
          id: employee.id,
          code: 'NV001',
          name: 'Trần An',
        });
        const viewer = await registerClerk(app, books.company, CompanyRole.REPORT_VIEWER, [View]);
        const reply = await reconciliationApi(app, viewer).listOpen();
        expect(openPageSchema.parse(reply.body).data).toEqual([
          expect.objectContaining({
            party: null,
            payrollMasked: true,
            storedClosing: { side: EEntrySide.Credit, amount: 12_000_000 },
          }),
        ]);
      },
    );
  });

  describe('the employees of an account, for someone who does not see pay ("Che dòng lương")', () => {
    let viewer: IClerk;
    let asViewer: ReturnType<typeof reconciliationApi>;

    /** What is kept of three people on 3341, that no entry stands behind, next to a line of 331. */
    beforeEach(async () => {
      const { company, january } = books;
      await postConsulting(app, books);
      await skewPayable(app, books, 200_000);
      const department = await app.prisma.department.create({
        data: { companyId: company.id, code: 'KT', name: 'Kế toán' },
      });
      const payable = await app.prisma.account.create({
        data: {
          code: '3341',
          name: 'Phải trả công nhân viên',
          level: 1,
          type: 'LIABILITY',
          balanceNature: 'CREDIT',
          requiresEmployee: true,
        },
      });
      const people = [
        { code: 'NV001', fullName: 'Trần An', debit: 0, credit: 30_000_000 },
        { code: 'NV002', fullName: 'Lê Bình', debit: 0, credit: 25_000_000 },
        // Both turnovers are off, and the closing balance is not.
        { code: 'NV003', fullName: 'Vũ Chi', debit: 5_000_000, credit: 5_000_000 },
      ];
      for (const { code, fullName, debit, credit } of people) {
        const employee = await app.prisma.employee.create({
          data: { companyId: company.id, departmentId: department.id, code, fullName },
        });
        await app.prisma.accountPartyBalance.create({
          data: {
            companyId: company.id,
            periodId: january.id,
            accountId: payable.id,
            currencyCode: ACCOUNTING_CURRENCY,
            employeeId: employee.id,
            partyKey: `E:${employee.id}`,
            debit,
            credit,
          },
        });
      }
      viewer = await registerClerk(app, company, CompanyRole.REPORT_VIEWER, [
        View,
        ConfirmDifference,
      ]);
      asViewer = reconciliationApi(app, viewer);
    });

    const readAsViewer = async (runId: string, query = '') => {
      const reply = await asViewer.readRun(runId, query);
      expect(reply.status).toBe(200);
      return runDetailSchema.parse(reply.data);
    };

    /** The one row of 3341 on "Dòng chưa xử lý", as the viewer gets it. */
    const openRowOfPay = async () => {
      const { data } = openPageSchema.parse((await asViewer.listOpen()).body);
      const rows = data.filter(({ account }) => account.code === '3341');
      const [row] = rows;
      if (row === undefined || rows.length > 1) {
        throw new Error(`There are ${rows.length} rows of 3341`);
      }
      return row;
    };

    it('is one row that adds up their lines, in a run and among the open ones', async () => {
      await runNight(app, nightOf(26));

      const run = await newestRun();
      expect(run.discrepancies.items.map(({ party }) => party?.code ?? null)).toEqual([
        null,
        'NV001',
        'NV002',
        'NV003',
      ]);
      const added = {
        account: expect.objectContaining({ code: '3341' }) as unknown,
        party: null,
        payrollMasked: true,
        mismatchedFields: [
          EDiscrepancyField.Debit,
          EDiscrepancyField.Credit,
          EDiscrepancyField.Closing,
        ],
        storedDebit: 5_000_000,
        recomputedDebit: 0,
        storedCredit: 60_000_000,
        recomputedCredit: 0,
        storedClosing: { side: EEntrySide.Credit, amount: 55_000_000 },
        recomputedClosing: { side: EEntrySide.Debit, amount: 0 },
        differences: { debit: -5_000_000, credit: -60_000_000, closing: -55_000_000 },
        difference: -55_000_000,
      };
      const seen = await readAsViewer(run.id);
      expect(seen.discrepancies.items).toEqual([
        expect.objectContaining({
          account: expect.objectContaining({ code: '331' }) as unknown,
          payrollMasked: false,
        }),
        expect.objectContaining({ ...added, status: Open }),
      ]);
      expect(seen.discrepancies.meta.total).toBe(2);
      // What the run found is what its notices say, whoever reads it.
      expect([run.discrepancyCount, seen.discrepancyCount]).toEqual([4, 4]);

      const open = await asViewer.listOpen();
      const { data, meta } = openPageSchema.parse(open.body);
      expect(data[1]).toMatchObject(added);
      expect(meta.total).toBe(2);
      expect(JSON.stringify(open.body)).not.toMatch(/NV00|Trần An|Lê Bình|Vũ Chi/);
      // The "Kế toán" page counts what the tab does, for each of the two.
      const { reconciliation } = accountingOverviewSchema.parse(
        (await asViewer.readOverview()).data,
      );
      expect(reconciliation.openDiscrepancyCount).toBe(2);
      expect((await readOverview()).openDiscrepancyCount).toBe(4);
    });

    it('is closed whole by one marking, with one notice, its note and its files in common', async () => {
      await runNight(app, nightOf(25));
      await runNight(app, nightOf(26));
      const ofAn = (await listOpen()).data.find(({ party }) => party?.code === 'NV001');
      const first = await api.resolve(ofAn?.discrepancyId ?? '', resolveBody({ note: 'Của An' }));
      expect(resolvedSchema.parse(first.data)).toEqual({ closedCount: 1 });

      // One of the three is closed: what is left of the row waits, and the run still shows it all.
      const row = await openRowOfPay();
      expect(row).toMatchObject({
        storedCredit: 30_000_000,
        storedClosing: { side: EEntrySide.Credit, amount: 25_000_000 },
        firstRun: { startedAt: nightOf(25).toISOString() },
        lastRun: { startedAt: nightOf(26).toISOString() },
      });
      const { id: runId } = row.lastRun;
      expect((await readAsViewer(runId)).discrepancies.items[1]).toMatchObject({
        id: row.discrepancyId,
        storedCredit: 60_000_000,
        status: Open,
        note: null,
      });
      const noticeCount = (await readNotices(app, ceoId)).length;
      const file = await storeProof(viewer.userId);

      const marking = resolveBody({ storedFileIds: [file.id] });
      const reply = await asViewer.resolve(row.discrepancyId, marking);

      // The one row marked: not how many nights found it, nor how many people are behind it.
      expect(reply.status).toBe(200);
      expect(resolvedSchema.parse(reply.data)).toEqual({ closedCount: 1 });
      const again = await asViewer.resolve(row.discrepancyId, marking);
      expect([again.status, again.data]).toEqual([200, reply.data]);
      const closed = await app.prisma.balanceDiscrepancy.findMany({
        where: { companyId: books.company.id, resolvedById: viewer.userId },
        include: { attachments: true },
      });
      expect(closed).toHaveLength(4);
      expect(new Set(closed.map(({ resolvedAt }) => resolvedAt?.getTime())).size).toBe(1);
      expect(closed.map(({ note, attachments }) => [note, attachments.length])).toEqual(
        Array.from({ length: 4 }, () => [NOTE, 1]),
      );
      expect((await readNotices(app, ceoId)).length).toBe(noticeCount + 1);
      const logged = await app.prisma.auditLog.findMany({
        where: { actorId: viewer.userId, action: EAuditAction.ConfirmDifference },
      });
      expect(new Set(logged.map(({ objectId }) => objectId))).toEqual(
        new Set(closed.map(({ id }) => id)),
      );
      // All closed, but not together: "Của An" is of one person, and no note is shown.
      expect((await readAsViewer(runId)).discrepancies.items[1]).toMatchObject({
        status: Resolved,
        resolution: EDiscrepancyResolution.Manual,
        note: null,
        resolvedBy: { id: viewer.userId },
        attachments: [],
      });
      expect((await listOpen()).data.map(({ account }) => account.code)).toEqual(['331']);
    });

    it('shows the note and the files of a marking that closed them all at once', async () => {
      await runNight(app, nightOf(26));
      const { discrepancyId, lastRun } = await openRowOfPay();
      const kept = await upload('bien-ban.pdf', BLANK_PDF, viewer);
      const { storedFileId } = uploadedFileSchema.parse(kept.data);
      const marking = resolveBody({ storedFileIds: [storedFileId] });
      expect((await asViewer.resolve(discrepancyId, marking)).status).toBe(200);

      const row = (await readAsViewer(lastRun.id)).discrepancies.items[1];
      expect(row).toMatchObject({
        payrollMasked: true,
        status: Resolved,
        note: NOTE,
        attachments: [{ fileName: 'bien-ban.pdf' }],
      });
      const opened = await asViewer.openFile(row?.id ?? '', row?.attachments[0]?.id ?? '');
      expect(opened.status).toBe(200);
      expect(Buffer.from(await opened.arrayBuffer())).toEqual(BLANK_PDF);
    });

    it('is not marked when the line that stands for it was just closed by someone else (8i)', async () => {
      await runNight(app, nightOf(26));
      const { discrepancyId } = await openRowOfPay();
      expect((await api.resolve(discrepancyId, resolveBody())).status).toBe(200);

      const late = await asViewer.resolve(discrepancyId, resolveBody());

      expect([late.status, late.code]).toEqual([409, EApiErrorCode.DiscrepancyAlreadyResolved]);
      expect((await openRowOfPay()).discrepancyId).not.toBe(discrepancyId);
    });

    it('is one row for each run that found them, among what a recalculation closed', async () => {
      await runNight(app, nightOf(25));
      await runNight(app, nightOf(26));
      const { id } = runSchema.parse((await api.recalculate({ note: NOTE })).data);
      expect(await waitForEnd(id)).toMatchObject({ status: Done, closedDiscrepancyCount: 8 });

      expect((await readRun(id, '?list=CLOSED')).discrepancies.meta.total).toBe(8);
      const { items, meta } = (await readAsViewer(id, '?list=CLOSED')).discrepancies;
      expect(meta.total).toBe(4);
      expect(items.map(({ account, storedCredit }) => [account.code, storedCredit])).toEqual([
        ['331', 33_200_000],
        ['331', 33_200_000],
        ['3341', 60_000_000],
        ['3341', 60_000_000],
      ]);
    });
  });

  describe('while others write (pair 8)', () => {
    it('makes no discrepancy of an entry posted during the run', async () => {
      const nights = [25, 26, 27, 28].map((day) => async () => {
        await Promise.all([runNight(app, nightOf(day)), postConsulting(app, books)]);
      });
      for (const night of nights) {
        await night();
      }

      const { data } = await listRuns();
      expect(data.map(({ status, discrepancyCount }) => [status, discrepancyCount])).toEqual(
        Array.from({ length: 4 }, () => [Done, 0]),
      );
      const checks = await app.prisma.ledgerIntegrityRun.findMany({
        where: { companyId: books.company.id },
      });
      expect(checks.map(({ status, findingCount }) => [status, findingCount])).toEqual(
        Array.from({ length: 4 }, () => [Done, 0]),
      );
    });

    it('looks again once it holds the books, before it records what the snapshot found', async () => {
      await postConsulting(app, books);
      await skewPayable(app, books, 200_000);
      const compared = jest.spyOn(app.get(BalanceComparisonService), 'compare');
      const letGo = await holdBooks(app, books.company.id, () => skewPayable(app, books, -200_000));

      const night = runNight(app, nightOf(25));
      await waitUntil(() => Promise.resolve(compared.mock.calls.length === 1));
      await letGo();
      await night;

      await expect(compared.mock.results[0]?.value).resolves.toHaveLength(1);
      expect(await newestRun()).toMatchObject({ status: Done, discrepancyCount: 0 });
      expect(await readNotices(app, ceoId)).toEqual([]);
    });
  });

  describe('"Đánh dấu đã xử lý" (7.4) and its files (7.7)', () => {
    beforeEach(async () => {
      await postConsulting(app, books);
      await skewPayable(app, books, 200_000);
      await runNight(app, nightOf(25));
    });

    it('closes the lines of every run for that balance, with the note and the files', async () => {
      await runNight(app, nightOf(26));
      const { discrepancyId, lastRun, firstRun } = await onlyOpen();
      const evidence = [
        { fileName: 'bien-ban.pdf', bytes: BLANK_PDF, contentType: 'application/pdf' },
        {
          fileName: 'sao-ke.xlsx',
          bytes: await composeXlsx(),
          contentType: 'application/octet-stream',
        },
      ];
      const storedFileIds: string[] = [];
      for (const { fileName, bytes } of evidence) {
        const kept = uploadedFileSchema.parse((await upload(fileName, bytes)).data);
        storedFileIds.push(kept.storedFileId);
      }

      const reply = await api.resolve(discrepancyId, resolveBody({ storedFileIds }));

      expect(reply.status).toBe(200);
      // One row of the tab, though two nights found it.
      expect(resolvedSchema.parse(reply.data)).toEqual({ closedCount: 1 });
      expect((await listOpen()).meta.total).toBe(0);
      expect((await readOverview()).openDiscrepancyCount).toBe(0);
      for (const runId of [lastRun.id, firstRun.id]) {
        const [line] = (await readRun(runId)).discrepancies.items;
        expect(line).toMatchObject({
          status: Resolved,
          resolution: EDiscrepancyResolution.Manual,
          note: NOTE,
          resolvedBy: { id: chief.userId },
          closedByRun: null,
          attachments: evidence.map(({ fileName, bytes }) => ({
            fileName,
            byteSize: bytes.length,
          })),
        });
        for (const [index, { bytes, contentType }] of evidence.entries()) {
          const opened = await api.openFile(line?.id ?? '', line?.attachments[index]?.id ?? '');
          expect(opened.status).toBe(200);
          expect(opened.headers.get('content-type')).toContain(contentType);
          expect(Buffer.from(await opened.arrayBuffer())).toEqual(bytes);
        }
      }
      const logged = await app.prisma.auditLog.findMany({
        where: { actorId: chief.userId, module: EAuditModule.Fin13 },
        orderBy: { seq: 'asc' },
      });
      expect(logged.map(({ action }) => action)).toEqual([
        EAuditAction.ConfirmDifference,
        EAuditAction.ConfirmDifference,
        EAuditAction.Export,
        EAuditAction.Export,
        EAuditAction.Export,
        EAuditAction.Export,
      ]);
      const texts = await readNotices(app, ceoId);
      expect(texts.at(-1)).toContain(
        `vừa đánh dấu đã xử lý 1 dòng chênh lệch của lượt đối soát lúc 23:05 26/01/2027 của ${books.company.name}, kỳ 01/2027, lúc `,
      );
      // Neither the note nor an amount leaves Finny by mail.
      expect(texts.join(' ')).not.toMatch(/200\.?000|33\.?200|sửa tay/);
    });

    it('opens a new line when the next night still finds it off, and keeps the old one (8b)', async () => {
      const marked = await onlyOpen();
      await api.resolve(marked.discrepancyId, resolveBody());
      await runNight(app, nightOf(26));

      const again = await onlyOpen();
      expect(again.discrepancyId).not.toBe(marked.discrepancyId);
      expect(again.firstRun).toEqual(again.lastRun);
      const [old] = (await readRun(marked.lastRun.id)).discrepancies.items;
      expect(old).toMatchObject({ status: Resolved, resolution: EDiscrepancyResolution.Manual });
    });

    it('refuses a marking of a line already closed, and an id that is no discrepancy here', async () => {
      const { discrepancyId } = await onlyOpen();
      expect((await api.resolve(discrepancyId, resolveBody())).status).toBe(200);
      const other = await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, [
        View,
        ConfirmDifference,
      ]);

      const refusals = [
        await reconciliationApi(app, other).resolve(discrepancyId, resolveBody()),
        await api.resolve(discrepancyId, resolveBody({ note: `${NOTE}, đã báo đội phát triển` })),
      ];
      expect(refusals.map(({ status, code }) => [status, code])).toEqual([
        [409, EApiErrorCode.DiscrepancyAlreadyResolved],
        [409, EApiErrorCode.DiscrepancyAlreadyResolved],
      ]);
      const unknown = await api.resolve(books.january.id, resolveBody());
      expect([unknown.status, unknown.code]).toEqual([404, EApiErrorCode.DiscrepancyNotFound]);
    });

    it('answers the same marking sent again as the first time, and writes nothing more (FIN-01 mục 6, dòng 7)', async () => {
      await runNight(app, nightOf(26));
      const { discrepancyId } = await onlyOpen();
      const file = await storeProof();
      const body = resolveBody({ storedFileIds: [file.id] });
      const readKept = async () => ({
        lines: await app.prisma.balanceDiscrepancy.findMany({ orderBy: { id: 'asc' } }),
        attachments: await app.prisma.balanceDiscrepancyAttachment.findMany({
          orderBy: { id: 'asc' },
        }),
        file: await app.prisma.storedFile.findUniqueOrThrow({ where: { id: file.id } }),
        logged: await app.prisma.auditLog.count(),
        notices: (await readNotices(app, ceoId)).length,
      });

      const first = await api.resolve(discrepancyId, body);
      const kept = await readKept();
      const again = await api.resolve(discrepancyId, { ...body, note: `  ${NOTE} ` });

      expect(resolvedSchema.parse(first.data)).toEqual({ closedCount: 1 });
      expect(again.status).toBe(200);
      expect(resolvedSchema.parse(again.data)).toEqual({ closedCount: 1 });
      expect(await readKept()).toEqual(kept);
      const withoutFile = await api.resolve(discrepancyId, resolveBody());
      expect(withoutFile.code).toBe(EApiErrorCode.DiscrepancyAlreadyResolved);
    });

    it('marks once when the same person presses twice at the same moment', async () => {
      const { discrepancyId } = await onlyOpen();
      const file = await storeProof();
      const body = resolveBody({ storedFileIds: [file.id] });

      const replies = await Promise.all([
        api.resolve(discrepancyId, body),
        api.resolve(discrepancyId, body),
        api.resolve(discrepancyId, body),
      ]);

      expect(replies.map(({ status, data }) => [status, data])).toEqual([
        [200, { closedCount: 1 }],
        [200, { closedCount: 1 }],
        [200, { closedCount: 1 }],
      ]);
      expect(await app.prisma.balanceDiscrepancyAttachment.count()).toBe(1);
      expect(
        await app.prisma.auditLog.count({ where: { action: EAuditAction.ConfirmDifference } }),
      ).toBe(1);
    });

    it('answers the marking sent again, and leaves open the line a later night found', async () => {
      const { discrepancyId } = await onlyOpen();
      await api.resolve(discrepancyId, resolveBody());
      await runNight(app, nightOf(26));
      const found = await onlyOpen();

      const again = await api.resolve(discrepancyId, resolveBody());

      expect(resolvedSchema.parse(again.data)).toEqual({ closedCount: 1 });
      expect((await onlyOpen()).discrepancyId).toBe(found.discrepancyId);
      // Marked in its turn, with the same note: each marking still answers the lines it closed.
      await api.resolve(found.discrepancyId, resolveBody());
      const later = await api.resolve(discrepancyId, resolveBody());
      expect(resolvedSchema.parse(later.data)).toEqual({ closedCount: 1 });
    });

    it('is refused at a company that stopped, as "Tính lại số dư từ sổ" is (MSG-CHUNG-08)', async () => {
      const { discrepancyId } = await onlyOpen();
      await app.prisma.company.update({
        where: { id: books.company.id },
        data: { status: 'INACTIVE' },
      });

      const replies = [
        await api.resolve(discrepancyId, resolveBody()),
        await api.recalculate({ note: NOTE }),
      ];

      expect(replies.map(({ status, code }) => [status, code])).toEqual([
        [403, EApiErrorCode.CompanyInactive],
        [403, EApiErrorCode.CompanyInactive],
      ]);
      const kept = await app.prisma.balanceDiscrepancy.findUniqueOrThrow({
        where: { id: discrepancyId },
      });
      expect(kept.status).toBe(Open);
      expect(
        await app.prisma.balanceReconciliationRun.count({ where: { kind: Recalculation } }),
      ).toBe(0);
    });

    it('refuses six files, a file of someone else or of an entry, a note blank or too long, and closes nothing', async () => {
      const { discrepancyId } = await onlyOpen();
      const files = await Promise.all(Array.from({ length: 6 }, () => storeProof()));
      const others = await storeProof(books.accountant.userId);
      const ofEntry = await storeEvidence(app, books.company.id, chief.userId);
      const attempt = async (over: object) => {
        const { status, code } = await api.resolve(discrepancyId, resolveBody(over));
        return [status, code];
      };

      expect(await attempt({ storedFileIds: files.map(({ id }) => id) })).toEqual([
        422,
        EApiErrorCode.DiscrepancyAttachmentLimit,
      ]);
      expect((await attempt({ storedFileIds: [others.id] }))[0]).toBe(422);
      expect((await attempt({ storedFileIds: [ofEntry.id] }))[0]).toBe(422);
      expect(noteErrorsOf(await api.resolve(discrepancyId, resolveBody({ note: '   ' })))).toEqual([
        { field: 'note', code: EApiErrorCode.FieldRequired, mentions: [] },
      ]);
      const longer = resolveBody({ note: 'x'.repeat(DISCREPANCY_NOTE_MAX_LENGTH + 1) });
      expect(noteErrorsOf(await api.resolve(discrepancyId, longer))).toEqual([
        { field: 'note', code: EApiErrorCode.FieldTooLong, mentions: ['1000'] },
      ]);
      expect((await onlyOpen()).discrepancyId).toBe(discrepancyId);
      expect(await app.prisma.balanceDiscrepancyAttachment.count()).toBe(0);
    });

    it('keeps a note as long as its box takes (BA-Q-089)', async () => {
      const longest = 'ữ'.repeat(DISCREPANCY_NOTE_MAX_LENGTH);
      const { discrepancyId, lastRun } = await onlyOpen();

      expect((await api.resolve(discrepancyId, resolveBody({ note: longest }))).status).toBe(200);

      const [line] = (await readRun(lastRun.id)).discrepancies.items;
      expect(line?.note).toBe(longest);
    });

    it('is one of the two when the night closes the line at the same moment (pair 9)', async () => {
      for (const day of [26, 28, 30]) {
        const { discrepancyId } = await onlyOpen();
        await skewPayable(app, books, -200_000);
        const [reply] = await Promise.all([
          api.resolve(discrepancyId, resolveBody()),
          runNight(app, nightOf(day)),
        ]);

        const line = await app.prisma.balanceDiscrepancy.findUniqueOrThrow({
          where: { id: discrepancyId },
        });
        if (reply.status === 200) {
          expect(line).toMatchObject({ resolution: 'MANUAL', closedByRunId: null, note: NOTE });
        } else {
          expect(reply.code).toBe(EApiErrorCode.DiscrepancyAlreadyResolved);
          expect(line).toMatchObject({ resolution: 'AUTO', resolvedById: null, note: null });
        }
        await skewPayable(app, books, 200_000);
        await runNight(app, nightOf(day + 1));
      }
    });

    it('refuses a marking while the row is being closed by the night, whole (pair 9)', async () => {
      const { discrepancyId } = await onlyOpen();
      const file = await storeProof();
      const closing = createGate();
      const commit = createGate();
      const night = app.prisma.$transaction(async (tx) => {
        await tx.balanceDiscrepancy.updateMany({
          where: { id: discrepancyId, status: Open },
          data: { status: Resolved, resolution: 'AUTO', resolvedAt: nightOf(26) },
        });
        closing.open();
        await commit.opened;
      });
      await closing.opened;
      const marking = api.resolve(discrepancyId, resolveBody({ storedFileIds: [file.id] }));
      await new Promise((resolve) => {
        setTimeout(resolve, 200);
      });
      commit.open();
      await night;

      expect((await marking).code).toBe(EApiErrorCode.DiscrepancyAlreadyResolved);
      expect(await app.prisma.balanceDiscrepancyAttachment.count()).toBe(0);
    });
  });

  describe('a file of evidence, before a line is marked with it (Bảng 4.13, "Tệp đính kèm")', () => {
    it('is a PDF, a photo or a workbook of Excel that opens', async () => {
      const replies = [
        await upload('bien-ban.PDF', BLANK_PDF),
        await upload('anh.png', PIXEL_PNG),
        await upload('sao-ke.xlsx', await composeXlsx()),
        await upload('sao-ke.xls', composeCompoundFile('Workbook')),
      ];

      expect(replies.map(({ status }) => status)).toEqual([201, 201, 201, 201]);
      const kept = await app.prisma.storedFile.findMany({
        select: { companyId: true, purpose: true, uploadedById: true },
      });
      expect(kept).toEqual(
        replies.map(() => ({
          companyId: books.company.id,
          purpose: StoredFilePurpose.RECONCILIATION_EVIDENCE,
          uploadedById: chief.userId,
        })),
      );
    });

    it('is refused by the end of its name, then by what it is, and not kept (S8)', async () => {
      const program = Buffer.from('MZ\x90\x00\x03');
      const refusals = [
        await upload('bien-ban.docx', BLANK_PDF),
        await upload('bien-ban.pdf', program),
        await upload('sao-ke.xlsx', program),
        await upload('mat-khau.pdf', OPEN_PASSWORD_PDF),
      ];

      expect(refusals.map(({ status, code }) => [status, code])).toEqual([
        [400, EApiErrorCode.UploadFileTypeNotAllowed],
        [400, EApiErrorCode.UploadFileInvalid],
        [400, EApiErrorCode.UploadFileInvalid],
        [400, EApiErrorCode.UploadFileInvalid],
      ]);
      expect(await app.prisma.storedFile.count()).toBe(0);
    });
  });

  describe('"Tính lại số dư từ sổ" (7.5)', () => {
    const recalculate = async () => {
      const reply = await api.recalculate({ note: NOTE });
      expect(reply.status).toBe(201);
      return runSchema.parse(reply.data);
    };

    it('answers a running run, then sets every balance right, of a locked period too', async () => {
      await postConsulting(app, books);
      await skewPayable(app, books, 200_000);
      await app.prisma.accountPartyBalance.deleteMany({ where: { companyId: books.company.id } });
      // A balance no line stands behind, in a period with no entry.
      await app.prisma.accountBalance.create({
        data: {
          companyId: books.company.id,
          periodId: books.february.id,
          accountId: books.accounts.bank.id,
          currencyCode: ACCOUNTING_CURRENCY,
          debit: 7,
        },
      });
      await runNight(app, nightOf(25));
      expect((await listOpen()).meta.total).toBe(3);
      await app.prisma.accountingPeriod.update({
        where: { id: books.january.id },
        data: { status: 'LOCKED' },
      });

      const started = await recalculate();

      expect(started).toMatchObject({
        kind: Recalculation,
        status: Running,
        finishedAt: null,
        discrepancyCount: null,
        note: NOTE,
        triggeredBy: { id: chief.userId },
      });
      const ended = await waitForEnd(started.id);
      expect(ended).toMatchObject({
        status: Done,
        discrepancyCount: 0,
        closedDiscrepancyCount: 3,
      });
      expect((await listOpen()).meta.total).toBe(0);
      const kept = await app.prisma.accountBalance.findMany({
        where: { companyId: books.company.id, accountId: books.accounts.payable.id },
      });
      expect(kept.map(({ credit }) => credit.toNumber())).toEqual([33_000_000]);
      const party = await app.prisma.accountPartyBalance.findFirstOrThrow({
        where: { companyId: books.company.id },
      });
      expect(party).toMatchObject({
        partyKey: `P:${books.partners.songHong.id}`,
        partnerId: books.partners.songHong.id,
        employeeId: null,
      });
      expect(party.credit.toNumber()).toBe(33_000_000);
      const [line] = (await readRun(started.id, '?list=CLOSED')).discrepancies.items;
      expect(line).toMatchObject({
        resolution: EDiscrepancyResolution.Recalculation,
        note: null,
        resolvedBy: null,
        // The note of the line is "Đã tính lại từ sổ:" and this cause (bước 11).
        closedByRun: { id: started.id, triggeredBy: { id: chief.userId }, note: NOTE },
      });
      const audit = await app.prisma.auditLog.findMany({
        where: { objectType: EAuditObjectType.BalanceReconciliationRun, objectId: started.id },
        orderBy: { seq: 'asc' },
      });
      expect(audit.map(({ action, actorId }) => [action, actorId])).toEqual([
        [EAuditAction.Create, chief.userId],
        [EAuditAction.ConfirmDifference, chief.userId],
      ]);
      expect((await readNotices(app, ceoId)).at(-1)).toMatch(
        /vừa tính lại số dư từ sổ của .+ cho mọi kỳ, kể cả kỳ đã khóa, lúc .+\. Còn 0 dòng lệch\. Mở Finny để xem lý do$/,
      );
      // Nothing is off any more: the night after agrees.
      await runNight(app, nightOf(26));
      expect(await newestRun()).toMatchObject({ kind: Nightly, discrepancyCount: 0 });
    });

    it('makes one run of two presses at once (pair 10)', async () => {
      const letGo = await holdBooks(app, books.company.id);

      const replies = await Promise.all([
        api.recalculate({ note: NOTE }),
        api.recalculate({ note: NOTE }),
        api.recalculate({ note: NOTE }),
      ]);
      await letGo();

      const statuses = replies.map(({ status }) => status).sort();
      expect(statuses).toEqual([201, 409, 409]);
      replies
        .filter(({ status }) => status === 409)
        .forEach(({ code }) => expect(code).toBe(EApiErrorCode.RecalculationRunning));
      const { data, meta } = await listRuns(`?kind=${Recalculation}`);
      expect(meta.total).toBe(1);
      expect((await waitForEnd(data[0]?.id ?? '')).status).toBe(Done);
    });

    it('takes the place of one whose process died, and marks that one failed (pair 10)', async () => {
      const administratorId = await addHolder(app, books.company, CompanyRole.COMPANY_ADMIN);
      const lostAt = new Date(Date.now() - 20 * 60_000);
      const lost = await app.prisma.balanceReconciliationRun.create({
        data: {
          companyId: books.company.id,
          kind: Recalculation,
          status: Running,
          startedAt: lostAt,
          heartbeatAt: lostAt,
          note: NOTE,
          triggeredById: chief.userId,
        },
      });

      const started = await recalculate();

      expect(await readRun(lost.id)).toMatchObject({ status: Failed, discrepancyCount: null });
      expect((await waitForEnd(started.id)).status).toBe(Done);
      const [mail] = await readNotices(app, administratorId);
      expect(mail).toContain(`Việc tính lại số dư từ sổ của ${books.company.name} bị hỏng lúc `);
    });

    it('leaves the balances and the open lines as they were when it fails', async () => {
      await postConsulting(app, books);
      await skewPayable(app, books, 200_000);
      await runNight(app, nightOf(25));
      jest
        .spyOn(app.get(BalanceComparisonService), 'compare')
        .mockRejectedValueOnce(new Error('the database went away'));

      const ended = await waitForEnd((await recalculate()).id);

      expect(ended).toMatchObject({ status: Failed, discrepancyCount: null });
      expect(ended.finishedAt).not.toBeNull();
      expect((await onlyOpen()).storedClosing.amount).toBe(33_200_000);
      const kept = await app.prisma.accountBalance.findFirstOrThrow({
        where: { companyId: books.company.id, accountId: books.accounts.payable.id },
      });
      expect(kept.credit.toNumber()).toBe(33_200_000);
      expect((await readNotices(app, chief.userId)).at(-1)).toContain(
        'Lượt tính lại số dư từ sổ lúc',
      );
    });

    it('keeps a note as long as its box takes (BA-Q-089)', async () => {
      const longest = 'ữ'.repeat(DISCREPANCY_NOTE_MAX_LENGTH);

      const reply = await api.recalculate({ note: longest });

      expect(reply.status).toBe(201);
      const ended = await waitForEnd(runSchema.parse(reply.data).id);
      expect(ended).toMatchObject({ status: Done, note: longest });
    });

    it('asks for a note, and for a company still active', async () => {
      expect(noteErrorsOf(await api.recalculate({ note: ' ' }))).toEqual([
        { field: 'note', code: EApiErrorCode.FieldRequired, mentions: [] },
      ]);
      const longer = 'x'.repeat(DISCREPANCY_NOTE_MAX_LENGTH + 1);
      expect(noteErrorsOf(await api.recalculate({ note: longer }))).toEqual([
        { field: 'note', code: EApiErrorCode.FieldTooLong, mentions: ['1000'] },
      ]);
      await app.prisma.company.update({
        where: { id: books.company.id },
        data: { status: 'INACTIVE' },
      });

      const reply = await api.recalculate({ note: NOTE });

      expect(reply.status).toBeGreaterThanOrEqual(400);
      expect(await app.prisma.balanceReconciliationRun.count()).toBe(0);
    });
  });

  describe('a run that does not end', () => {
    it('is marked failed when its comparison breaks, and told without a figure (2a)', async () => {
      const administratorId = await addHolder(app, books.company, CompanyRole.COMPANY_ADMIN);
      jest
        .spyOn(app.get(BalanceComparisonService), 'compare')
        .mockRejectedValue(new Error('the database went away'));

      await runNight(app, nightOf(25));

      expect(await newestRun()).toMatchObject({
        status: Failed,
        finishedAt: nightOf(25).toISOString(),
        discrepancyCount: null,
      });
      expect((await readOverview()).lastRun).toEqual({
        kind: Nightly,
        finishedAt: nightOf(25).toISOString(),
      });
      // The check of the checksums is another run, and went on.
      expect(
        await app.prisma.ledgerIntegrityRun.count({
          where: { companyId: books.company.id, status: Done },
        }),
      ).toBe(1);
      expect(await readNotices(app, chief.userId)).toEqual([
        `Lượt đối soát số dư lúc 23:05 25/01/2027 của ${books.company.name} bị lỗi, chưa chạy xong. Đêm sau hệ thống chạy lượt mới. Mở Finny để xem lượt bị lỗi`,
      ]);
      const [mail] = await readNotices(app, administratorId);
      expect(mail).toContain(`Việc đối soát số dư hằng đêm của ${books.company.name} bị hỏng lúc `);
    });

    it('is ended by the next night once its heart stopped for 15 minutes, and only then', async () => {
      const runs = app.get(LedgerCheckRunsService);
      await runs.startNightly(books.company.id, '2027-01-25', nightOf(25));

      expect(await runs.sweep(new Date(nightOf(25).getTime() + 14 * 60_000))).toBe(0);
      await runNight(app, nightOf(26));

      const { data } = await listRuns();
      expect(data.map(({ status }) => status)).toEqual([Done, Failed]);
      const checks = await app.prisma.ledgerIntegrityRun.findMany({
        where: { companyId: books.company.id },
        orderBy: { startedAt: 'desc' },
      });
      expect(checks.map(({ status }) => status)).toEqual([Done, Failed]);
      // The pair of one night is told once.
      expect(await readNotices(app, chief.userId)).toHaveLength(1);
    });
  });

  describe('who reads and who acts', () => {
    const expectForbidden = async (clerk: IClerk, replies: Promise<IReply>[]) => {
      expect(clerk.companyId).toBe(books.company.id);
      for (const reply of await Promise.all(replies)) {
        expect(reply.status).toBe(403);
      }
    };

    it('lets a viewer read and nothing else', async () => {
      const viewer = await registerClerk(app, books.company, CompanyRole.HR, [View]);
      const asViewer = reconciliationApi(app, viewer);

      expect((await asViewer.listRuns()).status).toBe(200);
      await expectForbidden(viewer, [
        asViewer.recalculate({ note: NOTE }),
        asViewer.resolve(books.january.id, resolveBody()),
        upload('bien-ban.pdf', BLANK_PDF, viewer),
      ]);
    });

    it('refuses someone without the View cell, and an administrator whatever they hold', async () => {
      const outsider = await registerClerk(app, books.company, CompanyRole.CASHIER, []);
      const administrator = await registerAt(app, books.company, [
        CompanyRole.CHIEF_ACCOUNTANT,
        CompanyRole.COMPANY_ADMIN,
      ]);
      const clerks: IClerk[] = [
        outsider,
        {
          token: administrator.accessToken,
          userId: administrator.user.id,
          companyId: books.company.id,
        },
      ];
      for (const clerk of clerks) {
        const as = reconciliationApi(app, clerk);
        await expectForbidden(clerk, [
          as.listRuns(),
          as.listOpen(),
          as.readRun(books.january.id),
          as.readIntegrity(),
          as.recalculate({ note: NOTE }),
        ]);
      }
    });

    it('keeps the runs, the lines and the files of a company from another', async () => {
      await postConsulting(app, books);
      await skewPayable(app, books, 200_000);
      await runNight(app, nightOf(25));
      const { discrepancyId, lastRun } = await onlyOpen();
      const file = await storeProof();
      const mine = await api.resolve(discrepancyId, resolveBody({ storedFileIds: [file.id] }));
      expect(mine.status).toBe(200);
      const [attached] = (await readRun(lastRun.id)).discrepancies.items[0]?.attachments ?? [];
      await runNight(app, nightOf(26));
      const { discrepancyId: openId } = await onlyOpen();

      const other = await createCompany(app);
      await allow(app, CompanyRole.CHIEF_ACCOUNTANT, [
        [EAuditModule.Fin13, View],
        [EAuditModule.Fin13, ConfirmDifference],
      ]);
      const stranger = await registerClerk(app, other, CompanyRole.CHIEF_ACCOUNTANT, [View]);
      const asStranger = reconciliationApi(app, stranger);

      expect(openPageSchema.parse((await asStranger.listOpen()).body).meta.total).toBe(0);
      const theirRuns = runPageSchema.parse((await asStranger.listRuns()).body).data;
      expect(theirRuns.map(({ id }) => id)).not.toContain(lastRun.id);
      const run = await asStranger.readRun(lastRun.id);
      expect([run.status, run.code]).toEqual([404, EApiErrorCode.NotFound]);
      const marking = await asStranger.resolve(openId, resolveBody());
      expect([marking.status, marking.code]).toEqual([404, EApiErrorCode.DiscrepancyNotFound]);
      const opened = await asStranger.openFile(discrepancyId, attached?.id ?? '');
      expect(opened.status).toBe(404);
    });
  });
});
