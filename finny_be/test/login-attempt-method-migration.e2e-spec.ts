import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { ELoginMethod } from '@finny/shared';
import { PrismaClient } from '@prisma/client';
import { assertTestDatabase } from './support/database';

const ROOT = path.join(__dirname, '..');
const PRISMA_DIR = path.join(ROOT, 'prisma');
const MIGRATION = '20261223090000_fin01_login_attempt_method';
/** A database of its own: the one of the suite is already past the migration. */
const DATABASE = 'finny_login_method_test';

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

describe('US-08 E31: the migration that adds the login method', () => {
  const admin = new PrismaClient();
  const prisma = new PrismaClient({ datasourceUrl: composeUrl() });
  const earlierDir = mkdtempSync(path.join(tmpdir(), 'finny-prisma-'));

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
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await admin.$executeRawUnsafe(`DROP DATABASE IF EXISTS "${DATABASE}"`);
    await admin.$disconnect();
    rmSync(earlierDir, { recursive: true });
  });

  it('makes the attempts already there password logins and changes nothing else in them', async () => {
    deploy(earlierDir);
    await prisma.$executeRaw`
      INSERT INTO "login_attempts" ("id", "attemptedAt", "emailInput", "result", "failureReason", "ip")
      VALUES ('old-1', '2026-12-01 01:00:00', 'cu@mindra.vn', 'FAILED', 'UNKNOWN_EMAIL', '203.0.113.10'),
             ('old-2', '2026-12-02 01:00:00', 'cu@mindra.vn', 'SUCCESS', NULL, '203.0.113.20')`;
    const readRows = () =>
      prisma.$queryRaw<Record<string, unknown>[]>`
        SELECT to_jsonb(a) AS "row" FROM "login_attempts" a ORDER BY "id"`;
    const before = await readRows();

    // Only this migration: a later one may change the table for reasons of its own.
    cpSync(
      path.join(PRISMA_DIR, 'migrations', MIGRATION),
      path.join(earlierDir, 'migrations', MIGRATION),
      { recursive: true },
    );
    deploy(earlierDir);

    expect(await readRows()).toEqual(
      before.map(({ row }) => ({
        row: { ...(row as Record<string, unknown>), method: ELoginMethod.Password },
      })),
    );
    expect(before).toHaveLength(2);
  }, 120_000);
});
