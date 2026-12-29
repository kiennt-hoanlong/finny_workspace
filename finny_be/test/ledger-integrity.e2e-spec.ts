import {
  EApiErrorCode,
  ELedgerCheckType,
  ELedgerIntegrityRunKind,
  EPermissionAction,
} from '@finny/shared';
import { CompanyRole, ReconciliationRunStatus } from '@prisma/client';
import { LedgerCheckRunsService } from '../src/modules/journal/ledger-check-runs.service';
import { LedgerIntegrityCheckService } from '../src/modules/journal/ledger-integrity-check.service';
import {
  computePeriodChecksum,
  FIRST_PERIOD_CHECKSUM,
} from '../src/modules/journal/ledger-integrity.rules';
import { createCompany } from './support/actors';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import {
  addJournalCatalogues,
  dropJournalCatalogues,
  IClerk,
  IJournalBooks,
  IJournalCatalogues,
  openJournalBooks,
  registerClerk,
} from './support/journal-books';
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
