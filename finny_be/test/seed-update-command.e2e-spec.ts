import { execFile } from 'node:child_process';
import { join } from 'node:path';
import * as seedFiles from '../src/modules/seed-update/seed-files';
import { composeSeedUpdateReport } from '../src/modules/seed-update/seed-update-report';
import { SEED_UPDATE_STEPS } from '../src/modules/seed-update/seed-update.steps';
import { IGroup, setUpGroup } from './support/actors';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { createOwnAccount, MISA_LOOKUP_SEED, runMigration } from './support/misa-accounts';
import { seedCatalogs } from './support/seed-catalogs';
import { findSetupLines, ISeedUpdateCommand, RUNNER, startSeedUpdate } from './support/seed-update';

/** Rows each step changes on a database as the migrations leave it, in the order it runs them. */
const CHANGES = {
  'pct-custom-form': 1,
  'account-attributes': 33,
  'account-chart-23-12': 8,
  'report-lines-23-12': 22,
  'sample-entries-23-12': 29,
  'cash-flow-mappings-23-12': 11,
  'misa-lookup-23-12': 7,
  // Its employees go by the names of their accounts.
  'linked-employee-names': 0,
  // The group of the suite is set up with the mark already on its HR department.
  'hr-department-flag': 0,
  'walk-in-partner': 1,
};
const TOTAL = 112;
/** One line a row, but for the 29 lines of 24 sample entries. */
const LOG_LINES = TOTAL - 5;
const LAST_LINE = 'Kiểm lại: chạy thử lần nữa, phải báo không còn gì để đổi.';

/** US-13 nhóm 11: every step together, as `node dist/seed-update.js` runs them. */
describe('The whole seed update (e2e)', () => {
  let app: ITestApp;
  let group: IGroup;
  let command: ISeedUpdateCommand;

  const run = (runBy: string | null) => command.service.run({ runBy });
  const statusesOf = ({ steps }: Awaited<ReturnType<typeof run>>) =>
    Object.fromEntries(steps.map(({ name, status }) => [name, status]));
  const countsOf = ({ steps }: Awaited<ReturnType<typeof run>>) =>
    Object.fromEntries(steps.map(({ name, changed }) => [name, changed.length]));
  /** What the steps write to, in one reading. */
  const readData = async () => ({
    voucherTypes: await app.prisma.voucherType.findMany({ orderBy: { id: 'asc' } }),
    accounts: await app.prisma.account.findMany({ orderBy: { id: 'asc' } }),
    lines: await app.prisma.reportLine.findMany({ orderBy: { id: 'asc' } }),
    rows: await app.prisma.reportLineAccount.findMany({ orderBy: { id: 'asc' } }),
    entries: await app.prisma.sampleEntry.findMany({ orderBy: { id: 'asc' } }),
    entryLines: await app.prisma.sampleEntryLine.findMany({ orderBy: { id: 'asc' } }),
    mappings: await app.prisma.cashFlowMapping.findMany({ orderBy: { id: 'asc' } }),
    lookup: await app.prisma.misaAccount.findMany({ orderBy: { id: 'asc' } }),
  });
  const countSeeded = async () => ({
    accounts: await app.prisma.account.count({ where: { isStandard: true } }),
    rows: await app.prisma.reportLineAccount.count({ where: { isSeeded: true } }),
    entryLines: await app.prisma.sampleEntryLine.count(),
    mappings: await app.prisma.cashFlowMapping.count({ where: { isSeeded: true } }),
    emptyLookup: await app.prisma.misaAccount.count({ where: { finnyAccountId: null } }),
  });
  const UPDATED = { accounts: 199, rows: 164, entryLines: 87, mappings: 95, emptyLookup: 23 };

  /** What outlives `resetDatabase`, as the migrations leave it. */
  const putCatalogsBack = async () => {
    await app.prisma.voucherType.update({ where: { code: 'PCT' }, data: { isCustomForm: false } });
    await app.prisma.reportLine.update({
      where: { template_code: { template: 'B01', code: '411' } },
      data: { isTotal: true, formula: '411a + 411b' },
    });
  };

  beforeAll(async () => {
    app = await startApp();
    command = await startSeedUpdate();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    seedCatalogs();
    runMigration(MISA_LOOKUP_SEED);
    await putCatalogsBack();
    group = await setUpGroup(app);
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    await putCatalogsBack();
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await command.close();
    await app.close();
  });

  it('E46 a database built from the migrations has the rows it had before the story', async () => {
    expect(await countSeeded()).toEqual({
      accounts: 195,
      rows: 155,
      entryLines: 87,
      mappings: 84,
      emptyLookup: 28,
    });
  });

  it('H17 looks, writes, then finds nothing left, in the order of the steps', async () => {
    const before = await readData();

    const looked = await run(null);

    // 5112 and 5118 are not there yet: a look writes nothing, so the lookup waits for two accounts.
    const seen = { ...CHANGES, 'misa-lookup-23-12': 5 };
    expect(Object.entries(countsOf(looked))).toEqual(Object.entries(seen));
    expect(looked.steps.find(({ name }) => name === 'misa-lookup-23-12')?.missing).toHaveLength(2);
    const report = composeSeedUpdateReport(looked);
    expect(report.lines[0]).toBe('CHẠY THỬ: chỉ xem, không ghi gì vào database.');
    expect(report.lines.at(-1)).toMatch(new RegExp(`^TỔNG KẾT: sẽ đổi ${TOTAL - 2} dòng, `));
    expect(await readData()).toEqual(before);
    expect(await findSetupLines(app.prisma)).toEqual([]);

    const applied = await run(RUNNER);

    expect(countsOf(applied)).toEqual(CHANGES);
    const written = composeSeedUpdateReport(applied);
    expect(written.exitCode).toBe(0);
    expect(written.lines.at(-1)).toMatch(new RegExp(`^TỔNG KẾT: đã đổi ${TOTAL} dòng, `));
    expect(written.lines.at(-1)).toContain(LAST_LINE);
    expect(await countSeeded()).toEqual(UPDATED);
    expect(await findSetupLines(app.prisma)).toHaveLength(LOG_LINES);

    const again = composeSeedUpdateReport(await run(null));

    expect(again.exitCode).toBe(0);
    expect(again.lines.at(-1)).toMatch(/^TỔNG KẾT: không còn gì để đổi\. /);
  }, 60_000);

  it('E48 a database that ran the step of US-12 before is not written by it again', async () => {
    const [pct] = SEED_UPDATE_STEPS;
    if (!pct) throw new Error('No step');
    await command.apply(pct);

    const { steps } = await run(RUNNER);

    expect(steps[0]).toMatchObject({
      name: 'pct-custom-form',
      status: 'DONE',
      changed: [],
      upToDate: ['Loại chứng từ PCT, ô Mẫu tự thiết kế đã là Có'],
    });
    expect(steps.slice(1).every(({ status }) => status === 'DONE')).toBe(true);
    expect(await findSetupLines(app.prisma)).toHaveLength(LOG_LINES);
  }, 60_000);

  it('E47 a blocked step stops none after it: the lookup says which accounts it lacks', async () => {
    await createOwnAccount(app, group.hoanLong.id, '5118', '511');

    const outcome = await run(RUNNER);

    expect(statusesOf(outcome)).toEqual({
      ...Object.fromEntries(Object.keys(CHANGES).map((name) => [name, 'DONE'])),
      'account-chart-23-12': 'BLOCKED',
    });
    expect(countsOf(outcome)).toEqual({
      ...CHANGES,
      'account-chart-23-12': 0,
      'misa-lookup-23-12': 5,
    });
    const { lines, exitCode } = composeSeedUpdateReport(outcome);
    expect(exitCode).toBe(1);
    expect(lines.at(-1)).toContain('CÓ BƯỚC BỊ DỪNG, không ghi gì: account-chart-23-12.');
    expect(await countSeeded()).toMatchObject({ accounts: 195, rows: 164, mappings: 95 });
  }, 60_000);

  it('E53 rows that wait for an account are counted, never summed up as nothing left', async () => {
    await app.prisma.account.updateMany({
      where: { code: '3341' },
      data: { status: 'INACTIVE' },
    });
    await run(RUNNER);

    const again = await run(null);

    // Six lines of the sample entries and the row 334 of the lookup.
    expect(again.steps.flatMap(({ pending }) => pending)).toHaveLength(7);
    expect(composeSeedUpdateReport(again).lines.at(-1)).toMatch(
      /^TỔNG KẾT: lần này không đổi dòng nào, .* 7 dòng chưa đổi được\. /,
    );
  }, 60_000);

  it('R11 a file that is missing stops the run at its step, and what was written stays', async () => {
    const read = seedFiles.readNewSeedRows;
    jest.spyOn(seedFiles, 'readNewSeedRows').mockImplementation((name) => {
      return read(
        name === 'nap-san-nghiep-vu-mau.csv' ? 'nap-san-nghiep-vu-mau-khong-co.csv' : name,
      );
    });

    const outcome = await run(RUNNER);

    expect(Object.values(statusesOf(outcome))).toEqual([
      ...['DONE', 'DONE', 'DONE', 'DONE'],
      ...['FAILED', 'NOT_RUN', 'NOT_RUN', 'NOT_RUN', 'NOT_RUN', 'NOT_RUN'],
    ]);
    expect(outcome.steps[4]?.error).toBe(
      'Thiếu tệp nạp sẵn prisma/seed-data/2026-12-23/nap-san-nghiep-vu-mau-khong-co.csv',
    );
    expect(composeSeedUpdateReport(outcome).exitCode).toBe(1);
    expect(await countSeeded()).toMatchObject({ accounts: 199, rows: 164, mappings: 84 });
  }, 60_000);

  it('R14 two runs at once leave each row once, changed once', async () => {
    const start = () =>
      new Promise<number>((resolve) => {
        const args = [
          '-r',
          'ts-node/register/transpile-only',
          SCRIPT,
          '--apply',
          '--run-by',
          RUNNER,
        ];
        execFile(process.execPath, args, (error) => resolve(error ? 1 : 0));
      });
    const SCRIPT = join(__dirname, '../src/seed-update.ts');

    await Promise.all([start(), start()]);
    // The loser may have stopped at a step: run again, it does what is left.
    await run(RUNNER);

    expect(await countSeeded()).toEqual(UPDATED);
    expect(await findSetupLines(app.prisma)).toHaveLength(LOG_LINES);
    expect(countsOf(await run(null))).toEqual(
      Object.fromEntries(Object.keys(CHANGES).map((name) => [name, 0])),
    );
    const codes = await app.prisma.account.groupBy({
      by: ['code'],
      where: { companyId: null },
      _count: { code: true },
    });
    expect(codes.every(({ _count }) => _count.code === 1)).toBe(true);
  }, 90_000);
});
