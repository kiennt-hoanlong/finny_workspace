import { randomUUID } from 'node:crypto';
import {
  EApiErrorCode,
  EAuditModule,
  EJournalEntryStatus,
  ELedgerCheckType,
  ELedgerIntegrityRunKind,
  EPermissionAction,
} from '@finny/shared';
import { CompanyRole, ReconciliationRunStatus } from '@prisma/client';
import { JournalNumberingService } from '../src/modules/journal/journal-numbering.service';
import { LedgerCheckRunsService } from '../src/modules/journal/ledger-check-runs.service';
import { LedgerIntegrityCheckService } from '../src/modules/journal/ledger-integrity-check.service';
import {
  computePeriodChecksum,
  FIRST_PERIOD_CHECKSUM,
} from '../src/modules/journal/ledger-integrity.rules';
import { allow, createCompany } from './support/actors';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import {
  addJournalCatalogues,
  consultingLines,
  dropJournalCatalogues,
  IClerk,
  IJournalBooks,
  IJournalCatalogues,
  journalApi,
  openJournalBooks,
  registerClerk,
  storeEvidence,
} from './support/journal-books';
import { journalEntryDetailSchema } from './support/journal-schemas';
import { misaClosingApi } from './support/misa-closings';
import { addMisaRule, misaApi } from './support/misa-exports';
import {
  addHolder,
  holdBooks,
  integritySchema,
  nightOf,
  postConsulting,
  readNotices,
  reconciliationApi,
  runNight,
  waitUntil,
} from './support/reconciliation';
import { mentionsSchema } from './support/schemas';

const { EntryChecksum, PeriodChecksum, NumberGap } = ELedgerCheckType;
const { Fin02, Fin13 } = EAuditModule;

/**
 * FIN-13 QT-31 f (P4-S3) against the real database: the checksums and the entry numbers looked at
 * every night, and what `GET /ledger/integrity` and a recalculation make of what was found. The
 * books are changed in the database, as nobody can in Finny.
 */
describe('Ledger integrity (e2e)', () => {
  let app: ITestApp;
  let catalogues: IJournalCatalogues;
  let books: IJournalBooks;
  let chief: IClerk;
  let ceoId: string;
  let administratorId: string;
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
      EPermissionAction.View,
      EPermissionAction.ConfirmDifference,
    ]);
    ceoId = await addHolder(app, books.company, CompanyRole.CEO);
    administratorId = await addHolder(app, books.company, CompanyRole.COMPANY_ADMIN);
    api = reconciliationApi(app, chief);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await dropJournalCatalogues(app, catalogues);
    await app.close();
  });

  const readIntegrity = async () => {
    const reply = await api.readIntegrity();
    expect(reply.status).toBe(200);
    return integritySchema.parse(reply.data);
  };

  const describeEntry = (id: string, description: string) =>
    app.prisma.journalEntry.update({ where: { id }, data: { description } });

  const findingsOf = (checkType: ELedgerCheckType) =>
    app.prisma.ledgerIntegrityFinding.findMany({
      where: { companyId: books.company.id, checkType },
      orderBy: { run: { startedAt: 'asc' } },
    });

  const january = () => ({
    id: books.january.id,
    startDate: '2027-01-01',
    endDate: '2027-01-31',
  });

  it('says nothing before the first check, and nothing wrong of sound books after it', async () => {
    expect(await readIntegrity()).toEqual({ lastRun: null, openIncidents: [] });
    await postConsulting(app, books);
    await postConsulting(app, books, '2027-02-03');

    await runNight(app, nightOf(25));

    expect(await readIntegrity()).toEqual({
      lastRun: {
        kind: ELedgerIntegrityRunKind.Nightly,
        finishedAt: nightOf(25).toISOString(),
      },
      openIncidents: [],
    });
    const run = await app.prisma.ledgerIntegrityRun.findFirstOrThrow({
      where: { companyId: books.company.id },
    });
    expect(run).toMatchObject({ status: ReconciliationRunStatus.DONE, entriesChecked: 2 });
  });

  it('opens one incident for an entry changed outside Finny, until a night finds it right again', async () => {
    const entryId = await postConsulting(app, books);
    await runNight(app, nightOf(25));
    const { description } = await app.prisma.journalEntry.findUniqueOrThrow({
      where: { id: entryId },
    });
    await describeEntry(entryId, 'Sửa ngoài Finny');

    await runNight(app, nightOf(26));

    const { openIncidents } = await readIntegrity();
    expect(openIncidents).toEqual([
      expect.objectContaining({
        checkType: EntryChecksum,
        period: january(),
        openedAt: nightOf(26).toISOString(),
      }),
    ]);
    const company = books.company.name;
    expect(await readNotices(app, ceoId)).toEqual([
      `Kiểm tra hằng đêm lúc 23:05 26/01/2027 thấy sổ của ${company} kỳ 01/2027 bị sửa ngoài Finny: bút toán BT-2027-00001 có mã kiểm tra khác mã đã lưu. Hệ thống đã mở sự cố sửa dữ liệu. ${company} chưa khóa kỳ và chưa tính lại số dư từ sổ được cho tới khi sự cố được giải quyết`,
    ]);
    // The administrators get no entry number and no figure (QT-59 c).
    expect(await readNotices(app, administratorId)).toEqual([
      `Sổ của ${company} kỳ 01/2027 có dấu hiệu bị sửa ngoài Finny (loại: lệch mã kiểm tra bút toán). Lần kiểm khớp gần nhất 23:05 25/01/2027, phát hiện 23:05 26/01/2027. Hãy kiểm tra truy cập cơ sở dữ liệu trong khoảng này`,
    ]);

    // The next night opens no other and tells nobody again.
    await runNight(app, nightOf(27));
    expect((await readIntegrity()).openIncidents).toEqual(openIncidents);
    expect(await readNotices(app, ceoId)).toHaveLength(1);
    expect(await findingsOf(EntryChecksum)).toHaveLength(2);

    await describeEntry(entryId, description);
    await runNight(app, nightOf(28));
    expect((await readIntegrity()).openIncidents).toEqual([]);
  });

  it('tells of an incident once, even when another entry goes wrong meanwhile, and of the next one anew', async () => {
    const first = await postConsulting(app, books);
    const second = await postConsulting(app, books);
    const { description } = await app.prisma.journalEntry.findUniqueOrThrow({
      where: { id: first },
    });
    await describeEntry(first, 'Sửa ngoài Finny');
    await runNight(app, nightOf(25));
    const { openIncidents } = await readIntegrity();
    expect(openIncidents).toHaveLength(1);

    await describeEntry(second, 'Sửa ngoài Finny');
    await runNight(app, nightOf(26));

    expect((await readIntegrity()).openIncidents).toEqual(openIncidents);
    const found = (await findingsOf(EntryChecksum)).map(({ journalEntryId }) => journalEntryId);
    expect(found).toHaveLength(3);
    expect(new Set(found.slice(1))).toEqual(new Set([first, second]));
    expect(await readNotices(app, ceoId)).toHaveLength(1);
    expect(await readNotices(app, administratorId)).toHaveLength(1);

    await describeEntry(first, description);
    await describeEntry(second, description);
    await runNight(app, nightOf(27));
    await describeEntry(second, 'Sửa ngoài Finny');
    await runNight(app, nightOf(28));

    const toCeo = await readNotices(app, ceoId);
    expect(toCeo).toHaveLength(2);
    expect(toCeo[1]).toContain('bút toán BT-2027-00002 có mã kiểm tra khác mã đã lưu');
    expect(await readNotices(app, administratorId)).toHaveLength(2);
  });

  it('refuses a recalculation while an incident is open, and lets entries be posted (P4-S3)', async () => {
    await postConsulting(app, books);
    // A number given and lost: 00002 is on no entry.
    await app.prisma.journalNumberCounter.updateMany({
      where: { companyId: books.company.id },
      data: { lastSeq: { increment: 1 } },
    });
    await postConsulting(app, books);

    await runNight(app, nightOf(25));

    expect((await readIntegrity()).openIncidents).toEqual([
      expect.objectContaining({ checkType: NumberGap, period: january() }),
    ]);
    expect(await findingsOf(NumberGap)).toEqual([
      expect.objectContaining({
        missingSeq: 2,
        periodId: books.january.id,
        fiscalYearId: books.year.id,
        journalEntryId: null,
        incidentId: null,
      }),
    ]);
    const [toCeo] = await readNotices(app, ceoId);
    expect(toCeo).toContain('kỳ 01/2027 thiếu số bút toán BT-2027-00002. Hệ thống đã mở sự cố');
    const [toAdministrator] = await readNotices(app, administratorId);
    expect(toAdministrator).toContain('Chưa có lần kiểm khớp nào trước đó');
    expect(toAdministrator).not.toContain('BT-2027');

    const refused = await api.recalculate({ note: 'Tính lại' });
    expect(refused.status).toBe(409);
    expect(mentionsSchema.parse(refused.body)).toMatchObject({
      code: EApiErrorCode.LedgerIncidentOpen,
      mentions: [NumberGap, '2027-01'],
    });
    expect(
      await app.prisma.balanceReconciliationRun.count({ where: { kind: 'RECALCULATION' } }),
    ).toBe(0);
    await expect(postConsulting(app, books)).resolves.toEqual(expect.any(String));
    await runNight(app, nightOf(26));
    expect((await readIntegrity()).openIncidents).toHaveLength(1);
    expect(await readNotices(app, ceoId)).toHaveLength(1);
  });

  it('checks the checksum a locked period was given', async () => {
    await postConsulting(app, books);
    const entries = await app.prisma.journalEntry.findMany({
      where: { periodId: books.january.id },
      orderBy: { entryNumberSeq: 'asc' },
      select: { entryNumber: true, status: true, checksum: true },
    });
    const lockWith = (id: string, ledgerHash: string) =>
      app.prisma.accountingPeriod.update({ where: { id }, data: { status: 'LOCKED', ledgerHash } });
    const januaryHash = computePeriodChecksum(FIRST_PERIOD_CHECKSUM, entries);
    await lockWith(books.january.id, januaryHash);
    await lockWith(books.february.id, computePeriodChecksum(januaryHash, []));

    await runNight(app, nightOf(25));
    expect((await readIntegrity()).openIncidents).toEqual([]);

    await lockWith(books.january.id, 'f'.repeat(64));
    await runNight(app, nightOf(26));

    // February follows January, so it no longer fits either: one incident, of the oldest period.
    expect((await readIntegrity()).openIncidents).toEqual([
      expect.objectContaining({ checkType: PeriodChecksum, period: january() }),
    ]);
    expect(await findingsOf(PeriodChecksum)).toHaveLength(2);
    expect((await readNotices(app, ceoId))[0]).toContain(
      'kỳ 01/2027, 02/2027 đã khóa bị sửa ngoài Finny: mã kiểm tra sổ của kỳ khác mã đã lưu. Hệ thống đã mở sự cố',
    );
  });

  it('looks again once it holds the books, before it records a finding (pair 8)', async () => {
    const entryId = await postConsulting(app, books);
    const { description } = await app.prisma.journalEntry.findUniqueOrThrow({
      where: { id: entryId },
    });
    await describeEntry(entryId, 'Đang sửa dở');
    const started = await app
      .get(LedgerCheckRunsService)
      .startNightly(books.company.id, '2027-01-25', nightOf(25));
    if (started === null) {
      throw new Error('The night has its runs already');
    }
    const letGo = await holdBooks(app, books.company.id, () => describeEntry(entryId, description));

    const check = app.get(LedgerIntegrityCheckService).check(started.integrity, () => nightOf(25));
    // Past its snapshot, where the entry was wrong, and waiting for the books.
    await waitUntil(async () => {
      const [row] = await app.prisma.$queryRaw<{ waiting: number }[]>`
        SELECT count(*)::integer AS "waiting" FROM pg_stat_activity
        WHERE "datname" = current_database() AND "wait_event_type" = 'Lock'
          AND "query" LIKE '%ledger_states%'`;
      return (row?.waiting ?? 0) > 0;
    });
    await letGo();
    await check;

    expect(await findingsOf(EntryChecksum)).toEqual([]);
    expect((await readIntegrity()).openIncidents).toEqual([]);
  });

  it('tells the chief accountant and the administrators when it breaks (Bảng 3.1 rows 18, 19)', async () => {
    jest
      .spyOn(app.get(JournalNumberingService), 'findEntryNumberGaps')
      .mockRejectedValueOnce(new Error('the database went away'));

    await runNight(app, nightOf(25));

    const company = books.company.name;
    expect((await readIntegrity()).lastRun).toBeNull();
    expect(await readNotices(app, chief.userId)).toEqual([
      `Lần so mã kiểm tra sổ lúc 23:05 25/01/2027 của ${company} bị lỗi, chưa chạy xong. Đêm sau hệ thống chạy lần mới`,
    ]);
    expect(await readNotices(app, administratorId)).toEqual([
      expect.stringContaining(`của ${company} bị hỏng lúc `),
    ]);
    expect(await readNotices(app, ceoId)).toEqual([]);

    await runNight(app, nightOf(26));
    expect((await readIntegrity()).lastRun).toMatchObject({
      finishedAt: nightOf(26).toISOString(),
    });
  });

  describe('an entry given to MISA (QT-31 e)', () => {
    const correct = async (path: string, body: object): Promise<void> => {
      const reply = await app.api.post(`/journal-entries/${path}`, {
        token: chief.token,
        companyId: chief.companyId,
        body,
        headers: { 'Idempotency-Key': randomUUID() },
      });
      if (reply.status >= 300) {
        throw new Error(`not corrected (${reply.status}): ${JSON.stringify(reply.body)}`);
      }
    };
    const readEntry = async (id: string) =>
      journalEntryDetailSchema.parse((await journalApi(app.api, chief).read(id)).data);
    const amend = async (id: string): Promise<void> => {
      const entry = await readEntry(id);
      await correct(`${id}/amend`, {
        version: entry.version,
        reason: 'Hóa đơn thực tế',
        entry: {
          postingDate: entry.postingDate,
          documentDate: entry.documentDate,
          description: 'Chi phí tư vấn theo hóa đơn',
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
      });
    };
    const reverse = async (id: string): Promise<void> => {
      const basis = await storeEvidence(app, books.company.id, chief.userId);
      await correct(`${id}/reversal`, {
        version: (await readEntry(id)).version,
        postingDate: '2027-01-25',
        reversalBasis: 'Biên bản đối chiếu công nợ số 12',
        basisFileIds: [basis.id],
      });
    };
    /** Only what is closed in the MISA version goes out; an amendment opens its entry again. */
    const exportJanuary = async (): Promise<void> => {
      await misaClosingApi(app, chief).closePeriod(books.january.id);
      const input = { periodId: books.january.id, onlyNew: false };
      expect((await misaApi(app, chief).create(input)).status).toBe(201);
    };
    /** What the checksum leaves out: the status, the label, and the exports the entry was in. */
    const marksOf = async (id: string) => {
      const { status, needsMisaReexport, misaExportEntries } =
        await app.prisma.journalEntry.findUniqueOrThrow({
          where: { id },
          select: { status: true, needsMisaReexport: true, misaExportEntries: true },
        });
      return { status, needsMisaReexport, exports: misaExportEntries.length };
    };
    const expectNothingFound = async (night: Date): Promise<void> => {
      expect(await readIntegrity()).toEqual({
        lastRun: { kind: ELedgerIntegrityRunKind.Nightly, finishedAt: night.toISOString() },
        openIncidents: [],
      });
    };

    it('is not found changed once amended, reversed or exported again (TASK-1398)', async () => {
      await allow(app, CompanyRole.CHIEF_ACCOUNTANT, [
        [Fin13, EPermissionAction.Post],
        [Fin13, EPermissionAction.AmendPosted],
        [Fin02, EPermissionAction.View],
        [Fin02, EPermissionAction.Export],
      ]);
      await addMisaRule(app, books.accounts.expense, '6422');
      await addMisaRule(app, books.accounts.vat, '1331');
      await addMisaRule(app, books.accounts.payable, '331');
      const { Posted, Reversed } = EJournalEntryStatus;
      const amended = await postConsulting(app, books);
      const reversed = await postConsulting(app, books);
      await exportJanuary();
      await amend(amended);
      await reverse(reversed);
      expect(await marksOf(amended)).toEqual({
        status: Posted,
        needsMisaReexport: true,
        exports: 1,
      });
      expect(await marksOf(reversed)).toMatchObject({ status: Reversed, exports: 1 });

      await runNight(app, nightOf(25));
      await expectNothingFound(nightOf(25));

      await exportJanuary();
      expect(await marksOf(amended)).toEqual({
        status: Posted,
        needsMisaReexport: false,
        exports: 2,
      });
      await runNight(app, nightOf(26));
      await expectNothingFound(nightOf(26));
    });
  });

  it('shows a company only its own incidents', async () => {
    const entryId = await postConsulting(app, books);
    await describeEntry(entryId, 'Sửa ngoài Finny');
    await runNight(app, nightOf(25));
    const other = await createCompany(app);
    const stranger = await registerClerk(app, other, CompanyRole.CHIEF_ACCOUNTANT, []);

    const reply = await reconciliationApi(app, stranger).readIntegrity();

    expect(integritySchema.parse(reply.data).openIncidents).toEqual([]);
    expect((await readIntegrity()).openIncidents).toHaveLength(1);
  });
});
