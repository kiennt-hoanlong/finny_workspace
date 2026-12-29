import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';
import { assertTestDatabase } from './support/database';

const ROOT = path.join(__dirname, '..');
const PRISMA_DIR = path.join(ROOT, 'prisma');
const MIGRATION = '20261229150000_fin03_partner_alias_source';
/** A database of its own: the one of the suite is already past the migration. */
const DATABASE = 'finny_alias_source_test';
const HASH = 'a'.repeat(64);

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

describe('US-01 TASK-1397: the migration that says how a partner came by each alias', () => {
  const admin = new PrismaClient();
  const prisma = new PrismaClient({ datasourceUrl: composeUrl() });
  const earlierDir = mkdtempSync(path.join(tmpdir(), 'finny-prisma-'));

  /** As the previous backend writes it: it does not know the column. */
  const insertAlias = (id: string, partnerId: string) =>
    prisma.$executeRaw`
      INSERT INTO "partner_aliases" ("id", "partnerId", "name", "nameKey", "createdById")
      VALUES (${id}, ${partnerId}, ${id}, ${id}, 'u-ktt')`;
  let seq = 0;
  const insertLine = (
    traceId: string,
    [objectType, action, objectId]: [string, string, string],
    after: Record<string, string>,
  ) => {
    seq += 1;
    return prisma.$executeRaw`
      INSERT INTO "audit_logs" ("seq", "occurredAt", "relatedCompanyIds", "action", "objectType",
                                "objectId", "after", "traceId", "source", "hash")
      VALUES (${seq}, now(), '{}', ${action}, ${objectType}, ${objectId},
              ${JSON.stringify(after)}::jsonb, ${traceId}, 'USER', ${HASH})`;
  };
  const readSources = () =>
    prisma.$queryRaw<{ id: string; source: string }[]>`
      SELECT "id", "source"::text AS "source" FROM "partner_aliases" ORDER BY "id"`;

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

  it('marks the names a merge brought, leaves the others, and still takes a row of the backend before', async () => {
    await prisma.$executeRaw`
      INSERT INTO "users" ("id", "email", "name", "passwordHash", "updatedAt")
      VALUES ('u-ktt', 'ketoantruong@hoanlong.vn', 'Kế toán trưởng', 'x', now())`;
    await prisma.$executeRaw`
      INSERT INTO "partners"
        ("id", "code", "name", "isCustomer", "createdById", "updatedById", "updatedAt")
      VALUES ('p-kept', 'DT00125', 'A', true, 'u-ktt', 'u-ktt', now()),
             ('p-other', 'DT00126', 'B', true, 'u-ktt', 'u-ktt', now())`;
    const Alias = 'PARTNER_ALIAS';
    const Suggestion = 'PARTNER_MERGE_SUGGESTION';
    // Two names one merge brought.
    await insertAlias('a-merged', 'p-kept');
    await insertAlias('b-merged', 'p-kept');
    await insertLine('t-merge', [Alias, 'CREATE', 'a-merged'], { partnerId: 'p-kept' });
    await insertLine('t-merge', [Alias, 'CREATE', 'b-merged'], { partnerId: 'p-kept' });
    await insertLine('t-merge', [Suggestion, 'APPROVE', 'pms-1'], { keptPartnerId: 'p-kept' });
    // "Dùng đối tác này": a request of its own, or one that only suggested a merge.
    await insertAlias('c-used', 'p-kept');
    await insertLine('t-use', [Alias, 'CREATE', 'c-used'], { partnerId: 'p-kept' });
    await insertAlias('d-used', 'p-kept');
    await insertLine('t-suggest', [Alias, 'CREATE', 'd-used'], { partnerId: 'p-kept' });
    await insertLine('t-suggest', [Suggestion, 'CREATE', 'pms-2'], { keptPartnerId: 'p-kept' });
    // A name of another partner, and one whose line the retention period took.
    await insertAlias('e-other', 'p-other');
    await insertLine('t-merge', [Alias, 'CREATE', 'e-other'], { partnerId: 'p-other' });
    await insertAlias('f-no-line', 'p-kept');

    cpSync(
      path.join(PRISMA_DIR, 'migrations', MIGRATION),
      path.join(earlierDir, 'migrations', MIGRATION),
      { recursive: true },
    );
    deploy(earlierDir);
    await insertAlias('g-old-backend', 'p-other');

    expect(await readSources()).toEqual([
      { id: 'a-merged', source: 'MERGED' },
      { id: 'b-merged', source: 'MERGED' },
      { id: 'c-used', source: 'USED' },
      { id: 'd-used', source: 'USED' },
      { id: 'e-other', source: 'USED' },
      { id: 'f-no-line', source: 'USED' },
      { id: 'g-old-backend', source: 'USED' },
    ]);
  }, 120_000);
});
