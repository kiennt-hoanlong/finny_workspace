import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Prisma, PrismaClient } from '@prisma/client';
import { assertTestDatabase } from './support/database';

const ROOT = path.join(__dirname, '..');
const PRISMA_DIR = path.join(ROOT, 'prisma');
const MIGRATION = '20261230130100_fin13_payroll_month_by_employee';
/** A database of its own: the one of the suite is already past the migration. */
const DATABASE = 'finny_payroll_month_test';

const composeUrl = (): string => {
  const url = new URL(process.env.DATABASE_URL ?? '');
  url.pathname = `/${DATABASE}`;
  return url.toString();
};

const deploy = (prismaDir: string): void => {
  execFileSync(
    path.join(ROOT, 'node_modules/.bin/prisma'),
    ['migrate', 'deploy', '--schema', path.join(prismaDir, 'schema.prisma')],
    { cwd: ROOT, env: { ...process.env, DATABASE_URL: composeUrl() }, stdio: 'pipe' },
  );
};

type TTx = Prisma.TransactionClient;

/**
 * TASK-1307 (1307-q1): the entries made while a month took one payroll file. Each is the pay of the
 * month of its import from now on, whatever became of it, but those of an import cancelled since.
 */
describe('TASK-1307: the migration of the month an entry is the pay of', () => {
  const admin = new PrismaClient();
  const prisma = new PrismaClient({ datasourceUrl: composeUrl() });
  const earlierDir = mkdtempSync(path.join(tmpdir(), 'finny-prisma-'));

  /** The rows stand without the company, the people and the files they name. */
  const insertAlone = (insert: (tx: TTx) => Promise<unknown>) =>
    prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SET LOCAL session_replication_role = replica`;
      await insert(tx);
    });

  const insertImport = (tx: TTx, id: string, salaryMonth: string, status: string) =>
    tx.$executeRaw`
      INSERT INTO "payroll_imports"
        ("id", "companyId", "salaryMonth", "status", "storedFileId", "rowCount", "employeeCount",
          "columnTotals", "createdById")
      VALUES (${id}, 'hl', ${salaryMonth}::date, ${status}::"PayrollImportStatus", ${`file-${id}`}, 1,
        1, '{}', 'u-ktt')`;

  /** As the backend before writes it: it knows nothing of the new column. */
  const insertDraft = (tx: TTx, id: string, payrollImportId: string | null, employeeId: string) =>
    tx.$executeRaw`
      INSERT INTO "journal_entries"
        ("id", "companyId", "status", "kind", "origin", "postingDate", "documentDate",
          "fiscalYearId", "periodId", "documentNumberSource", "inputMode", "totalAmount",
          "payrollImportId", "payrollEmployeeId", "createdById", "updatedById", "updatedAt")
      VALUES (${id}, 'hl', 'DRAFT', 'NORMAL',
        ${payrollImportId === null ? 'MANUAL' : 'PAYROLL_IMPORT'}::"JournalEntryOrigin",
        '2025-07-31', '2025-07-31', 'y-2025', 'p-07', 'MANUAL', 'LINE', 1000, ${payrollImportId},
        ${payrollImportId === null ? null : employeeId}, 'u-ktt', 'u-ktt', now())`;

  /** Out of draft as `status`, numbered `seq`. */
  const settle = (tx: TTx, id: string, status: string, seq: number) =>
    tx.$executeRaw`
      UPDATE "journal_entries"
      SET "status" = ${status}::"JournalEntryStatus", "entryNumber" = ${`BT-2025-0000${seq}`},
        "entryNumberSeq" = ${seq}, "documentTypeId" = 'vt-pkt',
        "documentNumber" = ${`PKT-2025-0000${seq}`}, "documentCycleKey" = '2025',
        "checksum" = repeat('a', 64), "checksumVersion" = 1, "postedById" = 'u-ktt',
        "postedAt" = now(),
        "cancelledById" = CASE WHEN ${status} = 'CANCELLED' THEN 'u-ktt' END,
        "cancelledAt" = CASE WHEN ${status} = 'CANCELLED' THEN now() END,
        "cancelReason" = CASE WHEN ${status} = 'CANCELLED' THEN 'Nhầm tệp' END
      WHERE "id" = ${id}`;

  const readMonths = () => prisma.$queryRaw`
    SELECT "id", to_char("payrollMonth", 'YYYY-MM-DD') AS "month"
    FROM "journal_entries" ORDER BY "id"`;

  beforeAll(async () => {
    assertTestDatabase(process.env.DATABASE_URL);
    assertTestDatabase(composeUrl());
    await admin.$executeRawUnsafe(`DROP DATABASE IF EXISTS "${DATABASE}"`);
    await admin.$executeRawUnsafe(`CREATE DATABASE "${DATABASE}"`);
    cpSync(PRISMA_DIR, earlierDir, { recursive: true });
    for (const name of readdirSync(path.join(earlierDir, 'migrations'))) {
      if (name >= MIGRATION && name !== 'migration_lock.toml') {
        rmSync(path.join(earlierDir, 'migrations', name), { recursive: true });
      }
    }
    deploy(earlierDir);
  }, 120_000);

  afterAll(async () => {
    await prisma.$disconnect();
    await admin.$executeRawUnsafe(`DROP DATABASE IF EXISTS "${DATABASE}"`);
    await admin.$disconnect();
    rmSync(earlierDir, { recursive: true });
  });

  it('gives each entry the month of its import, but those of an import cancelled since', async () => {
    await insertAlone(async (tx) => {
      await insertImport(tx, 'i-07', '2025-07-01', 'DRAFT');
      await insertDraft(tx, 'a-draft', 'i-07', 'nv012');
      await insertImport(tx, 'i-08', '2025-08-01', 'POSTED');
      await insertDraft(tx, 'b-posted', 'i-08', 'nv012');
      await insertDraft(tx, 'c-reversed', 'i-08', 'nv015');
      await insertDraft(tx, 'd-cancelled', 'i-08', 'nv020');
      await insertImport(tx, 'i-09-cancelled', '2025-09-01', 'CANCELLED');
      await insertDraft(tx, 'e-cancelled', 'i-09-cancelled', 'nv012');
      await insertDraft(tx, 'f-reversed', 'i-09-cancelled', 'nv015');
      await insertImport(tx, 'i-09', '2025-09-01', 'POSTED');
      await insertDraft(tx, 'g-posted', 'i-09', 'nv015');
      await insertDraft(tx, 'h-by-hand', null, 'nv012');
      await settle(tx, 'b-posted', 'POSTED', 1);
      await settle(tx, 'c-reversed', 'REVERSED', 2);
      await settle(tx, 'd-cancelled', 'CANCELLED', 3);
      await settle(tx, 'e-cancelled', 'CANCELLED', 4);
      await settle(tx, 'f-reversed', 'REVERSED', 5);
      await settle(tx, 'g-posted', 'POSTED', 6);
    });

    cpSync(
      path.join(PRISMA_DIR, 'migrations', MIGRATION),
      path.join(earlierDir, 'migrations', MIGRATION),
      { recursive: true },
    );
    deploy(earlierDir);

    expect(await readMonths()).toEqual([
      { id: 'a-draft', month: '2025-07-01' },
      { id: 'b-posted', month: '2025-08-01' },
      { id: 'c-reversed', month: '2025-08-01' },
      { id: 'd-cancelled', month: '2025-08-01' },
      { id: 'e-cancelled', month: null },
      { id: 'f-reversed', month: null },
      { id: 'g-posted', month: '2025-09-01' },
      { id: 'h-by-hand', month: null },
    ]);
  }, 120_000);

  it('takes another import of the month, whose employees are paid once each', async () => {
    await insertAlone(async (tx) => {
      await insertImport(tx, 'i-08-again', '2025-08-01', 'DRAFT');
      // The backend before leaves the month out: nothing stops it.
      await insertDraft(tx, 'i-old-backend', 'i-08-again', 'nv012');
      await insertDraft(tx, 'j-new', 'i-08-again', 'nv020');
    });
    const setMonth = (id: string) => prisma.$executeRaw`
      UPDATE "journal_entries" SET "payrollMonth" = '2025-08-01' WHERE "id" = ${id}`;

    // Whose own entry was cancelled is paid again; whose is in the books is not.
    expect(await setMonth('j-new')).toBe(1);
    await expect(setMonth('i-old-backend')).rejects.toThrow(/payrollMonth|payroll_month/);
    await expect(setMonth('h-by-hand')).rejects.toThrow('journal_entries_payroll_month_check');
  });
});
