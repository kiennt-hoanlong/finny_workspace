import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { EAccountTermSplit } from '@finny/shared';
import { PrismaClient } from '@prisma/client';
import { assertTestDatabase } from './support/database';

const ROOT = path.join(__dirname, '..');
const PRISMA_DIR = path.join(ROOT, 'prisma');
const MIGRATION = '20261225090000_fin02_account_report_attributes';
/** A database of its own: the one of the suite is already past the migration. */
const DATABASE = 'finny_account_attributes_test';
const SEEDED = 195;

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

/** What the reports read of an account, as a row has it before anyone sets it. */
const DEFAULTS = {
  termSplit: EAccountTermSplit.None,
  balanceBySubAccount: false,
  dueDateSource: null,
};

describe('US-13: the migration that adds the three attributes of an account', () => {
  const admin = new PrismaClient();
  const prisma = new PrismaClient({ datasourceUrl: composeUrl() });
  const earlierDir = mkdtempSync(path.join(tmpdir(), 'finny-prisma-'));

  /** As the previous backend writes an account: it names none of the three columns. */
  const addAsPreviousBackend = (code: string) =>
    prisma.$executeRaw`
      INSERT INTO "accounts" ("id", "code", "name", "parentId", "level", "type", "balanceNature", "updatedAt")
      SELECT gen_random_uuid()::text, ${code}, 'Phải thu khách hàng nội địa', "id", 2, "type",
        "balanceNature", '2026-12-20 02:00:00'
      FROM "accounts" WHERE "code" = '131' AND "companyId" IS NULL`;
  const readRows = () =>
    prisma.$queryRaw<{ row: Record<string, unknown> }[]>`
      SELECT to_jsonb(a) AS "row" FROM "accounts" a ORDER BY "code"`;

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
  }, 60_000);

  afterAll(async () => {
    await prisma.$disconnect();
    await admin.$executeRawUnsafe(`DROP DATABASE IF EXISTS "${DATABASE}"`);
    await admin.$disconnect();
    rmSync(earlierDir, { recursive: true });
  });

  it('H01, E01 changes no row there, and lets the previous backend keep adding accounts', async () => {
    deploy(earlierDir);
    await addAsPreviousBackend('1311');
    const before = await readRows();
    expect(before).toHaveLength(SEEDED + 1);

    // Only this migration: a later one may change the table for reasons of its own.
    cpSync(
      path.join(PRISMA_DIR, 'migrations', MIGRATION),
      path.join(earlierDir, 'migrations', MIGRATION),
      { recursive: true },
    );
    deploy(earlierDir);

    expect(await readRows()).toEqual(before.map(({ row }) => ({ row: { ...row, ...DEFAULTS } })));

    await addAsPreviousBackend('1312');
    expect((await readRows()).find(({ row }) => row.code === '1312')?.row).toMatchObject(DEFAULTS);
  }, 180_000);
});
