import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Prisma, PrismaClient } from '@prisma/client';
import { assertTestDatabase } from './support/database';

const ROOT = path.join(__dirname, '..');
const PRISMA_DIR = path.join(ROOT, 'prisma');
const MIGRATION = '20261230140000_fin13_payroll_source_month';
/** A database of its own: the one of the suite is already past the migration. */
const DATABASE = 'finny_payroll_source_test';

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

/** What an entry comes from: at most one of the three. */
interface ISourceIds {
  payrollImportId?: string;
  reversesEntryId?: string;
  copiedFromEntryId?: string;
}

/**
 * TASK-1306, QT-59 d: what was made from a payroll entry before the migration says of what pay it is,
 * from one entry to the next, and so does what a backend that does not know the column writes after.
 */
describe('TASK-1306: the migration of the pay an entry is made from', () => {
  const admin = new PrismaClient();
  const prisma = new PrismaClient({ datasourceUrl: composeUrl() });
  const earlierDir = mkdtempSync(path.join(tmpdir(), 'finny-prisma-'));

  /** The rows stand without the company, the people and the files they name. */
  const insertAlone = (insert: (tx: TTx) => Promise<unknown>) =>
    prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SET LOCAL session_replication_role = replica`;
      await insert(tx);
    });

  const insertImport = (tx: TTx, id: string, salaryMonth: string) =>
    tx.$executeRaw`
      INSERT INTO "payroll_imports"
        ("id", "companyId", "salaryMonth", "status", "storedFileId", "rowCount", "employeeCount",
          "columnTotals", "createdById")
      VALUES (${id}, 'hl', ${salaryMonth}::date, 'POSTED', ${`file-${id}`}, 1, 1, '{}', 'u-ktt')`;

  /** As the backend before writes it: it knows nothing of the new column. */
  const insertEntry = (
    tx: TTx,
    id: string,
    { payrollImportId, reversesEntryId, copiedFromEntryId }: ISourceIds = {},
  ) => {
    const isPayroll = payrollImportId !== undefined;
    const isReversal = reversesEntryId !== undefined;
    return tx.$executeRaw`
      INSERT INTO "journal_entries"
        ("id", "companyId", "status", "kind", "origin", "postingDate", "documentDate",
          "fiscalYearId", "periodId", "documentNumberSource", "inputMode", "totalAmount",
          "payrollImportId", "payrollEmployeeId", "reversesEntryId", "reversalBasis",
          "copiedFromEntryId", "createdById", "updatedById", "updatedAt")
      VALUES (${id}, 'hl', 'DRAFT', ${isReversal ? 'REVERSAL' : 'NORMAL'}::"JournalEntryKind",
        ${isPayroll ? 'PAYROLL_IMPORT' : 'MANUAL'}::"JournalEntryOrigin",
        '2025-08-31', '2025-08-31', 'y-2025', 'p-08', 'MANUAL', 'LINE', 1000,
        ${payrollImportId ?? null}, ${isPayroll ? 'nv012' : null}, ${reversesEntryId ?? null},
        ${isReversal ? 'Biên bản số 12' : null}, ${copiedFromEntryId ?? null}, 'u-ktt', 'u-ktt',
        now())`;
  };

  const readMonths = (ids: readonly string[]) => prisma.$queryRaw`
    SELECT "id", to_char("payrollSourceMonth", 'YYYY-MM-DD') AS "month"
    FROM "journal_entries" WHERE "id" = ANY(${ids}) ORDER BY "id"`;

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

  it('gives what was made from a payroll entry the month of that pay, from one to the next', async () => {
    await insertAlone(async (tx) => {
      await insertImport(tx, 'i-07', '2025-07-01');
      await insertEntry(tx, 'a-pay', { payrollImportId: 'i-07' });
      await insertEntry(tx, 'b-reversal', { reversesEntryId: 'a-pay' });
      await insertEntry(tx, 'c-copy', { copiedFromEntryId: 'a-pay' });
      await insertEntry(tx, 'd-copy-of-copy', { copiedFromEntryId: 'c-copy' });
      await insertEntry(tx, 'e-reversal-of-copy', { reversesEntryId: 'd-copy-of-copy' });
      await insertImport(tx, 'i-08', '2025-08-01');
      await insertEntry(tx, 'f-pay', { payrollImportId: 'i-08' });
      await insertEntry(tx, 'g-reversal', { reversesEntryId: 'f-pay' });
      await insertEntry(tx, 'h-by-hand');
      await insertEntry(tx, 'i-reversal', { reversesEntryId: 'h-by-hand' });
      await insertEntry(tx, 'j-copy', { copiedFromEntryId: 'h-by-hand' });
    });

    cpSync(
      path.join(PRISMA_DIR, 'migrations', MIGRATION),
      path.join(earlierDir, 'migrations', MIGRATION),
      { recursive: true },
    );
    deploy(earlierDir);

    const expected = [
      // The entry of an import has the month of the import.
      { id: 'a-pay', month: null },
      { id: 'b-reversal', month: '2025-07-01' },
      { id: 'c-copy', month: '2025-07-01' },
      { id: 'd-copy-of-copy', month: '2025-07-01' },
      { id: 'e-reversal-of-copy', month: '2025-07-01' },
      { id: 'f-pay', month: null },
      { id: 'g-reversal', month: '2025-08-01' },
      { id: 'h-by-hand', month: null },
      { id: 'i-reversal', month: null },
      { id: 'j-copy', month: null },
    ];
    expect(await readMonths(expected.map(({ id }) => id))).toEqual(expected);
  }, 120_000);

  it('fills it in for what a backend that does not know it writes', async () => {
    // Of all the triggers, this one still runs while the rows stand alone.
    await prisma.$executeRaw`
      ALTER TABLE "journal_entries" ENABLE ALWAYS TRIGGER "journal_entries_pay_source"`;
    await insertAlone(async (tx) => {
      await insertEntry(tx, 'k-reversal', { reversesEntryId: 'c-copy' });
      await insertEntry(tx, 'l-copy', { copiedFromEntryId: 'f-pay' });
      await insertEntry(tx, 'm-copy-of-copy', { copiedFromEntryId: 'l-copy' });
      await insertEntry(tx, 'n-copy', { copiedFromEntryId: 'j-copy' });
      await insertEntry(tx, 'o-by-hand');
    });

    const expected = [
      { id: 'k-reversal', month: '2025-07-01' },
      { id: 'l-copy', month: '2025-08-01' },
      { id: 'm-copy-of-copy', month: '2025-08-01' },
      { id: 'n-copy', month: null },
      { id: 'o-by-hand', month: null },
    ];
    expect(await readMonths(expected.map(({ id }) => id))).toEqual(expected);
  });

  it('is kept off an entry made from none', async () => {
    await expect(
      prisma.$executeRaw`
        UPDATE "journal_entries" SET "payrollSourceMonth" = '2025-07-01' WHERE "id" = 'h-by-hand'`,
    ).rejects.toThrow('journal_entries_payroll_source_check');
  });
});
